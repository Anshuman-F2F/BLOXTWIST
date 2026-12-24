import * as THREE from '../vendor/three.module.min.js';

/**
 * Procedural 2D canvas face decals matching crisp Roblox-style cartoon expressions.
 * Supports animated blinking and streaming tears via redraw(state).
 */
const FACE_SIZE = 256;

export function createFaceCanvasTexture(initialExpression = 'neutral') {
  const canvas = document.createElement('canvas');
  canvas.width = FACE_SIZE;
  canvas.height = FACE_SIZE;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  let currentKey = '';

  function draw(expression = 'neutral', t = 0, skinHex = '#F1C6A5', blink = 0, tearProgress = 0) {
    // Quantize animation slightly to keep rendering snappy while still smooth
    const qBlink = Math.round(blink * 10) / 10;
    const qTear = Math.round((t * 1.8) % 10) / 10;
    const key = `${expression}|${skinHex}|${qBlink}|${expression === 'crying' ? qTear : 0}|${tearProgress}`;
    if (key === currentKey) return;
    currentKey = key;

    ctx.fillStyle = skinHex;
    ctx.fillRect(0, 0, FACE_SIZE, FACE_SIZE);

    // Subtle cheek warmth for expressive emotional stories
    if (expression === 'happy' || expression === 'crying' || expression === 'sad' || expression === 'smile') {
      ctx.save();
      const gradL = ctx.createRadialGradient(66, 154, 4, 66, 154, 28);
      gradL.addColorStop(0, 'rgba(235, 110, 100, 0.28)');
      gradL.addColorStop(1, 'rgba(235, 110, 100, 0)');
      ctx.fillStyle = gradL;
      ctx.fillRect(30, 120, 72, 72);
      const gradR = ctx.createRadialGradient(190, 154, 4, 190, 154, 28);
      gradR.addColorStop(0, 'rgba(235, 110, 100, 0.28)');
      gradR.addColorStop(1, 'rgba(235, 110, 100, 0)');
      ctx.fillStyle = gradR;
      ctx.fillRect(154, 120, 72, 72);
      ctx.restore();
    }

    const eyeY = 114;
    const leftX = 82;
    const rightX = 174;
    const eyeScaleY = Math.max(0.08, 1.0 - qBlink * 0.92);

    ctx.strokeStyle = '#18181B';
    ctx.fillStyle = '#18181B';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (expression === 'blank') {
      return tex.needsUpdate = true;
    }

    if (expression === 'creepy') {
      // Wide unblinking white-ringed eerie eyes + wide jagged smile
      for (const x of [leftX, rightX]) {
        ctx.fillStyle = '#09090D';
        ctx.beginPath();
        ctx.ellipse(x, eyeY, 20, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(x, eyeY - 2, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#09090D';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(64, 174);
      ctx.quadraticCurveTo(128, 224, 192, 174);
      ctx.stroke();
      tex.needsUpdate = true;
      return;
    }

    if (expression === 'sleeping') {
      ctx.lineWidth = 8;
      for (const x of [leftX, rightX]) {
        ctx.beginPath();
        ctx.arc(x, eyeY + 4, 16, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.stroke();
      }
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(112, 174);
      ctx.quadraticCurveTo(128, 180, 144, 174);
      ctx.stroke();
      tex.needsUpdate = true;
      return;
    }

    // Standard cartoon eyes with optional shine & blink
    const eyeH = expression === 'shocked' || expression === 'scared' ? 24 : 21;
    const eyeW = expression === 'shocked' || expression === 'scared' ? 14 : 12;
    for (const x of [leftX, rightX]) {
      ctx.save();
      ctx.translate(x, eyeY);
      ctx.scale(1, eyeScaleY);
      if (expression === 'shocked' || expression === 'scared') {
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#18181B';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(0, 0, eyeW + 4, eyeH + 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#18181B';
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#18181B';
        ctx.beginPath();
        ctx.ellipse(0, 0, eyeW, eyeH, 0, 0, Math.PI * 2);
        ctx.fill();
        // Specular catchlight
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(-4, -7, 4.5, 0, Math.PI * 2);
        ctx.fill();
        if (expression === 'crying') {
          // Lower glistening tear highlight
          ctx.fillStyle = '#9FE6FF';
          ctx.beginPath();
          ctx.arc(3, 10, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Eyebrows
    ctx.strokeStyle = '#2B1F19';
    ctx.lineWidth = 7;
    if (expression === 'sad' || expression === 'crying') {
      ctx.beginPath();
      ctx.moveTo(60, 84);
      ctx.lineTo(100, 72);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(196, 84);
      ctx.lineTo(156, 72);
      ctx.stroke();
    } else if (expression === 'determined') {
      ctx.beginPath();
      ctx.moveTo(62, 72);
      ctx.lineTo(102, 84);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(194, 72);
      ctx.lineTo(154, 84);
      ctx.stroke();
    } else if (expression === 'shocked' || expression === 'scared') {
      ctx.beginPath();
      ctx.arc(leftX, 76, 18, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rightX, 76, 18, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (expression === 'happy' || expression === 'smile') {
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(leftX, 82, 16, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rightX, 82, 16, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    // Tears
    if (expression === 'crying') {
      ctx.fillStyle = 'rgba(135, 224, 255, 0.88)';
      for (const x of [leftX, rightX]) {
        const streamLen = 68 + Math.sin(t * 7 + x) * 6;
        ctx.beginPath();
        ctx.roundRect(x - 6, eyeY + 14, 12, streamLen, 6);
        ctx.fill();
        // Animated falling drop
        const dropY = eyeY + 24 + ((qTear * 78 + (x === rightX ? 34 : 0)) % 78);
        ctx.beginPath();
        ctx.arc(x, dropY, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Mouths
    ctx.strokeStyle = '#18181B';
    ctx.lineWidth = 7;
    if (expression === 'neutral') {
      ctx.beginPath();
      ctx.moveTo(106, 174);
      ctx.quadraticCurveTo(128, 179, 150, 174);
      ctx.stroke();
    } else if (expression === 'smile' || expression === 'happy') {
      ctx.beginPath();
      ctx.arc(128, 156, 32, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
      if (expression === 'happy') {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(128, 160, 22, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.fill();
      }
    } else if (expression === 'sad') {
      ctx.beginPath();
      ctx.arc(128, 198, 26, Math.PI * 1.2, Math.PI * 1.8);
      ctx.stroke();
    } else if (expression === 'crying') {
      ctx.fillStyle = '#3B1014';
      ctx.beginPath();
      ctx.roundRect(102, 164, 52, 30, 14);
      ctx.fill();
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 5;
      ctx.stroke();
    } else if (expression === 'shocked' || expression === 'scared') {
      ctx.fillStyle = '#241418';
      ctx.beginPath();
      ctx.ellipse(128, 178, 18, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#18181B';
      ctx.lineWidth = 5;
      ctx.stroke();
    } else if (expression === 'determined') {
      ctx.beginPath();
      ctx.moveTo(104, 178);
      ctx.lineTo(152, 172);
      ctx.stroke();
    }

    tex.needsUpdate = true;
  }

  draw(initialExpression, 0);
  return { texture: tex, draw };
}

function makeMat(color, roughness = 0.62, metalness = 0.05) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function addShadows(obj) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
}

/**
 * Creates a classic R6-style blocky Roblox character rig with pivots at neck, shoulders, and hips.
 * Total height is ~3.0 units with feet resting cleanly at y = 0.
 */
export function createBlockCharacter(cfg = {}) {
  const skin = cfg.skin || '#F1C6A5';
  const shirt = cfg.shirt || '#D97B48';
  const pants = cfg.pants || '#3C4E68';
  const hairColor = cfg.hair || '#E4E2DC';
  const hairStyle = cfg.hairStyle || 'short'; // short | messy | long | beanie | bald
  const accent = cfg.accent || '#00E5FF';
  const hasHeadphones = Boolean(cfg.headphones);
  const scale = cfg.scale || 1.0;

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  // Body container (allows breathing/bounce/sit offset without moving floor anchor)
  const body = new THREE.Group();
  root.add(body);

  const skinMat = makeMat(skin, 0.58, 0.02);
  const shirtMat = makeMat(shirt, 0.72, 0.04);
  const pantsMat = makeMat(pants, 0.78, 0.04);
  const shoeMat = makeMat(cfg.shoes || '#262930', 0.68, 0.08);
  const hairMat = makeMat(hairColor, 0.85, 0.02);

  // Torso (center y = 1.5, bottom at 0.9, top at 2.1)
  const torsoGeo = new THREE.BoxGeometry(1.16, 1.2, 0.62);
  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.position.y = 1.5;
  body.add(torso);

  // Subtle jacket/collar detail for cinematic readability
  if (cfg.jacketStripe) {
    const stripeMat = makeMat(cfg.jacketStripe, 0.65, 0.05);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.14, 0.66), stripeMat);
    collar.position.set(0, 2.04, 0);
    body.add(collar);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.18, 0.64), stripeMat);
    trim.position.set(0, 1.5, 0);
    body.add(trim);
  }

  // Legs (hip pivot at y = 0.9)
  const legGeo = new THREE.BoxGeometry(0.54, 0.9, 0.56);
  const shoeGeo = new THREE.BoxGeometry(0.56, 0.18, 0.62);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.30, 0.9, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.y = -0.45;
  const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.position.set(0, -0.81, 0.03);
  leftLegPivot.add(leftLeg, leftShoe);
  body.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.30, 0.9, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.y = -0.45;
  const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.position.set(0, -0.81, 0.03);
  rightLegPivot.add(rightLeg, rightShoe);
  body.add(rightLegPivot);

  // Arms (shoulder pivot at y = 2.02)
  const armSleeveGeo = new THREE.BoxGeometry(0.50, 0.68, 0.52);
  const handGeo = new THREE.BoxGeometry(0.48, 0.36, 0.48);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.84, 2.02, 0);
  const leftSleeve = new THREE.Mesh(armSleeveGeo, shirtMat);
  leftSleeve.position.y = -0.34;
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.y = -0.84;
  leftArmPivot.add(leftSleeve, leftHand);
  body.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.84, 2.02, 0);
  const rightSleeve = new THREE.Mesh(armSleeveGeo, shirtMat);
  rightSleeve.position.y = -0.34;
  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.y = -0.84;
  rightArmPivot.add(rightSleeve, rightHand);
  body.add(rightArmPivot);

  // Optional held phone prop anchored to right hand
  const phoneGroup = new THREE.Group();
  const phoneBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.30, 0.56, 0.06),
    makeMat('#1C1F26', 0.3, 0.6)
  );
  const phoneScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.44),
    new THREE.MeshBasicMaterial({ color: '#8FF0FF', side: THREE.DoubleSide })
  );
  phoneScreen.position.z = 0.036;
  const phoneBackGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.44),
    new THREE.MeshBasicMaterial({ color: '#8FF0FF', side: THREE.DoubleSide })
  );
  phoneBackGlow.position.z = -0.036;
  phoneGroup.add(phoneBody, phoneScreen, phoneBackGlow);
  phoneGroup.position.set(-0.18, -0.94, 0.18);
  phoneGroup.rotation.set(0.75, 0.15, 0.44);
  phoneGroup.visible = false;
  rightArmPivot.add(phoneGroup);

  // Head pivot at neck y = 2.12
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 2.12, 0);
  body.add(headPivot);

  const face = createFaceCanvasTexture(cfg.expression || 'neutral');
  const faceMat = new THREE.MeshStandardMaterial({
    map: face.texture,
    roughness: 0.56,
    metalness: 0.02,
  });
  // BoxGeometry face order: +x, -x, +y, -y, +z (front), -z (back)
  const headMats = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.92, 0.92), headMats);
  head.position.y = 0.46;
  headPivot.add(head);

  // Hair / Hat presets
  if (hairStyle === 'short') {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.28, 1.00), hairMat);
    cap.position.set(0, 0.88, -0.02);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.62, 0.22), hairMat);
    back.position.set(0, 0.56, -0.44);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 0.54), hairMat);
    sideL.position.set(-0.49, 0.68, -0.18);
    const sideR = sideL.clone();
    sideR.position.x = 0.49;
    headPivot.add(cap, back, sideL, sideR);
  } else if (hairStyle === 'messy') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.30, 1.04), hairMat);
    base.position.set(0, 0.88, -0.02);
    const spike1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.42), hairMat);
    spike1.position.set(-0.26, 0.98, 0.28);
    spike1.rotation.set(0.28, 0, -0.15);
    const spike2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.40), hairMat);
    spike2.position.set(0.22, 1.00, 0.26);
    spike2.rotation.set(0.32, 0, 0.22);
    const spikeAccent = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.22, 0.34),
      makeMat(accent, 0.45, 0.1)
    );
    spikeAccent.position.set(0.02, 0.94, 0.38);
    spikeAccent.rotation.x = 0.42;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.66, 0.24), hairMat);
    back.position.set(0, 0.56, -0.44);
    headPivot.add(base, spike1, spike2, spikeAccent, back);
  } else if (hairStyle === 'long') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.28, 1.04), hairMat);
    top.position.set(0, 0.88, -0.02);
    const drape = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.25, 0.28), hairMat);
    drape.position.set(0, 0.28, -0.44);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.98, 0.52), hairMat);
    sideL.position.set(-0.50, 0.38, -0.12);
    const sideR = sideL.clone();
    sideR.position.x = 0.50;
    headPivot.add(top, drape, sideL, sideR);
  } else if (hairStyle === 'beanie') {
    const beanieMat = makeMat(cfg.beanieColor || '#1C1E26', 0.85, 0.02);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.44, 1.04), beanieMat);
    crown.position.set(0, 0.94, 0);
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.18, 1.08), beanieMat);
    cuff.position.set(0, 0.78, 0);
    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.18, 0.06),
      new THREE.MeshStandardMaterial({
        color: accent,
        emissive: accent,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      })
    );
    badge.position.set(0, 0.80, 0.54);
    badge.rotation.z = 0.25;
    headPivot.add(crown, cuff, badge);
  }

  if (hasHeadphones) {
    const cupMat = makeMat('#1A1C22', 0.4, 0.3);
    const glowMat = new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 1.5,
    });
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.10, 0.22), cupMat);
    band.position.set(0, 1.02, 0);
    for (const s of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.38), cupMat);
      cup.position.set(s * 0.56, 0.52, 0);
      const ring = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.22), glowMat);
      ring.position.set(s * 0.65, 0.52, 0);
      headPivot.add(cup, ring);
    }
    headPivot.add(band);
  }

  addShadows(root);

  function setPose(poseName = 'idle', t = 0) {
    // Reset defaults
    body.position.set(0, Math.sin(t * 2.2) * 0.025, 0);
    body.rotation.set(0, 0, 0);
    headPivot.rotation.set(0, 0, 0);
    leftArmPivot.rotation.set(0, 0, 0.06);
    rightArmPivot.rotation.set(0, 0, -0.06);
    leftLegPivot.rotation.set(0, 0, 0);
    rightLegPivot.rotation.set(0, 0, 0);
    phoneGroup.visible = false;

    if (poseName === 'idle') {
      leftArmPivot.rotation.x = Math.sin(t * 1.8) * 0.04;
      rightArmPivot.rotation.x = -Math.sin(t * 1.8) * 0.04;
      headPivot.rotation.y = Math.sin(t * 0.9) * 0.06;
    } else if (poseName === 'walk' || poseName === 'run') {
      const spd = poseName === 'run' ? 11.5 : 5.8;
      const amp = poseName === 'run' ? 0.85 : 0.48;
      const s = Math.sin(t * spd);
      body.position.y = Math.abs(Math.cos(t * spd)) * (poseName === 'run' ? 0.14 : 0.06);
      body.rotation.x = poseName === 'run' ? 0.14 : 0.04;
      leftLegPivot.rotation.x = s * amp;
      rightLegPivot.rotation.x = -s * amp;
      leftArmPivot.rotation.x = -s * amp * 0.85;
      rightArmPivot.rotation.x = s * amp * 0.85;
    } else if (poseName === 'sit') {
      body.position.y = -0.34;
      leftLegPivot.rotation.x = -1.45;
      rightLegPivot.rotation.x = -1.45;
      leftArmPivot.rotation.x = -0.45;
      rightArmPivot.rotation.x = -0.45;
      headPivot.rotation.y = Math.sin(t * 0.7) * 0.08;
    } else if (poseName === 'hold_phone' || poseName === 'cry_phone') {
      phoneGroup.visible = true;
      leftArmPivot.rotation.set(-1.12, 0.0, 0.44);
      rightArmPivot.rotation.set(-1.12, 0.0, -0.44);
      headPivot.rotation.x = poseName === 'cry_phone' ? 0.14 + Math.sin(t * 6) * 0.03 : 0.08;
      if (poseName === 'cry_phone') {
        body.position.y = Math.sin(t * 9) * 0.015;
        body.rotation.z = Math.sin(t * 3.5) * 0.02;
      }
    } else if (poseName === 'wave') {
      rightArmPivot.rotation.set(-2.4, 0, -0.35 + Math.sin(t * 8.5) * 0.35);
      leftArmPivot.rotation.set(0, 0, 0.12);
      headPivot.rotation.z = -0.06;
    } else if (poseName === 'point') {
      rightArmPivot.rotation.set(-1.55, 0.1, -0.08);
      leftArmPivot.rotation.set(0.15, 0, 0.12);
    } else if (poseName === 'shock') {
      leftArmPivot.rotation.set(-1.85, -0.1, 0.48);
      rightArmPivot.rotation.set(-1.85, 0.1, -0.48);
      body.rotation.x = -0.08;
      headPivot.rotation.x = -0.10;
    } else if (poseName === 'slump') {
      body.position.y = -0.05;
      body.rotation.x = 0.22;
      headPivot.rotation.x = 0.32;
      leftArmPivot.rotation.x = -0.25;
      rightArmPivot.rotation.x = -0.25;
    } else if (poseName === 'look_up') {
      headPivot.rotation.x = -0.35 + Math.sin(t * 1.1) * 0.04;
      leftArmPivot.rotation.set(-0.2, 0, 0.14);
      rightArmPivot.rotation.set(-0.2, 0, -0.14);
    } else if (poseName === 'reach') {
      rightArmPivot.rotation.set(-1.75 + Math.sin(t * 2.5) * 0.08, -0.15, -0.1);
      leftArmPivot.rotation.set(-1.60, 0.15, 0.1);
      body.rotation.x = 0.12;
    }
  }

  function update(t, state = {}) {
    const expr = state.expression || cfg.expression || 'neutral';
    // Natural periodic blink every ~3.4s
    const cycle = (t + (cfg.blinkOffset || 0)) % 3.4;
    const blink = cycle > 3.24 ? Math.sin(((cycle - 3.24) / 0.16) * Math.PI) : 0;
    face.draw(expr, t, skin, blink);
    setPose(state.pose || cfg.pose || 'idle', t);
  }

  return { group: root, update, setPose, headPivot, phoneScreen };
}

/**
 * Creates a surreal dark silhouette / glowing-eyes entity for creepy twist scenes.
 */
export function createEntityFigure(cfg = {}) {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({
    color: cfg.color || '#0C0F18',
    roughness: 0.9,
    metalness: 0.1,
  });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.7), darkMat);
  torso.position.y = 1.6;
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.05, 1.0), darkMat);
  head.position.y = 3.2;
  const eyeMat = new THREE.MeshBasicMaterial({ color: cfg.eyeColor || '#FF3B30' });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), eyeMat);
  eyeL.position.set(-0.24, 3.28, 0.51);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.24;
  g.add(torso, head, eyeL, eyeR);
  g.scale.setScalar(cfg.scale || 1.25);

  return {
    group: g,
    update(t) {
      g.position.y += Math.sin(t * 2.0) * 0.002;
      const pulse = 0.75 + Math.sin(t * 5.0) * 0.25;
      eyeL.scale.setScalar(pulse);
      eyeR.scale.setScalar(pulse);
    },
  };
}
