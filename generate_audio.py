"""
Data-driven stereo procedural music & synchronized SFX generator (48kHz WAV)
for ROBLOXDUDE Shorts. Reads duration, musicCues, and sfxCues from any episode JSON.

Supported music moods:
  warm_ambient, emotional_piano, playful_pluck, mystery_drone, horror_tension, outro_sting

Supported SFX types:
  chime, whoosh, phone_ring, heartbeat, clock_tick, riser, boom, glitch, click, bell
"""
import argparse
import json
import os
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

SR = 48000
ROOT = os.path.dirname(os.path.abspath(__file__))
AUDIO_DIR = os.path.join(ROOT, "audio")
rng = np.random.default_rng(7)


def lowpass(sig, cutoff, order=3):
    cutoff = max(30.0, min(cutoff, SR * 0.45))
    return sosfilt(butter(order, cutoff, btype="low", fs=SR, output="sos"), sig)


def highpass(sig, cutoff, order=3):
    cutoff = max(30.0, min(cutoff, SR * 0.45))
    return sosfilt(butter(order, cutoff, btype="high", fs=SR, output="sos"), sig)


def bandpass(sig, f1, f2, order=2):
    f1 = max(30.0, min(f1, SR * 0.42))
    f2 = max(f1 + 40.0, min(f2, SR * 0.45))
    return sosfilt(butter(order, [f1, f2], btype="band", fs=SR, output="sos"), sig)


def midi_freq(m):
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def add_stereo(buf, start_sec, sig, gain=1.0, pan=0.0):
    n_total = len(buf)
    i0 = int(start_sec * SR)
    if i0 >= n_total or i0 < -len(sig):
        return
    if sig.ndim == 1:
        lg = np.sqrt(0.5 * (1.0 - pan)) * gain
        rg = np.sqrt(0.5 * (1.0 + pan)) * gain
        s = np.stack([sig * lg, sig * rg], axis=1)
    else:
        s = sig * gain
    i1 = min(n_total, i0 + len(s))
    if i1 > i0:
        buf[i0:i1] += s[: i1 - i0].astype(np.float32)


def synth_pad_chord(midis, dur, bright=1100):
    n = max(1, int(dur * SR))
    t = np.arange(n, dtype=np.float32) / SR
    env = np.minimum(1.0, t / min(0.45, dur * 0.35)) * np.minimum(1.0, (dur - t) / min(0.5, dur * 0.35))
    sig = np.zeros(n, dtype=np.float32)
    for m in midis:
        f = midi_freq(m)
        sig += np.sin(2 * np.pi * f * t) * 0.55
        sig += np.sin(2 * np.pi * f * 1.004 * t) * 0.30
        sig += np.sin(2 * np.pi * f * 0.5 * t) * 0.25
    return lowpass(sig / max(1, len(midis)), bright) * env


def synth_piano_note(midi, dur=1.6):
    n = max(1, int(dur * SR))
    t = np.arange(n, dtype=np.float32) / SR
    f = midi_freq(midi)
    sig = (
        np.sin(2 * np.pi * f * t) * 0.65
        + np.sin(2 * np.pi * 2 * f * t) * 0.24 * np.exp(-t * 2.2)
        + np.sin(2 * np.pi * 3 * f * t) * 0.10 * np.exp(-t * 4.5)
    )
    env = np.minimum(1.0, t / 0.012) * np.exp(-t * 2.1)
    return lowpass(sig * env, 2400)


def synth_pluck(midi, dur=0.35):
    n = max(1, int(dur * SR))
    t = np.arange(n, dtype=np.float32) / SR
    f = midi_freq(midi)
    saw = 2.0 * ((t * f) % 1.0) - 1.0
    env = np.minimum(1.0, t / 0.006) * np.exp(-t * 8.5)
    return lowpass(saw, 1900) * env * 0.45


def render_mood(buf, start, end, mood):
    dur = end - start
    if dur <= 0.1:
        return
    if mood == "warm_ambient":
        chords = [[53, 60, 64, 69], [50, 57, 62, 65], [48, 55, 60, 64], [46, 53, 58, 62]]
        step = 3.0
        idx = 0
        t = start
        while t < end:
            c = chords[idx % len(chords)]
            d = min(step + 0.4, end - t)
            add_stereo(buf, t, synth_pad_chord(c, d, 950), gain=0.46)
            add_stereo(buf, t + 0.2, synth_piano_note(c[2] + 12, 1.8), gain=0.16, pan=-0.25)
            t += step
            idx += 1
    elif mood == "emotional_piano":
        chords = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 55, 60, 64], [55, 59, 62, 67]]
        step = 2.8
        idx = 0
        t = start
        while t < end:
            c = chords[idx % len(chords)]
            add_stereo(buf, t, synth_pad_chord(c, min(step + 0.4, end - t), 780), gain=0.35)
            for k, m in enumerate(c):
                nt = t + k * 0.36
                if nt < end:
                    add_stereo(buf, nt, synth_piano_note(m + 12, 1.7), gain=0.28, pan=(k - 1.5) * 0.22)
            t += step
            idx += 1
    elif mood == "playful_pluck":
        notes = [60, 64, 67, 72, 69, 67, 64, 62]
        step = 0.26
        idx = 0
        t = start
        while t < end:
            add_stereo(buf, t, synth_pluck(notes[idx % len(notes)], 0.28), gain=0.34, pan=np.sin(idx) * 0.4)
            if idx % 8 == 0:
                add_stereo(buf, t, synth_pad_chord([48, 55, 60], min(2.2, end - t), 1200), gain=0.24)
            t += step
            idx += 1
    elif mood == "mystery_drone":
        n = max(1, int(dur * SR))
        t = np.arange(n, dtype=np.float32) / SR
        drone = (
            np.sin(2 * np.pi * 55 * t) * 0.45
            + np.sin(2 * np.pi * 58.3 * t) * 0.25
            + np.sin(2 * np.pi * 110.2 * t) * 0.16 * (0.6 + 0.4 * np.sin(2 * np.pi * 0.3 * t))
        )
        env = np.minimum(1.0, t / 0.8) * np.minimum(1.0, (dur - t) / 0.5)
        add_stereo(buf, start, lowpass(drone * env, 420), gain=0.58)
        cur = start + 1.0
        while cur < end:
            add_stereo(buf, cur, synth_piano_note(70 if int(cur) % 2 == 0 else 69, 1.9), gain=0.14, pan=0.35)
            cur += 2.2
    elif mood == "horror_tension":
        n = max(1, int(dur * SR))
        t = np.arange(n, dtype=np.float32) / SR
        sub = np.sin(2 * np.pi * 41.2 * t) * 0.55
        screech = np.sin(2 * np.pi * (460 + 25 * np.sin(t * 2.1)) * t) * 0.08
        noise = bandpass(rng.normal(0, 1, n), 400, 1800) * 0.06
        env = np.minimum(1.0, t / 0.15) * np.minimum(1.0, (dur - t) / 0.25)
        add_stereo(buf, start, (sub + screech + noise) * env, gain=0.72)
    elif mood == "outro_sting":
        ch = [60, 64, 67, 72]
        add_stereo(buf, start, synth_pad_chord(ch, min(dur, 4.5), 2200), gain=0.52)
        for k, m in enumerate(ch):
            add_stereo(buf, start + k * 0.09, synth_piano_note(m + 12, 1.6), gain=0.32, pan=(k - 1.5) * 0.25)


def make_sfx(sfx_type: str):
    if sfx_type == "chime":
        n = int(0.8 * SR)
        t = np.arange(n) / SR
        return (np.sin(2 * np.pi * 1046 * t) + 0.5 * np.sin(2 * np.pi * 1568 * t)) * np.exp(-t * 4.5) * 0.55
    if sfx_type == "whoosh":
        n = int(0.45 * SR)
        t = np.arange(n) / SR
        env = np.sin(np.pi * t / 0.45) ** 2
        return bandpass(rng.normal(0, 1, n), 350, 2600) * env * 0.75
    if sfx_type == "phone_ring":
        n = int(1.1 * SR)
        t = np.arange(n) / SR
        env = (np.sin(2 * np.pi * 16 * t) > 0).astype(np.float32) * np.exp(-t * 1.1)
        return (np.sin(2 * np.pi * 440 * t) + np.sin(2 * np.pi * 480 * t)) * env * 0.35
    if sfx_type == "heartbeat":
        n = int(0.55 * SR)
        t = np.arange(n) / SR
        beat1 = np.sin(2 * np.pi * (62 * np.exp(-t * 8) + 38) * t) * np.exp(-t * 14)
        t2 = np.maximum(0, t - 0.19)
        beat2 = np.sin(2 * np.pi * (58 * np.exp(-t2 * 8) + 35) * t2) * np.exp(-t2 * 16) * (t >= 0.19)
        return (beat1 + 0.7 * beat2) * 0.9
    if sfx_type == "clock_tick":
        n = int(0.08 * SR)
        t = np.arange(n) / SR
        return highpass(rng.normal(0, 1, n), 2400) * np.exp(-t * 95) * 0.85
    if sfx_type == "riser":
        n = int(2.6 * SR)
        t = np.arange(n) / SR
        freq = 110.0 * (2.0 ** (t * 1.45))
        phase = 2 * np.pi * np.cumsum(freq) / SR
        noise = bandpass(rng.normal(0, 1, n), 600, 4200) * 0.3
        env = (t / 2.6) ** 2.1
        return (np.sin(phase) * 0.5 + noise) * env * 0.7
    if sfx_type == "boom":
        n = int(2.0 * SR)
        t = np.arange(n) / SR
        f = 95.0 * np.exp(-t * 4.5) + 30.0
        phase = 2 * np.pi * np.cumsum(f) / SR
        sub = np.sin(phase) * np.exp(-t * 1.8)
        hit = lowpass(rng.normal(0, 1, n), 450) * np.exp(-t * 10.0) * 0.6
        return np.tanh((sub + hit) * 1.6) * 0.9
    if sfx_type == "glitch":
        n = int(0.28 * SR)
        t = np.arange(n) / SR
        chop = (np.sin(2 * np.pi * 48 * t) > 0).astype(np.float32)
        return highpass(rng.normal(0, 1, n), 1800) * chop * np.exp(-t * 4) * 0.6
    if sfx_type == "click":
        n = int(0.05 * SR)
        t = np.arange(n) / SR
        return np.sin(2 * np.pi * 1400 * t) * np.exp(-t * 120) * 0.6
    if sfx_type == "bell":
        n = int(1.0 * SR)
        t = np.arange(n) / SR
        return (np.sin(2 * np.pi * 1318 * t) + 0.4 * np.sin(2 * np.pi * 2637 * t)) * np.exp(-t * 4.0) * 0.55
    return np.zeros(int(0.1 * SR), dtype=np.float32)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--episode", default="episodes/last_voicemail.json")
    args = p.parse_args()

    with open(args.episode, "r") as f:
        ep = json.load(f)

    dur = float(ep.get("duration", 60.0))
    n = int(SR * dur)
    music = np.zeros((n, 2), dtype=np.float32)
    sfx = np.zeros((n, 2), dtype=np.float32)

    for cue in ep.get("musicCues", []):
        render_mood(music, float(cue["start"]), float(cue["end"]), cue.get("mood", "warm_ambient"))

    for cue in ep.get("sfxCues", []):
        sig = make_sfx(cue.get("type", "chime"))
        add_stereo(sfx, float(cue["time"]), sig, gain=float(cue.get("gain", 0.55)), pan=float(cue.get("pan", 0.0)))

    os.makedirs(AUDIO_DIR, exist_ok=True)
    music = np.tanh(music * 1.1) * 0.92
    sfx = np.tanh(sfx * 1.15) * 0.94

    m_path = os.path.join(AUDIO_DIR, "music.wav")
    s_path = os.path.join(AUDIO_DIR, "sfx.wav")
    wavfile.write(m_path, SR, (music * 32767).astype(np.int16))
    wavfile.write(s_path, SR, (sfx * 32767).astype(np.int16))
    print(f"Saved {m_path} and {s_path} ({dur:.1f}s @ {SR}Hz)")


if __name__ == "__main__":
    main()
