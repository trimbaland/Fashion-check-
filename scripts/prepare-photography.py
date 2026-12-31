"""Turns upscaled portraits and mattes into the magazine's photographs.

Input directory (argument 1) holds, for look NN: NNr.png and NNe.png (the runway and
everyday panels cut from workbook/images and upscaled 4x with realesr-general-x4v3) and
NNr_m.png (a BiRefNet-portrait matte of the runway panel). Needs Pillow and numpy.
Output goes to workbook/photos. The originals in workbook/images are never changed.
"""
import re, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

root = Path(__file__).resolve().parent.parent
src, out = Path(sys.argv[1]), root / "workbook" / "photos"
only = [int(n) for n in sys.argv[2:]] or range(1, 25)
backdrops = re.findall(r'\["(#[0-9a-f]{6})","#[0-9a-f]{6}","\w+"', (root / "workbook/magazine.js").read_text())
W, H = 1200, 1800


def original(n, v):
    i = n - 1
    sheet = Image.open(root / f"workbook/images/sheet{i // 3 + 1:02d}.webp").convert("RGB")
    x, y = i % 3 * 418, v * 627
    return sheet.crop((x + 2, y + 2, x + 416, y + 625))


def portrait(n, v):
    # Keep a share of the plain enlargement, so faces and cloth stay photographic.
    sharp = Image.open(src / f"{n:02d}{'re'[v]}.png").convert("RGB").resize((W, H), Image.LANCZOS)
    return Image.blend(original(n, v).resize((W, H), Image.LANCZOS), sharp, 0.62)


def blur(x, sigma=5, reach=14):
    k = np.exp(-np.arange(-reach, reach + 1) ** 2 / (2 * sigma ** 2)).astype("float32")
    k /= k.sum()
    for axis in (0, 1):
        p = np.pad(x, [(reach, reach) if a == axis else (0, 0) for a in (0, 1)], mode="edge")
        n = x.shape[axis]
        x = sum(w * p.take(np.arange(i, i + n), axis=axis) for i, w in enumerate(k))
    return x


def cutout(n):
    rgb = np.asarray(portrait(n, 0)).astype("float32")
    a = np.asarray(Image.open(src / f"{n:02d}r_m.png").convert("L").resize((W, H), Image.LANCZOS)).astype("float32") / 255
    a = np.clip((a - 0.12) / 0.80, 0, 1)
    # Replace wall colour in the soft edge with colour spread outwards from the figure.
    solid = Image.fromarray(((a > 0.985) * 255).astype("uint8")).filter(ImageFilter.MinFilter(5))
    s = np.asarray(solid).astype("float32") / 255
    weight = blur(s)
    spread = np.stack([blur(rgb[..., c] * s) / np.maximum(weight, 1e-3) for c in range(3)], -1)
    edge = ((1 - s) * (weight > 0.01))[..., None]
    rgb = rgb * (1 - edge) + spread * edge
    return Image.fromarray(np.dstack([rgb.clip(0, 255), a * 255]).round().astype("uint8"), "RGBA")


out.mkdir(exist_ok=True)
for n in only:
    cutout(n).save(out / f"runway-{n:02d}.webp", quality=86, alpha_quality=85, method=6)
    portrait(n, 1).save(out / f"everyday-{n:02d}.webp", quality=84, method=6)
    print(n, flush=True)
if all((out / f"runway-{n:02d}.webp").exists() for n in range(1, 25)):
    sheet = Image.new("RGB", (6 * 222, 4 * 282))
    for n in range(1, 25):
        cut = Image.open(out / f"runway-{n:02d}.webp").convert("RGBA").crop((216, 0, 984, 976)).resize((222, 282), Image.LANCZOS)
        tile = Image.new("RGBA", (222, 282), backdrops[n - 1])
        tile.alpha_composite(cut)
        sheet.paste(tile.convert("RGB"), ((n - 1) % 6 * 222, (n - 1) // 6 * 282))
    sheet.save(out / "thumbs.webp", quality=82, method=6)
