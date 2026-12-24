"""
Groups word-level timestamps from audio/narration_meta.json into punchy 1-3 word
ALL-CAPS YouTube Shorts caption chunks (audio/caption_chunks.json).
"""
import argparse
import json
import os
import re

ROOT = os.path.dirname(os.path.abspath(__file__))
AUDIO_DIR = os.path.join(ROOT, "audio")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--max-words", type=int, default=3)
    args = p.parse_args()

    meta_path = os.path.join(AUDIO_DIR, "narration_meta.json")
    with open(meta_path, "r") as f:
        meta = json.load(f)

    chunks = []
    for seg in meta:
        words = seg["words"]
        tokens = seg["text"].split()
        ti = 0
        enriched = []
        for w in words:
            raw = w["word"]
            disp = raw
            norm_w = re.sub(r"[^a-zA-Z0-9]", "", raw).lower()
            for k in range(ti, min(len(tokens), ti + 4)):
                norm_t = re.sub(r"[^a-zA-Z0-9]", "", tokens[k]).lower()
                if norm_t == norm_w or (norm_w and norm_w in norm_t):
                    disp = tokens[k]
                    ti = k + 1
                    break
            enriched.append({
                "word": disp.upper(),
                "clean": norm_w.upper(),
                "start": w["start"],
                "end": w["end"],
            })

        cur = []
        for i, ew in enumerate(enriched):
            cur.append(ew)
            brk = False
            if ew["word"].endswith((".", "!", "?", "...")) and len(cur) >= 1:
                brk = True
            elif ew["word"].endswith(",") and len(cur) >= 2:
                brk = True
            elif len(cur) >= args.max_words:
                brk = True
            if brk or i == len(enriched) - 1:
                chunks.append({
                    "seg": seg["id"],
                    "start": cur[0]["start"],
                    "end": round(cur[-1]["end"] + 0.14, 3),
                    "words": cur,
                })
                cur = []

    for i in range(len(chunks) - 1):
        if chunks[i]["end"] > chunks[i + 1]["start"]:
            chunks[i]["end"] = round(chunks[i + 1]["start"] - 0.01, 3)

    out_path = os.path.join(AUDIO_DIR, "caption_chunks.json")
    with open(out_path, "w") as f:
        json.dump(chunks, f, indent=2)
    print(f"Saved {len(chunks)} caption chunks -> {out_path}")


if __name__ == "__main__":
    main()
