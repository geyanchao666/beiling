"""生成有起伏的序幕语音。

不是把整句丢给 TTS 平读，而是：
1. 按标点拆成短句；
2. 每一句单独给语速/音高/音量（按 mood、重音词、句尾语气）；
3. 句间插入停顿，部分句子前加换气；
4. 解码、剪掉头尾静音、拼成一条，再用 ffmpeg 做轻压缩和频段处理。

仍然是 Edge 神经声源，但不再是整句一个语调。
"""
import asyncio
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

import edge_tts
import imageio_ffmpeg
import numpy as np
from mutagen.mp3 import MP3

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'voice')
SR = 24000
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

# 语气底色：语速/音高/音量单位分别是 % / Hz / %，pause 是句间额外停顿。
MOOD = {
    'cold':      {'rate': -4,  'pitch': -1, 'volume': 0,  'pause': 0.10},
    'bitter':    {'rate': -7,  'pitch': -2, 'volume': -1, 'pause': 0.18},
    'angry':     {'rate': +5,  'pitch': +2, 'volume': +7, 'pause': 0.12},
    'sarcastic': {'rate': -9,  'pitch': -3, 'volume': -1, 'pause': 0.26},
    'quiet':     {'rate': -12, 'pitch': -2, 'volume': -7, 'pause': 0.30},
    'urgent':    {'rate': +10, 'pitch': +4, 'volume': +6, 'pause': 0.08},
    'wry':       {'rate': -5,  'pitch': -1, 'volume': 0,  'pause': 0.20},
    'tired':     {'rate': -13, 'pitch': -4, 'volume': -5, 'pause': 0.26},
    'tense':     {'rate': +3,  'pitch': +1, 'volume': +2, 'pause': 0.12},
}

STRONG = re.compile(r'他妈的|屁|孙子|寒酸|吃土|没了|别抬头|伤兵|炸了|守')
WEIGHT = re.compile(r'我哥|老百姓|城防|援军|换岗')


def parse_num(value: str) -> int:
    return int(re.sub(r'[^0-9+-]', '', value) or '0')


def split_phrases(text: str) -> list[str]:
    # 保留句尾标点，切在中文标点上；纯标点不送 TTS。
    parts = re.findall(r'[^，。！？；…]+[，。！？；…]*', text)
    out = []
    for part in parts:
        part = part.strip()
        if part and re.search(r'[一-鿿A-Za-z0-9]', part):
            out.append(part)
    return out or [text]


def settings_for(job: dict, phrase: str, index: int, count: int) -> dict:
    mood = MOOD.get(job.get('mood', 'cold'), MOOD['cold'])
    rate = parse_num(job.get('rate', '+0%')) + mood['rate']
    pitch = parse_num(job.get('pitch', '+0Hz')) + mood['pitch']
    volume = parse_num(job.get('volume', '+0%')) + mood['volume']

    if count > 1:
        if index == 0:
            rate -= 2
            pitch -= 1
        if index == count - 1:
            rate -= 2
            volume += 2
            if '？' in phrase:
                pitch += 3
            if '！' in phrase:
                volume += 4
                rate += 2
    if STRONG.search(phrase):
        volume += 3
        rate += 1
    if WEIGHT.search(phrase):
        rate -= 3
        pitch -= 1
        volume -= 1

    rate = max(-28, min(20, rate))
    pitch = max(-10, min(10, pitch))
    volume = max(-12, min(12, volume))

    pause = 0.16
    if '……' in phrase:
        pause = 0.50
    elif '？' in phrase:
        pause = 0.30
    elif '！' in phrase:
        pause = 0.24
    elif '。' in phrase:
        pause = 0.30
    elif '，' in phrase:
        pause = 0.14
    pause += mood['pause'] * 0.6

    return {
        'rate': rate, 'pitch': pitch, 'volume': volume,
        'pause': pause, 'pause_before': 0.28 if phrase.startswith('……') else 0.0,
    }


def silence(seconds: float) -> np.ndarray:
    return np.zeros(max(0, int(seconds * SR)), dtype=np.float32)


def breath(seed: int, level: float = 0.030) -> np.ndarray:
    n = int(0.34 * SR)
    rng = np.random.default_rng(seed)
    noise = rng.standard_normal(n)
    kernel = np.hanning(64)
    kernel /= kernel.sum()
    noise = np.convolve(noise, kernel, mode='same')
    env = np.sin(np.linspace(0, np.pi, n)) ** 2
    return (noise * env * level * 32767).astype(np.float32)


def decode(path: str) -> np.ndarray:
    cmd = [
        FFMPEG, '-v', 'error', '-i', path,
        '-f', 's16le', '-acodec', 'pcm_s16le', '-ac', '1', '-ar', str(SR), '-',
    ]
    data = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(data, dtype=np.int16).astype(np.float32)


def trim(x: np.ndarray) -> np.ndarray:
    if x.size == 0:
        return x
    idx = np.where(np.abs(x) > 300)[0]
    if idx.size == 0:
        return x
    a = max(0, idx[0] - int(0.025 * SR))
    b = min(x.size, idx[-1] + int(0.04 * SR))
    x = x[a:b].copy()
    fade = max(1, int(0.006 * SR))
    if x.size > fade * 2:
        x[:fade] *= np.linspace(0, 1, fade, dtype=np.float32)
        x[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)
    # 不逐句拉平响度，否则句与句之间的强弱会被抹掉。
    return x


async def synth(job: dict, phrase: str, setting: dict, path: str) -> None:
    last = None
    for attempt in range(3):
        try:
            communicate = edge_tts.Communicate(
                phrase, job['voice'],
                rate=f"{setting['rate']:+d}%",
                pitch=f"{setting['pitch']:+d}Hz",
                volume=f"{setting['volume']:+d}%",
            )
            await communicate.save(path)
            if os.path.getsize(path) < 500:
                raise RuntimeError('empty audio')
            return
        except Exception as exc:  # 网络抖动重试，别整批失败
            last = exc
            await asyncio.sleep(0.8 + attempt)
    raise RuntimeError(f"segment failed: {last}")


async def build(job: dict, index: int, temp: str) -> float:
    phrases = split_phrases(job['text'])
    pieces = []
    if job.get('mood') in ('angry', 'tired', 'quiet', 'tense') and len(job['text']) > 7:
        pieces.extend([silence(0.12), breath(index + 17), silence(0.10)])
    for i, phrase in enumerate(phrases):
        setting = settings_for(job, phrase, i, len(phrases))
        if i == 0 and job['text'].startswith('……'):
            pieces.append(silence(0.38))
        if setting['pause_before']:
            pieces.append(silence(setting['pause_before']))
        path = os.path.join(temp, f"{job['id']}-{i}.mp3")
        await synth(job, phrase, setting, path)
        pieces.append(trim(decode(path)))
        pieces.append(silence(setting['pause']))
        await asyncio.sleep(0.12)

    # 去掉最后一个句间停顿，留一点收尾
    if pieces:
        pieces = pieces[:-1]
    audio = np.concatenate([p for p in pieces if p.size > 0])
    # 按情绪给不同目标响度：愤怒更顶，低落/耳语更轻。
    # 这样句与句之间的强弱不会被“全都拉到同一响度”抹掉。
    target = {
        'quiet': 0.058, 'tired': 0.066, 'sarcastic': 0.070,
        'bitter': 0.074, 'wry': 0.074, 'cold': 0.074,
        'tense': 0.078, 'angry': 0.086, 'urgent': 0.086,
    }.get(job.get('mood', 'cold'), 0.075)
    rms = float(np.sqrt(np.mean(audio * audio))) if audio.size else 0.0
    if rms > 0:
        audio *= (target * 32767) / rms
    peak = float(np.max(np.abs(audio))) if audio.size else 0.0
    if peak > 0.92 * 32767:
        audio *= (0.92 * 32767) / peak
    pcm = np.clip(audio, -32768, 32767).astype('<i2').tobytes()

    out_path = os.path.join(OUT, f"{job['id']}.mp3")
    cmd = [
        FFMPEG, '-y', '-v', 'error',
        '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0',
        '-af', 'highpass=f=70,lowpass=f=10000,alimiter=limit=0.95',
        '-codec:a', 'libmp3lame', '-b:a', '64k', out_path,
    ]
    subprocess.run(cmd, input=pcm, check=True, capture_output=True)
    return round(MP3(out_path).info.length, 2)


async def main() -> int:
    jobs = json.load(open(sys.argv[1], encoding='utf-8'))
    os.makedirs(OUT, exist_ok=True)
    durations = {}
    failed = 0
    temp = tempfile.mkdtemp(prefix='beiling-voice-')
    try:
        for index, job in enumerate(jobs):
            try:
                length = await build(job, index, temp)
                durations[job['id']] = length
                print(f"{job['id']:16s} {length:5.2f}s  {job['mood']:9s} {job['voice']}", flush=True)
            except Exception as exc:
                failed += 1
                print(f"FAIL {job['id']}: {exc}", file=sys.stderr, flush=True)
            await asyncio.sleep(0.2)
    finally:
        shutil.rmtree(temp, ignore_errors=True)

    with open(os.path.join(OUT, 'durations.json'), 'w', encoding='utf-8') as f:
        json.dump(durations, f, ensure_ascii=False, indent=2)
    return 1 if failed else 0


if __name__ == '__main__':
    raise SystemExit(asyncio.run(main()))
