import * as THREE from '../vendor/three.module.min.js';
import { createBlockCharacter, createEntityFigure } from './characters.js';
import { createWorld } from './worlds.js';
import { createProp } from './props.js';
import {
  drawCaptions,
  drawBadge,
  drawPostEffects,
  drawTitleCard,
  drawOutroCard,
  drawWatermark,
} from './captions.js';

const W = 1080;
const H = 1920;

const outCanvas = document.getElementById('c');
outCanvas.width = W;
outCanvas.height = H;
const ctx = outCanvas.getContext('2d');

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
renderer.toneMappingExposure = 1.08;

const camera = new THREE.PerspectiveCamera(44, W / H, 0.1, 180);

function easeInOut(x) {
  const c = Math.max(0, Math.min(1, x));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function lerpNum(a, b, k) {
  return a + (b - a) * k;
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
    ['Bangers', 'fonts/Bangers.ttf'],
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

function resolveScenes(episode, timeline) {
  const raw = episode.scenes || [];
  if (!timeline || !timeline.segments) return raw;
  const segMap = new Map(timeline.segments.map((s) => [s.id, s]));

  // If scenes use `seg` references or `autoDuration`, resolve cleanly in order
  let cursor = 0;
  return raw.map((sc) => {
    const copy = { ...sc };
    if (copy.seg && segMap.has(copy.seg)) {
      const s = segMap.get(copy.seg);
      copy.start = copy.startOffset !== undefined ? s.start + copy.startOffset : s.start;
      copy.end = copy.endOffset !== undefined ? s.end + copy.endOffset : s.end;
      cursor = copy.end;
    } else if (copy.start === undefined) {
      copy.start = cursor;
      copy.end = cursor + (copy.dur || 2.5);
      cursor = copy.end;
    }
    return copy;
  });
}

async function init() {
  await loadFonts();
  const params = new URLSearchParams(window.location.search);
  const epPath = params.get('episode') || 'episodes/door_countdown.json';
  const brandOverride = params.get('brand') || '';

  const epRes = await fetch(epPath);
  if (!epRes.ok) throw new Error(`Failed to load episode: ${epPath}`);
  const episode = await epRes.json();

  if (brandOverride) {
    episode.brand = brandOverride;
    episode.watermark = `@${brandOverride.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
  }

  const captions = (await fetchJsonOptional(params.get('captions') || 'audio/caption_chunks.json')) || [];
  const timeline = await fetchJsonOptional('audio/timeline.json');
  const scenes = resolveScenes(episode, timeline);

  // Fill any tiny gaps between consecutive scenes to prevent blank flashes
  for (let i = 0; i < scenes.length - 1; i++) {
    if (scenes[i].end < scenes[i + 1].start) {
      scenes[i].end = scenes[i + 1].start;
    }
  }

  const lastSceneEnd = scenes.length ? scenes[scenes.length - 1].end : 40.0;
  const duration = Number(timeline?.duration || episode.duration || lastSceneEnd);
  if (scenes.length && scenes[scenes.length - 1].end < duration) {
    scenes[scenes.length - 1].end = duration;
  }

  window.EPISODE_DURATION = duration;
  window.EPISODE = episode;
  window.COVER_TIME = episode.coverTime ?? (scenes.length ? (scenes[0].start + scenes[0].end) * 0.5 : 1.0);

  // Build world cache + per-scene prop caches lazily
  const worldCache = new Map();
  const worldActors = new Map();
  const scenePropCache = new Map();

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

  function getSceneProps(sc, world) {
    const key = sc.id || `${sc.start}_${sc.end}`;
    if (!scenePropCache.has(key)) {
      const list = [];
      for (const spec of (sc.props || [])) {
        const prop = createProp(spec);
        if (!prop) continue;
        prop.obj.visible = false;
        world.scene.add(prop.obj);
        list.push({ prop, spec });
      }
      scenePropCache.set(key, list);
    }
    return scenePropCache.get(key);
  }

  function hideAllProps(exceptKey) {
    for (const [key, list] of scenePropCache.entries()) {
      const show = key === exceptKey;
      for (const item of list) {
        if (!show) item.prop.obj.visible = false;
      }
    }
  }

  function findActiveWord(t) {
    for (let i = 0; i < captions.length; i++) {
      const ch = captions[i];
      if (t >= ch.start && t <= ch.end) return ch;
    }
    return null;
  }

  function findScene(t) {
    for (let i = 0; i < scenes.length; i++) {
      const sc = scenes[i];
      if (t >= sc.start && t < sc.end) return sc;
    }
    return scenes[scenes.length - 1];
  }

  window.SCENE_TIMES = scenes.map((sc, i) => [
    sc.id || `scene_${i + 1}`,
    Number((sc.start + (sc.end - sc.start) * 0.52).toFixed(2)),
  ]);

  window.renderFrame = function (t) {
    const sc = findScene(t);
    if (!sc) return;

    const scKey = sc.id || `${sc.start}_${sc.end}`;
    const localDur = Math.max(0.001, sc.end - sc.start);
    const linearK = Math.max(0, Math.min(1, (t - sc.start) / localDur));
    const k = easeInOut(linearK);
    const activeChunk = findActiveWord(t);
    const isSpeaking = Boolean(activeChunk);

    if (sc.type === 'title_card') {
      drawTitleCard(ctx, W, H, sc.title || '', sc.subtitle || '', sc.accent || '#FFE600');
      drawPostEffects(ctx, W, H, t, {
        vignette: 0.42,
        glitch: sc.glitch || 0,
        flash: sc.flashOnEnter && t - sc.start < 0.14 ? (1 - (t - sc.start) / 0.14) * 0.85 : 0,
        flashColor: sc.flashColor || '#FFFFFF',
        fade: sc.fade || 0,
      });
      drawWatermark(ctx, W, H, episode.watermark);
      drawCaptions(ctx, W, H, t, captions, episode.captionStyle);
      return;
    }

    if (sc.type === 'outro') {
      drawOutroCard(ctx, W, H, t, episode.brand || 'BLOCKTOWN TALES', sc.tagline || 'SUBSCRIBE FOR MORE STORIES');
      drawCaptions(ctx, W, H, t, captions, { ...(episode.captionStyle || {}), y: H * 0.84, fontSize: 78 });
      return;
    }

    const { world, actors } = getWorldAndActors(sc.world || 'town_street');
    hideAllProps(scKey);

    const doorOpen = sc.doorOpen !== undefined
      ? lerpNum(sc.doorOpen, sc.doorOpenEnd ?? sc.doorOpen, k)
      : 0;
    world.update(t, {
      skyMood: sc.skyMood,
      weather: sc.weather,
      doorOpen,
    });

    // Update actors
    const actorPositions = new Map();
    for (const actor of actors.values()) actor.group.visible = false;
    for (const [id, spec] of Object.entries(sc.actors || {})) {
      const actor = actors.get(id);
      if (!actor) continue;
      actor.group.visible = true;
      const p0 = spec.pos || [0, 0, 0];
      const p1 = spec.posEnd || p0;
      const pos = lerpVec(p0, p1, k);
      actor.group.position.set(pos[0], pos[1], pos[2]);
      actorPositions.set(id, pos);

      const rotY0 = spec.rotY ?? 0;
      const rotY1 = spec.rotYEnd ?? rotY0;
      actor.group.rotation.y = lerpNum(rotY0, rotY1, k);

      const sc0 = spec.scale ?? actor.baseScale ?? 1.0;
      const sc1 = spec.scaleEnd ?? sc0;
      const hs0 = spec.headScale ?? 1.0;
      const hs1 = spec.headScaleEnd ?? hs0;

      actor.update(t, {
        pose: spec.pose || 'idle',
        expression: spec.expression || 'neutral',
        scale: lerpNum(sc0, sc1, k),
        headScale: lerpNum(hs0, hs1, k),
        talking: spec.talking !== undefined ? spec.talking : (spec.isSpeaker && isSpeaking),
        shirt: spec.shirt,
        shirtStyle: spec.shirtStyle,
        shirtAccent: spec.shirtAccent,
        pants: spec.pants,
        hair: spec.hair,
        hairStyle: spec.hairStyle,
        hatColor: spec.hatColor,
        shoes: spec.shoes,
        jerseyNumber: spec.jerseyNumber,
      });
    }

    // Update per-scene floating props & world props
    const propItems = getSceneProps(sc, world);
    for (const { prop, spec } of propItems) {
      const vf = spec.visibleFrom ?? 0;
      const vt = spec.visibleTo ?? localDur;
      const relT = t - sc.start;
      const visible = relT >= vf && relT <= vt;
      prop.obj.visible = visible;
      if (!visible) continue;

      if (spec.type !== 'rope' && spec.type !== 'red_string') {
        const basePos = spec.attachTo && actorPositions.has(spec.attachTo)
          ? actorPositions.get(spec.attachTo)
          : [0, 0, 0];
        const o0 = spec.pos || [0, 0, 0];
        const o1 = spec.posEnd || o0;
        const off = lerpVec(o0, o1, k);
        const bobY = spec.bob ? Math.sin(t * (spec.bobSpeed || 2.8)) * spec.bob : 0;
        prop.obj.position.set(basePos[0] + off[0], basePos[1] + off[1] + bobY, basePos[2] + off[2]);

        if (spec.rotY !== undefined) prop.obj.rotation.y = spec.rotY;
        if (spec.spin) prop.obj.rotation.y = t * spec.spin;
        if (spec.scale !== undefined || spec.scaleEnd !== undefined) {
          const s0 = spec.scale ?? 1.0;
          const s1 = spec.scaleEnd ?? s0;
          prop.obj.scale.setScalar(lerpNum(s0, s1, k));
        }
      }
      prop.update?.(t, linearK);
    }

    // Keyframed camera + FOV punch + Dutch angle roll + decaying shake
    const cam0 = sc.camStart || [0, 2.3, 6.4];
    const cam1 = sc.camEnd || cam0;
    const look0 = sc.lookStart || [0, 1.9, 0];
    const look1 = sc.lookEnd || look0;
    const camPos = lerpVec(cam0, cam1, k);
    const lookAt = lerpVec(look0, look1, k);

    const shakeBase = sc.shake || 0;
    const shakeDecay = sc.shakeDecay ? Math.max(0, 1 - linearK) : 1;
    const shake = shakeBase * shakeDecay;
    const sx = shake ? Math.sin(t * 41.0) * shake : 0;
    const sy = shake ? Math.cos(t * 47.0) * shake * 0.72 : 0;

    const fov0 = sc.fovStart ?? sc.fov ?? 44;
    const fov1 = sc.fovEnd ?? fov0;
    camera.fov = lerpNum(fov0, fov1, k);
    camera.updateProjectionMatrix();
    camera.position.set(camPos[0] + sx, camPos[1] + sy, camPos[2]);
    camera.lookAt(lookAt[0], lookAt[1], lookAt[2]);

    const roll0 = sc.rollStart ?? sc.roll ?? 0;
    const roll1 = sc.rollEnd ?? roll0;
    const roll = lerpNum(roll0, roll1, k);
    if (roll !== 0) camera.rotation.z += roll;

    renderer.render(world.scene, camera);
    ctx.drawImage(glCanvas, 0, 0, W, H);

    // Transitions & FX
    let fade = 0;
    if (sc.fadeIn && t - sc.start < sc.fadeIn) fade = 1 - (t - sc.start) / sc.fadeIn;
    if (sc.fadeOut && sc.end - t < sc.fadeOut) fade = Math.max(fade, 1 - (sc.end - t) / sc.fadeOut);

    let flash = 0;
    if (sc.flashOnEnter && t - sc.start < 0.16) {
      flash = (1 - (t - sc.start) / 0.16) * (sc.flashStrength ?? 0.85);
    }

    drawPostEffects(ctx, W, H, t, {
      vignette: sc.vignette ?? 0.30,
      glitch: sc.glitch || 0,
      speedLines: sc.speedLines || 0,
      flash,
      flashColor: sc.flashColor || '#FFFFFF',
      fade,
    });

    if (sc.badge) {
      drawBadge(ctx, W, sc.badge, { color: sc.badgeColor || '#FFE600', y: sc.badgeY ?? 172 });
    }

    drawWatermark(ctx, W, H, episode.watermark);
    drawCaptions(ctx, W, H, t, captions, episode.captionStyle);
  };

  window.renderFrame(0.0);
  window.READY = true;
}

init().catch((err) => {
  console.error('ROBLOXDUDE init error:', err);
  window.INIT_ERROR = String(err);
});
