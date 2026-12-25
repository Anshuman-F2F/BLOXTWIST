"""
ROBLOXDUDE v2 Caption Chunker
Groups word-level timestamps from audio/narration_meta.json into punchy 1-2 word
ALL-CAPS YouTube Shorts caption chunks with semantic keyword tagging:
  - danger: red pop (horror/twist words)
  - money:  green pop (cash/rewards/multipliers)
  - number: cyan pop (timers/numbers/hours)
  - normal: yellow active / crisp white inactive
"""
import argparse
import json
import os
import re

ROOT = os.path.dirname(os.path.abspath(__file__))
AUDIO_DIR = os.path.join(ROOT, "audio")

DANGER_WORDS = {
    "ZERO", "DEAD", "DIE", "DIED", "KILL", "KILLS", "BLOOD", "MONSTER", "NEVER",
    "STOP", "ALONE", "DARK", "SHADOW", "SHADOWS", "OUTSIDE", "RUN", "FROZE",
    "CRACK", "CRACKED", "TRAP", "NIGHTMARE", "SCARED", "SCREAM", "SCREAMED",
    "GHOST", "CURSED", "WRONG", "GONE", "DISAPPEARED", "EMPTY", "LOCK", "LOCKED",
    "BROKEN", "FALL", "FELL", "QUAKE", "EARTHQUAKE", "STORM", "SECRET", "LIES",
}
MONEY_WORDS = {
    "MONEY", "DOLLAR", "DOLLARS", "MILLION", "RICH", "GOLD", "CASH", "PAID",
    "WIN", "WON", "REWARD", "PRIZE", "BUY", "SAVE", "SAVED", "FREE", "LOVE",
    "HUG", "HUGGED", "SMILE", "SUN", "HERO", "MULTIPLIER",
}


def classify_word(disp: str, clean: str) -> str:
    if "$" in disp or clean in MONEY_WORDS:
        return "money"
    if re.search(r"\d", disp) or clean in {"AM", "PM", "SECONDS", "YEARS", "ONE", "TWO", "THREE", "TEN", "THOUSAND"}:
        return "number"
    if clean in DANGER_WORDS:
        return "danger"
    return "normal"


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--episode", default="")
    p.add_argument("--max-words", type=int, default=0)
    args = p.parse_args()

    max_words = args.max_words
    if max_words <= 0 and args.episode and os.path.exists(args.episode):
        with open(args.episode, "r", encoding="utf-8") as ef:
            ep = json.load(ef)
            max_words = int(ep.get("captionStyle", {}).get("maxWords", 2))
    if max_words <= 0:
        max_words = 2

    meta_path = os.path.join(AUDIO_DIR, "narration_meta.json")
    with open(meta_path, "r", encoding="utf-8") as f:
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
            upper = disp.upper()
            clean = norm_w.upper()
            enriched.append({
                "word": upper,
                "clean": clean,
                "kind": classify_word(upper, clean),
                "start": w["start"],
                "end": w["end"],
            })

        cur = []
        for i, ew in enumerate(enriched):
            cur.append(ew)
            brk = False
            if ew["word"].endswith((".", "!", "?", "...", "—")) and len(cur) >= 1:
                brk = True
            elif ew["word"].endswith(",") and len(cur) >= 1:
                brk = True
            elif len(ew["word"]) >= 10:
                brk = True
            elif len(cur) >= max_words:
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
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(chunks, f, indent=2)
    print(f"Saved {len(chunks)} caption chunks (maxWords={max_words}) -> {out_path}")


if __name__ == "__main__":
    main()
