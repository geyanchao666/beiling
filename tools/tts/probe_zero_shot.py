"""用你唯一认可的那条“吃土”当参考，试 ChatTTS 零样本复用同一个人的语气。

参考：evidence/voice-probe/seed-7869-sarcastic.mp3
只生成 3 句，先判断这条路线值不值得继续。
"""
import os
import subprocess
import time

import imageio_ffmpeg
import numpy as np
import scipy.io.wavfile
import torch
import ChatTTS

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HF_CACHE = os.path.join(ROOT, 'tools', 'tts', 'hf')
PROBE = os.path.join(ROOT, 'evidence', 'voice-probe')
OUT = os.path.join(PROBE, 'zero')
os.makedirs(OUT, exist_ok=True)
SR = 24000
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
REF_MP3 = os.path.join(PROBE, 'seed-7869-sarcastic.mp3')
REF_TEXT = '这下好了，补给线都没了，以后可以吃土了。'
LINES = {
    'trench-1': '他妈的，这风往骨头缝里钻。脚趾头都没感觉了。',
    'map-2': '守到河开。冰化了，船就能进来。',
    'trench-end-3': '炮。别抬头。',
}


def decode(path: str) -> np.ndarray:
    cmd = [FFMPEG, '-v', 'error', '-i', path, '-f', 's16le', '-acodec', 'pcm_s16le', '-ac', '1', '-ar', str(SR), '-']
    data = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(data, dtype=np.int16).astype(np.float32) / 32768.0


def trim(a: np.ndarray) -> np.ndarray:
    idx = np.where(np.abs(a) > 0.006)[0]
    if idx.size == 0:
        return a
    return a[max(0, idx[0] - int(0.03 * SR)):min(a.size, idx[-1] + int(0.06 * SR))].copy()


def save(a: np.ndarray, stem: str) -> float:
    pcm = np.clip(a * 32767, -32768, 32767).astype('<i2').tobytes()
    path = os.path.join(OUT, stem + '.mp3')
    subprocess.run([
        FFMPEG, '-y', '-v', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0',
        '-af', 'highpass=f=70,lowpass=f=11000,alimiter=limit=0.95',
        '-codec:a', 'libmp3lame', '-b:a', '64k', path,
    ], input=pcm, check=True, capture_output=True)
    return round(len(a) / SR, 2)


def main() -> int:
    t0 = time.time()
    chat = ChatTTS.Chat()
    if not chat.load(source='huggingface', custom_path=HF_CACHE, device=torch.device('cpu')):
        return 2
    print('loaded', f'{time.time() - t0:.1f}s', flush=True)

    ref = decode(REF_MP3)
    print('ref', len(ref) / SR, 's', float(np.abs(ref).max()), flush=True)
    spk_smp = chat.sample_audio_speaker(ref)
    print('spk_smp chars', len(spk_smp), flush=True)

    for lid, text in LINES.items():
        t1 = time.time()
        wavs = chat.infer(
            text,
            params_refine_text=ChatTTS.Chat.RefineTextParams(
                prompt='[oral_3][laugh_0][break_5]',
                temperature=0.7, top_P=0.7, top_K=20,
                show_tqdm=False, manual_seed=7879,
            ),
            params_infer_code=ChatTTS.Chat.InferCodeParams(
                spk_smp=spk_smp,
                txt_smp=REF_TEXT,
                prompt='[speed_5]',
                temperature=0.3, top_P=0.7, top_K=20,
                show_tqdm=False, manual_seed=7902,
            ),
        )
        a = trim(np.asarray(wavs[0], dtype=np.float32))
        a = a * (0.072 / max(1e-9, float(np.sqrt(np.mean(a * a)))))
        peak = float(np.max(np.abs(a)))
        if peak > 0.93:
            a *= 0.93 / peak
        dur = save(a, lid)
        print(f'{lid:14s} {dur:5.2f}s {time.time() - t1:5.1f}s', flush=True)
    print('done', f'{time.time() - t0:.1f}s', flush=True)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
