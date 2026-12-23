#!/usr/bin/env python3
"""Offline baker for The end four-suit card painting atlases.

Reads lossless individual HD card paintings listed in approved.json from:
    art-source/ashen-labyrinth/suit-paintings/<card-name>.png

Preserves any untouched legacy tiles from:
    art-source/ashen-labyrinth/suit-paintings/_legacy-sheets/<sheet>.png
    (automatically snapshotted once on first run so re-baking is 100% idempotent)

Bakes high-resolution runtime sheets into:
    assets/resources/art/suit-paintings/<sheet>.png
    and updates <sheet>.png.meta in-place (preserving all UUIDs and linear mipmaps).

Grid & dimension rules (strictly matching SuitArt.ts and tests/shoulder-suit-art.test.cjs):
    - foundation (2x2): 2048 x 2048 POT (step = 1024, active 1014 x 1014 + 5px clamped gutter)
    - 3x3 sheets:       2046 x 2046     (step =  682, active  672 x  672 + 5px clamped gutter)
"""

from __future__ import annotations

import hashlib
import json
import shutil
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCE_DIR = ROOT / "art-source" / "ashen-labyrinth" / "suit-paintings"
LEGACY_DIR = SOURCE_DIR / "_legacy-sheets"
RUNTIME_DIR = ROOT / "assets" / "resources" / "art" / "suit-paintings"

SHEETS = [
    "foundation",
    "edge",
    "reckoning",
    "bastion",
    "oath",
    "movement",
    "clockwork",
    "alchemy",
    "fortune",
]
GUTTER = 5


def sheet_codes(sheet_index: int) -> tuple[int, list[str]]:
    if sheet_index == 0:
        return 2, ["B1", "B2", "B3", "B4"]
    codes = []
    for i in range(9):
        n = (sheet_index - 1) * 9 + i + 1
        codes.append(f"{n:02d}")
    return 3, codes


def pad_tile_clamped(tile: Image.Image, step: int, gutter: int) -> Image.Image:
    """Resize tile to (step - 2*gutter) square with Lanczos, then fill the outer gutter by edge clamping."""
    inner = step - 2 * gutter
    core = tile.convert("RGB").resize((inner, inner), Image.Resampling.LANCZOS)
    cell = Image.new("RGB", (step, step))
    cell.paste(core, (gutter, gutter))

    # Clamp left & right edges into vertical gutters
    left_strip = core.crop((0, 0, 1, inner)).resize((gutter, inner), Image.Resampling.NEAREST)
    right_strip = core.crop((inner - 1, 0, inner, inner)).resize((gutter, inner), Image.Resampling.NEAREST)
    cell.paste(left_strip, (0, gutter))
    cell.paste(right_strip, (gutter + inner, gutter))

    # Clamp full top & bottom rows (including corners) into horizontal gutters
    top_strip = cell.crop((0, gutter, step, gutter + 1)).resize((step, gutter), Image.Resampling.NEAREST)
    bot_strip = cell.crop((0, gutter + inner - 1, step, gutter + inner)).resize((step, gutter), Image.Resampling.NEAREST)
    cell.paste(top_strip, (0, 0))
    cell.paste(bot_strip, (0, gutter + inner))
    return cell


def update_meta_inplace(meta_path: Path, size: int) -> None:
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    tex = meta["subMetas"]["6c48a"]["userData"]
    tex["minfilter"] = "linear"
    tex["magfilter"] = "linear"
    tex["mipfilter"] = "linear"
    tex["wrapModeS"] = "clamp-to-edge"
    tex["wrapModeT"] = "clamp-to-edge"

    sf = meta["subMetas"]["f9941"]["userData"]
    half = size // 2
    sf["width"] = size
    sf["height"] = size
    sf["rawWidth"] = size
    sf["rawHeight"] = size
    sf["packable"] = False
    sf["trimType"] = "none"
    verts = sf.get("vertices")
    if isinstance(verts, dict):
        verts["rawPosition"] = [
            -half, -half, 0,
            half, -half, 0,
            -half, half, 0,
            half, half, 0,
        ]
        verts["uv"] = [
            0, size,
            size, size,
            0, 0,
            size, 0,
        ]
        verts["minPos"] = [-half, -half, 0]
        verts["maxPos"] = [half, half, 0]

    meta_path.write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def approved_sources() -> dict[str, Path]:
    """Validate the entire release before any sheet or legacy snapshot is written."""
    manifest = json.loads((SOURCE_DIR / "approved.json").read_text(encoding="utf-8"))
    if not isinstance(manifest, dict) or not manifest:
        raise ValueError("Empty or malformed approved.json")
    known = {code for i in range(len(SHEETS)) for code in sheet_codes(i)[1]}
    invalid = set(manifest) - known
    if invalid:
        raise ValueError(f"Unknown approved cards: {sorted(invalid)}")
    approved = {}
    for code, record in manifest.items():
        if not isinstance(record, dict):
            raise ValueError(f"Invalid painting record: {code}")
        name = record.get("file")
        if not isinstance(name, str) or Path(name).name != name or not name.endswith(".png"):
            raise ValueError(f"Invalid painting filename: {code}")
        approved[code] = SOURCE_DIR / name
    filenames = {file.name for file in approved.values()}
    if len(filenames) != len(approved):
        raise ValueError("Multiple approved cards use the same source file")
    unexpected = {p.name for p in SOURCE_DIR.glob("*.png")} - filenames
    if unexpected:
        raise ValueError(f"Unapproved sources: {sorted(unexpected)}. Keep candidates outside the release folder.")
    for code, file in approved.items():
        digest = manifest[code].get("sha256")
        if not file.is_file():
            raise FileNotFoundError(f"Missing approved painting: {file}")
        if hashlib.sha256(file.read_bytes()).hexdigest() != digest:
            raise ValueError(f"Approved painting changed: {file}")
        with Image.open(file) as image:
            if image.format != "PNG" or image.width != image.height:
                raise ValueError(f"Expected a square PNG: {file}")
            image.load()
    return approved


def bake_sheet(sheet_name: str, approved: dict[str, Path]) -> list[str]:
    sheet_index = SHEETS.index(sheet_name)
    count, codes = sheet_codes(sheet_index)
    if not set(approved).intersection(codes):
        return []

    runtime_png = RUNTIME_DIR / f"{sheet_name}.png"
    runtime_meta = RUNTIME_DIR / f"{sheet_name}.png.meta"
    legacy_png = LEGACY_DIR / f"{sheet_name}.png"

    LEGACY_DIR.mkdir(parents=True, exist_ok=True)
    if not legacy_png.is_file():
        shutil.copy2(runtime_png, legacy_png)

    legacy_img = Image.open(legacy_png).convert("RGB")
    legacy_step = legacy_img.width / count

    target_size = 2048 if count == 2 else 2046
    step = target_size // count
    assert step * count == target_size, f"Target {target_size} not divisible by {count}"

    atlas = Image.new("RGB", (target_size, target_size))
    replaced = []
    for idx, code in enumerate(codes):
        col = idx % count
        row = idx // count
        if code in approved:
            hd_file = approved[code]
            src = Image.open(hd_file).convert("RGB")
            replaced.append(code)
        else:
            # Extract clean interior of legacy tile (excluding legacy 5px seam bleed)
            lx0 = round(col * legacy_step) + GUTTER
            ly0 = round(row * legacy_step) + GUTTER
            lside = int(legacy_step) - 2 * GUTTER
            src = legacy_img.crop((lx0, ly0, lx0 + lside, ly0 + lside))

        cell = pad_tile_clamped(src, step, GUTTER)
        atlas.paste(cell, (col * step, row * step))

    atlas.save(runtime_png, format="PNG", optimize=True)
    update_meta_inplace(runtime_meta, target_size)
    print(f"[baked] {sheet_name}.png -> {target_size}x{target_size} (step={step}, HD slots={replaced})")
    return replaced


def main() -> int:
    requested = sys.argv[1:]
    targets = requested if requested else SHEETS
    for name in targets:
        if name not in SHEETS:
            print(f"Unknown sheet: {name}", file=sys.stderr)
            return 2
    try:
        approved = approved_sources()
    except (OSError, ValueError) as exc:
        print(f"Painting preflight failed: {exc}", file=sys.stderr)
        return 1
    if requested and any(not set(approved).intersection(sheet_codes(SHEETS.index(name))[1]) for name in targets):
        print("Requested sheet has no approved paintings. Nothing baked.", file=sys.stderr)
        return 2
    total_replaced = []
    for name in targets:
        total_replaced.extend(bake_sheet(name, approved))
    if not total_replaced:
        print("No HD source files found in art-source/ashen-labyrinth/suit-paintings/. Nothing baked.")
    else:
        print(f"Done. Wired {len(total_replaced)} HD card painting(s): {', '.join(total_replaced)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
