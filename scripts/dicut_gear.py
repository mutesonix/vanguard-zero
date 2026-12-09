"""
VANGUARD ZERO — Auto-Dicut Chroma Green -> Transparent Game PNG Script
Usage:
  python scripts/dicut_gear.py [source_dir]

Looks for `gear_<kind>*.jpg` or `gear_<kind>*.png` in `source_dir`
(defaults to `raw_assets/gear` or the Antigravity artifact dir) and outputs
clean, de-spilled, tightly cropped transparent PNGs to `public/assets/gear/<kind>.png`.
"""
import glob
import os
import sys
from collections import deque
from PIL import Image

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_SRC_DIRS = [
    os.path.join(REPO_ROOT, "raw_assets", "gear"),
    r"C:\Users\User\.gemini\antigravity\brain\e9770673-7b88-4533-b6fa-1994f55eccfb",
]
OUT_DIR = os.path.join(REPO_ROOT, "public", "assets", "gear")
os.makedirs(OUT_DIR, exist_ok=True)

ITEMS = [
    "pistol",
    "rifle",
    "shotgun",
    "railgun",
    "smg",
    "sniper",
    "vibro_blade",
    "breach_axe",
    "exo_plate",
    "stealth_vest",
    "juggernaut_rig",
    "tac_helmet",
    "nvg_visor",
    "drone",
    "medkit",
    "cryo_module",
    "ap_chip",
    "overclock_chip",
    "combat_boots",
    "magnetic_boots",
]


def dicut_chroma_green(src_path: str, dst_path: str, max_size: int = 512) -> None:
    img = Image.open(src_path).convert("RGBA")
    w, h = img.size
    px = img.load()

    # Calibrate against actual corner background color (handles bright #00FF00 & muted green studio screens)
    corners = [px[4, 4], px[w - 5, 4], px[4, h - 5], px[w - 5, h - 5]]
    bg_r = sum(c[0] for c in corners) / 4.0
    bg_g = sum(c[1] for c in corners) / 4.0
    bg_b = sum(c[2] for c in corners) / 4.0

    def color_dist_bg(r: int, g: int, b: int) -> float:
        return ((r - bg_r) ** 2 + (g - bg_g) ** 2 + (b - bg_b) ** 2) ** 0.5

    def is_chroma_bg(r: int, g: int, b: int) -> bool:
        gd = g - max(r, b)
        return (gd > 24 and g > 70) or color_dist_bg(r, g, b) < 58.0

    # 1. Flood-fill from all 4 borders
    visited = [[False] * w for _ in range(h)]
    is_bg = [[False] * w for _ in range(h)]
    q: deque[tuple[int, int]] = deque()

    for x in range(w):
        for y in (0, h - 1):
            r, g, b, _ = px[x, y]
            if is_chroma_bg(r, g, b) and not visited[y][x]:
                visited[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            r, g, b, _ = px[x, y]
            if is_chroma_bg(r, g, b) and not visited[y][x]:
                visited[y][x] = True
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        is_bg[cy][cx] = True
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, _ = px[nx, ny]
                if is_chroma_bg(r, g, b):
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # Punch out enclosed background holes (e.g., trigger guards, carry handles, drone frames)
    for y in range(h):
        for x in range(w):
            if not is_bg[y][x]:
                r, g, b, _ = px[x, y]
                gd = g - max(r, b)
                if color_dist_bg(r, g, b) < 46.0 or (gd > 38 and g > bg_g * 0.52):
                    is_bg[y][x] = True

    for y in range(h):
        for x in range(w):
            if is_bg[y][x]:
                px[x, y] = (0, 0, 0, 0)

    # 2. Smooth 2px fringe anti-aliasing & green spill suppression
    edge1 = set()
    for y in range(h):
        for x in range(w):
            if not is_bg[y][x]:
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < w and 0 <= ny < h and is_bg[ny][nx]:
                        edge1.add((x, y))
                        break

    edge2 = set()
    for x, y in edge1:
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h and not is_bg[ny][nx] and (nx, ny) not in edge1:
                edge2.add((nx, ny))

    for x, y in edge1:
        r, g, b, a = px[x, y]
        gd = g - max(r, b)
        if gd > 8:
            new_g = int(min(g, (r + b) * 0.52))
            alpha_scale = max(0.0, min(1.0, 1.0 - (gd - 6.0) / 34.0))
            px[x, y] = (r, new_g, b, int(a * alpha_scale))
        else:
            px[x, y] = (r, g, b, int(a * 0.85))

    for x, y in edge2:
        r, g, b, a = px[x, y]
        gd = g - max(r, b)
        if gd > 10:
            px[x, y] = (r, int(min(g, (r + b) * 0.56)), b, a)

    # Subtle global despill on metallic highlights reflecting green studio light
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0:
                gd = g - max(r, b)
                if gd > 16:
                    px[x, y] = (r, int(max(r, b) + 5), b, a)

    # 3. Tight auto-crop with clean 6% padding
    bbox = img.getbbox()
    if bbox:
        cropped = img.crop(bbox)
        cw, ch = cropped.size
        pad = max(6, int(max(cw, ch) * 0.06))
        canvas = Image.new("RGBA", (cw + pad * 2, ch + pad * 2), (0, 0, 0, 0))
        canvas.paste(cropped, (pad, pad))
        img = canvas

    if max(img.size) > max_size:
        img.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)

    img.save(dst_path, "PNG", optimize=True)
    print(f"DICUT OK: {os.path.basename(dst_path)} -> {img.size[0]}x{img.size[1]}")


def main() -> None:
    search_dirs = [sys.argv[1]] if len(sys.argv) > 1 else DEFAULT_SRC_DIRS
    for item in ITEMS:
        matches = []
        for d in search_dirs:
            if not os.path.isdir(d):
                continue
            matches.extend(sorted(glob.glob(os.path.join(d, f"gear_{item}*.jpg"))))
            matches.extend(sorted(glob.glob(os.path.join(d, f"gear_{item}*.png"))))
        if not matches:
            print(f"PENDING: gear_{item}")
            continue
        src = matches[-1]
        dst = os.path.join(OUT_DIR, f"{item}.png")
        dicut_chroma_green(src, dst)


if __name__ == "__main__":
    main()
