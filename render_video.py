"""
Parallel headless Chromium (Three.js WebGL via SwiftShader) + FFmpeg video renderer
for ROBLOXDUDE Shorts.

Usage:
  python3 render_video.py --episode episodes/last_voicemail.json --preview
  python3 render_video.py --episode episodes/last_voicemail.json --full --workers 3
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


def studio_url(port: int, episode_rel: str) -> str:
    q = urllib.parse.urlencode({"episode": episode_rel})
    return f"http://127.0.0.1:{port}/studio.html?{q}"


def render_preview(port: int, episode_rel: str):
    out_dir = os.path.join(ROOT, "preview_frames")
    os.makedirs(out_dir, exist_ok=True)

    with sync_playwright() as p:
        browser = p.chromium.launch(args=CHROMIUM_ARGS)
        page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
        page.on("pageerror", lambda e: print("PAGE ERROR:", e, flush=True))
        page.goto(studio_url(port, episode_rel))
        page.wait_for_function("window.READY === true || Boolean(window.INIT_ERROR)", timeout=45000)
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


def render_chunk(args):
    worker_id, start_frame, end_frame, fps, port, episode_rel, seg_path = args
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
            page.goto(studio_url(port, episode_rel))
            page.wait_for_function("window.READY === true || Boolean(window.INIT_ERROR)", timeout=45000)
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


def render_full(port: int, episode_rel: str, fps: int, n_workers: int):
    with open(os.path.join(ROOT, episode_rel), "r") as f:
        ep = json.load(f)
    dur = float(ep.get("duration", 60.0))
    out_mp4 = os.path.join(ROOT, ep.get("output", f"output/{ep.get('id', 'video')}.mp4"))
    total_frames = int(round(dur * fps))

    seg_dir = os.path.join(ROOT, "segments")
    os.makedirs(seg_dir, exist_ok=True)
    os.makedirs(os.path.dirname(out_mp4), exist_ok=True)

    n_workers = max(1, min(n_workers, total_frames))
    per = total_frames // n_workers
    tasks = []
    for w in range(n_workers):
        sf = w * per
        ef = total_frames if w == n_workers - 1 else (w + 1) * per
        sp = os.path.join(seg_dir, f"seg_{w}.mp4")
        tasks.append((w, sf, ef, fps, port, episode_rel, sp))

    t0 = time.time()
    with multiprocessing.Pool(n_workers) as pool:
        segs = pool.map(render_chunk, tasks)

    concat_txt = os.path.join(seg_dir, "concat.txt")
    with open(concat_txt, "w") as f:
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
    print(f"FINAL VIDEO READY in {time.time() - t0:.1f}s -> {out_mp4}")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--episode", default="episodes/last_voicemail.json")
    p.add_argument("--preview", action="store_true")
    p.add_argument("--full", action="store_true")
    p.add_argument("--fps", type=int, default=30)
    p.add_argument("--workers", type=int, default=3)
    args = p.parse_args()

    httpd, port = start_server()
    try:
        if args.full:
            render_full(port, args.episode, args.fps, args.workers)
        else:
            render_preview(port, args.episode)
    finally:
        httpd.shutdown()


if __name__ == "__main__":
    main()
