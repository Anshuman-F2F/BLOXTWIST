"""
Mixes narration clips (audio/narration_meta.json), background music (audio/music.wav),
and SFX (audio/sfx.wav) into audio/master_audio.wav (48kHz stereo) with smooth
sidechain ducking and optional silence windows for dramatic plot twists.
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
    p.add_argument("--episode", default="episodes/last_voicemail.json")
    args = p.parse_args()

    with open(args.episode, "r") as f:
        ep = json.load(f)

    dur = float(ep.get("duration", 60.0))
    n_samples = int(SR * dur)
    silence_windows = ep.get("silenceWindows", [])

    _, music = wavfile.read(os.path.join(AUDIO_DIR, "music.wav"))
    _, sfx = wavfile.read(os.path.join(AUDIO_DIR, "sfx.wav"))
    music = music.astype(np.float32)[:n_samples] / 32767.0
    sfx = sfx.astype(np.float32)[:n_samples] / 32767.0

    voice = np.zeros((n_samples, 2), dtype=np.float32)
    voice_env = np.zeros(n_samples, dtype=np.float32)

    with open(os.path.join(AUDIO_DIR, "narration_meta.json"), "r") as f:
        meta = json.load(f)

    for seg in meta:
        wav_path = seg["wav"]
        if not os.path.exists(wav_path):
            wav_path = os.path.join(AUDIO_DIR, os.path.basename(wav_path))
        _, v = wavfile.read(wav_path)
        v = v.astype(np.float32) / 32767.0
        peak = np.max(np.abs(v)) + 1e-6
        v = v * (0.92 / peak)
        i0 = int(float(seg["start"]) * SR)
        i1 = min(n_samples, i0 + len(v))
        if i1 > i0:
            seg_v = v[: i1 - i0]
            voice[i0:i1, 0] += seg_v
            voice[i0:i1, 1] += seg_v
            voice_env[i0:i1] = 1.0

    win = int(0.18 * SR)
    duck = np.convolve(voice_env, np.ones(win, dtype=np.float32) / win, mode="same")
    music_gain = 0.36 * (1.0 - 0.64 * np.clip(duck * 1.4, 0, 1))

    for w0, w1 in silence_windows:
        music_gain[int(float(w0) * SR) : int(float(w1) * SR)] = 0.0

    mix = voice * 1.06 + music * music_gain[:, None] + sfx * 0.65
    mix = np.tanh(mix * 1.15) * 0.96
    out_path = os.path.join(AUDIO_DIR, "master_audio.wav")
    wavfile.write(out_path, SR, (mix * 32767).astype(np.int16))
    print(f"Saved {out_path} ({dur:.1f}s, peak={np.max(np.abs(mix)):.3f})")


if __name__ == "__main__":
    main()
