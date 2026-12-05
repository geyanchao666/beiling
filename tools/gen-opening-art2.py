import os, time, urllib.parse, urllib.request

jobs = [
    ('trench2.jpg', 'cinematic film still inside a narrow snow-filled military trench at cold dawn, only two exhausted soldiers standing close and talking quietly, one young one older, worn padded winter coats and fur hats, muddy trench walls with sandbags on both sides, wooden planks underfoot, rifles leaning against the wall, breath fog, a faint warm lantern, overcast blue light, low camera angle from inside the trench, 1940s fictional northern army, gritty realistic, shallow depth of field, no text, no modern objects'),
    ('rail-bomb2.jpg', 'cinematic film still of a bombed railway at night in winter, twisted steel rails ripped apart, a large smoking crater under the tracks, burning wooden sleepers, overturned freight cars, orange fire and embers, snow falling, distant dark mountains, 1940s fictional northern war, painterly, high detail, no text, no modern objects, no real flags'),
]

for name, prompt in jobs:
    out = os.path.join('assets', 'cinematic', name)
    url = ('https://image.pollinations.ai/prompt/' + urllib.parse.quote(prompt) +
           '?width=1280&height=720&model=flux&nologo=true&seed=' + ('881144' if name.startswith('trench') else '992255'))
    for attempt in range(1, 6):
        print(name, 'attempt', attempt)
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=120) as r:
                data = r.read()
            if len(data) < 20000:
                raise RuntimeError('not an image')
            with open(out, 'wb') as f:
                f.write(data)
            print('saved', out, len(data) // 1024, 'KB')
            break
        except Exception as e:
            print('failed', e)
            if attempt == 5:
                raise
            time.sleep(52)
    time.sleep(52)
