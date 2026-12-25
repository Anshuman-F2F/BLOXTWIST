import * as THREE from '../vendor/three.module.min.js';

/**
 * ROBLOXDUDE v2 Props & Floating Visual-Rule Engine
 * Viral "In This Town" stories rely on props readable on mute in <0.5s:
 * - floating_label / counter (bold outlined sprite billboarding toward camera; supports animated countdown!)
 * - door_timer               (glowing digital LCD countdown screen mounted over doors)
 * - balloon                  (glossy inflating balloon + knot + dangling string)
 * - rain_cloud               (floating storm/white cloud with animated falling glowing drops!)
 * - red_string               (glowing 3D line/tube connecting two points)
 * - heart / star / flower / coin / basketball / suitcase / notebook / rope / glow_orb / bolt / banana
 */

function stdMat(color, roughness = 0.5, metalness = 0.1, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...opts });
}

function formatTimer(seconds) {
  const s = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function createLabelSprite(spec) {
  const w = 512;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: spec.depthTest !== false });
  const sprite = new THREE.Sprite(mat);
  const sx = spec.width ?? 2.35;
  const sy = spec.height ?? 0.88;
  sprite.scale.set(sx, sy, 1);

  let lastText = null;
  function drawText(text) {
    if (text === lastText) return;
    lastText = text;
    ctx.clearRect(0, 0, w, h);

    // Optional rounded pill / LCD backing
    if (spec.bgColor !== 'none') {
      ctx.save();
      ctx.fillStyle = spec.bgColor || 'rgba(10, 14, 24, 0.88)';
      ctx.strokeStyle = spec.borderColor || spec.color || '#FFE600';
      ctx.lineWidth = spec.borderWidth ?? 8;
      ctx.beginPath();
      ctx.roundRect(18, 22, w - 36, h - 44, spec.radius ?? 34);
      ctx.fill();
      if (ctx.lineWidth > 0) ctx.stroke();
      ctx.restore();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = spec.fontSize || 76;
    ctx.font = `900 ${fontSize}px "Poppins-Black", "Montserrat", sans-serif`;

    // Shrink to fit long labels cleanly
    const measured = ctx.measureText(text).width;
    const maxW = w - 76;
    ctx.save();
    ctx.translate(w / 2, h / 2 + 4);
    if (measured > maxW) {
      const f = maxW / measured;
      ctx.scale(f, f);
    }
    ctx.lineJoin = 'round';
    ctx.lineWidth = spec.strokeWidth ?? 14;
    ctx.strokeStyle = '#000000';
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = spec.color || '#FFE600';
    ctx.fillText(text, 0, 0);
    ctx.restore();

    tex.needsUpdate = true;
  }

  drawText(spec.text || '');

  return {
    obj: sprite,
    update(t, localK) {
      let text = spec.text || '';
      if (spec.countdownFrom !== undefined && spec.countdownTo !== undefined) {
        const val = spec.countdownFrom + (spec.countdownTo - spec.countdownFrom) * localK;
        text = spec.prefix ? `${spec.prefix}${formatTimer(val)}` : formatTimer(val);
      } else if (spec.countFrom !== undefined && spec.countTo !== undefined) {
        const dec = spec.decimals ?? 0;
        const val = spec.countFrom + (spec.countTo - spec.countFrom) * localK;
        text = `${spec.prefix || ''}${val.toFixed(dec)}${spec.suffix || ''}`;
      }
      drawText(text);
      if (spec.pulse) {
        const p = 1.0 + Math.sin(t * 7.5) * 0.08;
        sprite.scale.set(sx * p, sy * p, 1);
      } else {
        sprite.scale.set(sx, sy, 1);
      }
    },
    dispose() {
      tex.dispose();
      mat.dispose();
    },
  };
}

function createDoorTimer(spec) {
  const g = new THREE.Group();
  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(2.05, 0.78, 0.16),
    stdMat('#0D1119', 0.35, 0.65)
  );
  g.add(housing);

  const w = 512;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const col = spec.color || '#FF3B30';
  let lastText = null;
  function drawScreen(text) {
    if (text === lastText) return;
    lastText = text;
    ctx.fillStyle = '#070A10';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = col;
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 92px "Poppins-Black", "Montserrat", sans-serif';
    ctx.fillStyle = col;
    ctx.shadowColor = col;
    ctx.shadowBlur = 18;
    ctx.fillText(text, w / 2, h / 2 + 4, w - 48);
    ctx.shadowBlur = 0;
    tex.needsUpdate = true;
  }
  drawScreen(spec.text || '00:05');

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.88, 0.66),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  screen.position.z = 0.088;
  g.add(screen);

  const glow = new THREE.PointLight(col, 2.4, 6.0);
  glow.position.z = 0.55;
  g.add(glow);

  return {
    obj: g,
    update(t, localK) {
      let text = spec.text || '00:05';
      if (spec.countdownFrom !== undefined && spec.countdownTo !== undefined) {
        const val = spec.countdownFrom + (spec.countdownTo - spec.countdownFrom) * localK;
        text = spec.prefix ? `${spec.prefix}${formatTimer(val)}` : formatTimer(val);
      }
      drawScreen(text);
      if (spec.pulse !== false) {
        const p = 1.0 + Math.sin(t * 8.0) * 0.04;
        screen.scale.set(p, p, 1);
      }
      glow.intensity = (spec.glowIntensity ?? 2.2) + Math.sin(t * 9.0) * 0.45;
    },
    dispose: () => tex.dispose(),
  };
}

function createBalloon(spec) {
  const g = new THREE.Group();
  const col = spec.color || '#FF3D57';
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 20, 18),
    new THREE.MeshStandardMaterial({ color: col, roughness: 0.20, metalness: 0.08, emissive: col, emissiveIntensity: 0.08 })
  );
  bulb.scale.set(0.95, 1.12, 0.95);
  bulb.position.y = 1.0;
  bulb.castShadow = true;

  const knot = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 8), stdMat(col, 0.35));
  knot.position.y = 0.46;

  const str = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.1, 6), stdMat('#F2F2F2', 0.8));
  str.position.y = -0.1;

  g.add(bulb, knot, str);
  return {
    obj: g,
    update(t) {
      bulb.position.y = 1.0 + Math.sin(t * 2.4) * 0.06;
      g.rotation.z = Math.sin(t * 1.6) * 0.07;
    },
  };
}

function createRainCloud(spec) {
  const g = new THREE.Group();
  const cMat = stdMat(spec.color || '#DDE8F4', 0.92, 0.0, {
    emissive: spec.glow ? (spec.dropColor || '#9CE8FF') : '#000000',
    emissiveIntensity: spec.glow ? 0.25 : 0.0,
  });
  const puffs = [
    [0, 0.18, 0, 0.62],
    [-0.55, 0.04, 0.05, 0.48],
    [0.56, 0.05, -0.04, 0.48],
    [-0.25, 0.32, 0.18, 0.42],
    [0.28, 0.28, -0.14, 0.40],
  ];
  for (const [x, y, z, r] of puffs) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), cMat);
    p.position.set(x, y, z);
    g.add(p);
  }

  // Animated falling drops (deterministic by t!)
  const drops = [];
  const dropCol = spec.dropColor || '#C8F4FF';
  const dropMat = new THREE.MeshBasicMaterial({ color: dropCol, transparent: true, opacity: 0.92 });
  const dropGeo = spec.dropType === 'paper'
    ? new THREE.BoxGeometry(0.14, 0.18, 0.02)
    : new THREE.CylinderGeometry(0.022, 0.036, 0.28, 6);
  const count = spec.dropCount ?? 18;
  const seeds = [];
  for (let i = 0; i < count; i++) {
    const d = new THREE.Mesh(dropGeo, dropMat);
    const x = ((i * 0.618033) % 1 - 0.5) * 1.4;
    const z = (((i * 0.381966) % 1) - 0.5) * 0.7;
    const phase = (i / count);
    d.position.set(x, -0.4 - phase * 3.0, z);
    g.add(d);
    drops.push(d);
    seeds.push({ x, z, phase, speed: 0.55 + (i % 5) * 0.10 });
  }

  return {
    obj: g,
    update(t) {
      for (let i = 0; i < drops.length; i++) {
        const s = seeds[i];
        const p = (s.phase + t * s.speed) % 1.0;
        drops[i].position.y = -0.3 - p * (spec.dropHeight ?? 3.6);
        drops[i].position.x = s.x + Math.sin(t * 2.5 + i) * 0.04;
        if (spec.dropType === 'paper') {
          drops[i].rotation.z = t * 2.2 + i;
          drops[i].rotation.y = t * 1.8 + i;
        }
      }
      g.position.x += 0; // kept deterministic
    },
  };
}

function createHeart(spec) {
  const g = new THREE.Group();
  const mat = stdMat(spec.color || '#FF3B5C', 0.3, 0.15, { emissive: spec.color || '#FF3B5C', emissiveIntensity: 0.35 });
  const l = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), mat);
  l.position.set(-0.16, 0.16, 0);
  const r = l.clone();
  r.position.x = 0.16;
  const bot = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.52, 12), mat);
  bot.rotation.x = Math.PI;
  bot.position.set(0, -0.14, 0);
  g.add(l, r, bot);
  return {
    obj: g,
    update(t) {
      g.rotation.y = t * 1.6;
      const p = 1.0 + Math.sin(t * 4.5) * 0.07;
      g.scale.setScalar(p * (spec.scale ?? 1.0));
    },
  };
}

function createCoin(spec) {
  const g = new THREE.Group();
  const mat = stdMat(spec.color || '#FFD43B', 0.25, 0.85, { emissive: '#996C00', emissiveIntensity: 0.25 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.10, 20), mat);
  disc.rotation.x = Math.PI / 2;
  g.add(disc);
  return { obj: g, update(t) { g.rotation.y = t * 3.0; } };
}

function createFlower(spec) {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.65, 8), stdMat('#2F9E44', 0.8));
  stem.position.y = 0.32;
  const center = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), stdMat('#FFD43B', 0.6));
  center.position.y = 0.68;
  const pMat = stdMat(spec.color || '#FF6B9E', 0.65);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), pMat);
    petal.scale.set(1.2, 0.6, 0.9);
    petal.position.set(Math.cos(a) * 0.18, 0.68, Math.sin(a) * 0.18);
    g.add(petal);
  }
  g.add(stem, center);
  return { obj: g, update(t) { g.rotation.z = Math.sin(t * 2.2) * 0.06; } };
}

function createSuitcase(spec) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.78, 0.42), stdMat(spec.color || '#7A4824', 0.68));
  body.position.y = 0.39;
  body.castShadow = true;
  const stripe1 = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.80, 0.45), stdMat('#D9B066', 0.5, 0.3));
  stripe1.position.set(-0.34, 0.39, 0);
  const stripe2 = stripe1.clone();
  stripe2.position.x = 0.34;
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.10), stdMat('#1C1F26', 0.45, 0.4));
  handle.position.y = 0.86;
  g.add(body, stripe1, stripe2, handle);
  return { obj: g, update() {} };
}

function createNotebook(spec) {
  const g = new THREE.Group();
  const cover = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.05, 0.10), stdMat(spec.color || '#B05A3C', 0.82));
  const pages = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.96, 0.12), stdMat('#F7EFE0', 0.92));
  pages.position.x = 0.03;
  // Little crayon scribble lines representing childhood drawings
  const mark1 = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.08), new THREE.MeshBasicMaterial({ color: '#FF6B6B' }));
  mark1.position.set(0.03, 0.16, 0.065);
  const mark2 = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.08), new THREE.MeshBasicMaterial({ color: '#4DABF7' }));
  mark2.position.set(0.03, -0.06, 0.065);
  g.add(cover, pages, mark1, mark2);
  return { obj: g, update(t) { g.rotation.y = Math.sin(t * 1.4) * 0.16; } };
}

function createSneaker(spec) {
  const g = new THREE.Group();
  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.32, 0.86), stdMat(spec.color || '#FFD43B', 0.35, 0.4));
  upper.position.y = 0.22;
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.92), stdMat('#FFFFFF', 0.7));
  sole.position.y = 0.06;
  const glow = new THREE.PointLight(spec.color || '#FFD43B', 2.2, 5.0);
  glow.position.y = 0.45;
  g.add(upper, sole, glow);
  return { obj: g, update(t) { g.rotation.y = t * 1.4; } };
}

function createRope(spec) {
  const from = new THREE.Vector3(...(spec.from || [-2, 1.2, 0]));
  const to = new THREE.Vector3(...(spec.to || [2, 1.2, 0]));
  const curve = new THREE.QuadraticBezierCurve3(
    from,
    from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, spec.sag ?? -0.5, 0)),
    to
  );
  const geo = new THREE.TubeGeometry(curve, 20, spec.radius ?? 0.05, 8, false);
  const mat = stdMat(spec.color || '#D4A56A', 0.85, 0.0, {
    emissive: spec.glow ? (spec.color || '#FF2E4D') : '#000000',
    emissiveIntensity: spec.glow ? 0.9 : 0.0,
  });
  return { obj: new THREE.Mesh(geo, mat), update() {} };
}

function createGlowOrb(spec) {
  const col = spec.color || '#00E5FF';
  const g = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(spec.radius ?? 0.42, 20, 20),
    new THREE.MeshBasicMaterial({ color: col })
  );
  const lt = new THREE.PointLight(col, spec.intensity ?? 4.5, 10.0);
  g.add(core, lt);
  return {
    obj: g,
    update(t) {
      const p = 0.92 + Math.sin(t * 5.0) * 0.10;
      core.scale.setScalar(p);
    },
  };
}

function createBasketball(spec) {
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(spec.radius ?? 0.34, 18, 16),
    stdMat('#E8681A', 0.65, 0.05)
  );
  sphere.castShadow = true;
  return { obj: sphere, update(t) { sphere.rotation.x = t * 4.5; sphere.rotation.z = t * 2.2; } };
}

function createShoeBox(spec) {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.56, 0.72), stdMat(spec.color || '#33415C', 0.75));
  box.position.y = 0.28;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.14, 0.78), stdMat(spec.lidColor || '#1B263B', 0.75));
  lid.position.y = 0.58;
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.10), stdMat('#FFD43B', 0.3, 0.8));
  lock.position.set(0, 0.40, 0.40);
  g.add(box, lid, lock);
  return { obj: g, update() {} };
}

function createBolt(spec) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: spec.color || '#FFE600' });
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.78, 0.10), mat);
  top.position.set(-0.08, 0.34, 0);
  top.rotation.z = -0.35;
  const bot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.10), mat);
  bot.position.set(0.08, -0.22, 0);
  bot.rotation.z = -0.35;
  g.add(top, bot);
  return { obj: g, update(t) { g.rotation.y = Math.sin(t * 6) * 0.25; } };
}

const PROP_FACTORIES = {
  floating_label: createLabelSprite,
  counter: createLabelSprite,
  door_timer: createDoorTimer,
  balloon: createBalloon,
  rain_cloud: createRainCloud,
  heart: createHeart,
  coin: createCoin,
  flower: createFlower,
  suitcase: createSuitcase,
  notebook: createNotebook,
  sneaker: createSneaker,
  rope: createRope,
  red_string: (spec) => createRope({ ...spec, color: spec.color || '#FF2942', radius: 0.035, glow: true }),
  glow_orb: createGlowOrb,
  basketball: createBasketball,
  shoe_box: createShoeBox,
  bolt: createBolt,
};

export function createProp(spec = {}) {
  const factory = PROP_FACTORIES[spec.type];
  if (!factory) {
    console.warn('Unknown prop type:', spec.type);
    return null;
  }
  return factory(spec);
}
