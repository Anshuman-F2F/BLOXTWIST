import * as THREE from '../vendor/three.module.min.js';

/**
 * ROBLOXDUDE v2 World Presets (12 deterministic low-poly atmospheric 3D worlds)
 * Original 6:
 *   warm_room · night_bench_city · creepy_hallway · marble_mountains · poolside_park · rooftop_sunset
 * New Viral "In This Town" 6:
 *   town_street      (colorful suburban street, houses, doors, fences, trees, clouds)
 *   porch_door       (dramatic front porch + animated swinging door!)
 *   school_hallway   (lockers, tiled floor, picture-day backdrop curtain, ceiling lights)
 *   basketball_court (painted court, chain hoop, bleachers, streetlights)
 *   bridge_quake     (town bridge over river/canyon with cables & storm sky)
 *   living_room_night (moody night living room with stairs, couch, window moonlight & front door)
 */

function stdMat(color, roughness = 0.8, metalness = 0.05, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...opts });
}

function addSkyGradient(scene, topColor, midColor, botColor) {
  const geo = new THREE.SphereGeometry(105, 24, 16);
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
  const mesh = new THREE.Mesh(geo, mat);
  scene.add(mesh);
  return mat;
}

/**
 * Deterministic particle field (never mutates cumulatively — safe for parallel workers!).
 */
function addParticles(parent, count, bounds, color, size = 0.08, speed = 0.25, mode = 'float') {
  const basePos = new Float32Array(count * 3);
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  let s = 4219;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const yMin = bounds.yMin || 0;
  for (let i = 0; i < count; i++) {
    const x = (rand() - 0.5) * bounds.x;
    const y = rand() * bounds.y + yMin;
    const z = (rand() - 0.5) * bounds.z;
    basePos[i * 3 + 0] = x;
    basePos[i * 3 + 1] = y;
    basePos[i * 3 + 2] = z;
    positions[i * 3 + 0] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    seeds[i] = rand() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color,
    size,
    transparent: true,
    opacity: mode === 'rain' ? 0.85 : 0.78,
    depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  parent.add(pts);
  return (t) => {
    const arr = geo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      const bx = basePos[i * 3 + 0];
      const by = basePos[i * 3 + 1];
      const bz = basePos[i * 3 + 2];
      const sd = seeds[i];
      if (mode === 'rain') {
        const span = Math.max(1, bounds.y);
        const rel = ((by - yMin - t * speed * 10.0) % span + span) % span;
        arr[i * 3 + 0] = bx;
        arr[i * 3 + 1] = yMin + rel;
        arr[i * 3 + 2] = bz;
      } else {
        arr[i * 3 + 0] = bx + Math.cos(t * speed * 0.7 + sd) * 0.14;
        arr[i * 3 + 1] = by + Math.sin(t * speed + sd) * 0.22;
        arr[i * 3 + 2] = bz;
      }
    }
    geo.attributes.position.needsUpdate = true;
  };
}

function addBlockyTree(parent, x, z, scale = 1.0, leafColor = '#40916C') {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.8, 0.45), stdMat('#7F4F24', 0.88));
  trunk.position.y = 0.9;
  trunk.castShadow = true;
  const crown1 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.4, 2.1), stdMat(leafColor, 0.85));
  crown1.position.y = 2.4;
  crown1.castShadow = true;
  const crown2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 1.4), stdMat(leafColor, 0.85));
  crown2.position.y = 3.5;
  crown2.castShadow = true;
  g.add(trunk, crown1, crown2);
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  parent.add(g);
  return g;
}

function addHouse(parent, x, z, rotY = 0, wallColor = '#E7C8A0', roofColor = '#A44A3F', doorColor = '#2F4858') {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.2, 4.4), stdMat(wallColor, 0.88));
  body.position.y = 2.1;
  body.castShadow = true;
  body.receiveShadow = true;

  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.4, 4), stdMat(roofColor, 0.82));
  roof.position.y = 5.4;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;

  // Front door + frame
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.46, 2.55, 0.22), stdMat('#F8F4EC', 0.8));
  frame.position.set(0, 1.28, 2.16);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.34, 0.14), stdMat(doorColor, 0.65));
  door.position.set(0, 1.18, 2.24);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), stdMat('#FFD43B', 0.25, 0.8));
  knob.position.set(0.38, 1.12, 2.34);

  // Windows
  const winMat = stdMat('#8FD3F4', 0.2, 0.3, { emissive: '#FFE8A3', emissiveIntensity: 0.28 });
  for (const wx of [-1.7, 1.7]) {
    const wf = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 0.18), stdMat('#F8F4EC', 0.8));
    wf.position.set(wx, 2.5, 2.16);
    const wg = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.88), winMat);
    wg.position.set(wx, 2.5, 2.26);
    g.add(wf, wg);
  }

  // Porch step
  const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, 1.1), stdMat('#B8B8B8', 0.88));
  step.position.set(0, 0.12, 2.65);

  g.add(body, roof, frame, door, knob, step);
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  parent.add(g);
  return g;
}

function buildWarmRoom(scene, group) {
  scene.background = new THREE.Color('#E6D6C3');
  scene.fog = new THREE.Fog('#E6D6C3', 14, 34);

  scene.add(new THREE.HemisphereLight('#FFF5E6', '#A07C5B', 1.18));
  const sun = new THREE.DirectionalLight('#FFE9CC', 1.4);
  sun.position.set(5, 9, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), stdMat('#C69D73', 0.78));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const rug = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.04, 32), stdMat('#E8DFC8', 0.95));
  rug.position.set(0, 0.02, 0.2);
  rug.receiveShadow = true;
  const rugRing = new THREE.Mesh(new THREE.RingGeometry(2.55, 2.75, 32), stdMat('#8CA89A', 0.95));
  rugRing.rotation.x = -Math.PI / 2;
  rugRing.position.set(0, 0.045, 0.2);
  group.add(rug, rugRing);

  const wallMat = stdMat('#EBDCC8', 0.92);
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(16, 8, 0.4), wallMat);
  backWall.position.set(0, 4, -4.6);
  backWall.receiveShadow = true;
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8, 16), wallMat);
  leftWall.position.set(-5.8, 4, 2);
  const rightWall = leftWall.clone();
  rightWall.position.x = 5.8;
  group.add(backWall, leftWall, rightWall);

  const chairMat = stdMat('#7DA396', 0.9);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.75, 1.9), chairMat);
  seat.position.set(2.2, 0.55, -2.2);
  seat.castShadow = true;
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.45, 0.55), chairMat);
  backrest.position.set(2.2, 1.45, -2.95);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.05, 1.9), chairMat);
  armL.position.set(1.05, 0.85, -2.2);
  const armR = armL.clone();
  armR.position.x = 3.35;
  group.add(seat, backrest, armL, armR);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 0.12), stdMat('#F6F2EA', 0.7));
  frame.position.set(-2.0, 3.3, -4.34);
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.3), stdMat('#C9DDD6', 0.9));
  canvas.position.set(-2.0, 3.3, -4.27);
  group.add(frame, canvas);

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

  const updDust = addParticles(group, 30, { x: 8, y: 4.5, z: 3, yMin: 1.8 }, '#FFF7E0', 0.036, 0.35);
  return { update: updDust };
}

function buildLivingRoomNight(scene, group) {
  scene.background = new THREE.Color('#0C1426');
  scene.fog = new THREE.FogExp2('#0C1426', 0.038);

  scene.add(new THREE.HemisphereLight('#5E7FC2', '#1C2033', 1.05));
  const moon = new THREE.DirectionalLight('#9AC6FF', 1.35);
  moon.position.set(-4, 7, 5);
  moon.castShadow = true;
  scene.add(moon);
  const lampGlow = new THREE.PointLight('#FFC97A', 5.5, 12);
  lampGlow.position.set(3.4, 2.8, -2.4);
  group.add(lampGlow);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), stdMat('#43342C', 0.8));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const rug = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.05, 4.2), stdMat('#354A5E', 0.92));
  rug.position.set(0, 0.025, 0.0);
  group.add(rug);

  const wallMat = stdMat('#212C42', 0.92);
  const backW = new THREE.Mesh(new THREE.BoxGeometry(16, 8, 0.4), wallMat);
  backW.position.set(0, 4, -4.6);
  const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8, 16), wallMat);
  leftW.position.set(-5.8, 4, 2);
  const rightW = leftW.clone();
  rightW.position.x = 5.8;
  group.add(backW, leftW, rightW);

  // Night window with moon
  const winGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.6), new THREE.MeshBasicMaterial({ color: '#1F3E6E' }));
  winGlow.position.set(-2.2, 3.8, -4.35);
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(0.48, 20), new THREE.MeshBasicMaterial({ color: '#F7F3D7' }));
  moonDisc.position.set(-2.8, 4.2, -4.32);
  const wf = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 0.14), stdMat('#0F1524', 0.8));
  wf.position.set(-2.2, 3.8, -4.30);
  group.add(winGlow, moonDisc, wf);

  // Front door with swinging pivot
  const doorPivot = new THREE.Group();
  doorPivot.position.set(2.0, 0, -4.32);
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.2, 0.16), stdMat('#593B2A', 0.72));
  doorMesh.position.set(0.75, 1.6, 0);
  doorPivot.add(doorMesh);
  const doorBackGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3.2), new THREE.MeshBasicMaterial({ color: '#050810' }));
  doorBackGlow.position.set(2.75, 1.6, -4.38);
  group.add(doorPivot, doorBackGlow);

  // Cozy sofa
  const sofaMat = stdMat('#384B66', 0.9);
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.75, 1.4), sofaMat);
  base.position.set(-1.6, 0.42, -1.6);
  const back = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.3, 0.4), sofaMat);
  back.position.set(-1.6, 1.05, -2.2);
  group.add(base, back);

  const updDust = addParticles(group, 36, { x: 8, y: 5, z: 4, yMin: 1.0 }, '#A8CCFF', 0.04, 0.3);
  return {
    update(t, opts = {}) {
      updDust(t);
      const openAmt = opts.doorOpen ?? 0;
      doorPivot.rotation.y = -openAmt * 1.15;
    },
  };
}

function buildTownStreet(scene, group) {
  const skyMat = addSkyGradient(scene, '#2B7FE0', '#74C0FC', '#E6F5FF');
  scene.fog = new THREE.Fog('#9CD3FF', 24, 78);

  const hemi = new THREE.HemisphereLight('#FFFFFF', '#52B788', 1.32);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#FFF6DD', 1.55);
  sun.position.set(12, 20, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);

  // Road + sidewalks + green lawns
  const road = new THREE.Mesh(new THREE.PlaneGeometry(10, 90), stdMat('#3B4252', 0.88));
  road.rotation.x = -Math.PI / 2;
  road.position.z = -12;
  road.receiveShadow = true;
  group.add(road);

  for (let z = 14; z >= -42; z -= 5.2) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 2.2), new THREE.MeshBasicMaterial({ color: '#FFE66D' }));
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(0, 0.02, z);
    group.add(dash);
  }

  for (const s of [-1, 1]) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 90), stdMat('#D8DCE3', 0.85));
    walk.position.set(s * 6.3, 0.07, -12);
    walk.receiveShadow = true;
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(34, 90), stdMat('#69B36B', 0.92));
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(s * 24.5, 0.01, -12);
    grass.receiveShadow = true;
    group.add(walk, grass);
  }

  // Colorful suburban Roblox houses down both sides
  const palette = [
    ['#F2D2A9', '#C05344', '#2F4858'],
    ['#CFE1F2', '#3F5D7D', '#E07A5F'],
    ['#E8D5E8', '#6B4E71', '#2B9348'],
    ['#F6E2A6', '#B5651D', '#264653'],
  ];
  for (let i = 0; i < 4; i++) {
    const z = -2 - i * 10.5;
    const pL = palette[i % palette.length];
    const pR = palette[(i + 2) % palette.length];
    addHouse(group, -11.2, z, Math.PI / 2, pL[0], pL[1], pL[2]);
    addHouse(group, 11.2, z, -Math.PI / 2, pR[0], pR[1], pR[2]);
    addBlockyTree(group, -7.8, z - 4.8, 0.85 + (i % 2) * 0.25, '#3E9C5C');
    addBlockyTree(group, 7.8, z + 3.8, 0.95, '#4EA865');
  }

  // Cute puffy sky clouds
  const cMat = stdMat('#FFFFFF', 0.96, 0.0);
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(5.5, 1.4, 2.4), cMat);
    c.position.set(-14 + i * 7.5, 15 + (i % 2) * 2.5, -28 - (i % 3) * 8);
    group.add(c);
  }

  const updRain = addParticles(group, 220, { x: 24, y: 16, z: 28, yMin: 0.2 }, '#B8E8FF', 0.14, 1.2, 'rain');
  return {
    update(t, opts = {}) {
      const mood = opts.skyMood || 'day';
      if (mood === 'night' || mood === 'horror') {
        skyMat.uniforms.topC.value.set('#050A1F');
        skyMat.uniforms.midC.value.set('#14224A');
        skyMat.uniforms.botC.value.set('#263255');
        scene.fog.color.set('#0D1833');
        sun.intensity = 0.65;
        sun.color.set('#9AC0FF');
        hemi.intensity = 0.85;
      } else if (mood === 'storm' || mood === 'rain') {
        skyMat.uniforms.topC.value.set('#1E2A3A');
        skyMat.uniforms.midC.value.set('#465A73');
        skyMat.uniforms.botC.value.set('#6C7F94');
        scene.fog.color.set('#4B5E75');
        sun.intensity = 0.72;
        hemi.intensity = 1.0;
      } else if (mood === 'golden' || mood === 'sunset') {
        skyMat.uniforms.topC.value.set('#2E1F47');
        skyMat.uniforms.midC.value.set('#D97236');
        skyMat.uniforms.botC.value.set('#FFD08A');
        scene.fog.color.set('#CE7B42');
        sun.intensity = 1.5;
        sun.color.set('#FFD194');
        hemi.intensity = 1.15;
      } else {
        skyMat.uniforms.topC.value.set('#2B7FE0');
        skyMat.uniforms.midC.value.set('#74C0FC');
        skyMat.uniforms.botC.value.set('#E6F5FF');
        scene.fog.color.set('#9CD3FF');
        sun.intensity = 1.55;
        sun.color.set('#FFF6DD');
        hemi.intensity = 1.32;
      }
      updRain(t);
      group.children[group.children.length - 1].visible = mood === 'rain' || mood === 'storm' || opts.weather === 'rain';
    },
  };
}

function buildPorchDoor(scene, group) {
  const skyMat = addSkyGradient(scene, '#2C5C9E', '#7AB8EC', '#DCEEFF');
  scene.fog = new THREE.Fog('#6B9AC4', 18, 52);

  const hemi = new THREE.HemisphereLight('#FFFFFF', '#4D5C6B', 1.25);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#FFF1D6', 1.5);
  sun.position.set(6, 12, 10);
  sun.castShadow = true;
  scene.add(sun);

  const porchLight = new THREE.PointLight('#FFCE7D', 4.5, 11);
  porchLight.position.set(0, 4.1, -0.5);
  group.add(porchLight);

  // Lawn + sidewalk + wooden porch
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), stdMat('#5EA860', 0.92));
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  group.add(grass);

  const path = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 12), stdMat('#CFCFC8', 0.88));
  path.position.set(0, 0.04, 4.5);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.30, 3.2), stdMat('#8D6E63', 0.82));
  deck.position.set(0, 0.15, -1.6);
  deck.receiveShadow = true;
  group.add(path, deck);

  // House facade with real dark doorway behind pivoting door!
  const wallMat = stdMat('#E8D5B7', 0.88);
  const leftFacade = new THREE.Mesh(new THREE.BoxGeometry(4.2, 7.6, 0.5), wallMat);
  leftFacade.position.set(-3.05, 3.8, -2.9);
  const rightFacade = leftFacade.clone();
  rightFacade.position.x = 3.05;
  const topFacade = new THREE.Mesh(new THREE.BoxGeometry(2.0, 4.1, 0.5), wallMat);
  topFacade.position.set(0, 5.55, -2.9);
  group.add(leftFacade, rightFacade, topFacade);

  const voidBack = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 3.6), new THREE.MeshBasicMaterial({ color: '#03050A' }));
  voidBack.position.set(0, 1.85, -3.4);
  group.add(voidBack);

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.24, 0.62), stdMat('#FAF6EE', 0.8));
  doorFrame.position.set(0, 3.56, -2.85);
  group.add(doorFrame);

  // Pivoting animated front door!
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.92, 0.30, -2.84);
  const doorSlab = new THREE.Mesh(new THREE.BoxGeometry(1.84, 3.20, 0.14), stdMat('#A43D32', 0.65));
  doorSlab.position.set(0.92, 1.60, 0);
  doorSlab.castShadow = true;
  const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), stdMat('#FFD43B', 0.25, 0.85));
  doorKnob.position.set(1.58, 1.48, 0.14);
  doorPivot.add(doorSlab, doorKnob);
  group.add(doorPivot);

  addBlockyTree(group, -6.2, -1.0, 1.0, '#3D9459');
  addBlockyTree(group, 6.4, -0.5, 0.9, '#4BA666');

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), new THREE.MeshBasicMaterial({ color: '#FFE6A8' }));
  bulb.position.set(1.45, 3.4, -2.52);
  group.add(bulb);

  return {
    update(t, opts = {}) {
      const mood = opts.skyMood || 'day';
      if (mood === 'horror') {
        skyMat.uniforms.topC.value.set('#04050E');
        skyMat.uniforms.midC.value.set('#0D162C');
        skyMat.uniforms.botC.value.set('#18243E');
        scene.fog.color.set('#070C1A');
        hemi.intensity = 0.42;
        hemi.color.set('#5C87C9');
        sun.intensity = 0.35;
        sun.color.set('#6D9DFF');
        porchLight.intensity = 2.4;
        porchLight.color.set('#7AA8FF');
      } else if (mood === 'night') {
        skyMat.uniforms.topC.value.set('#050814');
        skyMat.uniforms.midC.value.set('#121E3D');
        skyMat.uniforms.botC.value.set('#22304E');
        scene.fog.color.set('#0E172E');
        hemi.intensity = 0.58;
        hemi.color.set('#80A6E8');
        sun.intensity = 0.45;
        sun.color.set('#90B8FF');
        porchLight.intensity = 4.2;
        porchLight.color.set('#FFCE7D');
      } else {
        skyMat.uniforms.topC.value.set('#2C5C9E');
        skyMat.uniforms.midC.value.set('#7AB8EC');
        skyMat.uniforms.botC.value.set('#DCEEFF');
        scene.fog.color.set('#6B9AC4');
        hemi.intensity = 1.25;
        hemi.color.set('#FFFFFF');
        sun.intensity = 1.5;
        sun.color.set('#FFF1D6');
        porchLight.intensity = 2.5;
        porchLight.color.set('#FFCE7D');
      }
      const openAmt = opts.doorOpen ?? 0;
      doorPivot.rotation.y = openAmt * 1.25;
      void t;
    },
  };
}

function buildSchoolHallway(scene, group) {
  scene.background = new THREE.Color('#E3EAF2');
  scene.fog = new THREE.Fog('#DCE5F0', 18, 42);

  scene.add(new THREE.HemisphereLight('#FFFFFF', '#95A5B8', 1.35));
  const top = new THREE.DirectionalLight('#FFFDF7', 1.25);
  top.position.set(2, 9, 6);
  top.castShadow = true;
  group.add(top);

  // Checkered-look tiled floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 30), stdMat('#CFD8E3', 0.48, 0.12));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 30), stdMat('#3B82F6', 0.65));
  stripe.rotation.x = -Math.PI / 2;
  stripe.position.y = 0.01;
  group.add(stripe);

  const wallMat = stdMat('#F1F5F9', 0.9);
  const leftW = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.2, 30), wallMat);
  leftW.position.set(-4.6, 3.1, -4);
  const rightW = leftW.clone();
  rightW.position.x = 4.6;
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(10, 0.4, 30), stdMat('#E2E8F0', 0.92));
  ceil.position.set(0, 6.0, -4);
  group.add(leftW, rightW, ceil);

  // Rows of classic blue school lockers
  const lockerMat = stdMat('#2B6CB0', 0.55, 0.25);
  for (let z = 4; z >= -14; z -= 1.45) {
    for (const s of [-1, 1]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.75, 3.4, 1.3), lockerMat);
      l.position.set(s * 4.0, 1.7, z);
      group.add(l);
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.35, 0.72), stdMat('#1A365D', 0.7));
      vent.position.set(s * 3.60, 2.7, z);
      group.add(vent);
    }
  }

  // Photo-day backdrop curtain at end of hall
  const backdrop = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.4, 0.16), stdMat('#38BDF8', 0.85));
  backdrop.position.set(0, 2.2, -5.8);
  const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.65, 16), stdMat('#1F2937', 0.6));
  stool.position.set(0, 0.32, -4.1);
  group.add(backdrop, stool);

  // Overhead light panels
  for (let z = 3; z >= -12; z -= 4.5) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.6), new THREE.MeshBasicMaterial({ color: '#FFFFFF' }));
    p.position.set(0, 5.76, z);
    group.add(p);
  }

  return { update() {} };
}

function buildBasketballCourt(scene, group) {
  addSkyGradient(scene, '#1F6EC4', '#6BC5F8', '#FFF2D6');
  scene.fog = new THREE.Fog('#9CD3FF', 28, 80);

  scene.add(new THREE.HemisphereLight('#FFFFFF', '#B56B45', 1.35));
  const sun = new THREE.DirectionalLight('#FFF5D6', 1.5);
  sun.position.set(10, 18, 10);
  sun.castShadow = true;
  group.add(sun);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), stdMat('#58A65C', 0.92));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  const court = new THREE.Mesh(new THREE.BoxGeometry(14, 0.08, 22), stdMat('#C96A44', 0.82));
  court.position.set(0, 0.04, -3);
  court.receiveShadow = true;
  const key = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 5.2), new THREE.MeshBasicMaterial({ color: '#2B5EA8' }));
  key.rotation.x = -Math.PI / 2;
  key.position.set(0, 0.09, -7.8);
  group.add(ground, court, key);

  // Hoop
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 6.2, 10), stdMat('#2B303A', 0.5, 0.4));
  pole.position.set(0, 3.1, -11.4);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 1.8), stdMat('#2B303A', 0.5));
  arm.position.set(0, 5.6, -10.5);
  const board = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.0, 0.14), stdMat('#F8FAFC', 0.55));
  board.position.set(0, 5.6, -9.55);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.07, 10, 20), stdMat('#EA580C', 0.35, 0.5));
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 4.85, -8.9);
  group.add(pole, arm, board, rim);

  addBlockyTree(group, -10, -10, 1.1, '#3D9459');
  addBlockyTree(group, 10, -10, 1.0, '#4BA666');

  return { update() {} };
}

function buildBridgeQuake(scene, group) {
  const skyMat = addSkyGradient(scene, '#16253A', '#47688A', '#A8C5DB');
  scene.fog = new THREE.Fog('#5E7B96', 24, 72);

  scene.add(new THREE.HemisphereLight('#D0E6FA', '#2E3B4A', 1.2));
  const sun = new THREE.DirectionalLight('#FFE9C2', 1.35);
  sun.position.set(8, 16, 10);
  sun.castShadow = true;
  group.add(sun);

  // River far below
  const river = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), stdMat('#1D6F9A', 0.22, 0.2));
  river.rotation.x = -Math.PI / 2;
  river.position.y = -4.5;
  group.add(river);

  // Bridge deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.7, 36), stdMat('#55606E', 0.85));
  deck.position.set(0, -0.35, -6);
  deck.receiveShadow = true;
  group.add(deck);

  // Side rails + glowing suspension towers
  const railMat = stdMat('#C9382B', 0.55, 0.35);
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.25, 36), railMat);
    rail.position.set(s * 3.65, 0.62, -6);
    group.add(rail);

    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.85, 11.5, 0.85), railMat);
    tower.position.set(s * 3.65, 5.2, -13);
    group.add(tower);
  }
  const cross = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.85, 0.85), railMat);
  cross.position.set(0, 10.2, -13);
  group.add(cross);

  // Distant storm clouds
  const cloudMat = stdMat('#3E4C5E', 0.95);
  for (let i = -3; i <= 3; i++) {
    const cl = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.2, 4.0), cloudMat);
    cl.position.set(i * 6.0, 13.5 + Math.abs(i % 2) * 1.5, -24);
    group.add(cl);
  }

  const updSparks = addParticles(group, 160, { x: 22, y: 15, z: 26, yMin: -1.0 }, '#D2E9FF', 0.14, 1.3, 'rain');
  return {
    update(t, opts = {}) {
      const mood = opts.skyMood || 'storm';
      if (mood === 'day') {
        skyMat.uniforms.topC.value.set('#2274C8');
        skyMat.uniforms.midC.value.set('#73C2FB');
        skyMat.uniforms.botC.value.set('#E3F4FF');
        scene.fog.color.set('#8CC8F0');
        sun.intensity = 1.5;
      } else {
        skyMat.uniforms.topC.value.set('#111D2E');
        skyMat.uniforms.midC.value.set('#3A5573');
        skyMat.uniforms.botC.value.set('#627B96');
        scene.fog.color.set('#445D78');
        sun.intensity = 0.9;
      }
      updSparks(t);
    },
  };
}

function buildNightBenchCity(scene, group) {
  addSkyGradient(scene, '#050A24', '#13204A', '#3B2848');
  scene.fog = new THREE.FogExp2('#111B38', 0.020);

  scene.add(new THREE.HemisphereLight('#8CA9F0', '#965428', 1.35));
  const warmKey = new THREE.PointLight('#FFC06B', 22.0, 26, 1.4);
  warmKey.position.set(0, 4.6, 2.2);
  warmKey.castShadow = true;
  scene.add(warmKey);
  const rim = new THREE.DirectionalLight('#7EB8FF', 0.9);
  rim.position.set(-4, 5, -6);
  scene.add(rim);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), stdMat('#A95A27', 0.72));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 2;
  floor.receiveShadow = true;
  group.add(floor);

  const railMat = stdMat('#2B3142', 0.6, 0.35);
  const railBar = new THREE.Mesh(new THREE.BoxGeometry(22, 0.12, 0.12), railMat);
  railBar.position.set(0, 1.15, -3.2);
  group.add(railBar);
  for (let x = -9; x <= 9; x += 2.2) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 0.12), railMat);
    post.position.set(x, 0.6, -3.2);
    group.add(post);
  }

  const woodMat = stdMat('#B8662E', 0.75);
  const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 1.15), woodMat);
  benchSeat.position.set(0, 0.72, -1.2);
  benchSeat.castShadow = true;
  const benchBack = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.78, 0.18), woodMat);
  benchBack.position.set(0, 1.28, -0.68);
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.72, 1.0), railMat);
  legL.position.set(-1.85, 0.36, -1.2);
  const legR = legL.clone();
  legR.position.x = 1.85;
  group.add(benchSeat, benchBack, legL, legR);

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

  const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 12.0, 3.2), stdMat('#39445C', 0.8));
  tower.position.set(0, 3.1, -16.5);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.8, 4), stdMat('#252C3D', 0.8));
  roof.position.set(0, 10.5, -16.5);
  roof.rotation.y = Math.PI / 4;
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(1.18, 24), new THREE.MeshBasicMaterial({ color: '#FFF7DA' }));
  clockFace.position.set(0, 6.4, -14.88);
  const clockHandH = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.58, 0.05), new THREE.MeshBasicMaterial({ color: '#111111' }));
  clockHandH.position.set(0, 6.62, -14.82);
  const clockHandM = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.88, 0.05), new THREE.MeshBasicMaterial({ color: '#111111' }));
  clockHandM.position.set(0.24, 6.4, -14.82);
  group.add(tower, roof, clockFace, clockHandH, clockHandM);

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

  scene.add(new THREE.HemisphereLight('#5CA3D4', '#162230', 1.25));
  const flickerLight = new THREE.PointLight('#A6E2FF', 16.0, 22, 1.3);
  flickerLight.position.set(0.6, 4.6, 1.8);
  flickerLight.castShadow = true;
  scene.add(flickerLight);
  const moonLight = new THREE.DirectionalLight('#7CC2F0', 1.8);
  moonLight.position.set(-2.5, 5, -9);
  scene.add(moonLight);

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
  const endWall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 6.2, 0.4), wallMat);
  endWall.position.set(0, 3.1, -11.5);
  const winGlow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ color: '#39749E' }));
  winGlow.position.set(0, 3.2, -11.24);
  const frameV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.5, 0.14), stdMat('#0C121B', 0.7));
  frameV.position.set(0, 3.2, -11.18);
  const frameH = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.14, 0.14), stdMat('#0C121B', 0.7));
  frameH.position.set(0, 3.2, -11.18);
  const fixture = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.48), new THREE.MeshBasicMaterial({ color: '#D2F2FF' }));
  fixture.position.set(0, 5.75, 0.8);
  group.add(leftW, rightW, ceil, endWall, winGlow, frameV, frameH, fixture);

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

  const peakMat = stdMat('#BFD4E6', 0.88, 0.05, { flatShading: true });
  for (let i = -5; i <= 5; i++) {
    const h = 9 + Math.abs(Math.sin(i * 1.7)) * 12;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(4.2, h, 5), peakMat);
    peak.position.set(i * 3.8, h / 2 - 2.0, -20 - Math.abs(i) * 0.8);
    peak.rotation.y = i * 0.5;
    group.add(peak);
  }
  const laneColors = ['#2A84C6', '#33A68A', '#D9A136'];
  for (let i = -1; i <= 1; i++) {
    const lane = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.28, 30), stdMat(laneColors[i + 1], 0.45, 0.2));
    lane.position.set(i * 2.7, 0.0, -6);
    lane.receiveShadow = true;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.14, 8, 24, Math.PI), stdMat('#F7D774', 0.35, 0.55));
    arch.position.set(i * 2.7, 0.2, -9.5);
    group.add(lane, arch);
  }
  const marble = new THREE.Mesh(
    new THREE.SphereGeometry(0.48, 24, 24),
    new THREE.MeshStandardMaterial({ color: '#5DF2FF', emissive: '#118099', emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.4 })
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

  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 18),
    stdMat('#34C0F0', 0.18, 0.15, { transparent: true, opacity: 0.88 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.04;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(24, 0.35, 8), stdMat('#ECE9DF', 0.85));
  deck.position.set(0, 0.0, 2.5);
  deck.receiveShadow = true;
  group.add(water, deck);

  for (const [x, color] of [[-2.6, '#1D77E5'], [2.6, '#141B29']]) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 10, 16), stdMat(color, 0.25, 0.2));
    tube.rotation.z = x < 0 ? 0.52 : -0.52;
    tube.rotation.x = 0.55;
    tube.position.set(x * 1.15, 3.6, -9.2);
    const exit = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.18, 10, 20), stdMat(color, 0.3));
    exit.position.set(x, 1.0, -5.5);
    group.add(tube, exit);
  }
  const peakMat = stdMat('#8FAEC9', 0.9, 0.0, { flatShading: true });
  for (let i = -4; i <= 4; i++) {
    const h = 8 + Math.abs(Math.cos(i * 1.3)) * 9;
    const p = new THREE.Mesh(new THREE.ConeGeometry(4.5, h, 5), peakMat);
    p.position.set(i * 4.6, h / 2 - 1, -24);
    group.add(p);
  }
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

  const orb = new THREE.Mesh(new THREE.SphereGeometry(2.6, 28, 28), new THREE.MeshBasicMaterial({ color: '#FFF8DD' }));
  orb.position.set(0, 4.2, -26);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), stdMat('#4E3B31', 0.85));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const rail = new THREE.Mesh(new THREE.BoxGeometry(20, 0.14, 0.14), stdMat('#261C16', 0.6));
  rail.position.set(0, 1.15, -3.5);
  group.add(orb, floor, rail);

  const updEmbers = addParticles(group, 65, { x: 14, y: 8, z: 12, yMin: 0.4 }, '#FFE0A3', 0.09, 0.45);
  return { update: updEmbers };
}

const BUILDERS = {
  warm_room: buildWarmRoom,
  living_room_night: buildLivingRoomNight,
  town_street: buildTownStreet,
  porch_door: buildPorchDoor,
  school_hallway: buildSchoolHallway,
  basketball_court: buildBasketballCourt,
  bridge_quake: buildBridgeQuake,
  night_bench_city: buildNightBenchCity,
  creepy_hallway: buildCreepyHallway,
  marble_mountains: buildMarbleMountains,
  poolside_park: buildPoolsidePark,
  rooftop_sunset: buildRooftopSunset,
};

export function createWorld(preset = 'town_street') {
  const scene = new THREE.Scene();
  const group = new THREE.Group();
  scene.add(group);
  const builder = BUILDERS[preset] || buildTownStreet;
  const ctrl = builder(scene, group);
  return { scene, group, preset, update: ctrl?.update || (() => {}) };
}

export const WORLD_PRESETS = Object.keys(BUILDERS);
