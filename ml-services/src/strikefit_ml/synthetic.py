"""SYNTHETIC head + two-hand VR motion, for testing the pipeline only.

Nothing in this module is real data. It writes recordings in exactly the Touché file layout (``Time``, positions in
centimetres with z up, quaternions with w first, ``Grip``, ``Gesture``), so every step of the pipeline (ingestion, the audit,
cleaning and resampling, windows, splitting, training, evaluation and the ONNX export) can be run end to end when the real
recordings are missing, or when a test needs more recordings than the 8 real ones (for example to reach the hold-out split).

The motion is a simple kinematic model of a player in a 4 m x 4 m room, sampled at ``rate_hz`` (20 Hz by default, with a
little timestamp jitter like a real tracker). A recording is a random sequence of six activities:

    idle          standing in guard, with sway and breathing
    walk          walking 0.9-1.4 m/s toward a point in the room, head bobbing at the step rate
    dodge         a fast side step (0.35-0.6 m in 0.3-0.45 s, minimum-jerk), ducking a little
    sword_strike  a strike with the controlling hand (overhead, diagonal, horizontal or thrust), then back to guard
    retreat       backing away 0.5-0.9 m/s
    circle        side-stepping round a point 1.2-2.0 m away while facing it

Each recording gets its own "body" (height, arm length, speed, tracker noise), so recordings differ the way different people
would. Results computed on this data say whether the code works, never how good the model is for real players: keep them
apart from the Touché results (the pipeline writes them to ``synthetic/``, never to ``models/`` or ``reports/``).

    uv run python -m strikefit_ml.synthetic          # write the recordings only
    uv run python -m strikefit_ml.pipeline --synthetic   # write them (if missing) and run all nine steps on them
"""

from __future__ import annotations

import argparse
import copy
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from .ingestion import ENTITIES, QUAT, REQUIRED_COLUMNS, ROOT, load_config

ACTIVITIES = ("idle", "walk", "dodge", "sword_strike", "retreat", "circle")
# how often each activity is picked (a fight is mostly guard, strikes and footwork)
ACTIVITY_WEIGHTS = np.array([0.18, 0.16, 0.16, 0.26, 0.12, 0.12])
SYNTHETIC_DIR = ROOT / "synthetic"
LABEL = "SYNTHETIC"  # every file name and the model card carry this word
SIM_HZ = 200.0  # internal simulation rate; the output is sampled from it
ROOM_HALF = 2.0  # m: the room is 4 m x 4 m around the origin


@dataclass
class Body:
    """One synthetic 'person'."""

    height: float  # eye height, m
    arm: float  # arm length scale
    speed: float  # speed scale for walking and strikes
    noise_cm: float  # tracker noise, standard deviation


def min_jerk(s: np.ndarray) -> np.ndarray:
    """Minimum-jerk profile 0 -> 1 for s in [0, 1] (how a human hand or body moves between two points)."""
    s = np.clip(s, 0.0, 1.0)
    return s**3 * (10 - 15 * s + 6 * s**2)


def _rot(yaw: np.ndarray, v: np.ndarray) -> np.ndarray:
    """Rotate body-frame vectors v (..., 3: forward, right(left-handed: -y), up) to world xyz for heading yaw (rad).

    World: x/y on the floor, z up. Forward = (cos yaw, sin yaw), right = (sin yaw, -cos yaw).
    """
    c, s = np.cos(yaw), np.sin(yaw)
    f, r, u = v[..., 0], v[..., 1], v[..., 2]
    return np.stack([f * c + r * s, f * s - r * c, u], axis=-1)


GUARD_CH = np.array([0.38, 0.20, -0.38])  # controlling (right) hand in guard: forward, right, up (m from the eyes)
GUARD_SH = np.array([0.36, -0.20, -0.40])

# strike shapes: (cocked position, finish position) of the controlling hand, body frame
STRIKES = {
    "overhead": (np.array([0.05, 0.15, 0.25]), np.array([0.62, 0.05, -0.55])),
    "diagonal": (np.array([0.00, 0.45, 0.15]), np.array([0.58, -0.30, -0.50])),
    "horizontal": (np.array([0.10, 0.60, -0.20]), np.array([0.45, -0.55, -0.25])),
    "thrust": (np.array([0.05, 0.22, -0.30]), np.array([0.85, 0.05, -0.25])),
}


def _activity(kind: str, n: int, dt: float, state: dict[str, Any], body: Body, rng: np.random.Generator) -> dict[str, np.ndarray]:
    """Simulate one activity of n steps. Returns root xy velocity (n, 2), yaw rate (n,), extra head offset (n, 3 body frame),
    hand offsets (n, 3) each in the body frame (added to the guard pose)."""
    t = np.arange(n) * dt
    T = max(t[-1], dt)
    vel = np.zeros((n, 2))
    yaw_rate = np.zeros(n)
    head = np.zeros((n, 3))
    ch = np.zeros((n, 3))
    sh = np.zeros((n, 3))
    yaw, pos = state["yaw"], state["pos"]
    fwd = np.array([np.cos(yaw), np.sin(yaw)])
    right = np.array([np.sin(yaw), -np.cos(yaw)])
    ramp = np.minimum(1.0, np.minimum(t / 0.35, (T - t) / 0.35))  # start and stop smoothly

    if kind == "idle":
        head[:, 2] = 0.006 * np.sin(2 * np.pi * 0.25 * t)  # breathing
        head[:, 1] = 0.01 * np.sin(2 * np.pi * 0.11 * t + rng.uniform(0, 6))  # sway
        ch[:, 2] = 0.015 * np.sin(2 * np.pi * 0.6 * t)
        sh[:, 2] = 0.015 * np.sin(2 * np.pi * 0.6 * t + 1.0)
    elif kind in ("walk", "retreat"):
        speed = (rng.uniform(0.9, 1.4) if kind == "walk" else rng.uniform(0.5, 0.9)) * body.speed
        if kind == "walk":
            target = rng.uniform(-ROOM_HALF * 0.7, ROOM_HALF * 0.7, 2)
            d = target - pos
            direction = d / max(np.linalg.norm(d), 1e-6)
            # turn to face the way it walks (players turn their body when they walk somewhere)
            want = np.arctan2(direction[1], direction[0])
            turn = (want - yaw + np.pi) % (2 * np.pi) - np.pi
            yaw_rate[:] = turn / T
        else:
            direction = -fwd
            if np.linalg.norm(pos - direction * speed * T) > ROOM_HALF * 0.9:  # would leave the room: retreat sideways
                direction = right if np.dot(right, -pos) > 0 else -right
        vel[:] = direction * speed * ramp[:, None]
        step_hz = 1.6 + 0.5 * speed
        head[:, 2] = 0.022 * np.abs(np.sin(np.pi * step_hz * t)) * ramp - 0.011 * ramp
        head[:, 1] = 0.015 * np.sin(np.pi * step_hz * t) * ramp
        ch[:, 0] = 0.04 * np.sin(np.pi * step_hz * t) * ramp
        sh[:, 0] = -0.04 * np.sin(np.pi * step_hz * t) * ramp
    elif kind == "dodge":
        side = 1.0 if rng.random() < 0.5 else -1.0
        if np.linalg.norm(pos + right * side * 0.6) > ROOM_HALF:
            side = -side
        dist = rng.uniform(0.35, 0.6)
        dur = rng.uniform(0.3, 0.45) / body.speed
        s = min_jerk(t / dur)
        ds = np.gradient(s, dt)
        vel[:] = (right * side * dist)[None, :] * ds[:, None]
        duck = rng.uniform(0.05, 0.15)
        bump = np.sin(np.pi * np.clip(t / (dur * 1.6), 0, 1))
        head[:, 2] = -duck * bump
        head[:, 1] = -0.05 * side * bump  # lean into the dodge
        ch[:, 1] = -0.08 * side * bump
        sh[:, 1] = -0.08 * side * bump
    elif kind == "sword_strike":
        shape = list(STRIKES)[rng.integers(len(STRIKES))]
        cocked, finish = STRIKES[shape]
        cocked = cocked * body.arm
        finish = finish * body.arm
        t_cock = rng.uniform(0.25, 0.4) / body.speed
        t_swing = rng.uniform(0.18, 0.32) / body.speed
        t_back = 0.45 / body.speed
        a = min_jerk(t / t_cock)
        b = min_jerk((t - t_cock) / t_swing)
        c = min_jerk((t - t_cock - t_swing - 0.08) / t_back)
        guard = GUARD_CH * body.arm
        path = a[:, None] * (cocked - guard) + b[:, None] * (finish - cocked) + c[:, None] * (guard - finish)
        ch[:] = path
        sh[:] = 0.45 * path  # the off hand follows a little (two-handed grip is rare: it guards)
        lean = np.sin(np.pi * np.clip((t - t_cock) / (t_swing + 0.3), 0, 1))
        head[:, 0] = 0.06 * lean
        head[:, 2] = -0.03 * lean
        if rng.random() < 0.4:  # a step into the strike
            step = min_jerk((t - t_cock + 0.05) / (t_swing + 0.15))
            vel[:] = fwd[None, :] * (0.3 * np.gradient(step, dt))[:, None]
    elif kind == "circle":
        radius = rng.uniform(1.2, 2.0)
        centre = pos + fwd * radius
        if np.linalg.norm(centre) > ROOM_HALF * 0.8:  # keep the circle in the room
            centre = pos * 0.5
            radius = max(np.linalg.norm(pos - centre), 0.6)
        speed = rng.uniform(0.6, 1.0) * body.speed
        direction = 1.0 if rng.random() < 0.5 else -1.0
        omega = direction * speed / radius
        start = np.arctan2(pos[1] - centre[1], pos[0] - centre[0])
        ang = start + np.cumsum(omega * ramp) * dt
        p = centre[None, :] + radius * np.stack([np.cos(ang), np.sin(ang)], 1)
        vel[:] = np.gradient(p, dt, axis=0)
        face = np.unwrap(np.arctan2(centre[1] - p[:, 1], centre[0] - p[:, 0]))
        face = face + ((yaw - face[0] + np.pi) % (2 * np.pi) - np.pi)  # continue from the current heading
        yaw_rate[:] = np.gradient(face, dt)
        step_hz = 2.2
        head[:, 2] = 0.012 * np.abs(np.sin(np.pi * step_hz * t)) * ramp
    return {"vel": vel, "yaw_rate": yaw_rate, "head": head, "ch": ch, "sh": sh}


def _durations(kind: str, rng: np.random.Generator, body: Body) -> float:
    lo, hi = {"idle": (0.8, 2.5), "walk": (1.2, 3.0), "dodge": (0.8, 1.2), "sword_strike": (1.1, 1.5), "retreat": (1.0, 2.2), "circle": (1.5, 3.5)}[kind]
    return float(rng.uniform(lo, hi))


def generate_recording(seconds: float, rate_hz: float = 20.0, seed: int = 0, first_row_gap: bool = False) -> pd.DataFrame:
    """One SYNTHETIC recording in the Touché layout (positions in cm, z up, quaternions w first)."""
    rng = np.random.default_rng(seed)
    body = Body(height=rng.uniform(1.55, 1.85), arm=rng.uniform(0.9, 1.1), speed=rng.uniform(0.85, 1.15), noise_cm=rng.uniform(0.15, 0.4))
    dt = 1.0 / SIM_HZ
    state: dict[str, Any] = {"yaw": rng.uniform(-np.pi, np.pi) * 0.2, "pos": rng.uniform(-0.5, 0.5, 2)}
    parts: dict[str, list[np.ndarray]] = {k: [] for k in ("pos", "yaw", "head", "ch", "sh", "label")}
    total = 0.0
    while total < seconds + 1.5:
        kind = ACTIVITIES[rng.choice(len(ACTIVITIES), p=ACTIVITY_WEIGHTS / ACTIVITY_WEIGHTS.sum())]
        dur = _durations(kind, rng, body)
        n = max(2, int(round(dur * SIM_HZ)))
        a = _activity(kind, n, dt, state, body, rng)
        pos = state["pos"] + np.cumsum(a["vel"], axis=0) * dt
        pos = np.clip(pos, -ROOM_HALF, ROOM_HALF)  # the room's walls
        yaw = state["yaw"] + np.cumsum(a["yaw_rate"]) * dt
        for k, v in (("pos", pos), ("yaw", yaw), ("head", a["head"]), ("ch", a["ch"]), ("sh", a["sh"]), ("label", np.full(n, kind))):
            parts[k].append(v)
        state = {"yaw": float(yaw[-1]), "pos": pos[-1].copy()}
        total += n * dt
    pos = np.concatenate(parts["pos"])
    yaw = np.concatenate(parts["yaw"])
    head_off = np.concatenate(parts["head"])
    ch_off = np.concatenate(parts["ch"])
    sh_off = np.concatenate(parts["sh"])
    labels = np.concatenate(parts["label"])
    # body-frame offsets are smoothed a little where two activities meet (no instant jumps of a hand)
    k = int(0.06 * SIM_HZ)
    kernel = np.ones(k) / k
    for arr in (head_off, ch_off, sh_off):
        for j in range(3):
            arr[:, j] = np.convolve(np.pad(arr[:, j], (k // 2, k - 1 - k // 2), mode="edge"), kernel, mode="valid")

    eye = np.concatenate([pos, np.full((len(pos), 1), body.height)], axis=1)
    head = eye + _rot(yaw, head_off)
    ch = head + _rot(yaw, GUARD_CH * body.arm + ch_off)
    sh = head + _rot(yaw, GUARD_SH * body.arm + sh_off)

    # sample at rate_hz with a little jitter, like a real tracker
    n_out = int(seconds * rate_hz)
    t_out = np.arange(n_out) / rate_hz + rng.normal(0, 0.0015, n_out).clip(-0.004, 0.004)
    t_out[0] = 0.0
    t_out = np.maximum.accumulate(t_out + np.arange(n_out) * 1e-6)
    t_sim = np.arange(len(pos)) * dt
    out: dict[str, Any] = {"Time": t_out}
    for name, arr in zip(ENTITIES, (head, ch, sh)):
        for j, axis in enumerate("xyz"):
            v = np.interp(t_out, t_sim, arr[:, j]) * 100.0  # metres -> centimetres, as in Touché
            out[f"{name}_{axis}"] = v + rng.normal(0, body.noise_cm, n_out)
    yaw_out = np.interp(t_out, t_sim, yaw)
    for name in ENTITIES:
        half = yaw_out / 2  # rotation about z (up) only
        q = {"rotw": np.cos(half), "rotx": np.zeros(n_out), "roty": np.zeros(n_out), "rotz": np.sin(half)}
        sign = np.where(q["rotw"] < 0, -1.0, 1.0)
        for c in QUAT:
            out[f"{name}_{c}"] = q[c] * sign
    out["Grip"] = np.ones(n_out)
    out["Gesture"] = labels[np.clip(np.searchsorted(t_sim, t_out), 0, len(labels) - 1)]
    if first_row_gap:  # as in some real recordings: row 0 is alone before a time jump
        out["Time"] = np.concatenate([[0.0], out["Time"][1:] + 0.35])
    return pd.DataFrame(out)[REQUIRED_COLUMNS]


def synthetic_config(cfg: dict[str, Any] | None = None, fast: bool = False) -> dict[str, Any]:
    """The real settings with every path moved under synthetic/, so nothing real is ever overwritten."""
    c = copy.deepcopy(cfg or load_config())
    c["paths"] = {
        **c["paths"],
        "raw_dir": str(SYNTHETIC_DIR / "raw"),
        "interim_dir": str(SYNTHETIC_DIR / "interim"),
        "models_dir": str(SYNTHETIC_DIR / "models"),
        "figures_dir": str(SYNTHETIC_DIR / "reports" / "figures"),
        "reports_dir": str(SYNTHETIC_DIR / "reports"),
    }
    c["synthetic"] = True
    c["audit"] = {"step_ms": [40, 60]}  # the synthetic tracker runs at 20 Hz (Touché: about 90 Hz)
    if fast:
        c["train"] = {**c["train"], "max_epochs": 12, "patience": 4}
    return c


def write_recordings(out_dir: str | Path | None = None, n: int = 24, seconds: float = 75.0, rate_hz: float = 20.0, seed: int = 7) -> list[Path]:
    """Write n SYNTHETIC recordings as CSV files (names start with SYNTHETIC_). Returns their paths."""
    out = Path(out_dir) if out_dir else SYNTHETIC_DIR / "raw"
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob(f"{LABEL}_*.csv"):
        old.unlink()
    rng = np.random.default_rng(seed)
    paths = []
    for i in range(n):
        df = generate_recording(seconds, rate_hz, seed=int(rng.integers(1 << 31)), first_row_gap=bool(i % 3 == 0))
        p = out / f"{LABEL}_{i:02d}.csv"
        df.to_csv(p, index=False, float_format="%.5f")
        paths.append(p)
    (out / "README.txt").write_text(
        "SYNTHETIC data written by strikefit_ml.synthetic. Not recorded from any person. For pipeline tests only.\n", encoding="utf-8"
    )
    return paths


def prepare(cfg: dict[str, Any] | None = None):
    """SYNTHETIC config and cleaned segments, ready for any notebook: writes the recordings and the interim files if missing."""
    from .preprocessing import build_interim, load_segments
    from .ingestion import resolve

    cfg = cfg or synthetic_config()
    raw, interim = resolve(cfg, "raw_dir"), resolve(cfg, "interim_dir")
    if not any(raw.glob("*.csv")):
        write_recordings(raw)
    if not (interim / "manifest.csv").exists():
        build_interim(cfg)
    return cfg, load_segments(interim)


def main() -> None:
    ap = argparse.ArgumentParser(description="Write SYNTHETIC VR motion recordings (pipeline tests only).")
    ap.add_argument("--n", type=int, default=24)
    ap.add_argument("--seconds", type=float, default=75.0)
    ap.add_argument("--rate", type=float, default=20.0)
    ap.add_argument("--seed", type=int, default=7)
    a = ap.parse_args()
    paths = write_recordings(n=a.n, seconds=a.seconds, rate_hz=a.rate, seed=a.seed)
    print(f"wrote {len(paths)} SYNTHETIC recordings to {paths[0].parent}")


if __name__ == "__main__":
    main()
