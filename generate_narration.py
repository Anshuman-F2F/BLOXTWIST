"""
ROBLOXDUDE v2 Narration Engine
Synthesizes per-segment AI narration with word-level timestamps using edge-tts.
Features:
- autoTiming mode (`"autoTiming": true` in episode JSON): tightly packs beats with zero overlaps
  and writes `audio/timeline.json` so scenes & SFX stay perfectly synced!
- Legacy manual mode (`start` / `maxEnd` per segment) still supported.
- Multi-voice dialogue support (per-segment `voice`).
- Automatic retry for transient edge-tts network glitches.
- Exports clean `audio/subtitles.srt` for YouTube Shorts Search indexing.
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


def format_srt_time(seconds: float) -> str:
    ms = int(round(max(0.0, seconds) * 1000))
    hrs, rem = divmod(ms, 3_600_000)
    mins, rem = divmod(rem, 60_000)
    secs, millis = divmod(rem, 1000)
    return f"{hrs:02d}:{mins:02d}:{secs:02d},{millis:03d}"


def write_srt(meta: list, out_path: str):
    lines = []
    for i, seg in enumerate(meta, start=1):
        lines.append(str(i))
        lines.append(f"{format_srt_time(seg['start'])} --> {format_srt_time(seg['end'])}")
        lines.append(seg["text"].strip())
        lines.append("")
    with open(out_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print(f"Saved SRT subtitles -> {out_path}")


async def synth_raw(voice: str, seg: dict, retries: int = 3):
    seg_id = seg["id"]
    text = seg["text"]
    rate = seg.get("rate", "+12%")
    pitch = seg.get("pitch", "+0Hz")
    chosen_voice = seg.get("voice", voice)

    mp3_path = os.path.join(OUT_DIR, f"{seg_id}.mp3")
    wav_path = os.path.join(OUT_DIR, f"{seg_id}.wav")

    last_err = None
    words = []
    for attempt in range(1, retries + 1):
        try:
            words = []
            communicate = edge_tts.Communicate(
                text, chosen_voice, rate=rate, pitch=pitch, boundary="WordBoundary"
            )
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
            if os.path.getsize(mp3_path) > 0:
                last_err = None
                break
        except Exception as exc:
            last_err = exc
            print(f"[{seg_id}] edge-tts attempt {attempt} failed: {exc}; retrying...")
            await asyncio.sleep(1.2 * attempt)

    if last_err is not None:
        raise last_err

    subprocess.run(
        ["ffmpeg", "-y", "-i", mp3_path, "-ar", "48000", "-ac", "1", wav_path],
        capture_output=True, check=True,
    )
    dur = get_duration(wav_path)
    return wav_path, dur, words


async def synth_one(voice: str, seg: dict, auto_timing: bool, cursor: float, default_gap: float):
    seg_id = seg["id"]
    text = seg["text"]
    wav_path, dur, words = await synth_raw(voice, seg)

    if auto_timing:
        pause_before = float(seg.get("pauseBefore", default_gap))
        target_start = cursor + pause_before
        speed = 1.0
        # Optional speed clamp if explicit maxDur given
        max_dur = seg.get("maxDur")
        if max_dur and dur > float(max_dur):
            speed = min(1.30, dur / float(max_dur))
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
        window = dur
    else:
        target_start = float(seg["start"])
        max_end = float(seg["maxEnd"])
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
    end_t = round(target_start + dur, 3)
    print(f"[{seg_id}] dur={dur:.2f}s (speed={speed:.2f}x, words={len(global_words)}) [{target_start:.2f} -> {end_t:.2f}]")
    return {
        "id": seg_id,
        "text": text,
        "wav": wav_path,
        "start": round(target_start, 3),
        "duration": round(dur, 3),
        "end": end_t,
        "words": global_words,
    }


async def run(episode_path: str):
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(episode_path, "r", encoding="utf-8") as f:
        ep = json.load(f)

    voice = ep.get("voice", "en-US-AndrewNeural")
    auto_timing = bool(ep.get("autoTiming", False))
    default_gap = float(ep.get("beatGap", 0.12))
    lead_in = float(ep.get("leadIn", 0.15))
    tail_pad = float(ep.get("tailPad", 0.35))

    meta = []
    cursor = lead_in
    for i, seg in enumerate(ep.get("narration", [])):
        if auto_timing and i == 0 and "pauseBefore" not in seg:
            seg = {**seg, "pauseBefore": 0.0}
        item = await synth_one(voice, seg, auto_timing, cursor, default_gap)
        meta.append(item)
        cursor = item["end"] + float(seg.get("pauseAfter", 0.0))

    total_duration = round(cursor + tail_pad, 3) if auto_timing else float(ep.get("duration", cursor + tail_pad))

    out_meta = os.path.join(OUT_DIR, "narration_meta.json")
    with open(out_meta, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)

    timeline_path = os.path.join(OUT_DIR, "timeline.json")
    timeline = {
        "episode": ep.get("id", "unknown"),
        "autoTiming": auto_timing,
        "duration": total_duration,
        "segments": [
            {"id": m["id"], "start": m["start"], "end": m["end"], "duration": m["duration"]}
            for m in meta
        ],
    }
    with open(timeline_path, "w", encoding="utf-8") as f:
        json.dump(timeline, f, indent=2)

    write_srt(meta, os.path.join(OUT_DIR, "subtitles.srt"))
    print(f"Saved {len(meta)} narration segments -> {out_meta} (total={total_duration:.2f}s)")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--episode", default="episodes/door_countdown.json")
    args = p.parse_args()
    asyncio.run(run(args.episode))


if __name__ == "__main__":
    main()
