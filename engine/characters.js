import * as THREE from '../vendor/three.module.min.js';

/**
 * ROBLOXDUDE v2 Character Engine
 * Procedural R6+ blocky characters with:
 * - Crisp 2D canvas face decals (20 expressions, blinking, streaming tears, sweat, blush, talking mouth-flap)
 * - Procedural canvas clothing textures (hoodie, varsity, flannel, stripes, jersey, suit, school, pajamas, banana)
 * - Expanded hair & hat presets (short, messy, long, beanie, ponytail, curly, cap, hood, afro, bunny_ears, banana_hood, grandpa, bald)
 * - Accessories (headphones, glasses, backpack, cape, scarf, crown, mustache, beard)
 * - 26 dynamic animated poses with squash/stretch & deterministic time evaluation
 * - Dynamic outfit & scale overrides per scene (supports outfit swaps, growing heads, giants)
 * - Deterministic dark shadow/entity twin figure (supports animated poses!)
 */

const FACE_SIZE = 256;
const TEX_SIZE = 256;

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shadeHex(hex, amount = -20) {
  const clean = (hex || '#888888').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (num & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

export function createShirtTexture(baseColor = '#3C7DD9', style = 'plain', accent = '#FFFFFF', numberText = '7') {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_SIZE;
  canvas.height = TEX_SIZE;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  // Subtle fabric weave shading for cinematic depth
  const grad = ctx.createLinearGradient(0, 0, 0, TEX_SIZE);
  grad.addColorStop(0, 'rgba(255,255,255,0.10)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  if (style === 'hoodie') {
    // Pocket pouch
    ctx.fillStyle = shadeHex(baseColor, -26);
    ctx.beginPath();
    ctx.roundRect(42, 162, 172, 74, 18);
    ctx.fill();
    ctx.strokeStyle = shadeHex(baseColor, -45);
    ctx.lineWidth = 4;
    ctx.stroke();

    // Collar + drawstrings
    ctx.fillStyle = shadeHex(baseColor, -34);
    ctx.beginPath();
    ctx.ellipse(128, 12, 58, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(106, 26);
    ctx.lineTo(102, 108);
    ctx.moveTo(150, 26);
    ctx.lineTo(154, 108);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(96, 102, 12, 16);
    ctx.fillRect(148, 102, 12, 16);
  } else if (style === 'varsity') {
    // Sleeves accent border & central snaps
    ctx.fillStyle = accent;
    ctx.fillRect(0, 224, TEX_SIZE, 32);
    ctx.fillStyle = '#1C2230';
    ctx.fillRect(0, 236, TEX_SIZE, 8);
    ctx.fillStyle = accent;
    ctx.fillRect(121, 0, 14, 226);
    for (let y = 34; y <= 200; y += 36) {
      ctx.fillStyle = '#F7F9FC';
      ctx.beginPath();
      ctx.arc(128, y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Varsity letter patch
    ctx.font = '900 58px "Poppins-Black", sans-serif';
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(numberText || 'B')[0], 72, 106);
  } else if (style === 'flannel') {
    ctx.fillStyle = shadeHex(baseColor, -42);
    for (let x = 0; x < TEX_SIZE; x += 64) ctx.fillRect(x, 0, 22, TEX_SIZE);
    for (let y = 0; y < TEX_SIZE; y += 64) ctx.fillRect(0, y, TEX_SIZE, 22);
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.25;
    for (let x = 32; x < TEX_SIZE; x += 64) ctx.fillRect(x, 0, 8, TEX_SIZE);
    for (let y = 32; y < TEX_SIZE; y += 64) ctx.fillRect(0, y, TEX_SIZE, 8);
    ctx.globalAlpha = 1;
    // Buttons
    for (let y = 30; y <= 220; y += 44) {
      ctx.fillStyle = '#1C1D22';
      ctx.beginPath();
      ctx.arc(128, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'stripes') {
    ctx.fillStyle = accent;
    for (let y = 26; y < TEX_SIZE; y += 48) {
      ctx.fillRect(0, y, TEX_SIZE, 18);
    }
  } else if (style === 'jersey') {
    // Neck trim
    ctx.strokeStyle = accent;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(128, 0, 56, 0, Math.PI);
    ctx.stroke();
    ctx.fillRect(0, 224, TEX_SIZE, 16);
    ctx.font = '900 108px "Poppins-Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.strokeText(String(numberText || '23'), 128, 134);
    ctx.fillStyle = accent;
    ctx.fillText(String(numberText || '23'), 128, 134);
  } else if (style === 'suit') {
    // White shirt V + tie + lapels
    ctx.fillStyle = '#F7F8FA';
    ctx.beginPath();
    ctx.moveTo(82, 0);
    ctx.lineTo(174, 0);
    ctx.lineTo(128, 132);
    ctx.closePath();
    ctx.fill();
    // Tie
    ctx.fillStyle = accent || '#C92A3A';
    ctx.beginPath();
    ctx.moveTo(118, 18);
    ctx.lineTo(138, 18);
    ctx.lineTo(144, 118);
    ctx.lineTo(128, 152);
    ctx.lineTo(112, 118);
    ctx.closePath();
    ctx.fill();
    // Suit buttons
    ctx.fillStyle = '#11141C';
    ctx.beginPath();
    ctx.arc(128, 174, 7, 0, Math.PI * 2);
    ctx.arc(128, 212, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (style === 'school') {
    // Blazer + striped tie + pocket crest
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(92, 0);
    ctx.lineTo(164, 0);
    ctx.lineTo(128, 108);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent || '#E03131';
    ctx.beginPath();
    ctx.moveTo(120, 12);
    ctx.lineTo(136, 12);
    ctx.lineTo(140, 88);
    ctx.lineTo(128, 106);
    ctx.lineTo(116, 88);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFD43B';
    ctx.beginPath();
    ctx.roundRect(166, 88, 36, 40, 6);
    ctx.fill();
  } else if (style === 'pajamas') {
    const r = seededRand(1337);
    ctx.fillStyle = accent || '#FFE680';
    for (let i = 0; i < 14; i++) {
      const cx = r() * TEX_SIZE;
      const cy = r() * TEX_SIZE;
      ctx.beginPath();
      ctx.arc(cx, cy, 7 + r() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = shadeHex(baseColor, -35);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(128, 0);
    ctx.lineTo(128, TEX_SIZE);
    ctx.stroke();
  } else if (style === 'banana') {
    ctx.fillStyle = '#FFE234';
    ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    // Curved banana stripes + brown tip sticker
    ctx.fillStyle = '#D9B10D';
    ctx.fillRect(14, 0, 10, TEX_SIZE);
    ctx.fillRect(232, 0, 10, TEX_SIZE);
    ctx.fillStyle = '#3B6BFF';
    ctx.beginPath();
    ctx.ellipse(174, 86, 30, 18, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 18px "Poppins-Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FRESH', 174, 86);
  } else if (style === 'trench') {
    ctx.strokeStyle = shadeHex(baseColor, -38);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(128, 0);
    ctx.lineTo(128, TEX_SIZE);
    ctx.stroke();
    ctx.fillStyle = shadeHex(baseColor, -48);
    ctx.fillRect(0, 160, TEX_SIZE, 22);
    ctx.fillStyle = '#D4AF37';
    ctx.fillRect(110, 156, 36, 30);
  }

  // Subtle top/side seam highlights
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, TEX_SIZE - 4, TEX_SIZE - 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createFaceCanvasTexture(initialExpression = 'neutral') {
  const canvas = document.createElement('canvas');
  canvas.width = FACE_SIZE;
  canvas.height = FACE_SIZE;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  let currentKey = '';

  function draw(expression = 'neutral', t = 0, skinHex = '#F1C6A5', blink = 0, talkOpen = 0) {
    const qBlink = Math.round(blink * 8) / 8;
    const qTalk = Math.round(talkOpen * 4) / 4;
    const qTear = expression === 'crying' ? Math.round((t * 2.0) % 10) / 10 : 0;
    const key = `${expression}|${skinHex}|${qBlink}|${qTalk}|${qTear}`;
    if (key === currentKey) return;
    currentKey = key;

    ctx.fillStyle = skinHex;
    ctx.fillRect(0, 0, FACE_SIZE, FACE_SIZE);

    // Subtle cheek blush warmth
    const wantsBlush = ['happy', 'crying', 'sad', 'smile', 'laugh', 'blush', 'sneeze'].includes(expression);
    if (wantsBlush) {
      const alpha = expression === 'blush' ? 0.50 : 0.28;
      for (const bx of [62, 194]) {
        const g = ctx.createRadialGradient(bx, 152, 4, bx, 152, 30);
        g.addColorStop(0, `rgba(240, 96, 102, ${alpha})`);
        g.addColorStop(1, 'rgba(240, 96, 102, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(bx - 34, 118, 68, 68);
      }
    }

    const eyeY = 112;
    const leftX = 80;
    const rightX = 176;
    const eyeScaleY = Math.max(0.08, 1.0 - qBlink * 0.92);

    ctx.strokeStyle = '#141418';
    ctx.fillStyle = '#141418';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (expression === 'blank') {
      tex.needsUpdate = true;
      return;
    }

    if (expression === 'creepy' || expression === 'wide_grin') {
      for (const x of [leftX, rightX]) {
        ctx.fillStyle = '#09090D';
        ctx.beginPath();
        ctx.ellipse(x, eyeY, 20, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = expression === 'creepy' ? '#FFFFFF' : '#FF3B30';
        ctx.beginPath();
        ctx.arc(x, eyeY - 2, expression === 'creepy' ? 5 : 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#09090D';
      ctx.beginPath();
      ctx.moveTo(56, 168);
      ctx.quadraticCurveTo(128, 228, 200, 168);
      ctx.quadraticCurveTo(128, 186, 56, 168);
      ctx.fill();
      // Eerie tooth lines
      ctx.strokeStyle = '#F2F4F8';
      ctx.lineWidth = 4;
      for (let tx = 86; tx <= 170; tx += 21) {
        ctx.beginPath();
        ctx.moveTo(tx, 178);
        ctx.lineTo(tx, 198);
        ctx.stroke();
      }
      tex.needsUpdate = true;
      return;
    }

    if (expression === 'sleeping' || expression === 'sneeze') {
      ctx.lineWidth = 9;
      if (expression === 'sneeze') {
        // Tight squeezed > < eyes
        ctx.beginPath();
        ctx.moveTo(leftX - 18, eyeY - 12);
        ctx.lineTo(leftX + 12, eyeY);
        ctx.lineTo(leftX - 18, eyeY + 12);
        ctx.moveTo(rightX + 18, eyeY - 12);
        ctx.lineTo(rightX - 12, eyeY);
        ctx.lineTo(rightX + 18, eyeY + 12);
        ctx.stroke();
        // Big open sneeze mouth
        ctx.fillStyle = '#3B1014';
        ctx.beginPath();
        ctx.ellipse(128, 182, 28, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#141418';
        ctx.lineWidth = 6;
        ctx.stroke();
        // Tiny puff droplets
        ctx.fillStyle = '#B8F0FF';
        ctx.beginPath();
        ctx.arc(176, 184, 7, 0, Math.PI * 2);
        ctx.arc(196, 170, 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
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
      }
      tex.needsUpdate = true;
      return;
    }

    // Eyes
    const bigEyes = expression === 'shocked' || expression === 'scared' || expression === 'confused';
    const eyeH = bigEyes ? 25 : expression === 'angry' || expression === 'deadpan' ? 18 : 22;
    const eyeW = bigEyes ? 15 : 13;

    for (let i = 0; i < 2; i++) {
      const x = i === 0 ? leftX : rightX;
      ctx.save();
      ctx.translate(x, eyeY);
      if (expression === 'wink' && i === 1) {
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(0, 4, 16, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      } else if (expression === 'laugh') {
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.arc(0, 8, 17, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      } else if (expression === 'deadpan') {
        ctx.scale(1, 0.45);
        ctx.fillStyle = '#141418';
        ctx.beginPath();
        ctx.ellipse(0, 0, eyeW + 2, eyeH, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.scale(1, eyeScaleY);
        if (bigEyes) {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#141418';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.ellipse(0, 0, eyeW + 4, eyeH + 3, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#141418';
          ctx.beginPath();
          ctx.arc(expression === 'confused' ? (i === 0 ? 3 : -2) : 0, 0, expression === 'scared' ? 6 : 8, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = '#141418';
          ctx.beginPath();
          ctx.ellipse(0, 0, eyeW, eyeH, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(-4, -7, 4.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(4, 5, 2.2, 0, Math.PI * 2);
          ctx.fill();
          if (expression === 'crying') {
            ctx.fillStyle = '#9FE6FF';
            ctx.beginPath();
            ctx.arc(3, 10, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }

    // Eyebrows
    ctx.strokeStyle = '#241A15';
    ctx.lineWidth = 7.5;
    if (expression === 'sad' || expression === 'crying') {
      ctx.beginPath();
      ctx.moveTo(58, 84);
      ctx.lineTo(100, 70);
      ctx.moveTo(198, 84);
      ctx.lineTo(156, 70);
      ctx.stroke();
    } else if (expression === 'determined' || expression === 'angry') {
      ctx.lineWidth = expression === 'angry' ? 9 : 7.5;
      ctx.beginPath();
      ctx.moveTo(58, 66);
      ctx.lineTo(104, 84);
      ctx.moveTo(198, 66);
      ctx.lineTo(152, 84);
      ctx.stroke();
    } else if (expression === 'shocked' || expression === 'scared') {
      ctx.beginPath();
      ctx.arc(leftX, 74, 18, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rightX, 74, 18, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (expression === 'confused') {
      ctx.beginPath();
      ctx.moveTo(60, 72);
      ctx.lineTo(98, 80);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rightX, 70, 17, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (expression === 'smirk') {
      ctx.beginPath();
      ctx.moveTo(60, 82);
      ctx.lineTo(100, 76);
      ctx.moveTo(156, 80);
      ctx.lineTo(196, 68);
      ctx.stroke();
    } else if (expression === 'happy' || expression === 'smile' || expression === 'laugh') {
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.arc(leftX, 80, 16, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rightX, 80, 16, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (expression === 'deadpan') {
      ctx.beginPath();
      ctx.moveTo(58, 86);
      ctx.lineTo(104, 86);
      ctx.moveTo(152, 86);
      ctx.lineTo(198, 86);
      ctx.stroke();
    }

    // Tears
    if (expression === 'crying') {
      ctx.fillStyle = 'rgba(128, 224, 255, 0.90)';
      for (const x of [leftX, rightX]) {
        const streamLen = 68 + Math.sin(t * 7 + x) * 6;
        ctx.beginPath();
        ctx.roundRect(x - 6, eyeY + 14, 12, streamLen, 6);
        ctx.fill();
        const dropY = eyeY + 24 + ((qTear * 78 + (x === rightX ? 34 : 0)) % 78);
        ctx.beginPath();
        ctx.arc(x, dropY, 7.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Sweat drop for nervous/scared/confused
    if (expression === 'scared' || expression === 'confused') {
      ctx.fillStyle = '#9FE8FF';
      ctx.beginPath();
      ctx.moveTo(214, 52);
      ctx.quadraticCurveTo(226, 78, 214, 86);
      ctx.quadraticCurveTo(202, 78, 214, 52);
      ctx.fill();
    }

    // Mouths (with optional talking flap)
    ctx.strokeStyle = '#141418';
    ctx.lineWidth = 7;
    if (qTalk > 0.25 && ['neutral', 'smile', 'determined', 'confused', 'smirk', 'deadpan'].includes(expression)) {
      ctx.fillStyle = '#36141A';
      ctx.beginPath();
      ctx.ellipse(128, 178, 20, 8 + qTalk * 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (expression === 'neutral' || expression === 'blush') {
      ctx.beginPath();
      ctx.moveTo(106, 174);
      ctx.quadraticCurveTo(128, 180, 150, 174);
      ctx.stroke();
    } else if (expression === 'deadpan' || expression === 'confused') {
      ctx.beginPath();
      ctx.moveTo(104, 178);
      ctx.lineTo(152, expression === 'confused' ? 170 : 178);
      ctx.stroke();
    } else if (expression === 'smirk' || expression === 'wink') {
      ctx.beginPath();
      ctx.moveTo(104, 176);
      ctx.quadraticCurveTo(136, 186, 158, 162);
      ctx.stroke();
    } else if (expression === 'smile' || expression === 'happy' || expression === 'laugh') {
      const r = expression === 'laugh' ? 38 : 32;
      ctx.beginPath();
      ctx.arc(128, 154, r, 0.14 * Math.PI, 0.86 * Math.PI);
      ctx.stroke();
      if (expression === 'happy' || expression === 'laugh') {
        ctx.fillStyle = expression === 'laugh' ? '#36141A' : '#FFFFFF';
        ctx.beginPath();
        ctx.arc(128, 158, expression === 'laugh' ? 28 : 22, 0.1 * Math.PI, 0.9 * Math.PI);
        ctx.closePath();
        ctx.fill();
        if (expression === 'laugh') {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(106, 158, 44, 10);
        }
      }
    } else if (expression === 'sad') {
      ctx.beginPath();
      ctx.arc(128, 200, 26, Math.PI * 1.2, Math.PI * 1.8);
      ctx.stroke();
    } else if (expression === 'angry') {
      ctx.fillStyle = '#3B1014';
      ctx.beginPath();
      ctx.roundRect(96, 168, 64, 24, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(102, 172, 52, 8);
    } else if (expression === 'crying') {
      ctx.fillStyle = '#3B1014';
      ctx.beginPath();
      ctx.roundRect(102, 164, 52, 30, 14);
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.stroke();
    } else if (expression === 'shocked' || expression === 'scared') {
      ctx.fillStyle = '#241418';
      ctx.beginPath();
      ctx.ellipse(128, 180, 19, 25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.stroke();
    } else if (expression === 'determined') {
      ctx.beginPath();
      ctx.moveTo(104, 178);
      ctx.lineTo(154, 171);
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

function buildHairGroup(hairStyle, hairColor, accent, hatColor, skinMat) {
  const g = new THREE.Group();
  const hairMat = makeMat(hairColor, 0.82, 0.02);

  if (hairStyle === 'short') {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.28, 1.00), hairMat);
    cap.position.set(0, 0.88, -0.02);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.62, 0.22), hairMat);
    back.position.set(0, 0.56, -0.44);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.38, 0.54), hairMat);
    sideL.position.set(-0.49, 0.68, -0.18);
    const sideR = sideL.clone();
    sideR.position.x = 0.49;
    g.add(cap, back, sideL, sideR);
  } else if (hairStyle === 'messy') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.30, 1.04), hairMat);
    base.position.set(0, 0.88, -0.02);
    const spike1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.42), hairMat);
    spike1.position.set(-0.26, 0.98, 0.28);
    spike1.rotation.set(0.28, 0, -0.15);
    const spike2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.40), hairMat);
    spike2.position.set(0.22, 1.01, 0.26);
    spike2.rotation.set(0.32, 0, 0.22);
    const spikeAccent = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.34), makeMat(accent, 0.45, 0.1));
    spikeAccent.position.set(0.02, 0.95, 0.38);
    spikeAccent.rotation.x = 0.42;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.66, 0.24), hairMat);
    back.position.set(0, 0.56, -0.44);
    g.add(base, spike1, spike2, spikeAccent, back);
  } else if (hairStyle === 'long') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.28, 1.04), hairMat);
    top.position.set(0, 0.88, -0.02);
    const drape = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.25, 0.28), hairMat);
    drape.position.set(0, 0.28, -0.44);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.98, 0.52), hairMat);
    sideL.position.set(-0.50, 0.38, -0.12);
    const sideR = sideL.clone();
    sideR.position.x = 0.50;
    g.add(top, drape, sideL, sideR);
  } else if (hairStyle === 'ponytail') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.28, 1.02), hairMat);
    top.position.set(0, 0.88, -0.02);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.56, 0.22), hairMat);
    back.position.set(0, 0.58, -0.44);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.20), makeMat(accent, 0.4));
    band.position.set(0, 0.72, -0.58);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.84, 0.30), hairMat);
    tail.position.set(0, 0.34, -0.72);
    tail.rotation.x = 0.24;
    g.add(top, back, band, tail);
  } else if (hairStyle === 'curly' || hairStyle === 'afro') {
    const puffs = hairStyle === 'afro'
      ? [[0, 0.95, 0, 0.62], [-0.42, 0.82, -0.1, 0.42], [0.42, 0.82, -0.1, 0.42], [0, 0.78, -0.42, 0.46]]
      : [[-0.32, 0.96, 0.18, 0.26], [0, 1.02, 0.12, 0.28], [0.32, 0.96, 0.18, 0.26], [-0.28, 0.92, -0.26, 0.28], [0.28, 0.92, -0.26, 0.28]];
    for (const [x, y, z, r] of puffs) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), hairMat);
      m.position.set(x, y, z);
      g.add(m);
    }
  } else if (hairStyle === 'beanie') {
    const beanieMat = makeMat(hatColor || '#1C1E26', 0.85, 0.02);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.44, 1.04), beanieMat);
    crown.position.set(0, 0.94, 0);
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.18, 1.08), beanieMat);
    cuff.position.set(0, 0.78, 0);
    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.18, 0.06),
      new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.4, roughness: 0.2 })
    );
    badge.position.set(0, 0.80, 0.54);
    badge.rotation.z = 0.25;
    g.add(crown, cuff, badge);
  } else if (hairStyle === 'cap') {
    const capMat = makeMat(hatColor || accent || '#2B6DE0', 0.72, 0.05);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.34, 1.04), capMat);
    crown.position.set(0, 0.92, -0.02);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.09, 0.52), capMat);
    brim.position.set(0, 0.77, 0.64);
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.14), makeMat('#FFFFFF', 0.5));
    btn.position.set(0, 1.11, -0.02);
    g.add(crown, brim, btn);
  } else if (hairStyle === 'hood') {
    const hMat = makeMat(hatColor || hairColor || '#264478', 0.85, 0.02);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 1.16), hMat);
    top.position.set(0, 0.94, -0.04);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.04, 0.26), hMat);
    back.position.set(0, 0.46, -0.50);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.98, 1.04), hMat);
    sideL.position.set(-0.56, 0.48, -0.06);
    const sideR = sideL.clone();
    sideR.position.x = 0.56;
    g.add(top, back, sideL, sideR);
  } else if (hairStyle === 'bunny_ears') {
    const earMat = makeMat(hatColor || '#F2EFE9', 0.85);
    const innerMat = makeMat('#F7A8B8', 0.85);
    for (const s of [-0.28, 0.28]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.96, 0.18), earMat);
      ear.position.set(s, 1.34, -0.06);
      ear.rotation.z = s < 0 ? 0.10 : -0.10;
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.06), innerMat);
      inner.position.set(s, 1.32, 0.04);
      inner.rotation.z = ear.rotation.z;
      g.add(ear, inner);
    }
  } else if (hairStyle === 'banana_hood') {
    const banMat = makeMat('#FFE234', 0.55);
    const stemMat = makeMat('#5A3A1E', 0.85);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.88, 6), banMat);
    tip.position.set(0, 1.30, -0.04);
    tip.rotation.x = -0.18;
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.14), stemMat);
    stem.position.set(0, 1.76, -0.14);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.96, 0.98), banMat);
    sideL.position.set(-0.56, 0.48, -0.04);
    const sideR = sideL.clone();
    sideR.position.x = 0.56;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.0, 0.22), banMat);
    back.position.set(0, 0.48, -0.48);
    g.add(tip, stem, sideL, sideR, back);
  } else if (hairStyle === 'grandpa') {
    const grayMat = makeMat('#D9DCE3', 0.88);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.62), grayMat);
    sideL.position.set(-0.50, 0.56, -0.16);
    const sideR = sideL.clone();
    sideR.position.x = 0.50;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.36, 0.22), grayMat);
    back.position.set(0, 0.50, -0.44);
    g.add(sideL, sideR, back);
  }

  // Silence unused warning if skinMat is passed for future ear accents
  void skinMat;
  return g;
}

function buildAccessories(cfg, headPivot, body, accent) {
  if (cfg.headphones) {
    const cupMat = makeMat('#1A1C22', 0.4, 0.3);
    const glowMat = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.5 });
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.10, 0.22), cupMat);
    band.position.set(0, 1.02, 0);
    headPivot.add(band);
    for (const s of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.38), cupMat);
      cup.position.set(s * 0.56, 0.52, 0);
      const ring = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.22), glowMat);
      ring.position.set(s * 0.65, 0.52, 0);
      headPivot.add(cup, ring);
    }
  }
  if (cfg.glasses) {
    const frameMat = makeMat(cfg.glassesColor || '#1D212B', 0.35, 0.4);
    const lensMat = new THREE.MeshStandardMaterial({ color: '#CBEBFF', transparent: true, opacity: 0.35, roughness: 0.1 });
    for (const s of [-0.21, 0.21]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.06), frameMat);
      rim.position.set(s, 0.50, 0.48);
      const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.14), lensMat);
      lens.position.set(s, 0.50, 0.515);
      headPivot.add(rim, lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.05), frameMat);
    bridge.position.set(0, 0.52, 0.49);
    headPivot.add(bridge);
  }
  if (cfg.mustache) {
    const mMat = makeMat(cfg.hair || '#E0E2E8', 0.85);
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.10, 0.10), mMat);
    stache.position.set(0, 0.31, 0.49);
    headPivot.add(stache);
  }
  if (cfg.beard) {
    const bMat = makeMat(cfg.hair || '#E0E2E8', 0.88);
    const beard = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.16), bMat);
    beard.position.set(0, 0.12, 0.46);
    headPivot.add(beard);
  }
  if (cfg.crown) {
    const goldMat = new THREE.MeshStandardMaterial({ color: '#FFD43B', emissive: '#B87A00', emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.85 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.44, 0.22, 6), goldMat);
    band.position.set(0, 1.06, 0);
    headPivot.add(band);
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const pt = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.30, 4), goldMat);
      pt.position.set(Math.cos(ang) * 0.36, 1.24, Math.sin(ang) * 0.36);
      headPivot.add(pt);
    }
  }
  if (cfg.backpack) {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.94, 0.38), makeMat(cfg.backpackColor || '#D9483B', 0.72));
    bag.position.set(0, 1.50, -0.48);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.38, 0.14), makeMat(shadeHex(cfg.backpackColor || '#D9483B', -28), 0.75));
    pocket.position.set(0, 1.30, -0.70);
    body.add(bag, pocket);
  }
  if (cfg.scarf) {
    const scMat = makeMat(cfg.scarfColor || '#E03131', 0.9);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.18, 0.76), scMat);
    neck.position.set(0, 2.08, 0);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 0.10), scMat);
    tail.position.set(0.28, 1.72, 0.36);
    tail.rotation.z = -0.14;
    body.add(neck, tail);
  }
  if (cfg.cape) {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(1.14, 1.65, 0.08), makeMat(cfg.capeColor || '#B01E2E', 0.8));
    cape.position.set(0, 1.26, -0.38);
    cape.rotation.x = 0.16;
    body.add(cape);
  }
}

/**
 * Creates a classic R6-style blocky Roblox character rig with articulated pivots,
 * procedural clothing textures, outfit swapping, head scaling, and talking lip-sync.
 */
export function createBlockCharacter(cfg = {}) {
  const skin = cfg.skin || '#F1C6A5';
  const baseShirt = cfg.shirt || '#D97B48';
  const basePants = cfg.pants || '#3C4E68';
  const baseHair = cfg.hair || '#2D221E';
  const baseHairStyle = cfg.hairStyle || 'short';
  const baseShirtStyle = cfg.shirtStyle || (cfg.jacketStripe ? 'varsity' : 'plain');
  const accent = cfg.accent || '#00E5FF';
  const baseScale = cfg.scale || 1.0;

  const root = new THREE.Group();
  root.scale.setScalar(baseScale);

  const body = new THREE.Group();
  root.add(body);

  const skinMat = makeMat(skin, 0.56, 0.02);
  let shirtTex = createShirtTexture(baseShirt, baseShirtStyle, cfg.jacketStripe || accent, cfg.jerseyNumber);
  const shirtMat = new THREE.MeshStandardMaterial({ map: shirtTex, roughness: 0.72, metalness: 0.04 });
  const sleeveMat = makeMat(baseShirt, 0.72, 0.04);
  const pantsMat = makeMat(basePants, 0.78, 0.04);
  const shoeMat = makeMat(cfg.shoes || '#262930', 0.65, 0.08);
  const soleMat = makeMat(cfg.shoeSole || '#F4F5F8', 0.85, 0.02);

  // Torso (y: 0.9 -> 2.1)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.2, 0.62), [
    sleeveMat, sleeveMat, sleeveMat, sleeveMat, shirtMat, sleeveMat,
  ]);
  torso.position.y = 1.5;
  body.add(torso);

  // Legs (hip pivot at y = 0.9)
  const legGeo = new THREE.BoxGeometry(0.54, 0.9, 0.56);
  const shoeGeo = new THREE.BoxGeometry(0.57, 0.16, 0.66);
  const soleGeo = new THREE.BoxGeometry(0.59, 0.06, 0.68);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.30, 0.9, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.y = -0.45;
  const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.position.set(0, -0.78, 0.05);
  const leftSole = new THREE.Mesh(soleGeo, soleMat);
  leftSole.position.set(0, -0.87, 0.05);
  leftLegPivot.add(leftLeg, leftShoe, leftSole);
  body.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.30, 0.9, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.y = -0.45;
  const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.position.set(0, -0.78, 0.05);
  const rightSole = new THREE.Mesh(soleGeo, soleMat);
  rightSole.position.set(0, -0.87, 0.05);
  rightLegPivot.add(rightLeg, rightShoe, rightSole);
  body.add(rightLegPivot);

  // Arms (shoulder pivot at y = 2.02)
  const armSleeveGeo = new THREE.BoxGeometry(0.50, 0.68, 0.52);
  const handGeo = new THREE.BoxGeometry(0.48, 0.36, 0.48);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.84, 2.02, 0);
  const leftSleeve = new THREE.Mesh(armSleeveGeo, sleeveMat);
  leftSleeve.position.y = -0.34;
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.y = -0.84;
  leftArmPivot.add(leftSleeve, leftHand);
  body.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.84, 2.02, 0);
  const rightSleeve = new THREE.Mesh(armSleeveGeo, sleeveMat);
  rightSleeve.position.y = -0.34;
  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.y = -0.84;
  rightArmPivot.add(rightSleeve, rightHand);
  body.add(rightArmPivot);

  // Held phone prop
  const phoneGroup = new THREE.Group();
  const phoneBody = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.56, 0.06), makeMat('#1C1F26', 0.3, 0.6));
  const phoneScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.44), new THREE.MeshBasicMaterial({ color: '#8FF0FF', side: THREE.DoubleSide }));
  phoneScreen.position.z = 0.036;
  const phoneBack = phoneScreen.clone();
  phoneBack.position.z = -0.036;
  phoneGroup.add(phoneBody, phoneScreen, phoneBack);
  phoneGroup.position.set(-0.18, -0.94, 0.18);
  phoneGroup.rotation.set(0.75, 0.15, 0.44);
  phoneGroup.visible = false;
  rightArmPivot.add(phoneGroup);

  // Held suitcase prop (for packing/leaving scenes)
  const suitcaseGroup = new THREE.Group();
  const scBody = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.62, 0.30), makeMat('#6B4226', 0.65));
  const scHandle = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.14, 0.08), makeMat('#1C1E24', 0.5));
  scHandle.position.y = 0.36;
  suitcaseGroup.add(scBody, scHandle);
  suitcaseGroup.position.set(0, -1.24, 0.12);
  suitcaseGroup.visible = false;
  rightArmPivot.add(suitcaseGroup);

  // Held notebook / box prop
  const boxProp = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.14), makeMat('#F2E3C6', 0.85));
  boxProp.position.set(-0.34, -0.94, 0.28);
  boxProp.rotation.x = -0.5;
  boxProp.visible = false;
  rightArmPivot.add(boxProp);

  // Held basketball prop
  const ballProp = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 16, 16),
    makeMat('#E66C1E', 0.72)
  );
  ballProp.position.set(0, -1.04, 0.24);
  ballProp.visible = false;
  rightArmPivot.add(ballProp);

  // Head pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 2.12, 0);
  body.add(headPivot);

  const face = createFaceCanvasTexture(cfg.expression || 'neutral');
  const faceMat = new THREE.MeshStandardMaterial({ map: face.texture, roughness: 0.56, metalness: 0.02 });
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.92, 0.92), [
    skinMat, skinMat, skinMat, skinMat, faceMat, skinMat,
  ]);
  head.position.y = 0.46;
  headPivot.add(head);

  let currentOutfitKey = `${baseShirt}|${baseShirtStyle}|${basePants}|${baseHair}|${baseHairStyle}|${cfg.hatColor || ''}|${cfg.shoes || ''}`;
  let hairGroup = buildHairGroup(baseHairStyle, baseHair, accent, cfg.hatColor, skinMat);
  headPivot.add(hairGroup);

  buildAccessories(cfg, headPivot, body, accent);
  addShadows(root);

  function applyOutfit(override = {}) {
    const oShirt = override.shirt || baseShirt;
    const oStyle = override.shirtStyle || baseShirtStyle;
    const oPants = override.pants || basePants;
    const oHair = override.hair || baseHair;
    const oHairStyle = override.hairStyle || baseHairStyle;
    const oHat = override.hatColor || cfg.hatColor || '';
    const oShoes = override.shoes || cfg.shoes || '#262930';
    const key = `${oShirt}|${oStyle}|${oPants}|${oHair}|${oHairStyle}|${oHat}|${oShoes}`;
    if (key === currentOutfitKey) return;
    currentOutfitKey = key;

    const newTex = createShirtTexture(oShirt, oStyle, override.shirtAccent || cfg.jacketStripe || accent, override.jerseyNumber || cfg.jerseyNumber);
    shirtMat.map = newTex;
    shirtMat.needsUpdate = true;
    if (shirtTex && shirtTex !== newTex) shirtTex.dispose();
    shirtTex = newTex;

    sleeveMat.color.set(oStyle === 'banana' ? '#FFE234' : oShirt);
    pantsMat.color.set(oStyle === 'banana' ? '#FFE234' : oPants);
    shoeMat.color.set(oShoes);

    headPivot.remove(hairGroup);
    hairGroup = buildHairGroup(oHairStyle, oHair, accent, oHat, skinMat);
    addShadows(hairGroup);
    headPivot.add(hairGroup);
  }

  function setPose(poseName = 'idle', t = 0) {
    body.position.set(0, Math.sin(t * 2.2) * 0.025, 0);
    body.rotation.set(0, 0, 0);
    body.scale.set(1, 1, 1);
    headPivot.rotation.set(0, 0, 0);
    leftArmPivot.rotation.set(0, 0, 0.06);
    rightArmPivot.rotation.set(0, 0, -0.06);
    leftLegPivot.rotation.set(0, 0, 0);
    rightLegPivot.rotation.set(0, 0, 0);
    phoneGroup.visible = false;
    suitcaseGroup.visible = false;
    boxProp.visible = false;
    ballProp.visible = false;

    if (poseName === 'idle') {
      leftArmPivot.rotation.x = Math.sin(t * 1.8) * 0.05;
      rightArmPivot.rotation.x = -Math.sin(t * 1.8) * 0.05;
      headPivot.rotation.y = Math.sin(t * 0.9) * 0.06;
    } else if (poseName === 'walk' || poseName === 'run' || poseName === 'sneak') {
      const spd = poseName === 'run' ? 12.0 : poseName === 'sneak' ? 3.8 : 6.0;
      const amp = poseName === 'run' ? 0.88 : poseName === 'sneak' ? 0.34 : 0.48;
      const s = Math.sin(t * spd);
      body.position.y = Math.abs(Math.cos(t * spd)) * (poseName === 'run' ? 0.16 : 0.06) + (poseName === 'sneak' ? -0.14 : 0);
      body.rotation.x = poseName === 'run' ? 0.16 : poseName === 'sneak' ? 0.24 : 0.04;
      leftLegPivot.rotation.x = s * amp;
      rightLegPivot.rotation.x = -s * amp;
      leftArmPivot.rotation.x = poseName === 'sneak' ? -0.65 + s * 0.15 : -s * amp * 0.85;
      rightArmPivot.rotation.x = poseName === 'sneak' ? -0.65 - s * 0.15 : s * amp * 0.85;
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
    } else if (poseName === 'pack') {
      suitcaseGroup.visible = true;
      rightArmPivot.rotation.set(0.08 + Math.sin(t * 5) * 0.08, 0, -0.18);
      leftArmPivot.rotation.set(-0.45, 0, 0.20);
      body.rotation.x = 0.08;
    } else if (poseName === 'hold_box') {
      boxProp.visible = true;
      leftArmPivot.rotation.set(-1.05, 0.18, 0.25);
      rightArmPivot.rotation.set(-1.05, -0.18, -0.25);
      headPivot.rotation.x = 0.16;
    } else if (poseName === 'wave') {
      rightArmPivot.rotation.set(-2.45, 0, -0.35 + Math.sin(t * 9.0) * 0.38);
      leftArmPivot.rotation.set(0, 0, 0.12);
      headPivot.rotation.z = -0.06;
    } else if (poseName === 'point') {
      rightArmPivot.rotation.set(-1.55, 0.1, -0.08);
      leftArmPivot.rotation.set(0.15, 0, 0.12);
    } else if (poseName === 'shock') {
      leftArmPivot.rotation.set(-1.90, -0.1, 0.48);
      rightArmPivot.rotation.set(-1.90, 0.1, -0.48);
      body.rotation.x = -0.10;
      headPivot.rotation.x = -0.12;
      const pulse = 1 + Math.sin(t * 16) * 0.02;
      body.scale.set(pulse, 2 - pulse, pulse);
    } else if (poseName === 'slump') {
      body.position.y = -0.08;
      body.rotation.x = 0.24;
      headPivot.rotation.x = 0.34;
      leftArmPivot.rotation.x = -0.25;
      rightArmPivot.rotation.x = -0.25;
    } else if (poseName === 'look_up') {
      headPivot.rotation.x = -0.40 + Math.sin(t * 1.1) * 0.04;
      leftArmPivot.rotation.set(-0.2, 0, 0.14);
      rightArmPivot.rotation.set(-0.2, 0, -0.14);
    } else if (poseName === 'look_back') {
      headPivot.rotation.y = 0.48;
      body.rotation.y = 0.18;
      leftArmPivot.rotation.set(-0.22, 0, 0.20);
      rightArmPivot.rotation.set(-0.15, 0, -0.18);
    } else if (poseName === 'reach') {
      rightArmPivot.rotation.set(-1.75 + Math.sin(t * 2.8) * 0.08, -0.15, -0.1);
      leftArmPivot.rotation.set(-1.60, 0.15, 0.1);
      body.rotation.x = 0.12;
    } else if (poseName === 'jump') {
      const hop = Math.abs(Math.sin(t * 6.5));
      body.position.y = hop * 0.72;
      body.scale.set(1 - hop * 0.06, 1 + hop * 0.08, 1 - hop * 0.06);
      leftArmPivot.rotation.set(-2.35, 0, 0.35);
      rightArmPivot.rotation.set(-2.35, 0, -0.35);
      leftLegPivot.rotation.x = -0.28 * hop;
      rightLegPivot.rotation.x = 0.22 * hop;
    } else if (poseName === 'celebrate') {
      const bounce = Math.abs(Math.sin(t * 9.0));
      body.position.y = bounce * 0.34;
      leftArmPivot.rotation.set(-2.6 + Math.sin(t * 12) * 0.16, 0, 0.38);
      rightArmPivot.rotation.set(-2.6 - Math.sin(t * 12) * 0.16, 0, -0.38);
      headPivot.rotation.z = Math.sin(t * 6) * 0.08;
    } else if (poseName === 'dance') {
      const sway = Math.sin(t * 8.5);
      body.position.y = Math.abs(Math.cos(t * 8.5)) * 0.18;
      body.rotation.z = sway * 0.14;
      headPivot.rotation.z = -sway * 0.18;
      leftArmPivot.rotation.set(-1.5 + sway * 0.7, 0, 0.48);
      rightArmPivot.rotation.set(-1.5 - sway * 0.7, 0, -0.48);
      leftLegPivot.rotation.x = sway * 0.34;
      rightLegPivot.rotation.x = -sway * 0.34;
    } else if (poseName === 'clap') {
      const c = Math.sin(t * 14.0) * 0.22;
      leftArmPivot.rotation.set(-1.35, 0.45 + c, 0.2);
      rightArmPivot.rotation.set(-1.35, -0.45 - c, -0.2);
    } else if (poseName === 'shrug') {
      leftArmPivot.rotation.set(-0.55, 0, 0.85);
      rightArmPivot.rotation.set(-0.55, 0, -0.85);
      headPivot.rotation.z = 0.16;
    } else if (poseName === 'facepalm') {
      rightArmPivot.rotation.set(-2.25, -0.52, -0.18);
      headPivot.rotation.x = 0.28;
    } else if (poseName === 'sneeze') {
      const phase = Math.sin(t * 18);
      body.rotation.x = 0.34 + phase * 0.06;
      headPivot.rotation.x = 0.36;
      leftArmPivot.rotation.set(-1.4, 0.3, 0.3);
      rightArmPivot.rotation.set(-1.4, -0.3, -0.3);
      body.scale.set(1.06, 0.92, 1.06);
    } else if (poseName === 'fall') {
      body.rotation.x = -0.45;
      body.position.y = 0.25 + Math.sin(t * 10) * 0.08;
      leftArmPivot.rotation.set(-2.2, 0, 0.65 + Math.sin(t * 18) * 0.25);
      rightArmPivot.rotation.set(-2.2, 0, -0.65 - Math.sin(t * 18) * 0.25);
      leftLegPivot.rotation.x = Math.sin(t * 15) * 0.55;
      rightLegPivot.rotation.x = -Math.sin(t * 15) * 0.55;
    } else if (poseName === 'angry_stomp') {
      const st = Math.sin(t * 9.5);
      body.position.y = Math.abs(st) * 0.10;
      body.rotation.x = 0.12;
      leftArmPivot.rotation.set(-0.4 + st * 0.3, 0, 0.28);
      rightArmPivot.rotation.set(-0.4 - st * 0.3, 0, -0.28);
      leftLegPivot.rotation.x = Math.max(0, st) * 0.45;
      rightLegPivot.rotation.x = Math.max(0, -st) * 0.45;
    } else if (poseName === 'dribble') {
      ballProp.visible = true;
      const b = Math.abs(Math.sin(t * 10.0));
      rightArmPivot.rotation.set(-0.85 - b * 0.35, 0, -0.25);
      ballProp.position.y = -1.1 - b * 0.48;
      leftArmPivot.rotation.set(-0.6, 0, 0.35);
      body.rotation.x = 0.16;
    } else if (poseName === 'shoot') {
      ballProp.visible = true;
      rightArmPivot.rotation.set(-2.55, 0, -0.15);
      leftArmPivot.rotation.set(-2.15, 0, 0.25);
      ballProp.position.set(0, -1.04, 0.18);
      body.position.y = 0.24;
    }
  }

  function update(t, state = {}) {
    applyOutfit(state);
    const expr = state.expression || cfg.expression || 'neutral';
    const cycle = (t + (cfg.blinkOffset || 0)) % 3.4;
    const blink = cycle > 3.24 ? Math.sin(((cycle - 3.24) / 0.16) * Math.PI) : 0;
    const talkOpen = state.talking ? Math.max(0, Math.sin(t * 22.0)) : 0;
    face.draw(expr, t, skin, blink, talkOpen);
    setPose(state.pose || cfg.pose || 'idle', t);

    // Dynamic head & overall scale overrides (e.g., giant rabbit / growing head meme!)
    if (state.scale !== undefined) root.scale.setScalar(state.scale);
    if (state.headScale !== undefined) headPivot.scale.setScalar(state.headScale);
    else headPivot.scale.setScalar(1.0);
  }

  return { group: root, update, setPose, headPivot, phoneScreen, baseScale };
}

/**
 * Deterministic dark silhouette / shadow-twin figure with glowing eyes and optional suitcase prop.
 */
export function createEntityFigure(cfg = {}) {
  const root = new THREE.Group();
  const baseScale = cfg.scale || 1.15;
  root.scale.setScalar(baseScale);

  const body = new THREE.Group();
  root.add(body);

  const darkMat = new THREE.MeshStandardMaterial({
    color: cfg.color || '#0A0D14',
    roughness: 0.88,
    metalness: 0.08,
  });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.35, 0.62), darkMat);
  torso.position.y = 1.55;
  body.add(torso);

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.9, 0.52), darkMat);
  leftLeg.position.set(-0.29, 0.45, 0);
  const rightLeg = leftLeg.clone();
  rightLeg.position.x = 0.29;
  body.add(leftLeg, rightLeg);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.84, 2.12, 0);
  const la = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.1, 0.46), darkMat);
  la.position.y = -0.55;
  leftArmPivot.add(la);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.84, 2.12, 0);
  const ra = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.1, 0.46), darkMat);
  ra.position.y = -0.55;
  const suitcase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.64, 0.30), makeMat('#5A3720', 0.72));
  suitcase.position.set(0, -1.32, 0.10);
  suitcase.visible = false;
  rightArmPivot.add(ra, suitcase);
  body.add(leftArmPivot, rightArmPivot);

  const headPivot = new THREE.Group();
  headPivot.position.y = 2.68;
  body.add(headPivot);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.96, 0.94), darkMat);
  headPivot.add(head);

  const eyeMat = new THREE.MeshBasicMaterial({ color: cfg.eyeColor || '#FF3B30' });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), eyeMat);
  eyeL.position.set(-0.22, 0.06, 0.48);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.22;
  headPivot.add(eyeL, eyeR);

  // Subtle glowing outline smile for creepy twist moments
  const smile = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.04), eyeMat);
  smile.position.set(0, -0.28, 0.485);
  smile.visible = Boolean(cfg.glowSmile);
  headPivot.add(smile);

  addShadows(root);

  return {
    group: root,
    baseScale,
    update(t, state = {}) {
      // Deterministic bob (fixes v1 cumulative position bug!)
      const pose = state.pose || 'idle';
      body.position.set(0, Math.sin(t * 2.2) * 0.07, 0);
      leftArmPivot.rotation.set(0, 0, 0.06);
      rightArmPivot.rotation.set(0, 0, -0.06);
      leftLeg.position.z = 0;
      rightLeg.position.z = 0;
      suitcase.visible = pose === 'pack';

      if (pose === 'walk' || pose === 'sneak' || pose === 'pack') {
        const s = Math.sin(t * 5.2);
        leftLeg.position.z = s * 0.16;
        rightLeg.position.z = -s * 0.16;
        leftArmPivot.rotation.x = -s * 0.45;
        rightArmPivot.rotation.x = pose === 'pack' ? 0.08 : s * 0.45;
        headPivot.rotation.y = Math.sin(t * 0.9) * 0.08;
      } else if (pose === 'reach') {
        leftArmPivot.rotation.x = -1.65;
        rightArmPivot.rotation.x = -1.65;
        headPivot.rotation.y = 0;
      } else if (pose === 'wave') {
        rightArmPivot.rotation.set(-2.4, 0, -0.35 + Math.sin(t * 7) * 0.3);
        headPivot.rotation.y = 0;
      } else if (pose === 'look_back') {
        headPivot.rotation.y = 0.36;
      } else {
        headPivot.rotation.y = Math.sin(t * 0.9) * 0.08;
      }

      if (state.scale !== undefined) root.scale.setScalar(state.scale);
      const pulse = 0.80 + Math.sin(t * 5.0) * 0.22;
      eyeL.scale.setScalar(pulse);
      eyeR.scale.setScalar(pulse);
      smile.visible = state.expression === 'creepy' || Boolean(cfg.glowSmile);
    },
  };
}
