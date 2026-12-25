/**
 * ROBLOXDUDE v2 Overlay & Viral Captions Renderer
 * - Bold ALL-CAPS Poppins-Black / Bangers 1-2 word spring-pop captions
 * - Smart semantic color highlighting:
 *     active spoken word -> bright yellow (#FFE600) with lift
 *     danger/horror words -> punchy red (#FF4554)
 *     money/positive/multiplier -> electric green (#4DFF88)
 *     numbers/timers/time -> cyan (#3CEBFF)
 * - Pill rule badge in phone-safe top zone
 * - Radial anime speed lines & impact flash frames
 * - Subtle watermark (@handle) safe from YouTube Shorts UI buttons
 * - Crisp dramatic twist card & short optional outro sting
 */

function wordColor(w, isActive, isPast, opts) {
  if (isActive) {
    if (w.kind === 'danger') return opts.dangerColor || '#FF4554';
    if (w.kind === 'money') return opts.moneyColor || '#4DFF88';
    return opts.activeColor || '#FFE600';
  }
  if (isPast && w.kind === 'danger') return '#FFB3B9';
  if (isPast && w.kind === 'money') return '#B9FFD2';
  if (w.kind === 'number') return opts.numberColor || '#7CEFFF';
  return isPast ? '#FFFFFF' : '#F4F6FA';
}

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

  const yPos = opts.y ?? height * 0.70; // Safe above Shorts title/buttons & below center face
  const fontSize = opts.fontSize ?? 102;
  const fontFamily = opts.fontFamily || '"Poppins-Black", "Montserrat", sans-serif';
  const maxWidth = width * 0.86;
  const age = Math.max(0, t - active.start);

  // Crisp spring-pop entrance
  const pop = age < 0.06
    ? 0.82 + (age / 0.06) * 0.24
    : age < 0.13
      ? 1.06 - ((age - 0.06) / 0.07) * 0.06
      : 1.0;

  ctx.save();
  ctx.translate(width / 2, yPos);
  ctx.scale(pop, pop);

  ctx.font = `900 ${fontSize}px ${fontFamily}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  const gap = fontSize * 0.36;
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
    const isActive = t >= w.start && t <= w.end + 0.07;
    const isPast = t > w.end + 0.07;
    const cw = widths[i];

    ctx.save();
    const liftY = isActive ? -6 : 0;
    const wordScale = isActive ? 1.07 : 1.0;
    ctx.translate(cursorX + cw / 2, liftY);
    ctx.scale(wordScale, wordScale);
    ctx.translate(-cw / 2, 0);

    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    // Hard offset drop shadow for mobile readability
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillText(w.word, 6, 9);

    // Heavy black outline
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = Math.round(fontSize * 0.22);
    ctx.strokeText(w.word, 0, 0);

    ctx.fillStyle = wordColor(w, isActive, isPast, opts);
    ctx.fillText(w.word, 0, 0);
    ctx.restore();

    cursorX += cw + gap;
  }
  ctx.restore();
}

export function drawBadge(ctx, width, text, opts = {}) {
  if (!text) return;
  const y = opts.y ?? 150;
  const accent = opts.color || '#FFE600';
  const fontSize = opts.fontSize ?? 42;

  ctx.save();
  ctx.font = `900 ${fontSize}px "Poppins-Black", sans-serif`;
  const tw = ctx.measureText(text).width;
  const padX = 36;
  const pillW = Math.min(width * 0.88, tw + padX * 2);
  const pillH = fontSize + 30;

  ctx.fillStyle = opts.bg || 'rgba(8, 12, 22, 0.84)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect((width - pillW) / 2, y - pillH / 2, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#000000';
  ctx.strokeText(text, width / 2, y + 2, pillW - padX);
  ctx.fillText(text, width / 2, y + 2, pillW - padX);
  ctx.restore();
}

export function drawSpeedLines(ctx, width, height, t, intensity = 0.6) {
  if (!intensity || intensity <= 0) return;
  const cx = width / 2;
  const cy = height * 0.44;
  const count = 34;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.65, intensity * 0.62)})`;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.floor(t * 24) * 0.13;
    const r0 = width * (0.34 + ((i * 7 + Math.floor(t * 18)) % 5) * 0.04);
    const r1 = Math.max(width, height) * 0.95;
    ctx.lineWidth = 2 + (i % 4) * 2.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawWatermark(ctx, width, height, text) {
  if (!text) return;
  ctx.save();
  ctx.font = '800 30px "Poppins-ExtraBold", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText(text, width / 2, height * 0.045);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(text, width / 2, height * 0.045);
  ctx.restore();
}

export function drawPostEffects(ctx, width, height, t, fx = {}) {
  // Subtle cinematic vignette
  const vigAlpha = fx.vignette ?? 0.30;
  if (vigAlpha > 0) {
    const g = ctx.createRadialGradient(
      width / 2, height * 0.46, width * 0.30,
      width / 2, height * 0.46, height * 0.72
    );
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(0,0,0,${vigAlpha})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }

  if (fx.speedLines && fx.speedLines > 0) {
    drawSpeedLines(ctx, width, height, t, fx.speedLines);
  }

  // Glitch slice flash for eerie reveals
  if (fx.glitch && fx.glitch > 0) {
    const slices = Math.floor(3 + fx.glitch * 6);
    for (let i = 0; i < slices; i++) {
      const y = ((Math.sin(t * 73.1 + i * 19.7) * 0.5 + 0.5) * height) | 0;
      const h = (10 + Math.abs(Math.cos(t * 41 + i * 7)) * 28) | 0;
      ctx.fillStyle = i % 2 === 0 ? `rgba(0,229,255,${0.22 * fx.glitch})` : `rgba(255,40,70,${0.24 * fx.glitch})`;
      ctx.fillRect(0, y, width, h);
    }
  }

  // Impact flash frame (white/red/yellow on booms, sneezes, swaps, reveals)
  if (fx.flash && fx.flash > 0.01) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.95, fx.flash);
    ctx.fillStyle = fx.flashColor || '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Black fade (intro / silence beat / outro)
  if (fx.fade && fx.fade > 0.01) {
    ctx.fillStyle = `rgba(0,0,0,${Math.min(1, fx.fade)})`;
    ctx.fillRect(0, 0, width, height);
  }
}

export function drawTitleCard(ctx, width, height, text, subtext = '', accent = '#FFE600') {
  ctx.save();
  const bg = ctx.createRadialGradient(width / 2, height * 0.45, 60, width / 2, height * 0.45, height * 0.65);
  bg.addColorStop(0, '#141B2D');
  bg.addColorStop(1, '#04060C');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 92px "Poppins-Black", sans-serif';
  ctx.fillStyle = accent;
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 14;

  const lines = String(text).split('\n');
  const startY = height * 0.44 - ((lines.length - 1) * 58);
  lines.forEach((line, i) => {
    ctx.strokeText(line, width / 2, startY + i * 116);
    ctx.fillText(line, width / 2, startY + i * 116);
  });

  if (subtext) {
    ctx.font = '800 42px "Poppins-ExtraBold", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.lineWidth = 8;
    ctx.strokeText(subtext, width / 2, startY + lines.length * 116 + 26);
    ctx.fillText(subtext, width / 2, startY + lines.length * 116 + 26);
  }
  ctx.restore();
}

export function drawOutroCard(ctx, width, height, t, brand = 'BLOCKTOWN TALES', tagline = 'SUBSCRIBE FOR PART 2') {
  ctx.save();
  const bg = ctx.createRadialGradient(width / 2, height / 2, 80, width / 2, height / 2, height * 0.65);
  bg.addColorStop(0, '#142640');
  bg.addColorStop(1, '#04060C');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Tilted blocky badge
  ctx.save();
  ctx.translate(width / 2, height * 0.39);
  ctx.rotate(0.20 + Math.sin(t * 2.5) * 0.04);
  ctx.shadowColor = '#FFE600';
  ctx.shadowBlur = 45;
  ctx.fillStyle = '#FFE600';
  ctx.beginPath();
  ctx.roundRect(-94, -94, 188, 188, 28);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.roundRect(-36, -36, 72, 72, 12);
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 84px "Poppins-Black", sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 14;
  ctx.strokeText(brand, width / 2, height * 0.54, width * 0.88);
  ctx.fillText(brand, width / 2, height * 0.54, width * 0.88);

  const pulse = 1.0 + Math.sin(t * 7.0) * 0.05;
  ctx.save();
  ctx.translate(width / 2, height * 0.66);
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
  ctx.fillStyle = '#FFE600';
  ctx.fillText(tagline, width / 2, height * 0.75, width * 0.88);
  ctx.restore();
}
