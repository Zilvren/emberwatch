"""Extract clean RGBA hand-painted sprites for the Parchment Onion Map from generated master sheets."""
from collections import deque
from pathlib import Path
import math
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets/resources/art/onion-map"
OUT.mkdir(parents=True, exist_ok=True)


def flood_white_bg(rgb: np.ndarray, threshold: float = 38.0, clear_inner_white: bool = False) -> np.ndarray:
    """Return boolean mask of pure-white background connected to edges (and optional inner white holes)."""
    h, w, _ = rgb.shape
    diff = 255.0 - rgb.astype(np.float32)
    dist = np.sqrt(np.sum(diff * diff, axis=-1))
    sat = rgb.max(axis=-1).astype(np.float32) - rgb.min(axis=-1).astype(np.float32)
    candidate = (dist < threshold) & (sat < 22.0)

    bg = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        if candidate[0, x]:
            bg[0, x] = True
            q.append((0, x))
        if candidate[h - 1, x]:
            bg[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if candidate[y, 0] and not bg[y, 0]:
            bg[y, 0] = True
            q.append((y, 0))
        if candidate[y, w - 1] and not bg[y, w - 1]:
            bg[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx] and candidate[ny, nx]:
                bg[ny, nx] = True
                q.append((ny, nx))

    if clear_inner_white:
        inner = (dist < 28.0) & (sat < 14.0)
        bg |= inner

    return bg


def extract_white_cutout(
    img: Image.Image,
    out_size: int = 256,
    clear_inner_white: bool = False,
    padding_ratio: float = 0.06,
) -> Image.Image:
    """Cleanly remove solid white background with anti-aliased decontaminated edges."""
    rgb = np.asarray(img.convert("RGB"), dtype=np.uint8)
    bg = flood_white_bg(rgb, threshold=42.0, clear_inner_white=clear_inner_white)

    # Soften boundary by 1.2px and blend semi-transparent white fringe cleanly.
    hard_fg = (~bg).astype(np.float32)
    soft_alpha = np.asarray(
        Image.fromarray((hard_fg * 255).astype(np.uint8), mode="L").filter(
            ImageFilter.GaussianBlur(radius=1.1)
        ),
        dtype=np.float32,
    ) / 255.0

    # Pull pure-white boundary pixels to alpha based on distance from white.
    diff = 255.0 - rgb.astype(np.float32)
    dist = np.sqrt(np.sum(diff * diff, axis=-1)) / 441.6729
    edge_zone = (soft_alpha > 0.02) & (soft_alpha < 0.98)
    alpha = hard_fg.copy()
    alpha[edge_zone] = np.clip(np.minimum(soft_alpha[edge_zone], dist[edge_zone] * 4.2), 0.0, 1.0)
    alpha[bg] = 0.0

    # Color-decontaminate edge pixels against #FFFFFF to prevent white halos on dark surfaces.
    rgb_f = rgb.astype(np.float32)
    a_safe = np.maximum(alpha[..., None], 0.12)
    decontam = np.where(
        edge_zone[..., None],
        np.clip((rgb_f - (1.0 - alpha[..., None]) * 255.0) / a_safe, 0.0, 255.0),
        rgb_f,
    )

    rgba = np.concatenate([decontam, (alpha * 255.0)[..., None]], axis=-1).astype(np.uint8)
    ys, xs = np.where(alpha > 0.08)
    if len(xs) == 0:
        return Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    crop = Image.fromarray(rgba[y0:y1, x0:x1], mode="RGBA")

    # Fit centered inside square canvas with slight padding.
    cw, ch = crop.size
    side = max(cw, ch)
    pad = max(2, int(side * padding_ratio))
    square = Image.new("RGBA", (side + pad * 2, side + pad * 2), (0, 0, 0, 0))
    square.paste(crop, (pad + (side - cw) // 2, pad + (side - ch) // 2))
    return square.resize((out_size, out_size), resample=Image.Resampling.LANCZOS)


def extract_watercolor_on_white(
    img: Image.Image,
    out_size: int = 512,
    strength: float = 0.72,
    gamma: float = 0.95,
) -> Image.Image:
    """Convert dark ink-wash smoke or charred scorch cracks painted on #FFFFFF into seamless RGBA."""
    rgb = np.asarray(img.convert("RGB"), dtype=np.float32)
    h, w, _ = rgb.shape

    # Beer-Lambert white-matting extraction: darkness & chroma distance from white drive alpha.
    min_ch = rgb.min(axis=-1) / 255.0
    darkness = 1.0 - min_ch
    dist = np.sqrt(np.sum((255.0 - rgb) ** 2, axis=-1)) / 441.6729
    signal = np.maximum(darkness * 0.92, dist * 1.15)
    alpha = np.clip((signal - 0.032) / strength, 0.0, 1.0) ** gamma

    # Soft edge feathering around quadrant borders so zero crop line can ever appear.
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    margin = min(h, w) * 0.075
    fade_x = np.clip(np.minimum(xx, w - 1 - xx) / margin, 0.0, 1.0)
    fade_y = np.clip(np.minimum(yy, h - 1 - yy) / margin, 0.0, 1.0)
    alpha *= fade_x * fade_y

    # Unpremultiply pigment against pure white background.
    a_safe = np.maximum(alpha[..., None], 0.08)
    pigment = np.clip((rgb - (1.0 - alpha[..., None]) * 255.0) / a_safe, 0.0, 255.0)
    pigment = np.where(alpha[..., None] < 0.01, 0.0, pigment)

    rgba = np.concatenate([pigment, np.clip(alpha * 255.0, 0, 255)[..., None]], axis=-1).astype(np.uint8)
    return Image.fromarray(rgba, mode="RGBA").resize((out_size, out_size), resample=Image.Resampling.LANCZOS)


def extract_luminous_on_black(img: Image.Image, out_size: int = 256) -> Image.Image:
    """Extract glowing cyan crystal + ethereal aura from pure #000000 black with solid faceted body."""
    rgb = np.asarray(img.convert("RGB"), dtype=np.float32)
    h, w, _ = rgb.shape
    peak = rgb.max(axis=-1) / 255.0
    lum = (0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]) / 255.0

    # Soft radial aura alpha from peak brightness, while solid crystal body stays 100% opaque.
    aura_alpha = np.clip((peak - 0.035) / 0.42, 0.0, 1.0) ** 0.85
    # Identify solid crystal facets (high brightness/cyan chroma) and keep fully opaque.
    solid = np.clip((peak - 0.24) / 0.18, 0.0, 1.0)
    alpha = np.maximum(aura_alpha, solid)

    # Radial safety taper near outer edges so no black square edge can appear.
    yy, xx = np.mgrid[-1:1:h * 1j, -1:1:w * 1j]
    rr = np.sqrt(xx * xx + yy * yy)
    alpha *= np.clip((0.96 - rr) / 0.18, 0.0, 1.0)

    # Unpremultiply glow against black while preserving deep teal shadows inside solid crystal.
    a_safe = np.maximum(alpha[..., None], 0.16)
    unpremul = np.clip(rgb / a_safe, 0.0, 255.0)
    out_rgb = solid[..., None] * rgb + (1.0 - solid[..., None]) * unpremul

    rgba = np.concatenate([out_rgb, np.clip(alpha * 255.0, 0, 255)[..., None]], axis=-1).astype(np.uint8)
    # Tight crop around visible glow.
    ys, xs = np.where(alpha > 0.03)
    if len(xs) > 0:
        x0, x1 = int(xs.min()), int(xs.max()) + 1
        y0, y1 = int(ys.min()), int(ys.max()) + 1
        crop = Image.fromarray(rgba[y0:y1, x0:x1], mode="RGBA")
        cw, ch = crop.size
        side = max(cw, ch)
        pad = max(4, int(side * 0.04))
        sq = Image.new("RGBA", (side + pad * 2, side + pad * 2), (0, 0, 0, 0))
        sq.paste(crop, (pad + (side - cw) // 2, pad + (side - ch) // 2))
        return sq.resize((out_size, out_size), resample=Image.Resampling.LANCZOS)
    return Image.fromarray(rgba, mode="RGBA").resize((out_size, out_size), resample=Image.Resampling.LANCZOS)


def make_eroded_monster_variant(
    monster_img: Image.Image, eroded_img: Image.Image
) -> Image.Image:
    """Composite the fierce horned beast skull onto the charred cracked stone medallion."""
    base = np.asarray(eroded_img.convert("RGBA"), dtype=np.float32)
    mon = np.asarray(monster_img.convert("RGBA"), dtype=np.float32)
    h, w, _ = mon.shape

    # Extract dark inked horned beast skull from the inner disc of medallion-monster.
    yy, xx = np.mgrid[-1:1:h * 1j, -1:1:w * 1j]
    rr = np.sqrt(xx * xx + yy * yy)
    lum = (0.299 * mon[..., 0] + 0.587 * mon[..., 1] + 0.114 * mon[..., 2]) / 255.0
    # Dark ink pixels inside inner disc (r < 0.68) belong strictly to the beast skull.
    skull_mask = np.clip((0.46 - lum) / 0.24, 0.0, 1.0) * (rr < 0.68).astype(np.float32)
    skull_mask *= mon[..., 3] / 255.0

    # Create a subtle dark-crimson glowing rim around the skull so it pops crisply on dark stone.
    rim = np.asarray(
        Image.fromarray((skull_mask * 255).astype(np.uint8), mode="L").filter(
            ImageFilter.GaussianBlur(radius=4.0)
        ),
        dtype=np.float32,
    ) / 255.0
    rim_only = np.clip(rim * 1.45 - skull_mask, 0.0, 1.0)

    out = base.copy()
    # Slightly darken center behind skull for contrast.
    center_shade = np.clip(1.0 - (rr / 0.72) ** 2, 0.0, 1.0) * 0.26
    out[..., :3] *= (1.0 - center_shade[..., None])

    # Add warm crimson ember halo behind skull.
    out[..., 0] = np.clip(out[..., 0] * (1.0 - rim_only * 0.7) + 205.0 * rim_only * 0.75, 0, 255)
    out[..., 1] = np.clip(out[..., 1] * (1.0 - rim_only * 0.7) + 42.0 * rim_only * 0.55, 0, 255)
    out[..., 2] = np.clip(out[..., 2] * (1.0 - rim_only * 0.7) + 46.0 * rim_only * 0.55, 0, 255)

    # Stamp deep obsidian-crimson beast skull crisp on top.
    out[..., 0] = out[..., 0] * (1.0 - skull_mask) + 28.0 * skull_mask
    out[..., 1] = out[..., 1] * (1.0 - skull_mask) + 14.0 * skull_mask
    out[..., 2] = out[..., 2] * (1.0 - skull_mask) + 18.0 * skull_mask
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), mode="RGBA")


def make_start_compass_medallion(unknown_img: Image.Image) -> Image.Image:
    """Create a dedicated antique parchment medallion with a sculpted 4-point compass rose for the start node."""
    base = unknown_img.convert("RGBA")
    arr = np.asarray(base, dtype=np.float32)
    h, w, _ = arr.shape
    cx, cy = w / 2.0, h / 2.0
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    rr = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / (w * 0.5)

    # Sample warm parchment color from clean inner ring (r in 0.58..0.67) and repaint center disc over '?'.
    ring = (rr >= 0.58) & (rr <= 0.67)
    parch_rgb = np.median(arr[ring, :3], axis=0)
    disc = np.clip((0.64 - rr) / 0.06, 0.0, 1.0)
    # Subtle radial parchment shading inside the disc.
    shade = 1.04 - 0.10 * np.clip(rr / 0.64, 0.0, 1.0) ** 2
    fill_rgb = np.clip(parch_rgb[None, None, :] * shade[..., None], 0, 255)
    arr[..., :3] = arr[..., :3] * (1.0 - disc[..., None]) + fill_rgb * disc[..., None]

    img = Image.fromarray(arr.astype(np.uint8), mode="RGBA")
    # Paint an engraved 4-point bronze cartographer's compass star at 2x supersampling for crisp anti-aliasing.
    ss = 2
    layer = Image.new("RGBA", (w * ss, h * ss), (0, 0, 0, 0))
    dr = ImageDraw.Draw(layer)
    scx, scy = cx * ss, cy * ss
    outer_r = w * ss * 0.255
    minor_r = w * ss * 0.145
    waist_r = w * ss * 0.062

    # Subtle ring track
    ring_r = w * ss * 0.19
    dr.ellipse(
        [scx - ring_r, scy - ring_r, scx + ring_r, scy + ring_r],
        outline=(118, 86, 48, 180),
        width=4,
    )
    # 4 minor diagonal points
    for k in range(4):
        a = (k * math.pi / 2.0) + math.pi / 4.0
        tip = (scx + math.cos(a) * minor_r, scy + math.sin(a) * minor_r)
        left = (scx + math.cos(a - 0.35) * waist_r, scy + math.sin(a - 0.35) * waist_r)
        right = (scx + math.cos(a + 0.35) * waist_r, scy + math.sin(a + 0.35) * waist_r)
        dr.polygon([tip, left, (scx, scy)], fill=(154, 114, 62, 240), outline=(74, 50, 26, 235))
        dr.polygon([tip, right, (scx, scy)], fill=(104, 72, 38, 240), outline=(74, 50, 26, 235))
    # 4 cardinal major points (split light/shadow bronze facets)
    for k in range(4):
        a = k * math.pi / 2.0
        tip = (scx + math.cos(a) * outer_r, scy + math.sin(a) * outer_r)
        left = (scx + math.cos(a - 0.34) * waist_r, scy + math.sin(a - 0.34) * waist_r)
        right = (scx + math.cos(a + 0.34) * waist_r, scy + math.sin(a + 0.34) * waist_r)
        dr.polygon([tip, left, (scx, scy)], fill=(198, 152, 84, 255), outline=(64, 42, 22, 250))
        dr.polygon([tip, right, (scx, scy)], fill=(116, 80, 42, 255), outline=(64, 42, 22, 250))
    # Center bronze rivet
    cr = w * ss * 0.036
    dr.ellipse([scx - cr, scy - cr, scx + cr, scy + cr], fill=(230, 186, 108, 255), outline=(64, 42, 22, 255), width=3)

    overlay = layer.resize((w, h), resample=Image.Resampling.LANCZOS)
    return Image.alpha_composite(img, overlay)


def make_mote_glow(path: Path, size: int = 64) -> None:
    """Delicate warm ember starlight mote floating inside fogged sectors."""
    y, x = np.mgrid[-1:1:size * 1j, -1:1:size * 1j]
    r = np.sqrt(x * x + y * y)
    outer = np.clip(1.0 - r / 0.92, 0.0, 1.0) ** 3.2
    core = np.clip(1.0 - r / 0.30, 0.0, 1.0) ** 1.6
    alpha = np.clip(outer * 140 + core * 255, 0, 255).astype(np.uint8)
    arr = np.zeros((size, size, 4), dtype=np.uint8)
    arr[..., 0] = np.clip(242 + core * 13, 0, 255).astype(np.uint8)
    arr[..., 1] = np.clip(206 + core * 44, 0, 255).astype(np.uint8)
    arr[..., 2] = np.clip(134 + core * 105, 0, 255).astype(np.uint8)
    arr[..., 3] = alpha
    Image.fromarray(arr, mode="RGBA").save(path)


def fit_scroll_bg(src_path: Path, dst_path: Path, target_w: int = 1440, target_h: int = 900) -> None:
    """Fit full-bleed painted scroll background cleanly to 1440x900 via center-cover crop (ZERO mirror seams)."""
    img = Image.open(src_path).convert("RGB")
    sw, sh = img.size
    scale = max(target_w / sw, target_h / sh)
    nw = int(round(sw * scale))
    nh = int(round(sh * scale))
    resized = img.resize((nw, nh), resample=Image.Resampling.LANCZOS)
    x0 = (nw - target_w) // 2
    y0 = (nh - target_h) // 2
    cropped = resized.crop((x0, y0, x0 + target_w, y0 + target_h))
    cropped.save(dst_path)


def unpremultiply_white_watercolor(
    img: Image.Image, alpha_boost: float = 1.18, white_cut: float = 0.032
) -> Image.Image:
    """Continuous watercolor white-to-alpha matting preserving organic brushwork and blooms with zero white halo."""
    rgb = np.asarray(img.convert("RGB"), dtype=np.float32)
    min_ch = rgb.min(axis=-1) / 255.0
    d = 1.0 - min_ch
    alpha = np.where(
        d <= white_cut,
        0.0,
        np.clip(((d - white_cut) / (1.0 - white_cut)) * alpha_boost, 0.0, 1.0),
    )
    a_safe = np.maximum(alpha[..., None], 0.04)
    pigment = np.clip((rgb - (1.0 - alpha[..., None]) * 255.0) / a_safe, 0.0, 255.0)
    pigment = np.where(alpha[..., None] <= 0.001, 0.0, pigment)
    rgba = np.concatenate([pigment, np.clip(alpha * 255.0, 0, 255)[..., None]], axis=-1).astype(
        np.uint8
    )
    return Image.fromarray(rgba, mode="RGBA")


def extract_hybrid_watercolor_interior(
    img: Image.Image, bg_thresh: int = 240, boost: float = 1.20
) -> Image.Image:
    """Flood-fill exterior white with smooth watercolor fringe while keeping enclosed cream highlights 100% opaque."""
    rgb = np.asarray(img.convert("RGB"), dtype=np.uint8)
    bg = flood_white_bg(rgb, threshold=float(255 - bg_thresh) * 1.75, clear_inner_white=False)
    rgb_f = rgb.astype(np.float32)
    d = 1.0 - rgb_f.min(axis=-1) / 255.0
    ext_alpha = np.where(
        d <= 0.025, 0.0, np.clip(((d - 0.025) / 0.975) * boost, 0.0, 1.0)
    )
    alpha = np.where(bg, ext_alpha, 1.0)
    a_safe = np.maximum(alpha[..., None], 0.04)
    ext_pigment = np.clip((rgb_f - (1.0 - alpha[..., None]) * 255.0) / a_safe, 0.0, 255.0)
    pigment = np.where(bg[..., None], ext_pigment, rgb_f)
    pigment = np.where(alpha[..., None] <= 0.001, 0.0, pigment)
    rgba = np.concatenate([pigment, np.clip(alpha * 255.0, 0, 255)[..., None]], axis=-1).astype(
        np.uint8
    )
    return Image.fromarray(rgba, mode="RGBA")


def fit_square_rgba(img: Image.Image, out_size: int = 256, pad_frac: float = 0.05) -> Image.Image:
    """Trim transparent borders cleanly and fit centered in a square RGBA sprite."""
    alpha = img.split()[3]
    bbox = alpha.point(lambda v: 255 if v > 14 else 0).getbbox()
    cropped = img.crop(bbox) if bbox else img
    cw, ch = cropped.size
    side = max(4, int(round(max(cw, ch) * (1.0 + pad_frac * 2.0))))
    sq = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    sq.alpha_composite(cropped, ((side - cw) // 2, (side - ch) // 2))
    return sq.resize((out_size, out_size), resample=Image.Resampling.LANCZOS)


def make_handpainted_start_marker(out_size: int = 256) -> Image.Image:
    """Delicate hand-inked warm-umber compass ring & center dot marking the cleared starting point."""
    ss = 2
    sz = out_size * ss
    img = Image.new("RGBA", (sz, sz), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img, "RGBA")
    cx = cy = sz / 2.0
    ink = (96, 72, 48, 210)
    # Soft organic hand-drawn outer ring + 4 tiny cardinal ticks + center dot
    segs = 48
    pts = []
    for i in range(segs + 2):
        a = (i / segs) * math.tau
        wob = 1.0 + 0.03 * math.sin(a * 3.0) + 0.02 * math.cos(a * 5.0)
        r = sz * 0.30 * wob
        pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        dx, dy = b[0] - a[0], b[1] - a[1]
        length = math.hypot(dx, dy) + 1e-4
        w_half = sz * 0.018
        nx, ny = -dy / length * w_half, dx / length * w_half
        dr.polygon(
            [(a[0] + nx, a[1] + ny), (b[0] + nx, b[1] + ny), (b[0] - nx, b[1] - ny), (a[0] - nx, a[1] - ny)],
            fill=ink,
        )
    r_dot = sz * 0.095
    dr.ellipse([cx - r_dot, cy - r_dot, cx + r_dot, cy + r_dot], fill=(96, 72, 48, 220))
    for k in range(4):
        ang = k * math.pi / 2.0
        p1 = (cx + math.cos(ang) * sz * 0.34, cy + math.sin(ang) * sz * 0.34)
        p2 = (cx + math.cos(ang) * sz * 0.42, cy + math.sin(ang) * sz * 0.42)
        dr.line([p1, p2], fill=ink, width=max(4, int(sz * 0.024)))
    return img.resize((out_size, out_size), resample=Image.Resampling.LANCZOS)


def lighten_fog_sprite(img: Image.Image) -> Image.Image:
    """Lift dark soot watercolor smoke into airy misty warm-slate clouds."""
    arr = np.asarray(img.convert("RGBA"), dtype=np.float32)
    mask = arr[..., 3] > 0
    arr[..., 0] = np.where(mask, np.clip(arr[..., 0] * 0.68 + 82.0, 0, 245), 0)
    arr[..., 1] = np.where(mask, np.clip(arr[..., 1] * 0.68 + 84.0, 0, 245), 0)
    arr[..., 2] = np.where(mask, np.clip(arr[..., 2] * 0.68 + 86.0, 0, 245), 0)
    arr[..., 3] = np.clip(arr[..., 3] * 0.90, 0, 255)
    return Image.fromarray(arr.astype(np.uint8), mode="RGBA")


def process_all(artifact_dir: Path) -> None:
    def latest(pattern: str) -> Path:
        matches = sorted(artifact_dir.glob(pattern), key=lambda p: p.stat().st_mtime, reverse=True)
        if not matches:
            raise FileNotFoundError(f"Missing generated art matching {pattern} in {artifact_dir}")
        return matches[0]

    # 1. Scroll background (full-bleed 1440x900, zero mirror padding).
    scroll_src = latest("blank_scroll_v2_3x2*.jpg")
    fit_scroll_bg(scroll_src, OUT / "scroll-bg.png", 1440, 900)
    print("Wrote scroll-bg.png from", scroll_src.name)

    # 2. Frameless Hand-Painted Watercolor 3x3 Icon Sheet (matches `折光回廊` concept art).
    hp_matches = sorted(
        artifact_dir.glob("dungeon_map_icons_3x3_sheet_v2*.jpg"),
        key=lambda p: p.stat().st_mtime,
        reverse=True,
    )
    if hp_matches:
        sheet = Image.open(hp_matches[0]).convert("RGB")
        sw, sh = sheet.size
        cw, ch = sw // 3, sh // 3
        cell_specs = [
            (0, 0, "medallion-monster.png", "watercolor", 1.15, 0.032, 0.06),
            (0, 1, "medallion-elite.png", "watercolor", 1.18, 0.032, 0.05),
            (0, 2, "medallion-chest.png", "hybrid", 1.20, 0.025, 0.06),
            (1, 0, "medallion-campfire.png", "watercolor", 1.15, 0.032, 0.06),
            (1, 1, "medallion-unknown.png", "watercolor", 1.15, 0.032, 0.08),
            (1, 2, "medallion-gate.png", "watercolor", 1.15, 0.032, 0.08),
            (2, 0, "medallion-boss.png", "watercolor", 1.22, 0.032, 0.04),
            (2, 1, "medallion-hero.png", "watercolor", 1.26, 0.032, 0.04),
            (2, 2, "rift-crystal.png", "watercolor", 1.32, 0.022, 0.03),
        ]
        for r, c, filename, mode, boost, wcut, pad_f in cell_specs:
            cell = sheet.crop((c * cw + 6, r * ch + 6, (c + 1) * cw - 6, (r + 1) * ch - 6))
            raw = (
                extract_hybrid_watercolor_interior(cell, bg_thresh=240, boost=boost)
                if mode == "hybrid"
                else unpremultiply_white_watercolor(cell, alpha_boost=boost, white_cut=wcut)
            )
            fit_square_rgba(raw, out_size=256, pad_frac=pad_f).save(OUT / filename)
            print("Wrote frameless hand-painted", filename, "from", hp_matches[0].name)

        make_handpainted_start_marker(256).save(OUT / "medallion-start.png")
        print("Wrote medallion-start.png (hand-inked compass marker)")
    else:
        raise FileNotFoundError("Missing dungeon_map_icons_3x3_sheet_v2*.jpg")

    # 3. 2x2 Airy Misty Fog Clouds (lightened warm-slate watercolor mist).
    fx_src = latest("fog_and_scorch_sheet*.jpg")
    fx = Image.open(fx_src).convert("RGB")
    fw, fh = fx.size
    hw, hh = fw // 2, fh // 2
    lighten_fog_sprite(
        extract_watercolor_on_white(fx.crop((0, 0, hw, hh)), out_size=512, strength=0.68, gamma=0.92)
    ).save(OUT / "fog-cloud.png")
    lighten_fog_sprite(
        extract_watercolor_on_white(fx.crop((hw, 0, fw, hh)), out_size=512, strength=0.66, gamma=0.92)
    ).save(OUT / "fog-wisp.png")
    print("Wrote lightened fog-cloud.png, fog-wisp.png from", fx_src.name)

    # 4. Subtle warm ember mote.
    make_mote_glow(OUT / "mote-glow.png")
    print("Wrote mote-glow.png")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit("Usage: python tools/author-onion-map-assets.py <artifact_dir>")
    process_all(Path(sys.argv[1]))
