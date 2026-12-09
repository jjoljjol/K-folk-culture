#!/usr/bin/env python3
"""PWA 아이콘 생성 (외부 의존성 없이 Pillow만 사용).

디자인 모티프: 청동팔주령 — 여덟 개의 방울이 달린 팔각 청동판.
  · 바탕: 먹빛(#131009) / 테두리·문양: 놋쇠빛(#c9a44f)
  · 8개의 원 = 방울, 가운데 마름모 = 청동판

사용: python3 scripts/generate_icons.py
"""
from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "icons"

INK = (19, 16, 9, 255)
GOLD = (201, 164, 79, 255)
GOLD_DIM = (201, 164, 79, 130)
SS = 4  # supersampling for smooth edges


def draw_icon(size: int, maskable: bool = False) -> Image.Image:
    s = size * SS
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    pad = int(s * 0.02) if maskable else int(s * 0.03)
    radius = int(s * 0.22) if not maskable else 0
    d.rounded_rectangle([pad, pad, s - pad, s - pad], radius=radius, fill=INK)

    # 테두리
    inset = int(s * (0.16 if maskable else 0.11))
    d.rounded_rectangle(
        [inset, inset, s - inset, s - inset],
        radius=int(s * 0.03),
        outline=GOLD,
        width=max(2, int(s * 0.008)),
    )

    cx = cy = s / 2
    ring_r = s * (0.255 if not maskable else 0.215)
    bell_r = s * 0.042
    for i in range(8):
        ang = math.radians(-90 + i * 45)
        bx = cx + ring_r * math.cos(ang)
        by = cy + ring_r * math.sin(ang)
        d.ellipse([bx - bell_r, by - bell_r, bx + bell_r, by + bell_r], fill=GOLD)
        d.ellipse(
            [bx - bell_r * 0.38, by - bell_r * 0.38, bx + bell_r * 0.38, by + bell_r * 0.38],
            fill=INK,
        )

    # 가운데 청동판(마름모)
    dia = s * 0.135
    d.polygon([(cx, cy - dia), (cx + dia, cy), (cx, cy + dia), (cx - dia, cy)], outline=GOLD, width=max(2, int(s * 0.009)))

    # 안쪽 점
    d.ellipse([cx - s * 0.018, cy - s * 0.018, cx + s * 0.018, cy + s * 0.018], fill=GOLD_DIM)

    return img.resize((size, size), Image.LANCZOS)


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    for size, name in ((192, "icon-192.png"), (512, "icon-512.png")):
        draw_icon(size).save(OUT / name)
        print("wrote", (OUT / name).relative_to(ROOT))
    draw_icon(512, maskable=True).save(OUT / "icon-maskable-512.png")
    print("wrote", (OUT / "icon-maskable-512.png").relative_to(ROOT))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
