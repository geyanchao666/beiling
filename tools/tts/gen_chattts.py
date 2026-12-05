"""用 ChatTTS 生成序幕 23 句，替换 assets/voice/ 下的 Edge 语音。

用法：
  python tools/tts/gen_chattts.py --cast tools/tts/cast.json
  python tools/tts/gen_chattts.py --cast tools/tts/cast.json --out-dir evidence/voice-probe/final

cast.json 里每个角色给 seed / speed，可选 spk（probe_speakers.py 导出的音色码）。
台词从 tools/tts/lines.json 读（由 export-lines.mjs 从 introDialogue.js 导出）。
"""
import argparse
import json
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
PROBE = os.path.join(ROOT, 'evidence', 'voice-probe', 'speakers.json')
DEFAULT_OUT = os.path.join(ROOT, 'assets', 'voice')
SR = 24000
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

# mood -> (语速偏移, oral, break)
MOOD = {
    'cold': (-1, 2, 4),
    'bitter': (-1, 3, 4),
    'angry': (1, 2, 2),
    'sarcastic': (-1, 3, 5),
    'quiet': (-2, 4, 6),
    'urgent': (1, 1, 2),
    'wry': (-1, 3, 4),
    'tired': (-2, 4, 6),
    'tense': (0, 2, 3),
}
TEMP = {'angry': 0.35, 'urgent': 0.35, 'sarcastic': 0.35}


def trim(a: np.ndarray) -> np.ndarray:
    idx = np.where(np.abs(a) > 0.006)[0]
    if idx.size == 0:
        return a
    a0 = max(0, idx[0] - int(0.03 * SR))
    a1 = min(a.size, idx[-1] + int(0.06 * SR))
    return a[a0:a1].copy()


def f0_median(a: np.ndarray) -> float:
    import torchaudio
    try:
        f0 = torchaudio.functional.detect_pitch_frequency(
            torch.from_numpy(a).unsqueeze(0), SR,
            frame_time=0.02, win_length=40, freq_low=60, freq_high=320,
        ).flatten()
        f0 = f0[f0 > 40]
        return round(float(f0.median()), 1) if f0.numel() else 0.0
    except Exception:
        return 0.0


def encode(a: np.ndarray, path: str) -> float:
    pcm = np.clip(a * 32767, -32768, 32767).astype('<i2').tobytes()
    subprocess.run([
        FFMPEG, '-y', '-v', 'error',
        '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', 'pipe:0',
        '-af', 'highpass=f=70,lowpass=f=11000,alimiter=limit=0.95',
        '-codec:a', 'libmp3lame', '-b:a', '64k', path,
    ], input=pcm, check=True, capture_output=True)
    return round(len(a) / SR, 2)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--cast', required=True)
    ap.add_argument('--out-dir', default=DEFAULT_OUT)
    ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--dry-run', action='store_true')
    args = ap.parse_args()

    lines = json.load(open(os.path.join(ROOT, 'tools', 'tts', 'lines.json'), encoding='utf-8'))
    cast = json.load(open(args.cast, encoding='utf-8'))
    by_seed = {}
    if os.path.exists(PROBE):
        for item in json.load(open(PROBE, encoding='utf-8')):
            by_seed[item['seed']] = item['spk']

    for who, cfg in cast.items():
        if 'seed' not in cfg or 'speed' not in cfg:
            raise SystemExit(f'cast {who} needs seed and speed')
    if args.limit:
        lines = lines[:args.limit]

    if args.dry_run:
        for line in lines:
            cfg = cast[line['who']]
            ds, oral, brk = MOOD.get(line.get('mood', 'cold'), MOOD['cold'])
            speed = max(2, min(8, cfg['speed'] + ds))
            print(f"{line['id']:14s} {line['who']} speed_{speed} oral_{oral} break_{brk}")
        return 0

    os.makedirs(args.out_dir, exist_ok=True)
    t0 = time.time()
    chat = ChatTTS.Chat()
    if not chat.load(source='huggingface', custom_path=HF_CACHE, device=torch.device('cpu')):
        return 2
    print('loaded', f'{time.time() - t0:.1f}s', flush=True)

    raw = []
    for line in lines:
        cfg = cast[line['who']]
        spk = cfg.get('spk') or by_seed.get(cfg['seed'])
        if not spk:
            torch.manual_seed(cfg['seed'])
            np.random.seed(cfg['seed'])
            spk = chat.sample_random_speaker()
        ds, oral, brk = MOOD.get(line.get('mood', 'cold'), MOOD['cold'])
        speed = max(2, min(8, cfg['speed'] + ds))
        t1 = time.time()
        wavs = chat.infer(
            line['text'],
            params_refine_text=ChatTTS.Chat.RefineTextParams(
                prompt=f'[oral_{oral}][laugh_0][break_{brk}]',
                temperature=0.7, top_P=0.7, top_K=20,
                show_tqdm=False, manual_seed=cfg['seed'] + 11,
            ),
            params_infer_code=ChatTTS.Chat.InferCodeParams(
                spk_emb=spk,
                prompt=f'[speed_{speed}]',
                temperature=TEMP.get(line.get('mood', 'cold'), 0.3),
                top_P=0.7, top_K=20, repetition_penalty=1.05,
                show_tqdm=False, manual_seed=cfg['seed'] + 23,
            ),
        )
        a = trim(np.asarray(wavs[0], dtype=np.float32))
        raw.append((line, a))
        print(f"{line['id']:14s} {len(a) / SR:5.2f}s f0 {f0_median(a):6.1f} {time.time() - t1:5.1f}s", flush=True)

    # 统一增益，保留句与句之间的强弱，不逐句拉平。
    rms = np.array([np.sqrt(np.mean(a * a)) for _, a in raw if a.size], dtype=np.float64)
    gain = 0.072 / max(1e-9, float(np.median(rms)))
    durations = {}
    meta = []
    for line, a in raw:
        a = a * gain
        peak = float(np.max(np.abs(a))) if a.size else 0.0
        if peak > 0.93:
            a = a * (0.93 / peak)
        dur = encode(a, os.path.join(args.out_dir, f"{line['id']}.mp3"))
        durations[line['id']] = dur
        meta.append({'id': line['id'], 'who': line['who'], 'mood': line.get('mood'), 'dur': dur})
        print(f"write {line['id']:14s} {dur:5.2f}s", flush=True)

    with open(os.path.join(args.out_dir, 'durations.json'), 'w', encoding='utf-8') as f:
        json.dump(durations, f, ensure_ascii=False, indent=2)
    with open(os.path.join(args.out_dir, 'chattts-meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    print('done', f'{time.time() - t0:.1f}s', flush=True)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
