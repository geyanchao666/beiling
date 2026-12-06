#!/usr/bin/env python3
"""Third-act stills: Pollinations flux -> assets/cinematic/*.jpg.

Free endpoint allows roughly one image per 45 s per IP, so this runs
sequentially and retries politely. Existing valid files are skipped.
`pixelate-consequences.py` grades the JPGs afterwards.
"""
from __future__ import annotations

import concurrent.futures
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "cinematic"
OUT.mkdir(parents=True, exist_ok=True)

STYLE = (
    "painterly 1940s Chinese war film still, cinematic, muted cold teal and dirty snow, "
    "warm amber lamps, oxidized red, falling snow, low light, faces hidden or "
    "turned away, no readable text, no logos, no modern objects, "
    "no fluorescent lights, no gore"
)
INSIDE = (
    "painterly 1940s Chinese war film still, cinematic interior, muted cold teal shadows, "
    "warm amber oil lamp, oxidized red accents, dark worn wood, low light, faces hidden "
    "or turned away, no readable text, no logos, no modern objects, "
    "no fluorescent lights, no gore"
)

ITEMS = [
    # Missing stills first.
    ("day11-hold", "9407",
     "dawn, close shot of a lone sentry in a blue-grey padded winter uniform with a rifle, seen from behind, standing on a snow-covered stone battlement of a northern Chinese frontier city wall, one plain solid blue flag on a pole beside him, frozen moat and distant enemy campfires in blue mist far below, falling snow, tense stillness, " + STYLE),
    ("day11-autonomy", "9408",
     "night interior, close shot across a long bare wooden table of two hands in dark coat sleeves, an unsigned folded paper and a brass oil lamp between them, a plain white cloth, two delegations of men in dark coats blurred in shadow at either side, faces cropped, frost on high windows, quiet tension, " + INSIDE),
    ("day11-evac", "9409",
     "night, seen from behind, a long column of civilians in padded winter coats with bundles and hand carts filing through a narrow stone north gate in a city wall, amber hand lanterns, snow on the road, a dark tunnel mouth beyond the gate, cold blue shadows, falling snow, " + STYLE),
    ("day11-truth", "9410",
     "night, close shot of a freshly printed stack of blank broadsheets rising from the iron bed of a 1940s letterpress, ink rollers and lead type in the foreground, a woman editor's hands holding a blank proof sheet near an amber oil lamp, paper dust and steam, cold blue window, urgent energy, " + INSIDE),
    ("day12-tunnel", "9411",
     "night inside a rough railway tunnel under a city, close shot of workers in padded caps with amber hand lamps and shovels clearing a collapse of earth and timber, one man pointing at a crack in the ceiling, dust and cold mist, a distant rectangle of blue snowlight, no gore, " + INSIDE),
    ("day12-broadcast", "9412",
     "night, close shot of a hand on a brass telegraph key and a heavy 1940s microphone on a wooden table, glowing vacuum tube dials, coiled cloth-covered cable, a woman operator seen from behind wearing headphones, one amber desk lamp, cold blue window, urgency, " + INSIDE),
    ("day13-lastnight", "9413",
     "deep night interior of a mayor office, a dark wooden desk with a single blank newspaper proof and three stacked scribbled name lists, a warm brass lamp, an empty chair, frost on the window, snow falling outside, cold blue city skyline and one distant amber light, quiet dread, no people, " + INSIDE),
    ("day14-dawn", "9414",
     "dawn after a long siege, low street view of a snow-covered stone city gate in a northern Chinese frontier city, a wooden cart stacked with freshly printed blank broadsheets in the foreground, a few civilians in padded coats walking toward the gate, pale gold sunrise breaking through cold blue clouds, melting snow, one plain solid blue flag on the wall, " + STYLE),
    # Regenerating weak first-pass stills.
    ("day9-deny", "9402",
     "night, close shot of scattered lead movable type letters and a broken wooden type tray on a worn dark wooden floor in a 1940s Chinese print shop, black ink stains, an overturned brass oil lamp casting warm amber light, the blurred iron frame of a stopped letterpress and two dark coat sleeves behind, cold blue window light, dust, " + INSIDE),
    ("day10-medicine", "9404",
     "night, close shot of an open wooden crate filled with glass medicine bottles and rolled bandages on a rough table, a nurse's hands in padded sleeves lifting one bottle toward an amber oil lamp, frost on the cellar wall, blurred grey blankets in the dark, 1940s hospital cellar, " + INSIDE),
    ("day9-public", "9401",
     "dawn, close shot of a thick stack of freshly printed blank broadsheets held up by many hands in padded winter coat sleeves above a dense crowd, paper fibers and ink visible, blurred snowy street and print-shop doorway with warm amber light behind, cold blue-grey morning, falling snow, 1940s northern Chinese frontier city, " + STYLE),
    ("day10-ceasefire", "9405",
     "dawn, close shot of a torn white shirt tied to a rifle stuck upright in trampled snow, a canvas stretcher on the ground behind it, two soldiers in padded grey uniforms standing in the blurry distance without rifles, barbed wire and smoke, cold blue-grey light, falling snow, no blood, " + STYLE),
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


with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
    for name, status in pool.map(fetch, ITEMS):
        print(f"{status:16} {name}", flush=True)
        if status.startswith(("OK", "FAIL")):
            time.sleep(55)
