"""
Generates 5 rich, high-contrast 600x240 animated GIF hero banners for RidexShare
emails using the real 3D Car.png, RidexShare logo, crisp Segoe UI typography,
glassmorphic HUD chips, headlights, moving road dashes, scanner beams, and sparks.

100% native playback in Gmail (Web, Android, iOS), Outlook, and Apple Mail.
"""
import math
import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
CAR_PATH = os.path.join(ROOT, "frontend", "src", "assets", "images", "Car.png")
LOGO_PATH = os.path.join(ROOT, "backend", "assets", "logo-email.png")
OUT_DIR = os.path.join(ROOT, "backend", "assets", "email")
os.makedirs(OUT_DIR, exist_ok=True)

W, H = 600, 240
FRAMES = 28
DURATION_MS = 55  # ~18fps, 1.54s silky seamless loop

# Load crisp Windows system fonts (fallback to default if unavailable)
def load_font(bold=True, size=16):
    candidates = (
        [
            r"C:\Windows\Fonts\segoeuib.ttf",
            r"C:\Windows\Fonts\arialbd.ttf",
            r"C:\Windows\Fonts\calibrib.ttf",
        ]
        if bold
        else [
            r"C:\Windows\Fonts\segoeui.ttf",
            r"C:\Windows\Fonts\arial.ttf",
        ]
    )
    for p in candidates:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()

FONT_TITLE = load_font(True, 22)
FONT_SUB = load_font(False, 12)
FONT_PILL = load_font(True, 11)
FONT_TINY = load_font(True, 10)

# Pre-load & trim transparent padding from Car.png
car_raw = Image.open(CAR_PATH).convert("RGBA")
car_bbox = car_raw.getbbox()
if car_bbox:
    car_raw = car_raw.crop(car_bbox)

def get_car(target_w):
    ratio = target_w / car_raw.width
    return car_raw.resize((target_w, max(1, int(car_raw.height * ratio))), Image.Resampling.LANCZOS)

CAR_LARGE = get_car(235)
CAR_MED = get_car(195)
CAR_SMALL = get_car(132)

# ---------------- Drawing Helpers ----------------
def make_glow(size, color, radius_blur):
    img = Image.new("RGBA", size, (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pad = radius_blur
    d.ellipse([pad, pad, size[0] - pad, size[1] - pad], fill=color)
    return img.filter(ImageFilter.GaussianBlur(radius_blur))

GLOW_EMERALD = make_glow((260, 200), (52, 211, 153, 85), 42)
GLOW_INDIGO = make_glow((260, 200), (129, 140, 248, 75), 44)
GLOW_AMBER = make_glow((260, 200), (251, 191, 36, 85), 42)
GLOW_ROSE = make_glow((220, 180), (244, 63, 94, 78), 38)

def base_canvas(t, primary_glow=GLOW_EMERALD, secondary_glow=GLOW_INDIGO):
    img = Image.new("RGBA", (W, H), (9, 9, 11, 255))
    drift = int(math.sin(t * math.tau) * 18)
    img.alpha_composite(primary_glow, (30 + drift, -40))
    img.alpha_composite(secondary_glow, (W - 290 - drift, H - 150))
    return img

def draw_perspective_grid(img, t, color=(52, 211, 153)):
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    horizon = 136
    # Horizontal scrolling depth lines
    for i in range(8):
        prog = ((i / 8.0) + t) % 1.0
        y = int(horizon + (prog ** 1.75) * (H - horizon))
        alpha = int(min(1.0, prog * 2.2) * (1.0 - max(0, (prog - 0.78) / 0.22)) * 55)
        if alpha > 3:
            d.line([(0, y), (W, y)], fill=(*color, alpha), width=1)
    # Perspective radiating lines
    cx = W // 2
    for k in range(-7, 8):
        x_top = cx + k * 28
        x_bot = cx + k * 110
        d.line([(x_top, horizon), (x_bot, H)], fill=(*color, 26), width=1)
    img.alpha_composite(overlay)

def draw_pill(img, x, y, text, dot_color=None, border_color=(255, 255, 255, 42), text_color=(244, 244, 245, 255), bg=(20, 20, 24, 215)):
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    bbox = d.textbbox((0, 0), text, font=FONT_PILL)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    dot_space = 14 if dot_color else 0
    pw = tw + 22 + dot_space
    ph = th + 13
    d.rounded_rectangle([x, y, x + pw, y + ph], radius=ph // 2, fill=bg, outline=border_color, width=1)
    tx = x + 11
    if dot_color:
        cy = y + ph // 2
        d.ellipse([tx - 2, cy - 5, tx + 8, cy + 5], fill=(*dot_color[:3], 65))
        d.ellipse([tx, cy - 3, tx + 6, cy + 3], fill=dot_color)
        tx += dot_space
    d.text((tx, y + (ph - th) // 2 - 1), text, font=FONT_PILL, fill=text_color)
    img.alpha_composite(overlay)
    return pw, ph

def draw_orbital_ring(img, cx, cy, rx, ry, phase, color, dash=False):
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    pts = []
    steps = 90
    for i in range(steps + 1):
        a = (i / steps) * math.tau
        pts.append((cx + math.cos(a) * rx, cy + math.sin(a) * ry))
    if dash:
        for i in range(0, steps, 4):
            d.line([pts[i], pts[min(i + 2, steps)]], fill=(*color, 110), width=2)
    else:
        d.line(pts, fill=(*color, 95), width=2)
    # Bright orbiting comet dot
    ca = phase
    qx = cx + math.cos(ca) * rx
    qy = cy + math.sin(ca) * ry
    d.ellipse([qx - 7, qy - 7, qx + 7, qy + 7], fill=(*color, 110))
    d.ellipse([qx - 3.5, qy - 3.5, qx + 3.5, qy + 3.5], fill=(255, 255, 255, 255))
    img.alpha_composite(overlay)

def draw_headlight_beam(img, x, y, direction=-1, color=(52, 211, 153)):
    beam = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(beam)
    if direction == -1:
        poly = [(x, y), (x - 135, y - 26), (x - 135, y + 36)]
    else:
        poly = [(x, y), (x + 135, y - 24), (x + 135, y + 34)]
    d.polygon(poly, fill=(*color, 55))
    beam = beam.filter(ImageFilter.GaussianBlur(10))
    img.alpha_composite(beam)

def draw_shield_badge(img, cx, cy, t, primary=(52, 211, 153), mode="check"):
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    bob = math.sin(t * math.tau) * 4
    sy = cy + bob

    # Shield polygon
    pts = [
        (cx, sy - 44),
        (cx + 38, sy - 30),
        (cx + 34, sy + 8),
        (cx, sy + 44),
        (cx - 34, sy + 8),
        (cx - 38, sy - 30),
    ]
    # Outer glow halo
    halo = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    hd = ImageDraw.Draw(halo)
    hd.polygon(pts, fill=(*primary, 130))
    halo = halo.filter(ImageFilter.GaussianBlur(14))
    img.alpha_composite(halo)

    # Shield body
    d.polygon(pts, fill=(16, 22, 20, 245), outline=(*primary, 240))
    # Inner bevel outline
    inner = [
        (cx, sy - 38),
        (cx + 32, sy - 26),
        (cx + 28, sy + 6),
        (cx, sy + 37),
        (cx - 28, sy + 6),
        (cx - 32, sy - 26),
    ]
    d.polygon(inner, outline=(255, 255, 255, 55))

    # Diagonal holographic shimmer sweep clipped inside shield
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).polygon(pts, fill=255)
    sheen = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sheen)
    sx = cx - 90 + ((t * 200) % 200)
    sd.line([(sx, sy - 60), (sx + 38, sy + 60)], fill=(255, 255, 255, 110), width=16)
    sheen = sheen.filter(ImageFilter.GaussianBlur(6))
    overlay.paste(sheen, (0, 0), mask)

    # Icon inside shield
    if mode == "check":
        d.line([(cx - 14, sy + 1), (cx - 4, sy + 12), (cx + 16, sy - 11)], fill=(250, 255, 252, 255), width=5, joint="curve")
    elif mode == "lock":
        d.arc([cx - 12, sy - 20, cx + 12, sy + 2], start=180, end=360, fill=(244, 244, 255, 255), width=4)
        d.rounded_rectangle([cx - 16, sy - 8, cx + 16, sy + 18], radius=5, fill=(240, 244, 255, 245))
        d.ellipse([cx - 4, sy + 1, cx + 4, sy + 9], fill=(16, 18, 28, 255))
    elif mode == "alert":
        d.line([(cx, sy - 16), (cx, sy + 5)], fill=(255, 248, 225, 255), width=5)
        d.ellipse([cx - 3.5, sy + 11, cx + 3.5, sy + 18], fill=(255, 248, 225, 255))

    img.alpha_composite(overlay)

def save_gif(frames, filename):
    out_path = os.path.join(OUT_DIR, filename)
    pal_frames = [f.convert("RGB").quantize(colors=128, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE) for f in frames]
    pal_frames[0].save(
        out_path,
        save_all=True,
        append_images=pal_frames[1:],
        duration=DURATION_MS,
        loop=0,
        optimize=True,
    )
    kb = os.path.getsize(out_path) / 1024
    print(f"OK {filename} ({kb:.1f} KB)")

# =====================================================================
# 1. WELCOME — Live 3D Car Cruising on Glowing Campus Highway
# =====================================================================
def gen_welcome():
    frames = []
    for i in range(FRAMES):
        t = i / FRAMES
        img = base_canvas(t, GLOW_EMERALD, GLOW_INDIGO)
        draw_perspective_grid(img, t, (52, 211, 153))

        # Moving glowing highway lane dashes
        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        for k in range(7):
            dx = int(((k * 105 + t * 210) % (W + 100)) - 50)
            d.rounded_rectangle([dx, 198, dx + 52, 202], radius=2, fill=(52, 211, 153, 145))
        # Speed streaks behind car
        for s in range(5):
            sy = 105 + s * 16
            sx = int(((s * 95 + t * 320) % 240) + 355)
            d.line([(sx, sy), (sx + 48, sy)], fill=(110, 231, 183, 95), width=2)
        img.alpha_composite(ov)

        # Car floating softly with headlight beam & ground shadow
        bob = int(math.sin(t * math.tau) * 3.5)
        cx, cy = 325, 62 + bob
        draw_headlight_beam(img, cx + 18, cy + 78, direction=-1, color=(52, 211, 153))
        shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(shadow).ellipse([cx + 15, 174, cx + CAR_LARGE.width - 15, 198], fill=(0, 0, 0, 170))
        img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(8)))
        img.alpha_composite(CAR_LARGE, (cx, cy))

        # Left editorial text block
        txt = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        td = ImageDraw.Draw(txt)
        td.text((28, 72), "Share Rides.", font=FONT_TITLE, fill=(250, 250, 252, 255))
        td.text((28, 100), "Move Smarter.", font=FONT_TITLE, fill=(52, 211, 153, 255))
        td.text((28, 134), "Verified campus carpooling & on-demand", font=FONT_SUB, fill=(161, 161, 170, 255))
        # Shimmering emerald bar under headline
        bar_x = int(28 + ((t * 160) % 140))
        td.rounded_rectangle([28, 158, 170, 161], radius=2, fill=(39, 39, 42, 255))
        td.rounded_rectangle([bar_x, 158, min(170, bar_x + 42), 161], radius=2, fill=(52, 211, 153, 255))
        img.alpha_composite(txt)

        # Floating glassmorphic HUD pills
        pulse_a = int(170 + 85 * math.sin(t * math.tau))
        draw_pill(img, 28, 24, "LIVE CAMPUS RIDES", dot_color=(52, 211, 153, pulse_a), border_color=(52, 211, 153, 95))
        draw_pill(img, 420, 24, "CAMPUS HUB", dot_color=(129, 140, 248, 255), border_color=(129, 140, 248, 95))
        draw_pill(img, 430, 194, "LIVE ROUTE MATCH", border_color=(255, 255, 255, 50))
        frames.append(img)
    save_gif(frames, "hero-welcome.gif")

# =====================================================================
# 2. VERIFIED DRIVER — 3D Holographic Shield + Verified Car Showcase
# =====================================================================
def gen_verified():
    frames = []
    for i in range(FRAMES):
        t = i / FRAMES
        img = base_canvas(t, GLOW_EMERALD, GLOW_EMERALD)
        draw_perspective_grid(img, t, (52, 211, 153))

        # Left: 3D Holographic Verified Shield + Dual Orbital Rings
        sx, sy = 152, 118
        draw_orbital_ring(img, sx, sy, 84, 28, t * math.tau, (52, 211, 153), dash=False)
        draw_orbital_ring(img, sx, sy, 66, 22, -t * math.tau + 1.1, (110, 231, 183), dash=True)
        draw_shield_badge(img, sx, sy, t, primary=(52, 211, 153), mode="check")

        # Celebration sparks orbiting around shield
        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        for k in range(8):
            a = t * math.tau + k * (math.tau / 8)
            px = sx + math.cos(a) * (76 + (k % 2) * 18)
            py = sy + math.sin(a * 2) * 44
            r = 3 if k % 2 == 0 else 2
            d.ellipse([px - r, py - r, px + r, py + r], fill=(167, 243, 208, 210))
        img.alpha_composite(ov)

        # Right: 3D Car with emerald underglow ready to offer rides
        bob = int(math.sin(t * math.tau + 0.6) * 3)
        cx, cy = 355, 72 + bob
        underglow = make_glow((200, 60), (52, 211, 153, 120), 16)
        img.alpha_composite(underglow, (cx - 2, 148))
        img.alpha_composite(CAR_MED, (cx, cy))

        # Crisp HUD pills
        draw_pill(img, 24, 20, "DRIVER VERIFIED", dot_color=(52, 211, 153, 255), border_color=(52, 211, 153, 120), text_color=(110, 231, 183, 255))
        draw_pill(img, 365, 20, "DL & RC APPROVED", border_color=(52, 211, 153, 85))
        draw_pill(img, 365, 196, "READY TO OFFER RIDES", dot_color=(52, 211, 153, 255), border_color=(255, 255, 255, 50))
        frames.append(img)
    save_gif(frames, "hero-verified.gif")

# =====================================================================
# 3. RE-VERIFY — Animated Glass Document Scanner + Radar Sonar
# =====================================================================
def gen_reverify():
    frames = []
    for i in range(FRAMES):
        t = i / FRAMES
        img = base_canvas(t, GLOW_AMBER, GLOW_ROSE)

        # Left: Pulsing amber sonar radar + Alert shield
        sx, sy = 158, 122
        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        for r in range(3):
            p = (t + r / 3.0) % 1.0
            rad = int(28 + p * 84)
            al = int((1.0 - p) * 130)
            d.ellipse([sx - rad, sy - rad, sx + rad, sy + rad], outline=(251, 191, 36, al), width=2)
        img.alpha_composite(ov)
        draw_shield_badge(img, sx, sy, t, primary=(251, 191, 36), mode="alert")

        # Right: Animated Glass DL / RC Document Card with laser scanline
        doc = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        dd = ImageDraw.Draw(doc)
        dx, dy, dw, dh = 310, 62, 245, 132
        dd.rounded_rectangle([dx, dy, dx + dw, dy + dh], radius=14, fill=(22, 22, 26, 235), outline=(251, 191, 36, 120), width=1)
        # Simulated ID photo + lines
        dd.rounded_rectangle([dx + 16, dy + 22, dx + 68, dy + 82], radius=8, fill=(39, 39, 46, 255), outline=(255, 255, 255, 35))
        dd.rounded_rectangle([dx + 82, dy + 26, dx + 215, dy + 36], radius=4, fill=(244, 244, 245, 90))
        dd.rounded_rectangle([dx + 82, dy + 46, dx + 185, dy + 54], radius=4, fill=(161, 161, 170, 70))
        dd.rounded_rectangle([dx + 82, dy + 64, dx + 160, dy + 72], radius=4, fill=(161, 161, 170, 55))
        dd.text((dx + 16, dy + 98), "DRIVING LICENSE & VEHICLE RC", font=FONT_TINY, fill=(252, 211, 77, 215))

        # Sweeping amber laser scanline
        scan_p = 0.5 - 0.5 * math.cos(t * math.tau)
        scan_y = int(dy + 10 + scan_p * (dh - 20))
        dd.rectangle([dx + 4, scan_y - 10, dx + dw - 4, scan_y + 10], fill=(251, 191, 36, 35))
        dd.line([(dx + 6, scan_y), (dx + dw - 6, scan_y)], fill=(252, 211, 77, 245), width=2)
        img.alpha_composite(doc)

        draw_pill(img, 24, 20, "RE-VERIFICATION REQUIRED", dot_color=(251, 191, 36, 255), border_color=(251, 191, 36, 120), text_color=(252, 211, 77, 255))
        draw_pill(img, 360, 20, "FRESH UPLOAD NEEDED", border_color=(244, 63, 94, 110), text_color=(253, 164, 175, 255))
        frames.append(img)
    save_gif(frames, "hero-reverify.gif")

# =====================================================================
# 4. RIDE COMPLETED — Real 3D Car Driving from Pickup -> Destination!
# =====================================================================
def gen_completed():
    frames = []
    for i in range(FRAMES):
        t = i / FRAMES
        img = base_canvas(t, GLOW_EMERALD, GLOW_ROSE)
        draw_perspective_grid(img, t, (52, 211, 153))

        # Glowing route track from left pickup -> right destination
        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        x1, x2, ry = 68, W - 68, 168
        # Base track
        d.line([(x1, ry), (x2, ry)], fill=(63, 63, 70, 180), width=4)
        # Progress emerald trail behind the car
        car_prog = t  # 0..1 smooth travel
        car_x = int(x1 + car_prog * (x2 - x1 - 40))
        d.line([(x1, ry), (car_x + 20, ry)], fill=(52, 211, 153, 240), width=5)

        # Pulsing Pickup Pin (Emerald)
        p_rad = int(12 + 5 * math.sin(t * math.tau))
        d.ellipse([x1 - p_rad, ry - p_rad, x1 + p_rad, ry + p_rad], fill=(16, 185, 129, 75))
        d.ellipse([x1 - 7, ry - 7, x1 + 7, ry + 7], fill=(16, 185, 129, 255), outline=(255, 255, 255, 255), width=2)

        # Pulsing Drop Pin (Red/Emerald arrival)
        d_rad = int(12 + 5 * math.cos(t * math.tau))
        d.ellipse([x2 - d_rad, ry - d_rad, x2 + d_rad, ry + d_rad], fill=(239, 68, 68, 85))
        d.ellipse([x2 - 7, ry - 7, x2 + 7, ry + 7], fill=(239, 68, 68, 255), outline=(255, 255, 255, 255), width=2)
        img.alpha_composite(ov)

        # Real 3D Car driving along the track (flipped horizontally to face right -> destination!)
        car_right = CAR_SMALL.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        bob = int(math.sin(t * math.tau * 2) * 2)
        draw_headlight_beam(img, car_x + car_right.width - 14, ry - 26 + bob, direction=1, color=(52, 211, 153))
        img.alpha_composite(car_right, (car_x - 24, ry - car_right.height + 10 + bob))

        # Labels & HUD pills
        draw_pill(img, 24, 22, "TRIP COMPLETED", dot_color=(52, 211, 153, 255), border_color=(52, 211, 153, 125), text_color=(110, 231, 183, 255))
        draw_pill(img, 424, 22, "RECEIPT READY", border_color=(255, 255, 255, 55))
        draw_pill(img, 30, 192, "PICKUP", dot_color=(16, 185, 129, 255), border_color=(16, 185, 129, 80))
        draw_pill(img, W - 134, 192, "ARRIVED", dot_color=(239, 68, 68, 255), border_color=(239, 68, 68, 90))
        frames.append(img)
    save_gif(frames, "hero-completed.gif")

# =====================================================================
# 5. OTP SECURITY — 3D Security Vault + Orbital Rings + HUD
# =====================================================================
def gen_otp():
    frames = []
    for i in range(FRAMES):
        t = i / FRAMES
        img = base_canvas(t, GLOW_INDIGO, GLOW_EMERALD)
        draw_perspective_grid(img, t, (129, 140, 248))

        cx, cy = W // 2, 122
        draw_orbital_ring(img, cx, cy, 138, 42, t * math.tau, (129, 140, 248), dash=False)
        draw_orbital_ring(img, cx, cy, 104, 32, -t * math.tau + 1.5, (52, 211, 153), dash=True)
        draw_shield_badge(img, cx, cy, t, primary=(129, 140, 248), mode="lock")

        draw_pill(img, 24, 20, "SECURITY VERIFICATION", dot_color=(129, 140, 248, 255), border_color=(129, 140, 248, 120), text_color=(165, 180, 252, 255))
        draw_pill(img, 412, 20, "ENCRYPTED OTP", dot_color=(52, 211, 153, 255), border_color=(52, 211, 153, 95))
        frames.append(img)
    save_gif(frames, "hero-otp.gif")

if __name__ == "__main__":
    gen_welcome()
    gen_verified()
    gen_reverify()
    gen_completed()
    gen_otp()
    print("ALL 5 RICH ANIMATED EMAIL BANNERS GENERATED!")
