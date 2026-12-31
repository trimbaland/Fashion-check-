"""Turns the editorial portraits in workbook/editorial into page-ready photographs in workbook/photos.

NN.webp is the picture for look NN. NN-matte.png (BiRefNet-portrait) cuts the figure out of it.
Needs Pillow and numpy.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

root = Path(__file__).resolve().parent.parent / "workbook"
src, out = root / "editorial", root / "photos"


def blur(x, sigma=4, reach=12):
    k = np.exp(-np.arange(-reach, reach + 1) ** 2 / (2 * sigma ** 2)).astype("float32")
    k /= k.sum()
    for axis in (0, 1):
        p = np.pad(x, [(reach, reach) if a == axis else (0, 0) for a in (0, 1)], mode="edge")
        x = sum(w * p.take(np.arange(i, i + x.shape[axis]), axis=axis) for i, w in enumerate(k))
    return x


def picture(n):
    return Image.open(src / f"{n}.webp").convert("RGB")


def cutout(n):
    rgb = np.asarray(picture(n)).astype("float32")
    a = np.asarray(Image.open(src / f"{n}-matte.png")).astype("float32") / 255
    a = np.clip((a - 0.12) / 0.80, 0, 1)
    solid = np.asarray(Image.fromarray(((a > 0.985) * 255).astype("uint8")).filter(ImageFilter.MinFilter(5))) / 255
    weight = blur(solid.astype("float32"))
    spread = np.stack([blur(rgb[..., c] * solid) / np.maximum(weight, 1e-3) for c in range(3)], -1)
    edge = ((1 - solid) * (weight > 0.01))[..., None]
    rgb = rgb * (1 - edge) + spread * edge
    return Image.fromarray(np.dstack([rgb.clip(0, 255), a * 255]).round().astype("uint8"), "RGBA")


for n in ("01", "19"):
    cutout(n).save(out / f"editorial-{n}.webp", quality=90, alpha_quality=90, method=6)
for n in ("04", "15", "24"):
    picture(n).save(out / f"editorial-{n}.webp", quality=88, method=6)

# Look 13: continue the sky and the white wall upwards, so the headline has room above the figure.
EXTRA = 320
photo = np.asarray(picture("13")).astype("float32")
h, w, _ = photo.shape
sky = photo[0:3, 130:].mean(0)
sky = np.vstack([np.repeat(sky[:1], 130, 0), sky])
sky = np.stack([np.convolve(np.pad(sky[:, c], 60, mode="edge"), np.ones(121) / 121, "valid") for c in range(3)], -1)
up = np.arange(EXTRA, 0, -1)[:, None, None]
top = np.repeat(sky[None], EXTRA, 0) - up * np.array([0.05, 0.05, 0.035])
x, edge = np.arange(w)[None, :], 92 - np.arange(EXTRA, 0, -1)[:, None] * 2.25
wall = np.clip(edge - x + 0.5, 0, 1)[..., None]
top = top * (1 - wall) + photo[0:3, 0:70].mean((0, 1)) * wall
top += np.random.default_rng(1).normal(0, 1.2, (EXTRA, w, 1))
Image.fromarray(np.vstack([top, photo]).clip(0, 255).round().astype("uint8")).save(out / "editorial-13.webp", quality=88, method=6)
front = Image.new("RGBA", (w, h + EXTRA))
front.paste(cutout("13").crop((0, 0, w, 700)), (0, EXTRA))
front.save(out / "front-13.webp", quality=88, alpha_quality=90, method=6)

# Contents pictures for the looks that have a new portrait.
COLOURS = {"01": "#cf6a34", "19": "#74202c"}
sheet = Image.open(out / "thumbs.webp").convert("RGB")
for n, box in {"01": (180, 230, 820, 1043), "13": (170, 90, 770, 852), "19": (290, 110, 850, 821)}.items():
    if n == "13":
        tile = picture(n).crop(box).resize((222, 282), Image.LANCZOS)
    else:
        tile = Image.new("RGBA", (222, 282), COLOURS[n])
        tile.alpha_composite(Image.open(out / f"editorial-{n}.webp").convert("RGBA").crop(box).resize((222, 282), Image.LANCZOS))
        tile = tile.convert("RGB")
    i = int(n) - 1
    sheet.paste(tile, (i % 6 * 222, i // 6 * 282))
sheet.save(out / "thumbs.webp", quality=86, method=6)
