"""
Synthesizes per-segment AI narration with word-level timestamps from any episode JSON
using edge-tts -> audio/narration_meta.json.
"""
import argparse
import asyncio
import json
import os
import subprocess
import edge_tts

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(ROOT, "audio")


def get_duration(path: str) -> float:
    res = subprocess.run(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            path,
        ],
        capture_output=True, text=True, check=True,
    )
    return float(res.stdout.strip())


async def synth_one(voice: str, seg: dict):
    seg_id = seg["id"]
    text = seg["text"]
    rate = seg.get("rate", "+8%")
    pitch = seg.get("pitch", "+0Hz")
    target_start = float(seg["start"])
    max_end = float(seg["maxEnd"])

    mp3_path = os.path.join(OUT_DIR, f"{seg_id}.mp3")
    wav_path = os.path.join(OUT_DIR, f"{seg_id}.wav")

    communicate = edge_tts.Communicate(
        text, seg.get("voice", voice), rate=rate, pitch=pitch, boundary="WordBoundary"
    )
    words = []
    with open(mp3_path, "wb") as f:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                words.append({
                    "word": chunk["text"],
                    "start": chunk["offset"] / 10_000_000.0,
                    "duration": chunk["duration"] / 10_000_000.0,
                })

    subprocess.run(
        ["ffmpeg", "-y", "-i", mp3_path, "-ar", "48000", "-ac", "1", wav_path],
        capture_output=True, check=True,
    )
    dur = get_duration(wav_path)
    window = max_end - target_start
    speed = 1.0
    if window > 0.2 and dur > window:
        speed = min(1.35, dur / window)
        fit_wav = os.path.join(OUT_DIR, f"{seg_id}_fit.wav")
        subprocess.run(
            ["ffmpeg", "-y", "-i", wav_path, "-filter:a", f"atempo={speed:.4f}",
             "-ar", "48000", "-ac", "1", fit_wav],
            capture_output=True, check=True,
        )
        os.replace(fit_wav, wav_path)
        dur = get_duration(wav_path)
        for w in words:
            w["start"] /= speed
            w["duration"] /= speed

    global_words = [
        {
            "word": w["word"],
            "start": round(target_start + w["start"], 3),
            "end": round(target_start + w["start"] + w["duration"], 3),
        }
        for w in words
    ]
    print(f"[{seg_id}] dur={dur:.2f}s (window={window:.2f}s, speed={speed:.2f}x, words={len(global_words)}) [{target_start:.2f} -> {target_start + dur:.2f}]")
    return {
        "id": seg_id,
        "text": text,
        "wav": wav_path,
        "start": target_start,
        "duration": round(dur, 3),
        "end": round(target_start + dur, 3),
        "words": global_words,
    }


async def run(episode_path: str):
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(episode_path, "r") as f:
        ep = json.load(f)
    voice = ep.get("voice", "en-US-AndrewNeural")
    meta = []
    for seg in ep.get("narration", []):
        meta.append(await synth_one(voice, seg))
    out_meta = os.path.join(OUT_DIR, "narration_meta.json")
    with open(out_meta, "w") as f:
        json.dump(meta, f, indent=2)
    print(f"Saved {len(meta)} narration segments -> {out_meta}")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--episode", default="episodes/last_voicemail.json")
    args = p.parse_args()
    asyncio.run(run(args.episode))


if __name__ == "__main__":
    main()
