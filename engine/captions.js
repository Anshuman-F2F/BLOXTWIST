/**
 * BlockLore / Fablebit-style YouTube Shorts 2D overlay renderer:
 * - Bold ALL-CAPS geometric sans-serif (Poppins-Black)
 * - Pure white text with heavy black stroke & drop shadow
 * - 1-3 word punchy chunks with bright yellow (#FFE600) active word highlight
 * - Subtle pop-in scale animation on chunk change
 * - Optional dramatic full-screen twist text card & branded outro CTA
 */

export function drawCaptions(ctx, width, height, t, chunks, opts = {}) {
  if (!chunks || !chunks.length) return;
  let active = null;
  for (let i = 0; i < chunks.length; i++) {
    const ch = chunks[i];
    if (t >= ch.start && t <= ch.end) {
      active = ch;
      break;
    }
  }
  if (!active || !active.words || !active.words.length) return;

  const yPos = opts.y ?? height * 0.72; // safe area above Shorts UI buttons
  const fontSize = opts.fontSize ?? 92;
  const maxWidth = width * 0.88;
  const age = Math.max(0, t - active.start);
  const pop = age < 0.08 ? 0.88 + (age / 0.08) * 0.16 : age < 0.14 ? 1.04 - ((age - 0.08) / 0.06) * 0.04 : 1.0;

  ctx.save();
  ctx.translate(width / 2, yPos);
  ctx.scale(pop, pop);

  ctx.font = `900 ${fontSize}px "Poppins-Black", "Montserrat", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const gap = fontSize * 0.24;
  const words = active.words;
  const widths = words.map((w) => ctx.measureText(w.word).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + gap * (words.length - 1);

  if (totalW > maxWidth) {
    const fitScale = maxWidth / totalW;
    ctx.scale(fitScale, fitScale);
  }

  let cursorX = -totalW / 2;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const isActive = t >= w.start && t <= w.end + 0.06;
    const isPast = t > w.end + 0.06;

    // Thick drop shadow for crisp readability on bright or busy 3D frames
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.fillStyle = 'rgba(0,0,0,0.68)';
    ctx.fillText(w.word, cursorX + 5, 7);

    // Thick black outline
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = Math.round(fontSize * 0.21);
    ctx.strokeText(w.word, cursorX, 0);

    // Active word pops bright yellow; inactive words crisp white
    ctx.fillStyle = isActive ? '#FFE600' : isPast ? '#FFFFFF' : '#F4F6FA';
    ctx.fillText(w.word, cursorX, 0);

    cursorX += widths[i] + gap;
  }
  ctx.restore();
}

export function drawPostEffects(ctx, width, height, t, fx = {}) {
  // Subtle cinematic vignette
  const vigAlpha = fx.vignette ?? 0.34;
  if (vigAlpha > 0) {
    const g = ctx.createRadialGradient(
      width / 2, height * 0.48, width * 0.28,
      width / 2, height * 0.48, height * 0.72
    );
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(0,0,0,${vigAlpha})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }

  // Optional glitch slice flash for creepy reveals
  if (fx.glitch && fx.glitch > 0) {
    const slices = Math.floor(3 + fx.glitch * 6);
    for (let i = 0; i < slices; i++) {
      const y = ((Math.sin(t * 73.1 + i * 19.7) * 0.5 + 0.5) * height) | 0;
      const h = (10 + Math.abs(Math.cos(t * 41 + i * 7)) * 28) | 0;
      ctx.fillStyle = i % 2 === 0 ? `rgba(0,229,255,${0.22 * fx.glitch})` : `rgba(255,40,70,${0.22 * fx.glitch})`;
      ctx.fillRect(0, y, width, h);
    }
  }

  // Black fade (intro / twist silence / outro)
  if (fx.fade && fx.fade > 0.01) {
    ctx.fillStyle = `rgba(0,0,0,${Math.min(1, fx.fade)})`;
    ctx.fillRect(0, 0, width, height);
  }
}

export function drawTitleCard(ctx, width, height, text, subtext = '', accent = '#FFE600') {
  ctx.save();
  ctx.fillStyle = '#05070D';
  ctx.fillRect(0, 0, width, height);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 84px "Poppins-Black", sans-serif';
  ctx.fillStyle = accent;
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 10;

  const lines = String(text).split('\n');
  const startY = height * 0.46 - ((lines.length - 1) * 52);
  lines.forEach((line, i) => {
    ctx.strokeText(line, width / 2, startY + i * 104);
    ctx.fillText(line, width / 2, startY + i * 104);
  });

  if (subtext) {
    ctx.font = '800 40px "Poppins-ExtraBold", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(subtext, width / 2, startY + lines.length * 104 + 28);
  }
  ctx.restore();
}

export function drawOutroCard(ctx, width, height, t, brand = 'ROBLOXDUDE', tagline = 'SUBSCRIBE FOR MORE STORIES') {
  ctx.save();
  const bg = ctx.createRadialGradient(width / 2, height / 2, 80, width / 2, height / 2, height * 0.65);
  bg.addColorStop(0, '#10223A');
  bg.addColorStop(1, '#04060C');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Glowing tilted Roblox-style square badge
  ctx.save();
  ctx.translate(width / 2, height * 0.40);
  ctx.rotate(0.24 + Math.sin(t * 2.5) * 0.04);
  ctx.shadowColor = '#00E5FF';
  ctx.shadowBlur = 45;
  ctx.fillStyle = '#00E5FF';
  ctx.beginPath();
  ctx.roundRect(-96, -96, 192, 192, 26);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#06111F';
  ctx.beginPath();
  ctx.roundRect(-34, -34, 68, 68, 10);
  ctx.fill();
  ctx.restore();

  // Brand name
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 108px "Poppins-Black", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 14;
  ctx.strokeText(brand, width / 2, height * 0.56);
  ctx.fillText(brand, width / 2, height * 0.56);

  // Pulsing subscribe pill
  const pulse = 1.0 + Math.sin(t * 6.5) * 0.045;
  ctx.save();
  ctx.translate(width / 2, height * 0.68);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#FF1F3D';
  ctx.beginPath();
  ctx.roundRect(-270, -54, 540, 108, 54);
  ctx.fill();
  ctx.font = '900 46px "Poppins-Black", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('SUBSCRIBE', 0, 2);
  ctx.restore();

  ctx.font = '800 34px "Poppins-ExtraBold", sans-serif';
  ctx.fillStyle = '#8FE8FF';
  ctx.fillText(tagline, width / 2, height * 0.77);
  ctx.restore();
}
