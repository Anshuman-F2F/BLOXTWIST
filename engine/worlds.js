import * as THREE from '../vendor/three.module.min.js';

/**
 * Low-poly atmospheric 3D world presets tailored for BlockLore-style Shorts:
 * - warm_room        (soft indoor daylight living room)
 * - night_bench_city (golden terrace bench overlooking city + clock tower + string lights)
 * - marble_mountains (faceted low-poly peaks + glowing racing lanes + gates)
 * - poolside_park    (bright saturated pool + twin water slides + scoreboards)
 * - creepy_hallway   (moody blue/teal corridor + flickering lamp + window)
 * - rooftop_sunset   (warm amber dusk sky + glowing sun + railing)
 */

function stdMat(color, roughness = 0.8, metalness = 0.05, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...opts });
}

function addSkyGradient(scene, topColor, midColor, botColor) {
  const geo = new THREE.SphereGeometry(95, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topC: { value: new THREE.Color(topColor) },
      midC: { value: new THREE.Color(midColor) },
      botC: { value: new THREE.Color(botColor) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topC, midC, botC;
      varying vec3 vPos;
      void main() {
        float h = normalize(vPos).y;
        vec3 col = h > 0.0
          ? mix(midC, topC, pow(h, 0.7))
          : mix(midC, botC, pow(-h, 0.6));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  scene.add(new THREE.Mesh(geo, mat));
}

function addParticles(parent, count, bounds, color, size = 0.08, speed = 0.25) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3 + 0] = (Math.random() - 0.5) * bounds.x;
    positions[i * 3 + 1] = Math.random() * bounds.y + (bounds.yMin || 0);
    positions[i * 3 + 2] = (Math.random() - 0.5) * bounds.z;
    seeds[i] = Math.random() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color,
    size,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  parent.add(pts);
  return (t) => {
    const arr = geo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      arr[i * 3 + 1] += Math.sin(t * speed + s) * 0.0025;
      arr[i * 3 + 0] += Math.cos(t * speed * 0.6 + s) * 0.0015;
    }
    geo.attributes.position.needsUpdate = true;
  };
}

function buildWarmRoom(scene, group) {
  scene.background = new THREE.Color('#E6D6C3');
  scene.fog = new THREE.Fog('#E6D6C3', 14, 34);

  const hemi = new THREE.HemisphereLight('#FFF5E6', '#A07C5B', 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#FFE9CC', 1.35);
  sun.position.set(5, 9, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 28;
  scene.add(sun);

  // Hardwood floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), stdMat('#C69D73', 0.78));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Cozy circular rug
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.04, 32), stdMat('#E8DFC8', 0.95));
  rug.position.set(0, 0.02, 0.2);
  rug.receiveShadow = true;
  group.add(rug);
  const rugRing = new THREE.Mesh(new THREE.RingGeometry(2.55, 2.75, 32), stdMat('#8CA89A', 0.95));
  rugRing.rotation.x = -Math.PI / 2;
  rugRing.position.set(0, 0.045, 0.2);
  group.add(rugRing);

  // Walls
  const wallMat = stdMat('#EBDCC8', 0.92);
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(16, 8, 0.4), wallMat);
  backWall.position.set(0, 4, -4.6);
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8, 16), wallMat);
  leftWall.position.set(-5.8, 4, 2);
  leftWall.receiveShadow = true;
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8, 16), wallMat);
  rightWall.position.set(5.8, 4, 2);
  rightWall.receiveShadow = true;
  group.add(rightWall);

  // Baseboards + crown beam
  const trimMat = stdMat('#F7EFE3', 0.85);
  const bBack = new THREE.Mesh(new THREE.BoxGeometry(16, 0.35, 0.48), trimMat);
  bBack.position.set(0, 0.17, -4.55);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(12, 0.42, 0.45), stdMat('#9A6B47', 0.8));
  beam.position.set(0, 7.6, -2.5);
  group.add(bBack, beam);

  // Armchair
  const chairMat = stdMat('#7DA396', 0.9);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.75, 1.9), chairMat);
  seat.position.set(2.2, 0.55, -2.2);
  seat.castShadow = true;
  seat.receiveShadow = true;
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.45, 0.55), chairMat);
  backrest.position.set(2.2, 1.45, -2.95);
  backrest.castShadow = true;
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.05, 1.9), chairMat);
  armL.position.set(1.05, 0.85, -2.2);
  const armR = armL.clone();
  armR.position.x = 3.35;
  group.add(seat, backrest, armL, armR);

  // Framed mountain painting
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 0.12), stdMat('#F6F2EA', 0.7));
  frame.position.set(-2.0, 3.3, -4.34);
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.3), stdMat('#C9DDD6', 0.9));
  canvas.position.set(-2.0, 3.3, -4.27);
  group.add(frame, canvas);

  // Floor lamp with warm glow
  const lampStand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.1, 10), stdMat('#C99A63', 0.5, 0.3));
  lampStand.position.set(3.9, 1.55, -3.1);
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.55, 0.65, 16),
    stdMat('#FFF3D6', 0.7, 0.0, { emissive: '#FFCC78', emissiveIntensity: 0.9 })
  );
  shade.position.set(3.9, 3.25, -3.1);
  const lampLight = new THREE.PointLight('#FFCF86', 4.5, 10);
  lampLight.position.set(3.7, 3.0, -2.8);
  group.add(lampStand, shade, lampLight);

  // Wooden side table
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.12, 16), stdMat('#B5835A', 0.7));
  tableTop.position.set(-2.6, 1.15, -1.8);
  tableTop.castShadow = true;
  const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.15, 10), stdMat('#8F613E', 0.75));
  tableLeg.position.set(-2.6, 0.57, -1.8);
  group.add(tableTop, tableLeg);

  const updDust = addParticles(group, 28, { x: 8, y: 4.5, z: 3, yMin: 1.8 }, '#FFF7E0', 0.032, 0.25);
  return { update: updDust };
}

function buildNightBenchCity(scene, group) {
  addSkyGradient(scene, '#050A24', '#13204A', '#3B2848');
  scene.fog = new THREE.FogExp2('#111B38', 0.020);

  const hemi = new THREE.HemisphereLight('#8CA9F0', '#965428', 1.35);
  scene.add(hemi);
  const warmKey = new THREE.PointLight('#FFC06B', 22.0, 26, 1.4);
  warmKey.position.set(0, 4.6, 2.2);
  warmKey.castShadow = true;
  scene.add(warmKey);
  const rim = new THREE.DirectionalLight('#7EB8FF', 0.9);
  rim.position.set(-4, 5, -6);
  scene.add(rim);

  // Tiled warm terrace floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), stdMat('#A95A27', 0.72));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 2;
  floor.receiveShadow = true;
  group.add(floor);

  // Terrace railing
  const railMat = stdMat('#2B3142', 0.6, 0.35);
  const railBar = new THREE.Mesh(new THREE.BoxGeometry(22, 0.12, 0.12), railMat);
  railBar.position.set(0, 1.15, -3.2);
  group.add(railBar);
  for (let x = -9; x <= 9; x += 2.2) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 0.12), railMat);
    post.position.set(x, 0.6, -3.2);
    group.add(post);
  }

  // Wooden park bench
  const woodMat = stdMat('#B8662E', 0.75);
  const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 1.15), woodMat);
  benchSeat.position.set(0, 0.72, -1.2);
  benchSeat.castShadow = true;
  benchSeat.receiveShadow = true;
  const benchBack = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.78, 0.18), woodMat);
  benchBack.position.set(0, 1.28, -0.68);
  benchBack.castShadow = true;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 1.0), railMat);
  legL.position.set(-1.85, 0.36, -1.2);
  const legR = legL.clone();
  legR.position.x = 1.85;
  group.add(benchSeat, benchBack, legL, legR);

  // Distant city skyline
  const winMat = new THREE.MeshBasicMaterial({ color: '#FFE099' });
  const bldgMat = stdMat('#131C36', 0.9);
  for (let i = -9; i <= 9; i++) {
    if (Math.abs(i) < 1) continue;
    const h = 4.5 + ((i * 37) & 7) * 1.4;
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.0, h, 2.0), bldgMat);
    b.position.set(i * 2.4, h / 2 - 4.0, -18 - Math.abs(i) * 0.6);
    group.add(b);
    for (let r = 0; r < 3; r++) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.35), winMat);
      w.position.set(i * 2.4 + (r - 1) * 0.48, h - 5.2 - r * 0.9, -16.95 - Math.abs(i) * 0.6);
      group.add(w);
    }
  }

  // Iconic illuminated clock tower center-background
  const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 12.0, 3.2), stdMat('#39445C', 0.8));
  tower.position.set(0, 3.1, -16.5);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.8, 4), stdMat('#252C3D', 0.8));
  roof.position.set(0, 10.5, -16.5);
  roof.rotation.y = Math.PI / 4;
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(1.18, 24),
    new THREE.MeshBasicMaterial({ color: '#FFF7DA' })
  );
  clockFace.position.set(0, 6.4, -14.88);
  const clockHandH = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.58, 0.05), new THREE.MeshBasicMaterial({ color: '#111111' }));
  clockHandH.position.set(0, 6.62, -14.82);
  const clockHandM = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.88, 0.05), new THREE.MeshBasicMaterial({ color: '#111111' }));
  clockHandM.position.set(0.24, 6.4, -14.82);
  clockHandM.rotation.z = -1.2;
  group.add(tower, roof, clockFace, clockHandH, clockHandM);

  // Overhead fairy string lights
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#FFF0C2' });
  const cord = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.05, 0.05), stdMat('#1A1A22', 0.9));
  cord.position.set(0, 5.2, -1.6);
  group.add(cord);
  for (let i = -4; i <= 4; i++) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), bulbMat);
    bulb.position.set(i * 1.25, 4.95 - Math.cos(i * 0.35) * 0.14, -1.6);
    group.add(bulb);
  }

  const updStars = addParticles(group, 140, { x: 48, y: 24, z: 12, yMin: 6 }, '#FFFFFF', 0.14, 0.18);
  return {
    update(t) {
      updStars(t);
      clockHandM.rotation.z = -t * 0.25;
    },
  };
}

function buildCreepyHallway(scene, group) {
  scene.background = new THREE.Color('#0E1E30');
  scene.fog = new THREE.FogExp2('#0F2033', 0.048);

  const hemi = new THREE.HemisphereLight('#5CA3D4', '#162230', 1.25);
  scene.add(hemi);
  const flickerLight = new THREE.PointLight('#A6E2FF', 16.0, 22, 1.3);
  flickerLight.position.set(0.6, 4.6, 1.8);
  flickerLight.castShadow = true;
  scene.add(flickerLight);

  const moonLight = new THREE.DirectionalLight('#7CC2F0', 1.8);
  moonLight.position.set(-2.5, 5, -9);
  scene.add(moonLight);

  // Tiled cold floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 26), stdMat('#283A4E', 0.55, 0.2));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const wallMat = stdMat('#233447', 0.85);
  const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.2, 26), wallMat);
  leftW.position.set(-3.4, 3.1, -3);
  const rightW = leftW.clone();
  rightW.position.x = 3.4;
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.4, 26), stdMat('#162130', 0.9));
  ceil.position.set(0, 6.0, -3);
  group.add(leftW, rightW, ceil);

  // Back wall with glowing eerie window frame
  const endWall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 6.2, 0.4), wallMat);
  endWall.position.set(0, 3.1, -11.5);
  const winGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.4),
    new THREE.MeshBasicMaterial({ color: '#39749E' })
  );
  winGlow.position.set(0, 3.2, -11.24);
  const frameV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.5, 0.14), stdMat('#0C121B', 0.7));
  frameV.position.set(0, 3.2, -11.18);
  const frameH = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.14, 0.14), stdMat('#0C121B', 0.7));
  frameH.position.set(0, 3.2, -11.18);
  group.add(endWall, winGlow, frameV, frameH);

  // Ceiling light fixture
  const fixture = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.12, 0.48),
    new THREE.MeshBasicMaterial({ color: '#D2F2FF' })
  );
  fixture.position.set(0, 5.75, 0.8);
  group.add(fixture);

  const updDust = addParticles(group, 40, { x: 6, y: 5, z: 12, yMin: 1.5 }, '#B0E0FF', 0.045, 0.35);
  return {
    update(t) {
      updDust(t);
      const flick = Math.sin(t * 27) * Math.sin(t * 11) > 0.78 ? 0.65 : 1.0;
      flickerLight.intensity = 15.0 * flick;
      fixture.material.color.setHex(flick < 0.8 ? 0x6296B5 : 0xD2F2FF);
    },
  };
}

function buildMarbleMountains(scene, group) {
  addSkyGradient(scene, '#1C4878', '#528EC4', '#B5D7EE');
  scene.fog = new THREE.Fog('#7FB2D8', 18, 60);

  scene.add(new THREE.HemisphereLight('#E6F4FF', '#355070', 1.25));
  const sun = new THREE.DirectionalLight('#FFFFFF', 1.5);
  sun.position.set(8, 16, 10);
  sun.castShadow = true;
  scene.add(sun);

  // Low-poly faceted snowy peaks
  const peakMat = stdMat('#BFD4E6', 0.88, 0.05, { flatShading: true });
  for (let i = -5; i <= 5; i++) {
    const h = 9 + Math.abs(Math.sin(i * 1.7)) * 12;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(4.2, h, 5), peakMat);
    peak.position.set(i * 3.8, h / 2 - 2.0, -20 - Math.abs(i) * 0.8);
    peak.rotation.y = i * 0.5;
    group.add(peak);
  }

  // Three glowing choice lanes
  const laneColors = ['#2A84C6', '#33A68A', '#D9A136'];
  for (let i = -1; i <= 1; i++) {
    const lane = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.28, 30), stdMat(laneColors[i + 1], 0.45, 0.2));
    lane.position.set(i * 2.7, 0.0, -6);
    lane.receiveShadow = true;
    group.add(lane);
    // Gate arch
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.14, 8, 24, Math.PI), stdMat('#F7D774', 0.35, 0.55));
    arch.position.set(i * 2.7, 0.2, -9.5);
    group.add(arch);
  }

  // Rolling glowing marble orb
  const marble = new THREE.Mesh(
    new THREE.SphereGeometry(0.48, 24, 24),
    new THREE.MeshStandardMaterial({
      color: '#5DF2FF',
      emissive: '#118099',
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.4,
    })
  );
  marble.position.set(0, 0.62, -2);
  group.add(marble);

  const updSnow = addParticles(group, 90, { x: 18, y: 12, z: 22, yMin: 0.5 }, '#FFFFFF', 0.09, 0.4);
  return {
    update(t) {
      updSnow(t);
      marble.position.z = -12 + ((t * 2.8) % 15);
    },
  };
}

function buildPoolsidePark(scene, group) {
  addSkyGradient(scene, '#1D74C6', '#56AEEB', '#C8ECFF');
  scene.fog = new THREE.Fog('#8AC9F2', 22, 65);

  scene.add(new THREE.HemisphereLight('#FFFFFF', '#5A9BD4', 1.35));
  const sun = new THREE.DirectionalLight('#FFF7DE', 1.5);
  sun.position.set(10, 18, 12);
  sun.castShadow = true;
  scene.add(sun);

  // Pool water surface
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 18),
    stdMat('#34C0F0', 0.18, 0.15, { transparent: true, opacity: 0.88 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.04;
  group.add(water);

  // Pool deck apron
  const deck = new THREE.Mesh(new THREE.BoxGeometry(24, 0.35, 8), stdMat('#ECE9DF', 0.85));
  deck.position.set(0, 0.0, 2.5);
  deck.receiveShadow = true;
  group.add(deck);

  // Twin water slides (blue & dark navy)
  for (const [x, color] of [[-2.6, '#1D77E5'], [2.6, '#141B29']]) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 10, 16), stdMat(color, 0.25, 0.2));
    tube.rotation.z = x < 0 ? 0.52 : -0.52;
    tube.rotation.x = 0.55;
    tube.position.set(x * 1.15, 3.6, -9.2);
    group.add(tube);

    const exit = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.18, 10, 20), stdMat(color, 0.3));
    exit.position.set(x, 1.0, -5.5);
    group.add(exit);
  }

  // Faceted peaks behind park
  const peakMat = stdMat('#8FAEC9', 0.9, 0.0, { flatShading: true });
  for (let i = -4; i <= 4; i++) {
    const h = 8 + Math.abs(Math.cos(i * 1.3)) * 9;
    const p = new THREE.Mesh(new THREE.ConeGeometry(4.5, h, 5), peakMat);
    p.position.set(i * 4.6, h / 2 - 1, -24);
    group.add(p);
  }

  // Sunburst archway centerpiece
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.9, 24, 0, Math.PI),
    stdMat('#F4B955', 0.75)
  );
  sunDisc.position.set(0, 0.5, -6.6);
  group.add(sunDisc);

  return {
    update(t) {
      water.position.y = 0.04 + Math.sin(t * 2.4) * 0.03;
    },
  };
}

function buildRooftopSunset(scene, group) {
  addSkyGradient(scene, '#1F1006', '#9C5B1A', '#FFD38A');
  scene.fog = new THREE.Fog('#9C6024', 18, 55);

  scene.add(new THREE.HemisphereLight('#FFD08A', '#3B2314', 1.15));
  const sunLight = new THREE.DirectionalLight('#FFCE85', 1.8);
  sunLight.position.set(0, 6, -12);
  sunLight.castShadow = true;
  scene.add(sunLight);

  // Glowing sunset orb
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 28, 28),
    new THREE.MeshBasicMaterial({ color: '#FFF8DD' })
  );
  orb.position.set(0, 4.2, -26);
  group.add(orb);

  // Rooftop concrete floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), stdMat('#4E3B31', 0.85));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const rail = new THREE.Mesh(new THREE.BoxGeometry(20, 0.14, 0.14), stdMat('#261C16', 0.6));
  rail.position.set(0, 1.15, -3.5);
  group.add(rail);

  const updEmbers = addParticles(group, 65, { x: 14, y: 8, z: 12, yMin: 0.4 }, '#FFE0A3', 0.09, 0.45);
  return { update: updEmbers };
}

const BUILDERS = {
  warm_room: buildWarmRoom,
  night_bench_city: buildNightBenchCity,
  creepy_hallway: buildCreepyHallway,
  marble_mountains: buildMarbleMountains,
  poolside_park: buildPoolsidePark,
  rooftop_sunset: buildRooftopSunset,
};

export function createWorld(preset = 'warm_room') {
  const scene = new THREE.Scene();
  const group = new THREE.Group();
  scene.add(group);
  const builder = BUILDERS[preset] || buildWarmRoom;
  const ctrl = builder(scene, group);
  return { scene, group, preset, update: ctrl?.update || (() => {}) };
}

export const WORLD_PRESETS = Object.keys(BUILDERS);
