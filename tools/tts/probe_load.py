import os
import time

import numpy as np
import torch
import torchaudio
import ChatTTS

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HF_CACHE = os.path.join(ROOT, 'tools', 'tts', 'hf')
OUT = os.path.join(ROOT, 'evidence', 'voice-probe')
os.makedirs(HF_CACHE, exist_ok=True)
os.makedirs(OUT, exist_ok=True)

t0 = time.time()
chat = ChatTTS.Chat()
ok = chat.load(
    source='huggingface',
    custom_path=HF_CACHE,
    device=torch.device('cpu'),
    compile=False,
)
print('load', ok, f'{time.time() - t0:.1f}s', flush=True)
if not ok:
    raise SystemExit(2)

spk = chat.sample_random_speaker()
params = ChatTTS.Chat.InferCodeParams(
    spk_emb=spk,
    temperature=0.3,
    top_P=0.7,
    top_K=20,
)
t1 = time.time()
wavs = chat.infer(
    '他妈的，这风往骨头缝里钻。脚趾头都没感觉了。',
    params_infer_code=params,
    do_text_normalization=True,
)
print('infer', f'{time.time() - t1:.1f}s', type(wavs), len(wavs), flush=True)
a = np.asarray(wavs[0], dtype=np.float32)
print('audio', a.shape, a.dtype, float(np.abs(a).max()), flush=True)
path = os.path.join(OUT, 'chattts-smoke.wav')
torchaudio.save(path, torch.from_numpy(a).unsqueeze(0), 24000)
print('saved', path, flush=True)
