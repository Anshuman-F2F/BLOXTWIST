# ROBLOXDUDE Studio v2

Automated **3D blocky Roblox-style YouTube Shorts** engine (`1080×1920`, 9:16) engineered for viral **"In This Town..."** storytelling channels — runs **100% in the cloud via GitHub Actions** so you can produce full videos straight from your **phone** (no PC required!).

## What's New in v2
- **5 Ready-to-Render Viral Episodes** (built with tight fast-cut pacing & twists):
  1. `episodes/door_countdown.json` — *In this town, every door has a countdown 🚪* (Mystery / horror twist)
  2. `episodes/forgotten_rain.json` — *In this world, forgotten words fall like rain 🌧️* (Emotional tearjerker)
  3. `episodes/sneeze_swap.json` — *In this town, sneezing swaps your outfit 🤧* (Absurdist comedy + seamless loop)
  4. `episodes/jump_multiplier.json` — *Every Shoe Has A Jump Multiplier 👟* (Game-logic underdog + `x0.1` / `x100` / `x-100`)
  5. `episodes/shadow_3am_part1.json` — *In this town, your shadow wakes up at 3 AM (Part 1) 🌑* (Cliffhanger series starter)
  *(Plus `episodes/last_voicemail.json` kept intact!)*
- **Floating 3D Visual-Rule Props (`engine/props.js`)**: `door_timer`, `floating_label` / `counter` (with live countdowns!), `balloon`, `rain_cloud` (with glowing falling drops), `heart`, `coin`, `flower`, `suitcase`, `notebook`, `sneaker`, `rope`, `red_string`, `glow_orb`, `basketball`, `shoe_box`, `bolt` — attachable directly to moving characters!
- **12 Deterministic Low-Poly 3D Worlds (`engine/worlds.js`)**:
  - New: `town_street` (day/golden/storm/night), `porch_door` (animated swinging door!), `school_hallway`, `basketball_court`, `bridge_quake`, `living_room_night`
  - Original: `warm_room`, `night_bench_city`, `creepy_hallway`, `marble_mountains`, `poolside_park`, `rooftop_sunset`
- **Upgraded Character Engine (`engine/characters.js`)**:
  - Procedural canvas clothing textures (`plain`, `hoodie`, `varsity`, `flannel`, `stripes`, `jersey`, `suit`, `school`, `pajamas`, `banana`, `trench`)
  - 20 cartoon expressions with blinking, tears, sweat, blush & talking mouth-flap
  - 13 hair/hat presets (`short`, `messy`, `long`, `ponytail`, `curly`, `afro`, `beanie`, `cap`, `hood`, `bunny_ears`, `banana_hood`, `grandpa`, `bald`)
  - Accessories (`headphones`, `glasses`, `mustache`, `beard`, `crown`, `backpack`, `scarf`, `cape`)
  - 25+ animated poses + **per-scene outfit swaps**, growing heads, & giant/shrinking scales
  - Deterministic entity/shadow figures (with `pack`, `walk`, `look_back`, `reach`, `wave`, glowing eyes!)
- **Viral Captions & Camera FX (`engine/captions.js` + `engine/studio.js`)**:
  - Bold 1–2 word spring-pop ALL-CAPS captions with **automatic keyword colors** (yellow active, red danger/twist, green money/rewards, cyan numbers)
  - Crash zooms (`fovStart`/`fovEnd`), Dutch angles (`rollStart`/`rollEnd`), decaying shake, speed lines, flash transitions, pill rule badge, subtle `@handle` watermark
- **Zero-Math Auto-Timing (`generate_narration.py` + `generate_audio.py`)**:
  - `"autoTiming": true` auto-packs speech beats with zero overlap & writes `audio/timeline.json` + **`audio/subtitles.srt`**
  - `atSeg` / `startSeg` / `endSeg` keep scenes, music, and SFX locked automatically!
  - **11 Music Moods** (including procedural **`phonk_pulse`**, `sad_musicbox`, `whimsical_town`, `chase_beat`, `epic_rise`)
  - **26+ Viral SFX** (`vine_boom`, `sneeze`, `camera_flash`, `door_creak`, `door_slam`, `earthquake`, `thunder`, `cash`, `level_up`, `pop`, `bounce`, `coin`, `reverse_suck`, `rain_ambience`, etc.)
- **One-Tap Phone Export Bundle**: Every GitHub Actions run uploads:
  - `output/*.mp4` (1080×1920 H.264 + AAC)
  - `output/cover.jpg` (thumbnail frame)
  - `output/metadata.txt` (ready-to-copy YouTube Title, Description, Tags, Pinned Comment)
  - `audio/subtitles.srt` (for YouTube Shorts Search indexing)
  - `preview_frames/contact_sheet.jpg`

---

## Phone-Only Quick Start (No Computer Needed!)

1. Open this repo in the **GitHub app** or mobile browser (Desktop site if needed).
2. Tap **Actions** → **Render ROBLOXDUDE Short** → **Run workflow**.
3. Pick an episode from the dropdown (e.g. `episodes/door_countdown.json`), type your channel name in **brand** (default `BlockTown Tales`), choose **`full`**, and tap **Run workflow**.
4. Wait ~3–6 minutes, open the finished run, and download **`robloxdude-video`** (zip containing the MP4, cover image, SRT, and `metadata.txt`).
5. Unzip on your phone and upload directly to YouTube Shorts using the Title/Description/Tags/Comment from `metadata.txt`!

*(Tip: run `preview` mode first to check the contact sheet in ~1–2 minutes before doing a full MP4 render.)*

---

## Local CLI Usage (Optional)

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
playwright install chromium

EP=episodes/door_countdown.json
python3 generate_narration.py --episode "$EP"
python3 build_captions.py --episode "$EP"
python3 generate_audio.py --episode "$EP"
python3 mix_master_audio.py --episode "$EP"

# Preview contact sheet + cover.jpg + metadata.txt
python3 render_video.py --episode "$EP" --preview --brand "BlockTown Tales"

# Full 1080x1920 MP4 render
python3 render_video.py --episode "$EP" --full --fps 30 --workers 2 --brand "BlockTown Tales"
```

## Create a New Episode

```bash
python3 new_episode.py the_lie_clock \
  --title "In this town, lying ages you" \
  --preset mystery \
  --brand "BlockTown Tales"
```
Presets: `mystery` · `emotional` · `comedy` · `multiplier` · `series_part1`

## YouTube Monetization & Policy Notes
- Upload with **Made for kids: No**, **Category: Entertainment**, **Language: English**, **Shorts remixing: Allow**.
- Always customize scripts, titles, and brand names so every upload is original (avoids YouTube's channel-level *Inauthentic Content* policy).
- Check `edge-tts` / music licensing terms before commercial use if you later upgrade voiceover to a paid commercial TTS API.
