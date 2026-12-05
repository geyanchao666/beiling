"""ChatTTS 音色/情绪样片。

不碰游戏资源，只往 evidence/voice-probe/ 写样片：
- 6 个候选音色，同一句苦寒台词；
- 每个音色再读一句“吃土”台词，用来听情绪差别；
- 打印每个音色的中位基频，方便区分老兵/新兵候选。
"""
import json
import os
import subprocess
import time

import imageio_ffmpeg
import numpy as np
import scipy.io.wavfile
import torch
import torchaudio
import ChatTTS

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HF_CACHE = os.path.join(ROOT, 'tools', 'tts', 'hf')
OUT = os.path.join(ROOT, 'evidence', 'voice-probe')
os.makedirs(OUT, exist_ok=True)

SEEDS = [2222, 6653, 7869, 6666, 1234, 8888]
LINES = {
    'bitter': '他妈的，这风往骨头缝里钻。脚趾头都没感觉了。',
    'sarcastic': '这下好了，补给线都没了，以后可以吃土了。',
}
SR = 24000
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()


def trim(a: np.ndarray) -> np.ndarray:
    idx = np.where(np.abs(a) > 0.008)[0]
    if idx.size == 0:
        return a
    a0 = max(0, idx[0] - int(0.03 * SR))
    a1 = min(a.size, idx[-1] + int(0.08 * SR))
    return a[a0:a1].copy()


def level(a: np.ndarray, target: float = 0.072) -> np.ndarray:
    rms = float(np.sqrt(np.mean(a * a))) if a.size else 0.0
    if rms > 0:
        a = a * (target / rms)
    peak = float(np.max(np.abs(a))) if a.size else 0.0
    if peak > 0.93:
        a = a * (0.93 / peak)
    return a


def f0_median(a: np.ndarray) -> float:
    wav = torch.from_numpy(a).unsqueeze(0)
    try:
        f0 = torchaudio.functional.detect_pitch_frequency(
            wav, SR, frame_time=0.02, win_length=40, freq_low=60, freq_high=320
        ).flatten()
        f0 = f0[f0 > 40]
        return round(float(f0.median()), 1) if f0.numel() else 0.0
    except Exception as exc:
        print('f0 error', exc, flush=True)
        return 0.0


def save(a: np.ndarray, stem: str) -> float:
    pcm = np.clip(a * 32767, -32768, 32767).astype('<i2')
    wav_path = os.path.join(OUT, stem + '.wav')
    scipy.io.wavfile.write(wav_path, SR, pcm)
    mp3_path = os.path.join(OUT, stem + '.mp3')
    subprocess.run([
        FFMPEG, '-y', '-v', 'error', '-i', wav_path,
        '-af', 'highpass=f=70,lowpass=f=11000,alimiter=limit=0.95',
        '-codec:a', 'libmp3lame', '-b:a', '64k', mp3_path,
    ], check=True, capture_output=True)
    os.remove(wav_path)
    return round(len(a) / SR, 2)


def main() -> int:
    t0 = time.time()
    chat = ChatTTS.Chat()
    ok = chat.load(source='huggingface', custom_path=HF_CACHE, device=torch.device('cpu'))
    print('load', ok, f'{time.time() - t0:.1f}s', flush=True)
    if not ok:
        return 2

    meta = []
    for seed in SEEDS:
        torch.manual_seed(seed)
        np.random.seed(seed)
        spk = chat.sample_random_speaker()
        entry = {'seed': seed, 'spk': spk, 'clips': {}}
        for mood, text in LINES.items():
            t1 = time.time()
            wavs = chat.infer(
                text,
                params_refine_text=ChatTTS.Chat.RefineTextParams(
                    prompt='[oral_3][laugh_0][break_4]',
                    temperature=0.7,
                    top_P=0.7,
                    top_K=20,
                    show_tqdm=False,
                    manual_seed=seed + 11,
                ),
                params_infer_code=ChatTTS.Chat.InferCodeParams(
                    spk_emb=spk,
                    prompt='[speed_5]',
                    temperature=0.3,
                    top_P=0.7,
                    top_K=20,
                    show_tqdm=False,
                    manual_seed=seed + 23,
                ),
            )
            a = trim(np.asarray(wavs[0], dtype=np.float32))
            a = level(a)
            dur = save(a, f'seed-{seed}-{mood}')
            f0 = f0_median(a)
            entry['clips'][mood] = {'file': f'seed-{seed}-{mood}.mp3', 'dur': dur, 'f0': f0}
            print(f'seed {seed} {mood:9s} {dur:5.2f}s f0 {f0:6.1f}Hz {time.time() - t1:5.1f}s', flush=True)
        meta.append(entry)
        with open(os.path.join(OUT, 'speakers.json'), 'w', encoding='utf-8') as f:
            json.dump(meta, f, ensure_ascii=False, indent=2)
    print('done', f'{time.time() - t0:.1f}s', flush=True)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
