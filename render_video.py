"""
ROBLOXDUDE v2 Parallel Headless Chromium (Three.js WebGL) + FFmpeg Renderer
Also auto-exports:
  - output/cover.jpg    (high-contrast vertical thumbnail frame for YouTube Shorts)
  - output/metadata.txt (copy-paste Title, Description, Tags, Pinned Comment)
  - preview_frames/contact_sheet.jpg

Usage:
  python3 render_video.py --episode episodes/door_countdown.json --preview
  python3 render_video.py --episode episodes/door_countdown.json --full --fps 30 --workers 3 --brand "BlockTown Tales"
"""
import argparse
import base64
import functools
import http.server
import json
import math
import multiprocessing
import os
import socketserver
import subprocess
import threading
import time
import urllib.parse

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.abspath(__file__))

CHROMIUM_ARGS = [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    "--disable-gpu-sandbox",
    "--disable-dev-shm-usage",
]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_server():
    handler = functools.partial(QuietHandler, directory=ROOT)
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


def studio_url(port: int, episode_rel: str, brand: str = "") -> str:
    params = {"episode": episode_rel}
    if brand:
        params["brand"] = brand
    return f"http://127.0.0.1:{port}/studio.html?{urllib.parse.urlencode(params)}"


def write_metadata(ep: dict, brand: str = ""):
    out_dir = os.path.join(ROOT, "output")
    os.makedirs(out_dir, exist_ok=True)
    meta = ep.get("youtube", {})
    title = meta.get("title", ep.get("title", "New Story"))
    desc = meta.get(
        "description",
        f"In this town, every story has one strange rule.\n\nSubscribe to {brand or ep.get('brand', 'BlockTown Tales')} for the next twist!\n\n#roblox #shorts #animation",
    )
    tags = ", ".join(meta.get("tags", ["roblox", "roblox animation", "in this town", "roblox stories", "shorts"]))
    pinned = meta.get("pinnedComment", "Would YOU break this rule? Comment below! 👇")

    txt = (
        f"=== TITLE ===\n{title}\n\n"
        f"=== DESCRIPTION ===\n{desc}\n\n"
        f"=== TAGS ===\n{tags}\n\n"
        f"=== PINNED COMMENT ===\n{pinned}\n\n"
        f"=== UPLOAD SETTINGS ===\n"
        f"Made for kids: NO\n"
        f"Category: Entertainment\n"
        f"Language: English\n"
        f"Shorts remixing: Allow video and audio remixing\n"
        f"Subtitles: Upload audio/subtitles.srt\n"
    )
    path = os.path.join(out_dir, "metadata.txt")
    with open(path, "w", encoding="utf-8") as f:
        f.write(txt)
    print(f"Saved YouTube upload metadata -> {path}")


def get_resolved_duration(ep: dict) -> float:
    tl_path = os.path.join(ROOT, "audio", "timeline.json")
    if os.path.exists(tl_path):
        with open(tl_path, "r", encoding="utf-8") as tf:
            tl = json.load(tf)
        if tl.get("episode") == ep.get("id"):
            return float(tl.get("duration", ep.get("duration", 45.0)))
    return float(ep.get("duration", 45.0))


def render_preview(port: int, episode_rel: str, brand: str = ""):
    out_dir = os.path.join(ROOT, "preview_frames")
    os.makedirs(out_dir, exist_ok=True)

    with open(os.path.join(ROOT, episode_rel), "r", encoding="utf-8") as f:
        ep = json.load(f)
    write_metadata(ep, brand)

    with sync_playwright() as p:
        browser = p.chromium.launch(args=CHROMIUM_ARGS)
        page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
        page.on("pageerror", lambda e: print("PAGE ERROR:", e, flush=True))
        page.on("console", lambda m: print(f"CONSOLE[{m.type}]: {m.text}", flush=True) if m.type == "error" else None)
        page.goto(studio_url(port, episode_rel, brand))
        page.wait_for_function("window.READY === true || Boolean(window.INIT_ERROR)", timeout=60000)
        init_err = page.evaluate("window.INIT_ERROR || null")
        if init_err:
            raise RuntimeError(f"Studio init error: {init_err}")

        times = page.evaluate("window.SCENE_TIMES || []")
        imgs = []
        for label, t in times:
            data_url = page.evaluate(
                f"(() => {{ window.renderFrame({t}); return document.getElementById('c').toDataURL('image/jpeg', 0.90); }})()"
            )
            raw = base64.b64decode(data_url.split(",", 1)[1])
            fp = os.path.join(out_dir, f"{label}.jpg")
            with open(fp, "wb") as f:
                f.write(raw)
            imgs.append((label, t, Image.open(fp)))

        cover_t = page.evaluate("window.COVER_TIME ?? 1.0")
        cover_url = page.evaluate(
            f"(() => {{ window.renderFrame({cover_t}); return document.getElementById('c').toDataURL('image/jpeg', 0.94); }})()"
        )
        os.makedirs(os.path.join(ROOT, "output"), exist_ok=True)
        cover_path = os.path.join(ROOT, "output", "cover.jpg")
        with open(cover_path, "wb") as cf:
            cf.write(base64.b64decode(cover_url.split(",", 1)[1]))
        browser.close()

    if not imgs:
        print("No scene timestamps returned!")
        return

    cols = min(4, len(imgs))
    rows = math.ceil(len(imgs) / cols)
    tw, th = 360, 640
    sheet = Image.new("RGB", (tw * cols, th * rows), (8, 10, 16))
    for i, (_label, _t, im) in enumerate(imgs):
        r, c = divmod(i, cols)
        sheet.paste(im.resize((tw, th), Image.Resampling.LANCZOS), (c * tw, r * th))
    sheet_path = os.path.join(out_dir, "contact_sheet.jpg")
    sheet.save(sheet_path, quality=92)
    print(f"Saved {len(imgs)} preview frames + contact sheet -> {sheet_path}")
    print(f"Saved cover frame -> {cover_path}")


def render_chunk(args):
    worker_id, start_frame, end_frame, fps, port, episode_rel, seg_path, brand = args
    t0 = time.time()
    ffmpeg_cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-f", "image2pipe", "-vcodec", "mjpeg", "-framerate", str(fps),
        "-i", "-",
        "-c:v", "libx264", "-preset", "fast", "-crf", "19",
        "-pix_fmt", "yuv420p", "-r", str(fps),
        "-an", seg_path,
    ]
    proc = subprocess.Popen(ffmpeg_cmd, stdin=subprocess.PIPE)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(args=CHROMIUM_ARGS)
            page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
            page.on("pageerror", lambda e: print(f"[W{worker_id}] PAGE ERROR:", e, flush=True))
            page.goto(studio_url(port, episode_rel, brand))
            page.wait_for_function("window.READY === true || Boolean(window.INIT_ERROR)", timeout=60000)
            init_err = page.evaluate("window.INIT_ERROR || null")
            if init_err:
                raise RuntimeError(f"Studio init error: {init_err}")
            total = end_frame - start_frame
            for idx, fnum in enumerate(range(start_frame, end_frame)):
                t = fnum / fps
                data_url = page.evaluate(
                    f"(() => {{ window.renderFrame({t:.6f}); return document.getElementById('c').toDataURL('image/jpeg', 0.90); }})()"
                )
                proc.stdin.write(base64.b64decode(data_url.split(",", 1)[1]))
                if idx > 0 and idx % 100 == 0:
                    el = time.time() - t0
                    print(f"[Worker {worker_id}] {idx}/{total} ({idx / el:.1f} fps)", flush=True)
            browser.close()
    finally:
        proc.stdin.close()
        proc.wait()
    if proc.returncode != 0:
        raise RuntimeError(f"Worker {worker_id} ffmpeg failed ({proc.returncode})")
    print(f"[Worker {worker_id}] DONE {end_frame - start_frame} frames in {time.time() - t0:.1f}s", flush=True)
    return seg_path


def render_full(port: int, episode_rel: str, fps: int, n_workers: int, brand: str = ""):
    with open(os.path.join(ROOT, episode_rel), "r", encoding="utf-8") as f:
        ep = json.load(f)
    write_metadata(ep, brand)
    dur = get_resolved_duration(ep)
    out_mp4 = os.path.join(ROOT, ep.get("output", f"output/ROBLOXDUDE_{ep.get('id', 'video')}.mp4"))
    total_frames = int(round(dur * fps))

    seg_dir = os.path.join(ROOT, "segments")
    os.makedirs(seg_dir, exist_ok=True)
    os.makedirs(os.path.dirname(out_mp4), exist_ok=True)

    # Also grab cover frame + contact sheet first
    render_preview(port, episode_rel, brand)

    n_workers = max(1, min(n_workers, total_frames))
    per = total_frames // n_workers
    tasks = []
    for w in range(n_workers):
        sf = w * per
        ef = total_frames if w == n_workers - 1 else (w + 1) * per
        sp = os.path.join(seg_dir, f"seg_{w}.mp4")
        tasks.append((w, sf, ef, fps, port, episode_rel, sp, brand))

    t0 = time.time()
    if n_workers == 1:
        segs = [render_chunk(tasks[0])]
    else:
        with multiprocessing.Pool(n_workers) as pool:
            segs = pool.map(render_chunk, tasks)

    concat_txt = os.path.join(seg_dir, "concat.txt")
    with open(concat_txt, "w", encoding="utf-8") as f:
        for s in segs:
            f.write(f"file '{s}'\n")

    master_audio = os.path.join(ROOT, "audio", "master_audio.wav")
    if os.path.exists(master_audio):
        cmd = [
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "concat", "-safe", "0", "-i", concat_txt,
            "-i", master_audio,
            "-c:v", "copy",
            "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
            "-t", f"{dur:.3f}",
            "-movflags", "+faststart",
            out_mp4,
        ]
    else:
        print("Warning: audio/master_audio.wav not found, exporting silent video.", flush=True)
        cmd = [
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "concat", "-safe", "0", "-i", concat_txt,
            "-c:v", "copy",
            "-movflags", "+faststart",
            out_mp4,
        ]

    subprocess.run(cmd, check=True)
    print(f"FINAL VIDEO READY in {time.time() - t0:.1f}s ({dur:.2f}s @ {fps}fps) -> {out_mp4}")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--episode", default="episodes/door_countdown.json")
    p.add_argument("--preview", action="store_true")
    p.add_argument("--full", action="store_true")
    p.add_argument("--fps", type=int, default=30)
    p.add_argument("--workers", type=int, default=2)
    p.add_argument("--brand", default="")
    args = p.parse_args()

    httpd, port = start_server()
    try:
        if args.full:
            render_full(port, args.episode, args.fps, args.workers, args.brand)
        else:
            render_preview(port, args.episode, args.brand)
    finally:
        httpd.shutdown()


if __name__ == "__main__":
    main()
