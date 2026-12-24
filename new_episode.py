"""
Scaffolds a new ROBLOXDUDE episode JSON from episodes/TEMPLATE.json.

Usage:
  python3 new_episode.py "the_mirror_rule" --title "Never Look at a Mirror at 3AM" --duration 120
"""
import argparse
import json
import os
import re

ROOT = os.path.dirname(os.path.abspath(__file__))


def main():
    p = argparse.ArgumentParser()
    p.add_argument("slug", help="Episode filename slug (e.g. the_mirror_rule)")
    p.add_argument("--title", default="New ROBLOXDUDE Story")
    p.add_argument("--duration", type=float, default=120.0)
    args = p.parse_args()

    slug = re.sub(r"[^a-zA-Z0-9_-]+", "_", args.slug).strip("_").lower()
    with open(os.path.join(ROOT, "episodes", "TEMPLATE.json"), "r") as f:
        ep = json.load(f)

    ep["id"] = slug
    ep["title"] = args.title
    ep["duration"] = args.duration
    ep["output"] = f"output/ROBLOXDUDE_{slug}.mp4"
    if len(ep.get("scenes", [])) >= 2:
        ep["scenes"][0]["end"] = max(10.0, args.duration - 6.0)
        ep["scenes"][1]["start"] = ep["scenes"][0]["end"]
        ep["scenes"][1]["end"] = args.duration

    out_path = os.path.join(ROOT, "episodes", f"{slug}.json")
    if os.path.exists(out_path):
        raise SystemExit(f"Already exists: {out_path}")
    with open(out_path, "w") as f:
        json.dump(ep, f, indent=2)
    print(f"Created {out_path}")


if __name__ == "__main__":
    main()
