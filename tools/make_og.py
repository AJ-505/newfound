#!/usr/bin/env python3
import math
import os
import sys
import tempfile
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps
from fontTools.ttLib import TTFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
W, H = 1200, 630
INK = (9, 9, 11)
GOLD = (226, 197, 136)
LIGHT_GOLD = (248, 227, 172)
SOFT = (185, 184, 189)


def load_font(woff, size, variation):
    tmp = tempfile.NamedTemporaryFile(suffix=".ttf", delete=False)
    tmp.close()
    font = TTFont(os.path.join(ROOT, woff))
    font.flavor = None
    font.save(tmp.name)
    face = ImageFont.truetype(tmp.name, size)
    try:
        face.set_variation_by_name(variation)
    except Exception:
        pass
    return face, tmp.name


def rounded_mask(size, radius):
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size[0] - 1, size[1] - 1], radius=radius, fill=255)
    return mask


def draw_record(size, cx, cy, radius):
    layer = Image.new("RGBA", (size[0], size[1]), (0, 0, 0, 0))
    px = layer.load()
    for y in range(int(cy - radius) - 2, int(cy + radius) + 3):
        if y < 0 or y >= size[1]:
            continue
        for x in range(int(cx - radius) - 2, int(cx + radius) + 3):
            if x < 0 or x >= size[0]:
                continue
            dx = (x - cx) / radius
            dy = (y - cy) / radius
            r = math.hypot(dx, dy)
            if r > 1.0:
                continue
            angle = math.atan2(dy, dx)
            groove = 0.5 + 0.5 * math.sin(r * 155.0)
            sheen = max(0.0, math.cos(angle * 1.0 + 0.75))
            sheen = sheen ** 2.2
            sheen2 = max(0.0, math.cos(angle - 2.2)) ** 6
            if r > 0.93:
                rim = (1.0 - r) / 0.07
                t = 0.75 * rim + 0.25 * sheen
            elif r > 0.60:
                t = 0.18 + 0.22 * groove + 0.58 * sheen + 0.25 * sheen2
            else:
                t = 0.25 + 0.2 * groove + 0.35 * sheen
            t = max(0.0, min(1.0, t))
            dark = (88, 60, 24)
            bright = (252, 232, 174)
            color = (
                int(dark[0] + (bright[0] - dark[0]) * t),
                int(dark[1] + (bright[1] - dark[1]) * t),
                int(dark[2] + (bright[2] - dark[2]) * t),
                255,
            )
            px[x, y] = color
    draw = ImageDraw.Draw(layer)
    label_r = radius * 0.30
    draw.ellipse([cx - label_r, cy - label_r, cx + label_r, cy + label_r], fill=(14, 14, 17, 255))
    draw.ellipse(
        [cx - label_r, cy - label_r, cx + label_r, cy + label_r],
        outline=(226, 197, 136, 235),
        width=4,
    )
    draw.ellipse([cx - radius, cy - radius, cx + radius, cy + radius], outline=(240, 212, 146, 200), width=3)
    hole = radius * 0.055
    draw.ellipse([cx - hole, cy - hole, cx + hole, cy + hole], fill=INK + (255,))
    draw.ellipse([cx - hole, cy - hole, cx + hole, cy + hole], outline=GOLD + (255,), width=3)
    return layer


def make_og(out_path):
    image = Image.new("RGBA", (W, H), INK + (255,))

    pictures = [
        "public/img/1793788149060-221ab0ce6e7e.webp",
        "public/img/1712460721626-6107e3661e4c.webp",
        "public/img/1786617993425-7924ffc36b20.webp",
        "public/img/1648023200201-8fcede127835.webp",
    ]
    tile_w, tile_h, gap = 152, 118, 14
    start_x, start_y = 72, 452
    mask = rounded_mask((tile_w, tile_h), 14)
    for index, rel in enumerate(pictures):
        open_img = Image.open(os.path.join(ROOT, rel)).convert("RGB")
        tile = ImageOps.fit(open_img, (tile_w, tile_h), method=Image.Resampling.LANCZOS)
        pos = (start_x + index * (tile_w + gap), start_y)
        image.paste(tile, pos, mask)
        ImageDraw.Draw(image).rounded_rectangle(
            [pos[0], pos[1], pos[0] + tile_w - 1, pos[1] + tile_h - 1],
            radius=14,
            outline=(255, 255, 255, 36),
            width=1,
        )

    record = draw_record((W, H), 955, 245, 212)
    image = Image.alpha_composite(image, record)
    draw = ImageDraw.Draw(image)

    title_font, p1 = load_font("public/fonts/bricolage-grotesque.woff2", 124, "ExtraBold")
    line_font, p2 = load_font("public/fonts/bricolage-grotesque.woff2", 78, "ExtraBold")
    small_font, p3 = load_font("public/fonts/inter-tight.woff2", 27, "Medium")
    try:
        draw.text((68, 132), "Newfound", font=title_font, fill=(248, 245, 238))
        draw.text((70, 288), "Hear them first.", font=line_font, fill=LIGHT_GOLD)
        draw.text((72, 392), "New African music and art", font=small_font, fill=SOFT)
    finally:
        for path in (p1, p2, p3):
            os.unlink(path)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    rgb = image.convert("RGB")
    rgb.save(out_path, "PNG", optimize=True)
    if os.path.getsize(out_path) > 295000:
        rgb.quantize(colors=256, method=Image.Quantize.MAXCOVERAGE, dither=Image.Dither.FLOYDSTEINBERG).save(
            out_path, "PNG", optimize=True
        )
    print(out_path, os.path.getsize(out_path), "bytes")


def make_icon(size, path, maskable=False, rounded=False):
    scale = 4
    big = size * scale
    image = Image.new("RGBA", (big, big), (9, 9, 11, 255) if (maskable or rounded) else (9, 9, 11, 0))
    draw = ImageDraw.Draw(image)
    pad = big * (0.22 if maskable else 0.12)
    outer = big - 2 * pad
    cx = cy = big / 2
    radius = outer / 2
    draw.ellipse([cx - radius, cy - radius, cx + radius, cy + radius], outline=GOLD + (255,), width=int(big * 0.075))
    inner = radius * 0.32
    draw.ellipse([cx - inner, cy - inner, cx + inner, cy + inner], fill=GOLD + (255,))
    hole = radius * 0.12
    draw.ellipse([cx - hole, cy - hole, cx + hole, cy + hole], fill=(9, 9, 11, 255))
    image = image.resize((size, size), Image.Resampling.LANCZOS)
    image.save(path, "PNG", optimize=True)
    print(path, os.path.getsize(path), "bytes")


def main():
    args = sys.argv[1:]
    os.chdir(ROOT)
    if "--icons" in args:
        make_icon(192, "public/icon-192.png")
        make_icon(512, "public/icon-512.png")
        make_icon(512, "public/icon-maskable-512.png", maskable=True)
        make_icon(180, "public/apple-touch-icon.png", rounded=True)
        return
    out = args[0] if args else "public/og/default.png"
    make_og(out)


if __name__ == "__main__":
    main()
