"""从 new-lines.json 计算字幕停留时间，重写 src/data/introDialogue.js。

没有配音后，at 不再对齐 MP3，而是按字数给阅读时间：
1.7 秒 + 每字 0.082 秒 + 情绪停顿；每句之间 0.25 秒。
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'tools', 'tts', 'new-lines.json')
OUT = os.path.join(ROOT, 'src', 'data', 'introDialogue.js')
EXTRA = {'quiet': 0.35, 'tired': 0.25, 'sarcastic': 0.25, 'angry': -0.1, 'urgent': -0.1}

lines = json.load(open(SRC, encoding='utf-8'))
at = {}
holds = {}
shot_durs = []
cur = None
t = 1.0
prev = None

for line in lines:
    if line['shot'] != cur:
        if prev is not None:
            shot_durs.append((cur, round(t + holds[prev] + 1.1, 1)))
        cur = line['shot']
        t = 1.0
        prev = None
    hold = max(2.0, min(5.0, 1.7 + len(line['text']) * 0.082 + EXTRA.get(line['mood'], 0)))
    if prev is not None:
        t = t + holds[prev] + 0.25
    at[line['id']] = round(t, 2)
    holds[line['id']] = hold
    prev = line['id']
shot_durs.append((cur, round(t + holds[prev] + 1.1, 1)))

header = '''// @ts-check

/**
 * 序幕里战壕两个兵的对话。
 *
 * 这是字幕的唯一文本来源；语音已经去掉，改由 CinematicIntroScene
 * 在逐字显示时按角色发不同音高的“滴滴”声。
 *
 * 两人从头到尾都在同一条战壕里。中间切走的城市、配给、报纸、伤兵、
 * 南门、北线、沙盘只是他们话里提到的东西，不是他们换了地方。
 *
 * mood 目前只留给后续演出/工具使用，不影响字幕。
 *
 * @typedef {{ id:string, shot:string, who:'新兵'|'老兵', mood:string, at:number, text:string }} IntroLine
 * @type {IntroLine[]}
 */
export const INTRO_LINES = [
'''

body = []
for line in lines:
    text = json.dumps(line['text'], ensure_ascii=False)
    body.append(
        "  { id: '%s', shot: '%s', who: '%s', mood: '%s', at: %s, text: %s },"
        % (line['id'], line['shot'], line['who'], line['mood'], at[line['id']], text)
    )

footer = '''];
'''

# 旧 Edge 配音配置只留给离线对比工具；游戏运行时不再加载任何 MP3。
legacy = '''
/** @deprecated 游戏已改为字幕滴滴声；此配置仅供离线对比工具使用。 */
export const SPEAKER_VOICE = {
  老兵: { voice: 'zh-CN-YunjianNeural', rate: '-10%', pitch: '-4Hz', volume: '+0%' },
  新兵: { voice: 'zh-CN-YunxiNeural', rate: '-2%', pitch: '+2Hz', volume: '+0%' },
};
'''

with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
    f.write(header + '\n'.join(body) + '\n' + footer + legacy)

print('wrote', OUT, len(lines), 'lines')
for key, dur in shot_durs:
    print("  { key: '%s', dur: %s }," % (key, dur))
print('total', round(sum(d for _, d in shot_durs), 1), 's')
