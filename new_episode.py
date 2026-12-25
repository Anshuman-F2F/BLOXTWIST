"""
Scaffolds a new ROBLOXDUDE v2 episode JSON with autoTiming enabled.

Usage:
  python3 new_episode.py the_lie_clock --title "In this town, lying ages you" --preset mystery --brand "BlockTown Tales"
"""
import argparse
import json
import os
import re

ROOT = os.path.dirname(os.path.abspath(__file__))

PRESET_MOODS = {
    "mystery": ("mystery_drone", "porch_door", "horror_tension"),
    "emotional": ("warm_ambient", "town_street", "sad_musicbox"),
    "comedy": ("whimsical_town", "school_hallway", "playful_pluck"),
    "multiplier": ("phonk_pulse", "town_street", "epic_rise"),
    "series_part1": ("mystery_drone", "living_room_night", "horror_tension"),
}


def main():
    p = argparse.ArgumentParser()
    p.add_argument("slug", help="Episode filename slug (e.g. the_lie_clock)")
    p.add_argument("--title", default="In this town, nobody tells the truth")
    p.add_argument("--preset", choices=list(PRESET_MOODS.keys()), default="mystery")
    p.add_argument("--brand", default="BlockTown Tales")
    args = p.parse_args()

    slug = re.sub(r"[^a-zA-Z0-9_-]+", "_", args.slug).strip("_").lower()
    with open(os.path.join(ROOT, "episodes", "TEMPLATE.json"), "r", encoding="utf-8") as f:
        ep = json.load(f)

    mood_a, world_a, mood_b = PRESET_MOODS[args.preset]
    ep["id"] = slug
    ep["title"] = args.title
    ep["brand"] = args.brand
    ep["watermark"] = "@" + re.sub(r"[^a-z0-9]", "", args.brand.lower())
    ep["output"] = f"output/{re.sub(r'[^A-Za-z0-9]', '', args.brand) or 'ROBLOXDUDE'}_{slug}.mp4"
    ep["youtube"]["title"] = args.title
    if ep.get("musicCues"):
        ep["musicCues"][0]["mood"] = mood_a
        if len(ep["musicCues"]) > 1:
            ep["musicCues"][1]["mood"] = mood_b
    if ep.get("scenes"):
        ep["scenes"][0]["world"] = world_a

    out_path = os.path.join(ROOT, "episodes", f"{slug}.json")
    if os.path.exists(out_path):
        raise SystemExit(f"Already exists: {out_path}")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(ep, f, indent=2)
    print(f"Created {out_path} (preset={args.preset}, brand={args.brand})")


if __name__ == "__main__":
    main()
