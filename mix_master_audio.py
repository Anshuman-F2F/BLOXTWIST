"""
ROBLOXDUDE v2 Master Audio Mixer
Mixes narration clips, background music, and SFX into audio/master_audio.wav (48kHz stereo)
with smooth sidechain ducking, dramatic silence windows, and mobile-punchy loudness.
"""
import argparse
import json
import os
import numpy as np
from scipy.io import wavfile

SR = 48000
ROOT = os.path.dirname(os.path.abspath(__file__))
AUDIO_DIR = os.path.join(ROOT, "audio")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--episode", default="episodes/door_countdown.json")
    args = p.parse_args()

    with open(args.episode, "r", encoding="utf-8") as f:
        ep = json.load(f)

    dur = float(ep.get("duration", 45.0))
    timeline_path = os.path.join(AUDIO_DIR, "timeline.json")
    seg_map = {}
    if os.path.exists(timeline_path):
        with open(timeline_path, "r", encoding="utf-8") as tf:
            tl = json.load(tf)
        if tl.get("episode") == ep.get("id"):
            dur = float(tl.get("duration", dur))
            seg_map = {s["id"]: s for s in tl.get("segments", [])}

    n_samples = int(SR * dur)
    _, music = wavfile.read(os.path.join(AUDIO_DIR, "music.wav"))
    _, sfx = wavfile.read(os.path.join(AUDIO_DIR, "sfx.wav"))

    def fit_len(arr):
        a = arr.astype(np.float32) / 32767.0
        if len(a) >= n_samples:
            return a[:n_samples]
        out = np.zeros((n_samples, 2), dtype=np.float32)
        out[: len(a)] = a
        return out

    music = fit_len(music)
    sfx = fit_len(sfx)

    voice = np.zeros((n_samples, 2), dtype=np.float32)
    voice_env = np.zeros(n_samples, dtype=np.float32)

    with open(os.path.join(AUDIO_DIR, "narration_meta.json"), "r", encoding="utf-8") as f:
        meta = json.load(f)

    for seg in meta:
        wav_path = seg["wav"]
        if not os.path.exists(wav_path):
            wav_path = os.path.join(AUDIO_DIR, os.path.basename(wav_path))
        _, v = wavfile.read(wav_path)
        v = v.astype(np.float32) / 32767.0
        peak = np.max(np.abs(v)) + 1e-6
        v = v * (0.94 / peak)
        i0 = int(float(seg["start"]) * SR)
        i1 = min(n_samples, i0 + len(v))
        if i1 > i0:
            seg_v = v[: i1 - i0]
            voice[i0:i1, 0] += seg_v
            voice[i0:i1, 1] += seg_v
            voice_env[i0:i1] = 1.0

    win = int(0.16 * SR)
    duck = np.convolve(voice_env, np.ones(win, dtype=np.float32) / win, mode="same")
    music_gain = 0.34 * (1.0 - 0.66 * np.clip(duck * 1.45, 0, 1))

    for w0, w1 in ep.get("silenceWindows", []):
        music_gain[max(0, int(float(w0) * SR)) : min(n_samples, int(float(w1) * SR))] = 0.0

    for sid in ep.get("silenceSegs", []):
        if sid in seg_map:
            w0 = int(max(0.0, seg_map[sid]["start"] - 0.25) * SR)
            w1 = int(min(dur, seg_map[sid]["start"] + 0.35) * SR)
            music_gain[w0:w1] = 0.0

    mix = voice * 1.12 + music * music_gain[:, None] + sfx * 0.68
    mix = np.tanh(mix * 1.18) * 0.96
    out_path = os.path.join(AUDIO_DIR, "master_audio.wav")
    wavfile.write(out_path, SR, (mix * 32767).astype(np.int16))
    print(f"Saved {out_path} ({dur:.2f}s, peak={np.max(np.abs(mix)):.3f})")


if __name__ == "__main__":
    main()
