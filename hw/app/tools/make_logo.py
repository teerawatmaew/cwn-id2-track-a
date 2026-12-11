#!/usr/bin/env python3
"""Draw the RoadCount navigation logo using simple Pillow geometry."""

from pathlib import Path
import math

from PIL import Image, ImageDraw

SIZE = 512
SCALE = 3
image = Image.new("RGB", (SIZE * SCALE, SIZE * SCALE), "#f6f8f4")
draw = ImageDraw.Draw(image)


def xy(points):
    return [(int(x * SCALE), int(y * SCALE)) for x, y in points]


# Soft circular badge keeps the mark legible at navigation-bar sizes.
draw.ellipse((32 * SCALE, 32 * SCALE, 480 * SCALE, 480 * SCALE), fill="#e8eee5")

# Winding top-down road with shoulders and a broken center line.
road = [(93, 365), (161, 317), (208, 276), (228, 235), (225, 194),
        (248, 151), (300, 124), (366, 105), (411, 82)]
draw.line(xy(road), fill="#d5ddd4", width=134 * SCALE, joint="curve")
draw.line(xy(road), fill="#56635d", width=112 * SCALE, joint="curve")
draw.line(xy(road), fill="#f2f3e9", width=5 * SCALE, joint="curve")
for cx, cy, angle in [(132, 338, -35), (177, 302, -40), (212, 266, -65),
                      (225, 222, -90), (235, 177, 55), (270, 139, 68),
                      (322, 120, 75), (374, 101, 67)]:
    radians = math.radians(angle)
    dx, dy = math.cos(radians) * 10, math.sin(radians) * 10
    draw.line(xy([(cx - dx, cy - dy), (cx + dx, cy + dy)]), fill="#f2f3e9",
              width=4 * SCALE)


def vehicle(cx, cy, w, h, color, angle=0, windows="#e9f0eb"):
    """Draw a compact vehicle from rounded rectangles, rotated as a unit."""
    layer = Image.new("RGBA", (int((w + 22) * SCALE), int((h + 22) * SCALE)), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    ox = oy = 11 * SCALE
    d.rounded_rectangle((ox, oy, ox + w * SCALE, oy + h * SCALE),
                        radius=max(5, min(w, h) // 3) * SCALE, fill=color,
                        outline="#36443d", width=2 * SCALE)
    inset = max(4, w // 6)
    d.rounded_rectangle((ox + inset * SCALE, oy + h * SCALE // 4,
                         ox + (w - inset) * SCALE, oy + h * SCALE * 3 // 4),
                        radius=3 * SCALE, fill=windows)
    layer = layer.rotate(angle, resample=Image.Resampling.BICUBIC, expand=True)
    image.paste(layer, (int(cx * SCALE - layer.width / 2),
                        int(cy * SCALE - layer.height / 2)), layer)


# Car, bus, truck and car, shown from above.
vehicle(137, 337, 25, 43, "#83b77a", -52)
vehicle(219, 227, 28, 48, "#91bd82", 0)
vehicle(290, 132, 37, 60, "#a9b7ad", 68)
vehicle(373, 102, 25, 42, "#78a66d", 68)

# Counter badge.
draw.ellipse((332 * SCALE, 329 * SCALE, 472 * SCALE, 469 * SCALE),
             fill="#f6f8f4", outline="#d0d9cf", width=4 * SCALE)
draw.ellipse((346 * SCALE, 343 * SCALE, 458 * SCALE, 455 * SCALE), fill="#5e8663")
draw.text((402 * SCALE, 399 * SCALE), "24", anchor="mm", fill="#ffffff")
draw.ellipse((426 * SCALE, 352 * SCALE, 438 * SCALE, 364 * SCALE), fill="#c8dfb9")

image = image.resize((SIZE, SIZE), Image.Resampling.LANCZOS)
out = Path(__file__).resolve().parents[1] / "web" / "public" / "logo.png"
out.parent.mkdir(parents=True, exist_ok=True)
image.save(out, format="PNG", optimize=True)
print(out)
