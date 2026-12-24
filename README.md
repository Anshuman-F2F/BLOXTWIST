# ROBLOXDUDE Studio

Standalone **3D blocky Roblox-style YouTube Shorts** studio pipeline (`1080×1920`, 9:16) designed for emotional, eerie, and high-concept storytelling Shorts (like `@ItsBlockLore` / Fablebit).

This repo is completely separate from `stickdude-studio` (keep that for 2D stickman videos!).

## What's Included
- **Three.js 3D Blocky Engine (`engine/`, offline-bundled `vendor/three.module.min.js`)**:
  - `engine/characters.js` — Articulated R6-style blocky character rigs with hair/beanie/headphones, held phone prop, animated blinking & streaming-tear **2D canvas face decals**, plus creepy glowing-eye entities
  - `engine/worlds.js` — 6 atmospheric low-poly 3D worlds with procedural sky domes, shadows, lighting, and particles
  - `engine/captions.js` — Bold ALL-CAPS `Poppins-Black` captions with thick black outline and **bright yellow (`#FFE600`) active-word highlight**, vignette, glitch flashes, dramatic twist title cards, and an animated `ROBLOXDUDE` subscribe outro
  - `engine/studio.js` — Keyframed cinematic camera cuts, dolly/pan/shake, and 1080×1920 WebGL + 2D overlay compositor
- **AI Narration & Word Timings** (`generate_narration.py` via `edge-tts`)
- **Caption Chunker** (`build_captions.py` → 1–3 word punchy chunks)
- **Procedural Music & SFX** (`generate_audio.py` → 6 music moods + 10 synchronized SFX)
- **Sidechain-Ducked Master Mixer** (`mix_master_audio.py` with dramatic `silenceWindows`)
- **Parallel WebGL + FFmpeg Renderer** (`render_video.py` for preview contact sheets & full MP4 export)
- **GitHub Actions Automation** (`.github/workflows/render.yml`) — render previews or full MP4s right in the cloud!
- **Episode Scaffolder** (`new_episode.py` + `episodes/TEMPLATE.json`)
- **Included Demo Episode**: `episodes/last_voicemail.json` (*"You Can Buy Back 10 Seconds"*, 60s original story with emotional twist)

## Directory Structure
```
ROBLOXDUDE/
├── .github/workflows/render.yml
├── engine/
│   ├── characters.js
│   ├── worlds.js
│   ├── captions.js
│   └── studio.js
├── episodes/
│   ├── last_voicemail.json
│   └── TEMPLATE.json
├── vendor/three.module.min.js
├── fonts/
├── studio.html
├── generate_narration.py
├── build_captions.py
├── generate_audio.py
├── mix_master_audio.py
├── render_video.py
├── new_episode.py
└── requirements.txt
```

## Quick Start (Local)
```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
playwright install chromium

# 1. Generate voiceover, captions, music, SFX & master mix
python3 generate_narration.py --episode episodes/last_voicemail.json
python3 build_captions.py
python3 generate_audio.py --episode episodes/last_voicemail.json
python3 mix_master_audio.py --episode episodes/last_voicemail.json

# 2. Preview all scenes as a contact sheet (preview_frames/contact_sheet.jpg)
python3 render_video.py --episode episodes/last_voicemail.json --preview

# 3. Render full 1080x1920 MP4 (output/ROBLOXDUDE_Last_Voicemail.mp4)
python3 render_video.py --episode episodes/last_voicemail.json --full --fps 30 --workers 3
```

## Render on GitHub Actions
1. Push a new episode JSON into `episodes/`.
2. Open the **Actions** tab → **Render ROBLOXDUDE Short** → **Run workflow**.
3. Pick your episode path and mode (`preview` or `full`).
4. Download the finished contact sheet or `.mp4` from the workflow artifacts!

## Episode Reference

### World Presets (`scene.world`)
`warm_room` · `night_bench_city` · `creepy_hallway` · `marble_mountains` · `poolside_park` · `rooftop_sunset`

### Character Face Expressions (`actor.expression`)
`neutral` · `happy` · `smile` · `sad` · `crying` · `shocked` · `scared` · `creepy` · `determined` · `sleeping` · `blank`

### Character Poses (`actor.pose`)
`idle` · `walk` · `run` · `sit` · `hold_phone` · `cry_phone` · `wave` · `point` · `shock` · `slump` · `look_up` · `reach`

### Hair Styles (`character.hairStyle`)
`short` · `messy` · `long` · `beanie` · `bald` (plus `"headphones": true` and `"type": "entity"` for glowing-eye shadow figures)

### Music Moods (`musicCues[].mood`)
`warm_ambient` · `emotional_piano` · `playful_pluck` · `mystery_drone` · `horror_tension` · `outro_sting`

### SFX Types (`sfxCues[].type`)
`chime` · `whoosh` · `phone_ring` · `heartbeat` · `clock_tick` · `riser` · `boom` · `glitch` · `click` · `bell`

## Create a New Episode
```bash
python3 new_episode.py the_mirror_rule --title "Never Look at a Mirror at 3AM" --duration 120
```
Edit `episodes/the_mirror_rule.json`, then run the pipeline locally or via GitHub Actions.
