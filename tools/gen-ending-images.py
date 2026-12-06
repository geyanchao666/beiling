#!/usr/bin/env python3
"""Ending stills + title key art: Pollinations flux -> assets/cinematic/*.jpg.

Sequential because the free endpoint allows roughly one image per 45 s.
`pixelate-consequences.py` grades these to 480x270/32 colors.
"""
from __future__ import annotations

import time
import urllib.parse
import urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "assets" / "cinematic"
OUT.mkdir(parents=True, exist_ok=True)

STYLE = (
    "painterly 1940s Chinese war film still, cinematic, muted cold teal and dirty snow, "
    "warm amber lamps, oxidized red, falling snow, low light, faces hidden or "
    "turned away, no readable text, no logos, no modern objects, "
    "no fluorescent lights, no gore"
)

ITEMS = [
    ("title-bg", "9501",
     "wide establishing shot at dawn of a snow-covered northern Chinese frontier city wall and gate, a lone figure in a long dark coat with a lantern walking toward the gate, smoke from low rooftops, falling snow, pale gold sunrise through cold blue clouds, dark empty snow on the left side of the frame for a title, " + STYLE),
    ("ending-mutiny", "9502",
     "night after a mutiny in a snowy city gate square, soldiers in blue-grey padded uniforms standing in loose silent groups, one plain flag being lowered from the wall, scattered papers in the snow, red flare light on the stone, cold blue shadows, somber, " + STYLE),
    ("ending-truth", "9503",
     "dawn, a wooden cart stacked with freshly printed newspapers in a snowy street, a crowd of civilians in padded coats gathering to read, pale gold sunrise on the city wall and clock tower, cold blue shadows, hopeful but exhausted, " + STYLE),
    ("ending-autonomy", "9504",
     "dawn, a signing table with an unsigned folded armistice paper and a white cloth flag at the opening of a snowy canvas tent, two delegations of men in dark coats seen from behind, warm amber lantern light, distant city wall in blue mist, quiet exhaustion, " + STYLE),
    ("ending-evac", "9505",
     "dawn, the last convoy of covered trucks and civilians with bundles leaving a snow-covered city gate, empty walls and dark windows behind, cold blue-grey light, falling snow, desolate, " + STYLE),
    ("ending-hold", "9506",
     "dawn, a relief column of soldiers and trucks entering a snow-covered city gate, exhausted defenders standing on the wall, pale gold sunrise through cold clouds, falling snow, cold but alive, " + STYLE),
    ("ending-east", "9507",
     "deep snow blizzard, a long column of civilians in padded coats walking east into white haze, a broken radio tower and the city wall sinking behind them, violet-blue dusk, one amber lantern, mysterious and desolate, " + STYLE),
    ("ending-silence", "9508",
     "night, an empty newspaper office with a stopped iron printing press, blank papers scattered on the floor, snow at the dark window, a single cold desk lamp, no people, quiet dread, " + STYLE),
]


def fetch(item: tuple[str, str, str]) -> tuple[str, str]:
    name, seed, prompt = item
    out = OUT / f"{name}.jpg"
    if out.exists() and out.stat().st_size > 20000:
        return name, "SKIP"
    url = (
        "https://image.pollinations.ai/prompt/"
        + urllib.parse.quote(prompt)
        + f"?width=1280&height=720&model=flux&nologo=true&seed={seed}"
    )
    last = ""
    for attempt in range(1, 6):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "beiling-dev/1.0"})
            with urllib.request.urlopen(req, timeout=240) as resp:
                body = resp.read()
            if len(body) > 20000:
                out.write_bytes(body)
                return name, f"OK {len(body)}"
            last = f"small {len(body)}"
        except Exception as exc:  # noqa: BLE001
            last = str(exc)[:120]
        time.sleep(55)
    return name, f"FAIL {last}"


for item in ITEMS:
    name, status = fetch(item)
    print(f"{status:16} {name}", flush=True)
    time.sleep(55)
