from PIL import Image, ImageDraw, ImageFont
import os

OUT = os.path.join(os.path.dirname(__file__), "..", "assets")
os.makedirs(OUT, exist_ok=True)

C1 = (124, 58, 237)   # violet-600
C2 = (67, 20, 133)    # deep purple
WHITE = (255, 255, 255)
LIGHT = (233, 213, 255)


def gradient(w, h, c1, c2):
    img = Image.new("RGB", (w, h))
    px = img.load()
    for y in range(h):
        t = y / (h - 1)
        r = int(c1[0] + (c2[0] - c1[0]) * t)
        g = int(c1[1] + (c2[1] - c1[1]) * t)
        b = int(c1[2] + (c2[2] - c1[2]) * t)
        for x in range(w):
            px[x, y] = (r, g, b)
    return img


def draw_icon(d, cx, cy, scale):
    """Draw a white inbox tray with a falling arrow into it."""
    s = scale
    # tray body
    left = cx - 110 * s
    right = cx + 110 * s
    top = cy + 10 * s
    bottom = cy + 110 * s
    d.rounded_rectangle([left, top, right, bottom], radius=26 * s, fill=WHITE)
    # tray opening notch (cover the top middle with background color is complex; instead draw an inner bar)
    d.rounded_rectangle([left + 18 * s, top + 18 * s, right - 18 * s, top + 52 * s], radius=12 * s, fill=(109, 40, 217))
    # arrow shaft
    d.rounded_rectangle([cx - 14 * s, cy - 150 * s, cx + 14 * s, cy - 40 * s], radius=12 * s, fill=WHITE)
    # arrow head
    d.polygon([
        (cx - 52 * s, cy - 50 * s),
        (cx + 52 * s, cy - 50 * s),
        (cx, cy + 2 * s),
    ], fill=WHITE)


# ---- 600x600 thumbnail with rounded corners ----
icon = gradient(600, 600, C1, C2).convert("RGBA")
mask = Image.new("L", (600, 600), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, 599, 599], radius=120, fill=255)
icon.putalpha(mask)

d = ImageDraw.Draw(icon)
draw_icon(d, 300, 300, 1.15)
icon.save(os.path.join(OUT, "icon-600.png"))
print("saved icon-600.png")

# ---- 1280x720 cover ----
cover = gradient(1280, 720, C1, C2)
d = ImageDraw.Draw(cover)

# icon badge on the left
badge = Image.new("RGBA", (320, 320), (0, 0, 0, 0))
bd = ImageDraw.Draw(badge)
bd.rounded_rectangle([0, 0, 319, 319], radius=72, fill=(255, 255, 255, 26))
draw_icon(bd, 160, 160, 0.72)
cover.paste(badge, (100, 200), badge)

try:
    font_big = ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", 104)
    font_sub = ImageFont.truetype(r"C:\Windows\Fonts\segoeui.ttf", 34)
    font_tag = ImageFont.truetype(r"C:\Windows\Fonts\segoeui.ttf", 26)
except Exception:
    font_big = ImageFont.load_default()
    font_sub = ImageFont.load_default()
    font_tag = ImageFont.load_default()

d.text((470, 235), "Clip Inbox", font=font_big, fill=WHITE)
d.text((476, 372), "Capture. Summarize. Clear your inbox.", font=font_sub, fill=LIGHT)
d.text((476, 430), "for Obsidian", font=font_tag, fill=(196, 181, 253))

cover.save(os.path.join(OUT, "cover-1280x720.png"))
print("saved cover-1280x720.png")
