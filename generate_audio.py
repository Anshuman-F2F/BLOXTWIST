"""
ROBLOXDUDE v2 Procedural Stereo Music & Synchronized SFX Generator (48kHz WAV)
Supports auto-alignment via `atSeg` (reads audio/timeline.json) AND manual `time` / `start` / `end`.

Music moods (11):
  warm_ambient, emotional_piano, playful_pluck, mystery_drone, horror_tension, outro_sting,
  phonk_pulse, whimsical_town, sad_musicbox, epic_rise, chase_beat

SFX types (26+):
  chime, whoosh, phone_ring, heartbeat, clock_tick, riser, boom, glitch, click, bell,
  door_creak, door_slam, pop, cash, level_up, thunder, alarm, step, coin,
  sneeze, bounce, ding, reverse_suck, camera_flash, earthquake, rain_ambience, vine_boom, gasp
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


def synth_musicbox(midi, dur=1.1):
    n = max(1, int(dur * SR))
    t = np.arange(n, dtype=np.float32) / SR
    f = midi_freq(midi)
    sig = (
        np.sin(2 * np.pi * f * t) * 0.58
        + np.sin(2 * np.pi * 3.01 * f * t) * 0.26 * np.exp(-t * 5.0)
        + np.sin(2 * np.pi * 5.03 * f * t) * 0.10 * np.exp(-t * 9.0)
    )
    return sig * np.minimum(1.0, t / 0.004) * np.exp(-t * 2.8)


def synth_pluck(midi, dur=0.35):
    n = max(1, int(dur * SR))
    t = np.arange(n, dtype=np.float32) / SR
    f = midi_freq(midi)
    saw = 2.0 * ((t * f) % 1.0) - 1.0
    env = np.minimum(1.0, t / 0.006) * np.exp(-t * 8.5)
    return lowpass(saw, 1900) * env * 0.45


def synth_cowbell(midi, dur=0.20):
    n = max(1, int(dur * SR))
    t = np.arange(n, dtype=np.float32) / SR
    f = midi_freq(midi)
    sq1 = np.sign(np.sin(2 * np.pi * f * t))
    sq2 = np.sign(np.sin(2 * np.pi * (f * 1.498) * t))
    return bandpass((sq1 + sq2) * 0.35, 700, 3200) * np.exp(-t * 14.0)


def synth_kick(dur=0.28):
    n = max(1, int(dur * SR))
    t = np.arange(n, dtype=np.float32) / SR
    f = 135.0 * np.exp(-t * 18.0) + 42.0
    phase = 2 * np.pi * np.cumsum(f) / SR
    return np.tanh(np.sin(phase) * np.exp(-t * 9.5) * 1.7) * 0.85


def render_mood(buf, start, end, mood):
    dur = end - start
    if dur <= 0.1:
        return
    if mood == "warm_ambient":
        chords = [[53, 60, 64, 69], [50, 57, 62, 65], [48, 55, 60, 64], [46, 53, 58, 62]]
        step, idx, t = 3.0, 0, start
        while t < end:
            c = chords[idx % len(chords)]
            add_stereo(buf, t, synth_pad_chord(c, min(step + 0.4, end - t), 950), gain=0.46)
            add_stereo(buf, t + 0.2, synth_piano_note(c[2] + 12, 1.8), gain=0.16, pan=-0.25)
            t += step
            idx += 1
    elif mood == "emotional_piano":
        chords = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 55, 60, 64], [55, 59, 62, 67]]
        step, idx, t = 2.8, 0, start
        while t < end:
            c = chords[idx % len(chords)]
            add_stereo(buf, t, synth_pad_chord(c, min(step + 0.4, end - t), 780), gain=0.35)
            for k, m in enumerate(c):
                nt = t + k * 0.36
                if nt < end:
                    add_stereo(buf, nt, synth_piano_note(m + 12, 1.7), gain=0.28, pan=(k - 1.5) * 0.22)
            t += step
            idx += 1
    elif mood == "sad_musicbox":
        notes = [76, 72, 69, 72, 74, 69, 65, 69, 72, 67, 64, 67, 71, 67, 62, 67]
        step, idx, t = 0.48, 0, start
        while t < end:
            add_stereo(buf, t, synth_musicbox(notes[idx % len(notes)], 1.2), gain=0.30, pan=np.sin(idx * 0.7) * 0.3)
            if idx % 4 == 0:
                root = notes[idx % len(notes)] - 24
                add_stereo(buf, t, synth_pad_chord([root, root + 7], min(2.0, end - t), 620), gain=0.28)
            t += step
            idx += 1
    elif mood in ("playful_pluck", "whimsical_town"):
        notes = [60, 64, 67, 72, 69, 67, 64, 62] if mood == "playful_pluck" else [64, 67, 71, 74, 72, 69, 67, 71]
        step, idx, t = 0.25, 0, start
        while t < end:
            add_stereo(buf, t, synth_pluck(notes[idx % len(notes)], 0.28), gain=0.34, pan=np.sin(idx) * 0.4)
            if idx % 8 == 0:
                add_stereo(buf, t, synth_pad_chord([48, 55, 60], min(2.2, end - t), 1200), gain=0.24)
            t += step
            idx += 1
    elif mood == "phonk_pulse":
        # Royalty-free procedural phonk-inspired cowbell + 808 bounce (130 BPM)
        beat = 60.0 / 130.0
        mel = [74, 74, 77, 76, 74, 72, 74, 79]
        idx, t = 0, start
        while t < end:
            add_stereo(buf, t, synth_kick(0.26), gain=0.58 if idx % 2 == 0 else 0.36)
            if idx % 2 == 0:
                add_stereo(buf, t, synth_cowbell(mel[(idx // 2) % len(mel)], 0.19), gain=0.30, pan=0.15)
            add_stereo(buf, t + beat * 0.5, synth_cowbell(mel[idx % len(mel)], 0.15), gain=0.22, pan=-0.15)
            if idx % 4 == 0:
                sub_f = midi_freq(38 if (idx // 4) % 2 == 0 else 41)
                n_sub = int(min(beat * 4, end - t) * SR)
                ts = np.arange(n_sub, dtype=np.float32) / SR
                add_stereo(buf, t, np.tanh(np.sin(2 * np.pi * sub_f * ts) * 1.9) * 0.30)
            t += beat
            idx += 1
    elif mood == "chase_beat":
        beat = 60.0 / 142.0
        idx, t = 0, start
        while t < end:
            add_stereo(buf, t, synth_kick(0.20), gain=0.52)
            add_stereo(buf, t + beat * 0.5, synth_pluck(45 + (idx % 4) * 3, 0.22), gain=0.34, pan=(idx % 2 - 0.5) * 0.5)
            t += beat
            idx += 1
    elif mood == "epic_rise":
        n = max(1, int(dur * SR))
        t = np.arange(n, dtype=np.float32) / SR
        swell = (t / max(0.1, dur)) ** 1.3
        add_stereo(buf, start, synth_pad_chord([48, 55, 60, 64, 67], dur, 1800) * (0.4 + 0.6 * swell), gain=0.50)
        beat = 0.5
        cur = start
        while cur < end:
            add_stereo(buf, cur, synth_kick(0.22), gain=0.25 + 0.35 * ((cur - start) / max(0.1, dur)))
            cur += beat
    elif mood == "mystery_drone":
        n = max(1, int(dur * SR))
        t = np.arange(n, dtype=np.float32) / SR
        drone = (
            np.sin(2 * np.pi * 55 * t) * 0.45
            + np.sin(2 * np.pi * 58.3 * t) * 0.25
            + np.sin(2 * np.pi * 110.2 * t) * 0.16 * (0.6 + 0.4 * np.sin(2 * np.pi * 0.3 * t))
        )
        env = np.minimum(1.0, t / 0.6) * np.minimum(1.0, (dur - t) / 0.4)
        add_stereo(buf, start, lowpass(drone * env, 420), gain=0.58)
        cur = start + 0.8
        while cur < end:
            add_stereo(buf, cur, synth_piano_note(70 if int(cur) % 2 == 0 else 69, 1.8), gain=0.15, pan=0.35)
            cur += 2.1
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
        add_stereo(buf, start, synth_pad_chord(ch, min(dur, 4.0), 2200), gain=0.52)
        for k, m in enumerate(ch):
            add_stereo(buf, start + k * 0.08, synth_piano_note(m + 12, 1.5), gain=0.32, pan=(k - 1.5) * 0.25)


def make_sfx(sfx_type: str):
    if sfx_type == "chime" or sfx_type == "ding":
        n = int(0.8 * SR)
        t = np.arange(n) / SR
        return (np.sin(2 * np.pi * 1046 * t) + 0.5 * np.sin(2 * np.pi * 1568 * t)) * np.exp(-t * 4.5) * 0.55
    if sfx_type == "whoosh":
        n = int(0.40 * SR)
        t = np.arange(n) / SR
        env = np.sin(np.pi * t / 0.40) ** 2
        return bandpass(rng.normal(0, 1, n), 350, 2900) * env * 0.78
    if sfx_type == "pop":
        n = int(0.14 * SR)
        t = np.arange(n) / SR
        f = 320.0 + 980.0 * np.exp(-t * 32.0)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 28.0) * 0.85
    if sfx_type == "bounce":
        n = int(0.32 * SR)
        t = np.arange(n) / SR
        f = 220.0 + 380.0 * np.sin(np.pi * t / 0.32)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6.0) * 0.65
    if sfx_type == "coin":
        n = int(0.45 * SR)
        t = np.arange(n) / SR
        f = np.where(t < 0.09, 987.77, 1318.51)
        return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6.5) * 0.55
    if sfx_type == "cash":
        n = int(0.55 * SR)
        t = np.arange(n) / SR
        ring = np.sin(2 * np.pi * 1975 * t) + 0.5 * np.sin(2 * np.pi * 2637 * t)
        k = highpass(rng.normal(0, 1, n), 3000) * np.exp(-t * 32.0)
        return (ring * np.exp(-t * 5.0) * 0.45 + k * 0.45)
    if sfx_type == "level_up":
        n = int(0.70 * SR)
        t = np.arange(n) / SR
        f = np.select([t < 0.12, t < 0.24, t < 0.36], [523, 659, 784], default=1046)
        return synth_pluck_env(f, t, 4.5) * 0.65
    if sfx_type == "sneeze":
        n = int(0.46 * SR)
        t = np.arange(n) / SR
        burst = bandpass(rng.normal(0, 1, n), 900, 5200)
        env = np.where(t < 0.12, (t / 0.12) ** 1.5 * 0.2, np.exp(-(t - 0.12) * 10.0))
        return np.tanh(burst * env * 2.4) * 0.85
    if sfx_type == "camera_flash":
        n = int(0.35 * SR)
        t = np.arange(n) / SR
        snap = highpass(rng.normal(0, 1, n), 2200) * np.exp(-t * 55.0) * 0.9
        whine = np.sin(2 * np.pi * 3400 * t) * np.exp(-t * 8.0) * 0.15
        return snap + whine
    if sfx_type == "door_creak":
        n = int(0.9 * SR)
        t = np.arange(n) / SR
        f = 240.0 + 70.0 * np.sin(2 * np.pi * 4.5 * t) + t * 50.0
        saw = 2.0 * ((np.cumsum(f) / SR) % 1.0) - 1.0
        return bandpass(saw, 300, 1200) * np.sin(np.pi * t / 0.9) * 0.45
    if sfx_type == "door_slam":
        n = int(0.65 * SR)
        t = np.arange(n) / SR
        thud = np.sin(2 * np.pi * (85 * np.exp(-t * 14) + 32) * t) * np.exp(-t * 9.0)
        bang = lowpass(rng.normal(0, 1, n), 900) * np.exp(-t * 18.0) * 0.75
        return np.tanh((thud + bang) * 1.8) * 0.92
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
    if sfx_type == "step":
        n = int(0.14 * SR)
        t = np.arange(n) / SR
        return lowpass(rng.normal(0, 1, n), 480) * np.exp(-t * 42) * 0.8
    if sfx_type == "alarm":
        n = int(1.0 * SR)
        t = np.arange(n) / SR
        env = ((t * 4.0) % 1.0 < 0.5).astype(np.float32)
        return np.sin(2 * np.pi * 880 * t) * env * 0.42
    if sfx_type == "thunder":
        n = int(2.2 * SR)
        t = np.arange(n) / SR
        rum = lowpass(rng.normal(0, 1, n), 260) * np.exp(-t * 1.4)
        crack = bandpass(rng.normal(0, 1, n), 500, 2200) * np.exp(-t * 10.0) * 0.6
        return np.tanh((rum + crack) * 1.8) * 0.85
    if sfx_type == "earthquake":
        n = int(2.4 * SR)
        t = np.arange(n) / SR
        rum = lowpass(rng.normal(0, 1, n), 140) * (0.7 + 0.3 * np.sin(t * 9.0))
        return np.tanh(rum * np.sin(np.pi * t / 2.4) * 2.1) * 0.85
    if sfx_type == "rain_ambience":
        n = int(4.0 * SR)
        t = np.arange(n) / SR
        env = np.minimum(1.0, t / 0.3) * np.minimum(1.0, (4.0 - t) / 0.3)
        return bandpass(rng.normal(0, 1, n), 900, 4800) * env * 0.22
    if sfx_type == "riser":
        n = int(2.2 * SR)
        t = np.arange(n) / SR
        freq = 110.0 * (2.0 ** (t * 1.65))
        phase = 2 * np.pi * np.cumsum(freq) / SR
        noise = bandpass(rng.normal(0, 1, n), 600, 4200) * 0.3
        env = (t / 2.2) ** 2.0
        return (np.sin(phase) * 0.5 + noise) * env * 0.72
    if sfx_type == "reverse_suck":
        n = int(0.85 * SR)
        t = np.arange(n) / SR
        sig = bandpass(rng.normal(0, 1, n), 400, 3600) * ((t / 0.85) ** 2.5)
        return sig * 0.78
    if sfx_type in ("boom", "vine_boom"):
        n = int(2.0 * SR)
        t = np.arange(n) / SR
        f = (115.0 if sfx_type == "vine_boom" else 95.0) * np.exp(-t * 4.5) + 30.0
        phase = 2 * np.pi * np.cumsum(f) / SR
        sub = np.sin(phase) * np.exp(-t * 1.7)
        hit = lowpass(rng.normal(0, 1, n), 450) * np.exp(-t * 10.0) * 0.65
        return np.tanh((sub + hit) * 1.8) * 0.94
    if sfx_type == "glitch":
        n = int(0.28 * SR)
        t = np.arange(n) / SR
        chop = (np.sin(2 * np.pi * 48 * t) > 0).astype(np.float32)
        return highpass(rng.normal(0, 1, n), 1800) * chop * np.exp(-t * 4) * 0.6
    if sfx_type == "gasp":
        n = int(0.32 * SR)
        t = np.arange(n) / SR
        return bandpass(rng.normal(0, 1, n), 900, 3200) * np.sin(np.pi * t / 0.32) * 0.52
    if sfx_type == "click":
        n = int(0.05 * SR)
        t = np.arange(n) / SR
        return np.sin(2 * np.pi * 1400 * t) * np.exp(-t * 120) * 0.6
    if sfx_type == "bell":
        n = int(1.0 * SR)
        t = np.arange(n) / SR
        return (np.sin(2 * np.pi * 1318 * t) + 0.4 * np.sin(2 * np.pi * 2637 * t)) * np.exp(-t * 4.0) * 0.55
    return np.zeros(int(0.1 * SR), dtype=np.float32)


def synth_pluck_env(freq_arr, t, decay=5.0):
    phase = 2 * np.pi * np.cumsum(freq_arr) / SR
    return np.sin(phase) * np.exp(-t * decay)


def resolve_time(cue: dict, key: str, seg_map: dict, default_val: float) -> float:
    seg_key = cue.get("atSeg") if key == "time" else cue.get(f"{key}Seg")
    if seg_key and seg_key in seg_map:
        base = seg_map[seg_key]["end"] if key == "end" else seg_map[seg_key]["start"]
        return float(base) + float(cue.get("offset", cue.get(f"{key}Offset", 0.0)))
    return float(cue.get(key, default_val))


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--episode", default="episodes/door_countdown.json")
    args = p.parse_args()

    with open(args.episode, "r", encoding="utf-8") as f:
        ep = json.load(f)

    timeline_path = os.path.join(AUDIO_DIR, "timeline.json")
    seg_map = {}
    dur = float(ep.get("duration", 45.0))
    if os.path.exists(timeline_path):
        with open(timeline_path, "r", encoding="utf-8") as tf:
            tl = json.load(tf)
        if tl.get("episode") == ep.get("id"):
            dur = float(tl.get("duration", dur))
            seg_map = {s["id"]: s for s in tl.get("segments", [])}

    n = int(SR * dur)
    music = np.zeros((n, 2), dtype=np.float32)
    sfx = np.zeros((n, 2), dtype=np.float32)

    for cue in ep.get("musicCues", []):
        st = resolve_time(cue, "start", seg_map, 0.0)
        en = resolve_time(cue, "end", seg_map, dur)
        render_mood(music, st, en, cue.get("mood", "warm_ambient"))

    for cue in ep.get("sfxCues", []):
        at = resolve_time(cue, "time", seg_map, 0.0)
        sig = make_sfx(cue.get("type", "chime"))
        add_stereo(sfx, at, sig, gain=float(cue.get("gain", 0.55)), pan=float(cue.get("pan", 0.0)))

    os.makedirs(AUDIO_DIR, exist_ok=True)
    music = np.tanh(music * 1.1) * 0.92
    sfx = np.tanh(sfx * 1.15) * 0.94

    m_path = os.path.join(AUDIO_DIR, "music.wav")
    s_path = os.path.join(AUDIO_DIR, "sfx.wav")
    wavfile.write(m_path, SR, (music * 32767).astype(np.int16))
    wavfile.write(s_path, SR, (sfx * 32767).astype(np.int16))
    print(f"Saved {m_path} and {s_path} ({dur:.2f}s @ {SR}Hz)")


if __name__ == "__main__":
    main()
