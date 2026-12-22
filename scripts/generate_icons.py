# -*- coding: utf-8 -*-
"""Generate PWA/app icons (indigo calculator mark) with Pillow.

Run from the project root: python scripts/generate_icons.py
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'icons')
APP = os.path.join(ROOT, 'src', 'app')
os.makedirs(OUT, exist_ok=True)
os.makedirs(APP, exist_ok=True)

MASTER = 1024
FONT_BOLD = r'C:\Windows\Fonts\segoeuib.ttf'


def hex_rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def gradient(size, c1, c2):
    img = Image.new('RGB', (size, size), c1)
    px = img.load()
    r1, g1, b1 = hex_rgb(c1)
    r2, g2, b2 = hex_rgb(c2)
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * (size - 1))
            px[x, y] = (int(r1 + (r2 - r1) * t), int(g1 + (g2 - g1) * t), int(b1 + (b2 - b1) * t))
    return img


def rounded_mask(size, radius):
    mask = Image.new('L', (size, size), 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle((0, 0, size - 1, size - 1), radius=radius, fill=255)
    return mask


def draw_glyph(img, scale=1.0):
    """Draw the calculator glyph in 512-space coordinates scaled around the centre."""
    size = img.size[0]
    unit = size / 512.0 * scale
    offset = (size - 512 * unit) / 2.0

    def P(x, y):
        return (offset + x * unit, offset + y * unit)

    def box(x1, y1, x2, y2, radius, **kw):
        d.rounded_rectangle((*P(x1, y1), *P(x2, y2)), radius=radius * unit, **kw)

    # Soft drop shadow behind the calculator body
    shadow = Image.new('RGBA', img.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    x1, y1 = P(138, 118)
    x2, y2 = P(374, 408)
    sd.rounded_rectangle((x1 + 6 * unit, y1 + 12 * unit, x2 + 6 * unit, y2 + 12 * unit), radius=48 * unit, fill=(15, 23, 42, 88))
    shadow = shadow.filter(ImageFilter.GaussianBlur(14 * unit))
    img.alpha_composite(shadow)

    d = ImageDraw.Draw(img)
    # Calculator body
    box(138, 112, 374, 400, 48, fill=(255, 255, 255, 255))
    # Display
    box(168, 142, 344, 214, 22, fill=(238, 242, 255, 255))
    try:
        font = ImageFont.truetype(FONT_BOLD, int(58 * unit))
    except OSError:
        font = ImageFont.load_default()
    cx, cy = P(256, 178)
    d.text((cx, cy), '%', font=font, fill=(67, 56, 202, 255), anchor='mm')

    # Keypad: 2x2 buttons, bottom-right accent with check mark
    keys = [
        (176, 244, 246, 312, (199, 210, 254, 255)),
        (266, 244, 336, 312, (199, 210, 254, 255)),
        (176, 328, 246, 396, (199, 210, 254, 255)),
        (266, 328, 336, 396, (79, 70, 229, 255)),
    ]
    for kx1, ky1, kx2, ky2, color in keys:
        box(kx1, ky1, kx2, ky2, 20, fill=color)

    # Check mark on the accent key
    check = [P(286, 364), P(299, 377), P(322, 348)]
    d.line(check, fill=(255, 255, 255, 255), width=max(2, int(10 * unit)), joint='curve')
    for px, py in (check[0], check[-1]):
        r = 5 * unit
        d.ellipse((px - r, py - r, px + r, py + r), fill=(255, 255, 255, 255))


def make_icon(size, maskable=False):
    grad = gradient(MASTER, '#6366f1', '#3730a3').convert('RGBA')
    if maskable:
        # Full-bleed square for adaptive masks; glyph kept inside the safe zone.
        img = grad
        draw_glyph(img, scale=0.74)
    else:
        img = Image.new('RGBA', (MASTER, MASTER), (0, 0, 0, 0))
        mask = rounded_mask(MASTER, int(MASTER * 0.225))
        img.paste(grad, (0, 0), mask)
        draw_glyph(img, scale=0.92)
    return img.resize((size, size), Image.LANCZOS)


def save(img, path):
    img.save(path, 'PNG', optimize=True)
    print('wrote', os.path.relpath(path, ROOT), img.size)


card = make_icon(MASTER)
card.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, 'icon-512.png'), optimize=True)
card.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, 'icon-192.png'), optimize=True)
card.resize((180, 180), Image.LANCZOS).save(os.path.join(OUT, 'apple-touch-icon.png'), optimize=True)
card.resize((64, 64), Image.LANCZOS).save(os.path.join(APP, 'icon.png'), optimize=True)
card.resize((32, 32), Image.LANCZOS).save(os.path.join(OUT, 'favicon-32.png'), optimize=True)
card.resize((16, 16), Image.LANCZOS).save(os.path.join(OUT, 'favicon-16.png'), optimize=True)
maskable = make_icon(MASTER, maskable=True)
maskable.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, 'icon-maskable-512.png'), optimize=True)
maskable.resize((192, 192), Image.LANCZOS).save(os.path.join(OUT, 'icon-maskable-192.png'), optimize=True)
print('done')
