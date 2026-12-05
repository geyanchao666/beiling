# Generate the cinematic intro matte paintings.
# Pollinations free tier allows roughly one image per 45 seconds, so this
# deliberately waits between requests instead of hammering the endpoint.

$ErrorActionPreference = 'Stop'
$dir = Join-Path $PSScriptRoot '..\assets\cinematic'
New-Item -ItemType Directory -Force $dir | Out-Null

$items = @(
  @{
    name = 'city'
    seed = '5101'
    prompt = 'cinematic establishing shot, night, fictional 1940s northern Chinese frontier city under siege, massive snow-covered stone walls and gate, watchtowers, frozen river, distant artillery flashes on horizon, columns of smoke, falling snow, cold teal and amber lanterns, ominous, painterly film still, high detail, anamorphic 16:9, no text, no logos, no modern objects, no real flags, no people in foreground'
  },
  @{
    name = 'street'
    seed = '5102'
    prompt = 'cinematic wide shot, dawn, fictional 1940s northern Chinese frontier city, snow-covered gate, exhausted wounded soldiers in blue-grey winter uniforms returning in a column, civilians in padded coats watching, a military truck with red cross, lantern light, smoke, falling snow, tense and urgent, painterly film still, muted teal and amber, high detail, anamorphic, no text, no logos, no modern objects, no real flags, faces indistinct'
  },
  @{
    name = 'rail'
    seed = '5103'
    prompt = 'cinematic wide shot, night, fictional 1940s northern winter war, railway tunnel in snowy mountains, derailed black steam locomotive and broken freight car, blue-grey soldiers retreating along tracks, torn blue flag, red signal lamp, distant red flare, smoke and snow, painterly film still, cold blue and amber, high detail, anamorphic, no text, no logos, no modern objects, no real flags'
  },
  @{
    name = 'office'
    seed = '5104'
    prompt = 'cinematic interior, dawn, 1940s civil defense chairman office, large window overlooking snowy besieged city, heavy curtains, wooden desk, brass nameplate with blank plate, black rotary telephone, warm desk lamp, empty leather chair, cold blue light, tense and lonely, painterly film still, high detail, anamorphic, no text, no logos, no modern objects, no people'
  },
  @{
    name = 'press'
    seed = '5105'
    prompt = 'cinematic close shot, 1940s newspaper printing press, warm dark print shop, freshly printed broadsheet with blank front page, ink rollers, heavy machinery, worker hands, dust and steam, amber lamp, tense, painterly film still, high detail, anamorphic, no readable text, no logos, no modern objects'
  },
  @{
    name = 'ration'
    seed = '5106'
    prompt = 'cinematic wide shot, dusk, fictional 1940s northern Chinese frontier city under siege, snow-covered street, long queue of civilians in padded coats outside a requisitioned grain shop, soldiers distributing coarse bread from a truck, empty baskets, anxious faces indistinct, cold teal light and amber lantern, falling snow, painterly film still, high detail, anamorphic 16:9, no text, no logos, no modern objects, no real flags'
  },
  @{
    name = 'hospital'
    seed = '5107'
    prompt = 'cinematic interior, night, fictional 1940s northern Chinese siege, makeshift hospital ward inside a long wooden hall, rows of wounded soldiers on straw mats and wooden stretchers along both walls, bandaged limbs, exhausted faces indistinct, nurses in padded coats, oil lamps on long tables, a faint red cross painted on the far wall, high window with snow, cold teal shadows and amber lamp glow, smoke and dust in the air, painterly film still, anamorphic 16:9, no text, no logos, no modern objects, no real flags'
  }
)

foreach ($item in $items) {
  $out = Join-Path $dir ($item.name + '.jpg')
  if ((Test-Path $out) -and ((Get-Item $out).Length -gt 20000)) {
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
