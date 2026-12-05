import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
lines = json.load(open(os.path.join(ROOT, 'tools', 'tts', 'new-lines.json'), encoding='utf-8'))
EXTRA = {'quiet': 0.35, 'tired': 0.25, 'sarcastic': 0.25, 'angry': -0.1, 'urgent': -0.1}

at = {}
holds = {}
shots = []
cur = None
t = 1.0
prev = None

for line in lines:
    if line['shot'] != cur:
        if prev is not None:
            shots.append((cur, round(t + holds[prev] + 1.1, 1)))
        cur = line['shot']
        t = 1.0
        prev = None
    hold = max(2.0, min(5.0, 1.7 + len(line['text']) * 0.082 + EXTRA.get(line['mood'], 0)))
    if prev is not None:
        t = t + holds[prev] + 0.25
    at[line['id']] = round(t, 2)
    holds[line['id']] = hold
    prev = line['id']
shots.append((cur, round(t + holds[prev] + 1.1, 1)))

for line in lines:
    print(
        "  { id: '%s', shot: '%s', who: '%s', mood: '%s', at: %s, text: '%s' },"
        % (line['id'], line['shot'], line['who'], line['mood'], at[line['id']], line['text'])
    )
print('\nSHOTS')
for key, dur in shots:
    print("  { key: '%s', dur: %s }," % (key, dur))
print('total', round(sum(dur for _, dur in shots), 1))
