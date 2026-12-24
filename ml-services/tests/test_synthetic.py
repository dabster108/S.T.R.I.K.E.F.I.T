"""Tests of the SYNTHETIC data generator and of the pipeline run on it (no real recordings needed)."""

import copy

import numpy as np
import pytest

from strikefit_ml.feature_engineering import N_FEATURES
from strikefit_ml.ingestion import REQUIRED_COLUMNS, load_config, resolve, validate_recording
from strikefit_ml.preprocessing import resample_recording
from strikefit_ml.synthetic import ACTIVITIES, LABEL, generate_recording, synthetic_config, write_recordings


def test_a_synthetic_recording_has_the_touche_layout_and_passes_validation():
    df = generate_recording(20.0, seed=3)
    assert list(df.columns) == REQUIRED_COLUMNS
    validate_recording(df, "synthetic")
    assert 150 < df.Head_z.median() < 190  # centimetres, z up, a standing person
    q = df[[f"Head_{c}" for c in ("rotw", "rotx", "roty", "rotz")]].to_numpy()
    assert np.allclose(np.linalg.norm(q, axis=1), 1.0, atol=1e-6)
    assert (df.Grip == 1).all()
    assert set(df.Gesture) <= set(ACTIVITIES)
    step = np.median(np.diff(df.Time))
    assert abs(step - 0.05) < 0.002  # 20 Hz


def test_it_is_repeatable_and_different_seeds_differ():
    a, b, c = generate_recording(10.0, seed=1), generate_recording(10.0, seed=1), generate_recording(10.0, seed=2)
    assert a.equals(b)
    assert not a.equals(c)


def test_the_motion_is_physically_plausible():
    df = generate_recording(60.0, seed=5)
    head = df[["Head_x", "Head_y"]].to_numpy() / 100
    hand = df[["ControllingHand_x", "ControllingHand_y", "ControllingHand_z"]].to_numpy() / 100
    t = df.Time.to_numpy()
    head_speed = np.linalg.norm(np.diff(head, axis=0), axis=1) / np.diff(t)
    hand_speed = np.linalg.norm(np.diff(hand, axis=0), axis=1) / np.diff(t)
    assert np.percentile(head_speed, 99) < 3.0  # nobody walks faster than 3 m/s in a room
    assert np.abs(head).max() <= 2.05  # inside the 4 m x 4 m room
    assert hand_speed.max() > 2.0  # strikes are fast
    reach = np.linalg.norm(hand - df[["Head_x", "Head_y", "Head_z"]].to_numpy() / 100, axis=1)
    assert reach.max() < 1.2  # a hand is never more than an arm's length from the head


def test_every_activity_appears_in_a_long_recording():
    df = generate_recording(120.0, seed=11)
    assert set(df.Gesture) == set(ACTIVITIES)


def test_the_first_row_gap_is_cut_like_in_the_real_data():
    df = generate_recording(10.0, seed=4, first_row_gap=True)
    pieces = resample_recording(df, 20.0, max_gap_s=0.1, min_frames=2)
    assert len(pieces) == 1  # row 0 alone before the jump is dropped


def test_synthetic_paths_never_point_at_the_real_model_or_reports():
    real, syn = load_config(), synthetic_config()
    for key in ("raw_dir", "interim_dir", "models_dir", "figures_dir", "reports_dir"):
        assert resolve(syn, key) != resolve(real, key)
        assert "synthetic" in str(resolve(syn, key))
    assert syn["synthetic"] is True and "synthetic" not in real


def test_the_real_run_stops_with_a_clear_message_when_the_recordings_are_missing(tmp_path):
    from strikefit_ml.pipeline import run

    cfg = copy.deepcopy(load_config())
    cfg["paths"] = {k: str(tmp_path / k) for k in cfg["paths"]}
    with pytest.raises(FileNotFoundError, match="--synthetic"):
        run(cfg)


def test_the_whole_pipeline_runs_on_synthetic_data(tmp_path):
    """Ingestion, audit, cleaning, windows, the hold-out split, training, evaluation and the ONNX export, end to end."""
    from strikefit_ml.pipeline import run

    cfg = synthetic_config(fast=True)
    cfg["paths"] = {**cfg["paths"], **{k: str(tmp_path / k) for k in ("raw_dir", "interim_dir", "models_dir", "figures_dir", "reports_dir")}}
    cfg["train"] = {**cfg["train"], "max_epochs": 2, "patience": 2}
    paths = write_recordings(cfg["paths"]["raw_dir"], n=12, seconds=25.0)
    assert all(p.name.startswith(LABEL) for p in paths)
    scores = run(cfg)
    assert set(scores) == {"stay still", "constant velocity", "GRU", "MLP"}
    assert all(np.isfinite(v) and v > 0 for v in scores.values())
    models = tmp_path / "models_dir"
    assert (models / "motion_forecaster.onnx").exists()
    assert "SYNTHETIC" in (models / "model_card.md").read_text()
    assert N_FEATURES == 22
