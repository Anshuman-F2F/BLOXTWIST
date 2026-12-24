import * as THREE from '../vendor/three.module.min.js';
import { createBlockCharacter, createEntityFigure } from './characters.js';
import { createWorld } from './worlds.js';
import { drawCaptions, drawPostEffects, drawTitleCard, drawOutroCard } from './captions.js';

const W = 1080;
const H = 1920;

const outCanvas = document.getElementById('c');
outCanvas.width = W;
outCanvas.height = H;
const ctx = outCanvas.getContext('2d');

// Dedicated WebGL offscreen canvas composited cleanly onto #c
const glCanvas = document.createElement('canvas');
glCanvas.width = W;
glCanvas.height = H;

const renderer = new THREE.WebGLRenderer({
  canvas: glCanvas,
  antialias: true,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setSize(W, H, false);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const camera = new THREE.PerspectiveCamera(44, W / H, 0.1, 160);

function easeInOut(x) {
  const c = Math.max(0, Math.min(1, x));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function lerpVec(a, b, k) {
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
}

async function loadFonts() {
  const defs = [
    ['Poppins-Black', 'fonts/Poppins-Black.ttf'],
    ['Poppins-ExtraBold', 'fonts/Poppins-ExtraBold.ttf'],
    ['Montserrat', 'fonts/Montserrat.ttf'],
  ];
  for (const [family, url] of defs) {
    try {
      const f = new FontFace(family, `url(${url})`);
      await f.load();
      document.fonts.add(f);
    } catch (err) {
      console.warn('Font load skipped:', family, err);
    }
  }
}

async function fetchJsonOptional(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function init() {
  await loadFonts();
  const params = new URLSearchParams(window.location.search);
  const epPath = params.get('episode') || 'episodes/last_voicemail.json';
  const epRes = await fetch(epPath);
  if (!epRes.ok) throw new Error(`Failed to load episode: ${epPath}`);
  const episode = await epRes.json();

  const captions = (await fetchJsonOptional(params.get('captions') || 'audio/caption_chunks.json')) || [];
  const duration = episode.duration || 60.0;
  window.EPISODE_DURATION = duration;
  window.EPISODE = episode;

  // Build world cache lazily per preset referenced in scenes
  const worldCache = new Map();
  const worldActors = new Map();

  function getWorldAndActors(preset) {
    if (!worldCache.has(preset)) {
      const w = createWorld(preset);
      worldCache.set(preset, w);
      const actors = new Map();
      for (const [id, cfg] of Object.entries(episode.characters || {})) {
        const actor = cfg.type === 'entity' ? createEntityFigure(cfg) : createBlockCharacter(cfg);
        actor.group.visible = false;
        w.scene.add(actor.group);
        actors.set(id, actor);
      }
      worldActors.set(preset, actors);
    }
    return { world: worldCache.get(preset), actors: worldActors.get(preset) };
  }

  function findScene(t) {
    const scenes = episode.scenes || [];
    for (let i = 0; i < scenes.length; i++) {
      const sc = scenes[i];
      if (t >= sc.start && t < sc.end) return sc;
    }
    return scenes[scenes.length - 1];
  }

  // Provide helpful preview timestamps centered in each scene
  window.SCENE_TIMES = (episode.scenes || []).map((sc, i) => [
    sc.id || `scene_${i + 1}`,
    Number(((sc.start + sc.end) * 0.52).toFixed(2)),
  ]);

  window.renderFrame = function (t) {
    const sc = findScene(t);
    if (!sc) return;

    const localDur = Math.max(0.001, sc.end - sc.start);
    const k = easeInOut((t - sc.start) / localDur);

    if (sc.type === 'title_card') {
      drawTitleCard(ctx, W, H, sc.title || '', sc.subtitle || '', sc.accent || '#FFE600');
      drawPostEffects(ctx, W, H, t, { vignette: 0.45, glitch: sc.glitch || 0, fade: sc.fade || 0 });
      drawCaptions(ctx, W, H, t, captions, episode.captionStyle);
      return;
    }

    if (sc.type === 'outro') {
      drawOutroCard(ctx, W, H, t, episode.brand || 'ROBLOXDUDE', sc.tagline || 'SUBSCRIBE FOR MORE STORIES');
      drawCaptions(ctx, W, H, t, captions, episode.captionStyle);
      return;
    }

    const { world, actors } = getWorldAndActors(sc.world || 'warm_room');

    // Update world particles / ambient animations
    world.update(t);

    // Hide all actors, then enable & pose those in this scene
    for (const actor of actors.values()) actor.group.visible = false;
    for (const [id, spec] of Object.entries(sc.actors || {})) {
      const actor = actors.get(id);
      if (!actor) continue;
      actor.group.visible = true;
      const p0 = spec.pos || [0, 0, 0];
      const p1 = spec.posEnd || p0;
      const pos = lerpVec(p0, p1, k);
      actor.group.position.set(pos[0], pos[1], pos[2]);

      const rotY0 = spec.rotY ?? 0;
      const rotY1 = spec.rotYEnd ?? rotY0;
      actor.group.rotation.y = rotY0 + (rotY1 - rotY0) * k;

      actor.update(t, {
        pose: spec.pose || 'idle',
        expression: spec.expression || 'neutral',
      });
    }

    // Keyframed camera + subtle cinematic breathing/shake
    const cam0 = sc.camStart || [0, 2.2, 6.5];
    const cam1 = sc.camEnd || cam0;
    const look0 = sc.lookStart || [0, 1.8, 0];
    const look1 = sc.lookEnd || look0;
    const camPos = lerpVec(cam0, cam1, k);
    const lookAt = lerpVec(look0, look1, k);

    const shake = sc.shake || 0;
    const sx = shake ? Math.sin(t * 37.0) * shake : 0;
    const sy = shake ? Math.cos(t * 43.0) * shake * 0.7 : 0;
    camera.fov = sc.fov || 44;
    camera.updateProjectionMatrix();
    camera.position.set(camPos[0] + sx, camPos[1] + sy, camPos[2]);
    camera.lookAt(lookAt[0], lookAt[1], lookAt[2]);

    renderer.render(world.scene, camera);

    // Composite WebGL frame onto master 2D canvas
    ctx.drawImage(glCanvas, 0, 0, W, H);

    // Scene transition fades (subtle micro fade-in/out if configured)
    let fade = 0;
    if (sc.fadeIn && t - sc.start < sc.fadeIn) fade = 1 - (t - sc.start) / sc.fadeIn;
    if (sc.fadeOut && sc.end - t < sc.fadeOut) fade = Math.max(fade, 1 - (sc.end - t) / sc.fadeOut);

    drawPostEffects(ctx, W, H, t, {
      vignette: sc.vignette ?? 0.34,
      glitch: sc.glitch || 0,
      fade,
    });

    // Optional top-left dramatic scene stamp (e.g., "10 SECONDS LEFT")
    if (sc.badge) {
      ctx.save();
      ctx.font = '900 42px "Poppins-Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = sc.badgeColor || '#FFE600';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 10;
      ctx.strokeText(sc.badge, W / 2, 160);
      ctx.fillText(sc.badge, W / 2, 160);
      ctx.restore();
    }

    drawCaptions(ctx, W, H, t, captions, episode.captionStyle);
  };

  // Pre-render t = 0 so initial load is never blank
  window.renderFrame(0.0);
  window.READY = true;
}

init().catch((err) => {
  console.error('ROBLOXDUDE init error:', err);
  window.INIT_ERROR = String(err);
});
