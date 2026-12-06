# Generate the choice-consequence cinematic stills.
# Same offline pipeline as the intro stills: Pollinations flux -> assets/cinematic/*.jpg
# -> tools/pixelate-consequences.py -> assets/cinematic/pixel/*.png
# Usage:
#   pwsh -File tools/gen-consequences.ps1 -Only ration-truth,coal-hospital,defense-south
#   pwsh -File tools/gen-consequences.ps1
param(
  [string[]]$Only = @(),
  [switch]$Force
)

$ErrorActionPreference = 'Stop'
$dir = Join-Path $PSScriptRoot '..\assets\cinematic'
New-Item -ItemType Directory -Force $dir | Out-Null

$style = 'painterly 1940s war film still, cinematic, muted cold teal and dirty snow, warm amber lamps, oxidized red, falling snow, low light, faces hidden or turned away, no text, no logos, no modern objects, no gore'

$items = @(
  @{
    name = 'opening-hope'
    seed = '8219'
    prompt = 'painterly 1940s war film still, dawn, close shot from behind of a single man in a long padded coat standing in a snowy street, his right arm raised high holding a folded blank newspaper above his head, clear silhouette, a few civilians walking away toward a distant gate in the soft fog, cold blue-grey morning, amber lanterns, falling snow, faces hidden, ' + $style
  },
  @{
    name = 'opening-partial'
    seed = '7202'
    prompt = 'painterly 1940s war film still, dawn, three-quarter back view of a long queue of civilians in padded coats outside a grain shop in a northern Chinese frontier city, people turning their heads toward a distant south gate, faces hidden by hoods and shoulders, folded blank newspapers in their hands, snow on the ground, cold teal light, one amber lantern, falling snow, ' + $style
  },
  @{
    name = 'opening-silent'
    seed = '8203'
    prompt = 'painterly 1940s war film still, dawn, wide shot of an almost empty snow-covered street in a northern Chinese frontier city, shuttered shops, a small figure in a long black coat standing still in the middle of the street, seen from behind, head tilted up toward a warm lit window on the upper left, no crowd, distant city wall and smoke, quiet dread, cold blue-grey, one amber rectangle of light, falling snow, ' + $style
  },
  @{
    name = 'ration-truth'
    seed = '6204'
    prompt = 'painterly 1940s war film still, wide shot from behind an extremely long queue of civilians in padded winter coats, all backs to camera, faces hidden, waiting at a grain distribution station, people holding paper ration cards, wooden scales, coarse grain sacks on a cart, a clerk with a ledger, snow-covered street, stone bridge, distant city wall, cold teal dawn, one amber lantern, falling snow, ' + $style
  },
  @{
    name = 'ration-adjust'
    seed = '7205'
    prompt = 'painterly 1940s war film still, morning, medium shot from behind a municipal clerk in a heavy coat pasting a large blank paper notice onto a wooden wall, a small uncertain crowd in padded coats gathering, faces hidden by hats and hoods, a guarded grain station and snow in the foreground, no readable writing, cold blue-grey with amber window light, falling snow, ' + $style
  },
  @{
    name = 'ration-old'
    seed = '8215'
    prompt = 'painterly 1940s war film still, night, wide shot of a half-shuttered grain distribution window on an almost empty snow-covered street in a northern Chinese frontier city, no queue, a single figure in a padded coat walking away with a folded blank newspaper tucked under one arm, back to camera, closed shopfronts, cold teal light, one dim amber lamp above the shutter, falling snow, ' + $style
  },
  @{
    name = 'coal-hospital'
    seed = '6207'
    prompt = 'painterly 1940s war film still, interior of a crowded makeshift hospital ward at night, long rows of patients lying under grey blankets on straw pallets along both walls, faces turned away, bandaged arms, a nurse in a padded coat seen from behind, a glowing cast-iron coal stove with a coal bucket, oil lamps, frost on high windows, faded red cross painted on the far wall, cold teal shadows and warm amber light, smoke in the air, ' + $style
  },
  @{
    name = 'coal-garrison'
    seed = '8218'
    prompt = 'painterly 1940s war film still, night, close-up of a tall heap of burlap coal sacks stacked against a snow-covered stone wall, loose black coal lumps on the snow, a rifle leaning beside them, cold blue shadows, one dim amber lantern, falling snow, no people, no text, no logos, ' + $style
  },
  @{
    name = 'coal-workers'
    seed = '7209'
    prompt = 'painterly 1940s war film still, night, railway yard beside a tunnel mouth in a northern Chinese frontier city, workers in heavy coats seen from behind carrying coal sacks and amber hand lamps, a black steam locomotive venting steam, snow on the rails, in the far background a cold hospital chimney with no smoke, cold blue shadows, falling snow, ' + $style
  },
  @{
    name = 'coal-split'
    seed = '8214'
    prompt = 'painterly 1940s war film still, night, wide shot of a snowy crossroads in a northern Chinese frontier city, three small groups of people in padded coats seen from behind carrying coal sacks in three different directions, a hospital window glowing faintly on the left, a low fire on a stone wall in the middle distance, railway lamps and a tunnel mouth on the right, faces hidden, cold blue shadows, faint amber lights, falling snow, ' + $style
  },
  @{
    name = 'crowd-leaflet'
    seed = '8216'
    prompt = 'painterly 1940s war film still, wide low-angle shot of a snowy street in a northern Chinese frontier city, a crowd of civilians in padded winter coats surging around an overturned grain cart and scattered burlap sacks, blank leaflets flying in the air and lying in the snow, a newsboy seen from behind holding a stack of folded blank papers, faces hidden by hats and hoods, a distant stone city wall with smoke, a single fragment of oxidized red cloth caught on a cart wheel, cold blue-grey with paper white, falling snow, no readable text, no logos, no gore, ' + $style
  },
  @{
    name = 'defense-south'
    seed = '7210'
    prompt = 'painterly 1940s war film still, night, dramatic low-angle view of a tall stone gatehouse in a northern Chinese frontier city, arched gate passage, battlements crowded with defenders in blue-grey padded uniforms, one blue flag, a red signal flare burning in the smoke above, snow falling, warm fires glowing beyond the wall, cold blue-grey and ember red, faces hidden, no bodies, no blood, ' + $style
  },
  @{
    name = 'defense-hold'
    seed = '8211'
    prompt = 'painterly 1940s war film still, night, wide shot of a reserve unit in blue-grey padded uniforms waiting in a snow-covered city square, seen from behind, one plain solid blue flag with no stripes and no emblem, empty shuttered streets, the southern sky glowing dull red above the rooftops, falling snow, tense stillness, faces hidden, ' + $style
  },
  @{
    name = 'defense-counter-win'
    seed = '7212'
    prompt = 'painterly 1940s war film still, night, wide shot from behind a line of soldiers in blue-grey padded uniforms advancing through deep snow beyond a tall stone south gate, one blue unit flag forward, abandoned enemy equipment, enemy silhouettes retreating into smoke in the distance, red signal flare overhead, falling snow, faces hidden, no bodies, no blood, ' + $style
  },
  @{
    name = 'defense-counter-lose'
    seed = '7213'
    prompt = 'painterly 1940s war film still, night, soldiers in blue-grey padded coats returning through a tall stone south gate, seen from behind and the side, helping each other walk, abandoned equipment in the snow, defenders on the wall above, red signal flares close overhead, falling snow, no blood, no bodies, faces hidden, ' + $style
  }
)

$styleInside = 'painterly 1940s war film still, cinematic interior, muted cold teal shadows and warm amber lamplight, oxidized red accents, low light, faces hidden or turned away, no readable text, no logos, no modern objects, no gore'

# 第二幕第 6–8 天：3 张关键静帧 + 10 张主选择后果图。全部新图，不复用第一幕素材。
$act2 = @(
  @{
    name = 'white-flag'
    seed = '9301'
    prompt = 'painterly 1940s war film still, dawn, medium shot from behind of a lone messenger in a long padded coat standing in deep snow below a tall stone gatehouse in a northern Chinese frontier city, both hands holding up a large plain white cloth tied to a wooden pole, the white flag clearly visible and centered above his head, defenders as small silhouettes on the battlements, smoke rising far beyond the wall, cold blue-grey morning, one amber lantern, falling snow, no emblem, ' + $style
  },
  @{
    name = 'day6-relief'
    seed = '9202'
    prompt = 'painterly 1940s war film still, night, a column of exhausted soldiers in blue-grey padded winter uniforms with packs and rifles marching through deep snow toward a railway tunnel mouth, seen from behind, lanterns and a black steam locomotive venting steam, one plain solid blue flag, cold blue shadows and warm amber lamps, falling snow, faces hidden, no bodies, no blood, ' + $style
  },
  @{
    name = 'day6-negotiate'
    seed = '9203'
    prompt = 'painterly 1940s war film still, night interior, medium close shot across a bare wooden table in a cold back room, two men in dark padded coats seated facing each other, one sliding an unsigned folded paper toward the other, only hands and shoulders in frame, faces cropped in shadow, a single oil lamp between them, a folded white cloth on the table, frost on the window, cold teal shadows and warm amber pool of light, no readable writing, ' + $styleInside
  },
  @{
    name = 'day6-han'
    seed = '9204'
    prompt = 'painterly 1940s war film still, cold formal antechamber at night, a sealed document with a plain red wax mark being handed from one pair of hands to an officer in a long dark coat, a folded white cloth on the desk between them, brass desk lamp, dark wood panels, tense stillness, faces hidden or cropped, no readable text, no emblem, ' + $styleInside
  },
  @{
    name = 'day6-both'
    seed = '9205'
    prompt = 'painterly 1940s war film still, night interior of a civil defense office, a radio operator seen from behind at a large wooden radio set with glowing dials and headphones, while a snow-dusted messenger in a padded coat waits by the door holding a folded white cloth, one oil lamp, maps and cables, cold blue window and warm amber light, tension, faces hidden, no readable text, ' + $styleInside
  },
  @{
    name = 'two-headlines'
    seed = '9206'
    prompt = 'painterly 1940s war film still, overhead close shot of a dark wooden editor desk at night, two blank newspaper broadsheets laid side by side, a printer proof frame, red pencil, ink pot, scissors, one warm oil lamp at the corner, cold blue shadows, ink and paper texture, no readable text, no logos, hands just out of frame, ' + $styleInside
  },
  @{
    name = 'day7-truth'
    seed = '9207'
    prompt = 'painterly 1940s war film still, night inside a newspaper printing room, a freshly printed broadsheet with a large blank headline area coming off the press, ink rollers and metal type, workers hands in aprons, steam and paper dust, one amber lamp, cold blue shadows, tense energy, no readable text, no logos, faces hidden, ' + $styleInside
  },
  @{
    name = 'day7-iron'
    seed = '9208'
    prompt = 'painterly 1940s war film still, dawn, a tall stone city wall with defenders standing along the battlements, seen from behind a small crowd of civilians in padded coats looking up at a freshly pasted blank broadsheet on the wall, one plain solid blue flag above the gate, cold blue-grey light and one amber lantern, falling snow, faces hidden, no readable text, no emblem, ' + $style
  },
  @{
    name = 'day7-fold'
    seed = '9209'
    prompt = 'painterly 1940s war film still, night inside a print shop, an editor seen from behind in a dark coat holding two blank newspaper proofs side by side above a wooden press, one foot on the press pedal, warm amber lamp on the left and cold blue window on the right, ink and paper, no readable text, no logos, face hidden, ' + $styleInside
  },
  @{
    name = 'safe-conditions'
    seed = '9302'
    prompt = 'painterly 1940s war film still, night interior, close-up of a heavy black iron strongbox with its thick door swung open, a brass combination dial, folded papers with a plain red wax seal visible inside, one warm oil lamp from the left, cold blue shadows, dust in the air, no people, no readable text, no emblem, ' + $styleInside
  },
  @{
    name = 'day8-negotiate'
    seed = '9211'
    prompt = 'painterly 1940s war film still, night, medium shot across a bare wooden table in a dim neutral room, two men in dark coats seated facing each other, one pushing a folded paper across the table, faces in shadow or cropped, a single oil lamp, a folded white cloth on the table, frost on a high window, cold teal shadows and a small warm amber pool, no readable text, quiet dread, ' + $styleInside
  },
  @{
    name = 'day8-refuse'
    seed = '9212'
    prompt = 'painterly 1940s war film still, cold dawn in a snowy city square, a crowd of civilians in padded winter coats seen from behind facing a tall stone wall where a blank official notice has just been pasted, soldiers in blue-grey uniforms standing at the edge, one plain solid blue flag, cold blue-grey light, falling snow, faces hidden, no readable text, no emblem, ' + $style
  },
  @{
    name = 'day8-pressure'
    seed = '9213'
    prompt = 'painterly 1940s war film still, night interior of a military telegraph office, close-up of a hand resting on a heavy field telephone and telegraph key in the foreground, stacks of folded telegrams tied with string beside it, a brass lamp, cables and a cold blue window, urgency and exhaustion, faces absent, no readable text, no logos, ' + $styleInside
  }
)


# 第三幕第 9–14 天：13 张关键图，覆盖旧报、医院、路线、隧道、最后一夜与解冻。
$act3 = @(
  @{
    name = 'day9-public'
    seed = '9401'
    prompt = 'painterly 1940s war film still, dawn, a dense crowd of civilians in padded winter coats in a snowy northern Chinese frontier street, seen mostly from behind, many hands holding up freshly printed blank broadsheets, a printing-house doorway with warm amber light and paper dust, stone city wall and smoke in the distance, cold blue-grey morning, falling snow, faces hidden, no readable text, no logos, ' + $style
  },
  @{
    name = 'day9-deny'
    seed = '9402'
    prompt = 'painterly 1940s war film still, night interior of a newspaper printing room being searched, heavy metal type plates thrown on the floor, loose blank papers scattered, two officials in dark coats seen from behind, a stopped press, one cold blue window and a dying amber lamp, ink and dust, tension, faces hidden, no readable text, no logos, ' + $styleInside
  },
  @{
    name = 'day9-sacrifice'
    seed = '9403'
    prompt = 'painterly 1940s war film still, cold grey morning outside a newspaper office, a woman in a long dark coat and glasses seen from behind being led away by two men in dark uniforms, her back straight, a stopped printing press visible through the open door, a few blank papers blowing across the snow, no faces, no violence, no readable text, quiet dread, ' + $style
  },
  @{
    name = 'day10-medicine'
    seed = '9404'
    prompt = 'painterly 1940s war film still, night interior of a hospital cellar, wooden crates of medicine and glass bottles opened on a table, a doctor and a nurse in padded coats seen from behind, a single oil lamp, rows of exhausted patients under grey blankets in the background, frost on the ceiling pipes, cold teal shadows and warm amber pool, no readable text, no logos, faces hidden, ' + $styleInside
  },
  @{
    name = 'day10-ceasefire'
    seed = '9405'
    prompt = 'painterly 1940s war film still, dawn, a frozen no-man-land between two snow-covered trench lines, four stretcher bearers in padded coats carrying a wounded man on a canvas stretcher, a large plain white cloth tied to a pole at the front, distant soldiers standing up without rifles, smoke and barbed wire, cold blue-grey light, falling snow, faces hidden, no blood, no gore, ' + $style
  },
  @{
    name = 'day10-evacuate'
    seed = '9406'
    prompt = 'painterly 1940s war film still, night, a convoy of three covered trucks waiting outside a snow-covered hospital, patients on stretchers being lifted into the back, nurses and drivers in padded coats seen from behind, one amber lamp, a red cross flag hanging limp on the hospital wall, cold blue shadows, falling snow, faces hidden, no readable text, no logos, ' + $style
  },
  @{
    name = 'day11-hold'
    seed = '9407'
    prompt = 'painterly 1940s war film still, dawn, wide shot of defenders in blue-grey padded uniforms standing along a high stone city wall in a northern Chinese frontier city, seen from behind, rifles and one plain solid blue flag, snow on the battlements, a frozen moat and enemy campfires far below, cold blue-grey morning, falling snow, faces hidden, tense stillness, no readable text, ' + $style
  },
  @{
    name = 'day11-autonomy'
    seed = '9408'
    prompt = 'painterly 1940s war film still, night interior, two delegations of men in dark coats seated across a long bare wooden table in a cold neutral room, an unsigned folded paper and a single oil lamp between them, hands visible, faces cropped in shadow, frost on high windows, one plain white cloth on the table, cold teal shadows and warm amber pool, quiet tension, no readable text, no logos, ' + $styleInside
  },
  @{
    name = 'day11-evac'
    seed = '9409'
    prompt = 'painterly 1940s war film still, night, a long column of civilians in padded coats with bundles and hand carts filing through a narrow stone north gate in a northern Chinese frontier city, seen from behind, amber hand lanterns, snow on the road, a dark tunnel mouth beyond the gate, one distant blue city wall, cold blue shadows, falling snow, faces hidden, no readable text, ' + $style
  },
  @{
    name = 'day11-truth'
    seed = '9410'
    prompt = 'painterly 1940s war film still, night inside a newspaper printing room, a freshly printed stack of blank broadsheets rising on the press, ink rollers and metal type, workers in aprons seen from behind, a woman editor holding a proof near an amber lamp, steam and paper dust, cold blue window, urgent energy, faces hidden, no readable text, no logos, ' + $styleInside
  },
  @{
    name = 'day12-tunnel'
    seed = '9411'
    prompt = 'painterly 1940s war film still, night inside a rough railway tunnel under a city, timber supports and a single narrow track, workers with amber hand lamps and shovels clearing a collapse, one man pointing at a crack in the ceiling, dust and cold mist, a distant rectangle of blue snowlight, faces hidden, no gore, no readable text, ' + $styleInside
  },
  @{
    name = 'day12-broadcast'
    seed = '9412'
    prompt = 'painterly 1940s war film still, night interior of a military radio room, a hand resting on a telegraph key and a heavy microphone in the foreground, glowing dials, coils of cable, a woman operator seen from behind with headphones, one amber desk lamp and a cold blue window, urgency, faces hidden, no readable text, no logos, ' + $styleInside
  },
  @{
    name = 'day13-lastnight'
    seed = '9413'
    prompt = 'painterly 1940s war film still, deep night interior of a mayor office, a single blank newspaper proof and three stacked name lists on a dark wooden desk, a warm brass lamp, an empty chair, frost on the window, snow falling outside, a cold blue city skyline and one distant amber light, quiet dread, no people, no readable text, no logos, ' + $styleInside
  },
  @{
    name = 'day14-dawn'
    seed = '9414'
    prompt = 'painterly 1940s war film still, dawn after a long siege, a snow-covered northern Chinese frontier city wall and gate seen from a low street, a thick stack of freshly printed blank broadsheets on a wooden cart in the foreground, a few civilians in padded coats walking toward the gate, pale gold sunrise breaking through cold blue clouds, melting snow, one plain solid blue flag, faces hidden, no readable text, no logos, ' + $style
  }
)

foreach ($item in ($items + $act2 + $act3)) {
  if ($Only.Count -gt 0 -and ($Only -notcontains $item.name)) { continue }
  $out = Join-Path $dir ($item.name + '.jpg')
  if (-not $Force -and (Test-Path $out) -and ((Get-Item $out).Length -gt 20000)) {
    Write-Output ('SKIP ' + $item.name)
    continue
  }

  $ok = $false
  for ($attempt = 0; $attempt -lt 4 -and -not $ok; $attempt++) {
    $url = 'https://image.pollinations.ai/prompt/' +
      [uri]::EscapeDataString($item.prompt) +
      '?width=1280&height=720&model=flux&nologo=true&seed=' + $item.seed
    if (Test-Path $out) { Remove-Item $out -Force }
    Write-Output ('GEN ' + $item.name + ' attempt ' + ($attempt + 1))
    curl.exe -sS -L --max-time 240 -o $out $url
    if ((Test-Path $out) -and ((Get-Item $out).Length -gt 20000)) {
      Write-Output ('OK ' + $item.name + ' ' + (Get-Item $out).Length)
      $ok = $true
    } else {
      Write-Output ('WAIT ' + $item.name)
      Start-Sleep -Seconds 52
    }
  }
  if (-not $ok) { Write-Output ('FAIL ' + $item.name) }
  Start-Sleep -Seconds 52
}
