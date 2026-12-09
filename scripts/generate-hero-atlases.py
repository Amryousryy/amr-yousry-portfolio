"""Pack existing full-resolution frames without resampling their geometry.

Requires Pillow. Each immutable atlas is a small 2x2 texture; the last atlas
repeats the final pose to keep every allocation and crop inside its bounds.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "public/hero/frames-v1"
OUTPUT = ROOT / "public/hero/atlases-v2"
WIDTH, HEIGHT, FRAME_COUNT, STEP, PER_ATLAS = 480, 816, 187, 3, 4


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    poses = list(range(0, FRAME_COUNT, STEP))
    for start in range(0, len(poses), PER_ATLAS):
        atlas = Image.new("RGBA", (WIDTH * 2, HEIGHT * 2))
        for slot in range(PER_ATLAS):
            index = poses[min(start + slot, len(poses) - 1)]
            with Image.open(SOURCE / f"{index:03d}.webp") as image:
                assert image.size == (WIDTH, HEIGHT)
                atlas.paste(image.convert("RGBA"), ((slot % 2) * WIDTH, (slot // 2) * HEIGHT))
        atlas.save(OUTPUT / f"{start // PER_ATLAS:03d}.webp", quality=95, method=6)
    print(f"{len(list(OUTPUT.glob('*.webp')))} atlases, "
          f"{sum(p.stat().st_size for p in OUTPUT.glob('*.webp')):,} encoded bytes")


if __name__ == "__main__":
    main()
