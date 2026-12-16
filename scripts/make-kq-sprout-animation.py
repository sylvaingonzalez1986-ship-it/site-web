"""Re-encode the four existing Kanab Quest poses as one 24 fps native PNG."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1] / "public" / "placard" / "ui"
with Image.open(root / "culture-sprout-poses-v1.webp") as source:
    atlas = source.convert("RGBA")
width, height = atlas.width // 2, atlas.height // 2
poses = [
    atlas.crop((x * width, y * height, (x + 1) * width, (y + 1) * height))
    .resize((108, 84), Image.Resampling.LANCZOS)
    for x, y in ((0, 0), (1, 0), (0, 1), (1, 1))
]
frames = []
for current, duration in enumerate((10, 11, 12, 15)):
    pose = poses[current]
    following = poses[(current + 1) % len(poses)]
    # Keep the new shape readable, with a short transition before the next pose.
    frames.extend([pose] * (duration - 3))
    frames.extend(
        Image.blend(pose.convert("RGBa"), following.convert("RGBa"), step).convert("RGBA")
        for step in (0.25, 0.5, 0.75)
    )
assert len(frames) == 48
delays = [round((i + 1) * 1000 / 24) - round(i * 1000 / 24) for i in range(len(frames))]
frames[0].save(
    root / "culture-sprout-grow-v2.png",
    save_all=True, append_images=frames[1:], duration=delays,
    loop=0, disposal=0, blend=0, optimize=True,
)
poses[-1].save(root / "culture-sprout-still-v2.webp", lossless=True, method=6)
