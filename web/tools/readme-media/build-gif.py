"""Encodes the frames of hero-frames.mjs as docs/images/site-tour.gif, at the speed they were recorded.

  python3 build-gif.py --frames /tmp/tour/landing /tmp/tour/public /tmp/tour/dash --out ../../../docs/images/site-tour.gif

Needs ffmpeg. The folders are joined in the order given. One palette for the whole clip and no dithering, so still parts stay
identical between frames and only what moved is stored. If the file grows: lower --fps, --width or --colors.
"""
import argparse
import glob
import json
import os
import subprocess
import tempfile

ap = argparse.ArgumentParser()
ap.add_argument("--frames", nargs="+", required=True)
ap.add_argument("--out", required=True)
ap.add_argument("--fps", type=float, default=5)
ap.add_argument("--width", type=int, default=760)
ap.add_argument("--colors", type=int, default=176)
args = ap.parse_args()

lines, total = ["ffconcat version 1.0"], 0
for folder in args.frames:
    files = sorted(glob.glob(os.path.join(folder, "f*.jpg")))
    times = json.load(open(os.path.join(folder, "times.json")))
    if not files or len(files) != len(times):
        raise SystemExit(f"{folder}: {len(files)} frames but {len(times)} times")
    for f, ms in zip(files, times):
        lines += [f"file '{os.path.abspath(f)}'", f"duration {ms / 1000:.3f}"]
        total += ms

with tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False) as t:
    t.write("\n".join(lines))
graph = (
    f"fps={args.fps},scale={args.width}:-1:flags=lanczos,split[a][b];"
    f"[a]palettegen=max_colors={args.colors}[p];[b][p]paletteuse=dither=none:diff_mode=rectangle"
)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-safe", "0", "-f", "concat", "-i", t.name, "-vf", graph, "-loop", "0", args.out], check=True)
os.unlink(t.name)
print(f"{args.out}: {total / 1000:.0f} s, {os.path.getsize(args.out) / 1048576:.1f} MB")
