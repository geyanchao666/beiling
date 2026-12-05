import os, time, urllib.parse, urllib.request

jobs = [
    ('trench.jpg', 'cinematic film still, two soldiers in a snow-covered trench at blue dawn, one young soldier and one older soldier talking quietly face to face, sandbags, rifles leaning, breath steam, 1940s fictional northern Chinese army winter uniforms, worn padded coats and fur hats, faces shadowed and weathered, cold blue light with a faint warm lantern, medium shot, shallow depth of field, bleak, quiet, no text, no modern objects, no walking'),
    ('rail-bomb.jpg', 'cinematic film still, railway bombing at night in snowy mountains, exploded rails and burning sleepers, a black steam locomotive derailed in the distance, orange fire and thick smoke, blue-grey soldiers taking cover, falling snow, 1940s fictional northern winter war, painterly film still, high detail, anamorphic, no text, no modern objects, no real flags'),
]

for name, prompt in jobs:
    out = os.path.join('assets', 'cinematic', name)
    url = ('https://image.pollinations.ai/prompt/' + urllib.parse.quote(prompt) +
           '?width=1280&height=720&model=flux&nologo=true&seed=' + ('515011' if name.startswith('trench') else '627733'))
    for attempt in range(1, 6):
        print(name, 'attempt', attempt)
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=120) as r:
                data = r.read()
            if len(data) < 20000:
                print('small response', data[:160])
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
