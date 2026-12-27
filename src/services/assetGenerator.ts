/**
 * Creator 2 (AGT-06) & Thumbnail Artist (AGT-10) Cinematic Asset Engine
 * 1) Free external AI image fetch via Pollinations.ai (no API key; ~1 image / 45s per network)
 * 2) Instant 1080×1920 Cinema Studio Slide & Cover PNG renderer (offline, zero watermark)
 */

export async function generateFreeAIImage(
  prompt: string,
  width = 720,
  height = 1280
): Promise<{ blob: Blob; source: 'pollinations_ai' }> {
  const cleanPrompt = prompt.trim().slice(0, 420);
  if (!cleanPrompt) {
    throw new Error('Prompt is empty. Run Creator 1 first or type a visual prompt.');
  }
  const seed = Math.floor(Math.random() * 1_000_000);
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(cleanPrompt)}?width=${width}&height=${height}&seed=${seed}&nologo=true`;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 28_000);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (res.status === 402 || res.status === 429) {
      const retry = res.headers.get('Retry-After') || '45';
      throw new Error(
        `Free AI image rate limit reached (Pollinations allows 1 free image every 45s per network). Retry in ~${retry}s or use "Create Studio Slide PNG" instantly.`
      );
    }
    if (!res.ok) {
      throw new Error(`Free AI image service returned HTTP ${res.status}. Try again shortly or use Studio Slide / Upload.`);
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) {
      throw new Error('Free AI image service did not return an image file (likely rate-limited or busy).');
    }
    const blob = await res.blob();
    if (blob.size < 2048) {
      throw new Error('Received invalid tiny image file from external service.');
    }
    return { blob, source: 'pollinations_ai' };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Free AI image request timed out (28s). Try "Create Studio Slide PNG" or retry later.');
    }
    throw err instanceof Error ? err : new Error('Could not reach free AI image service.');
  } finally {
    window.clearTimeout(timeout);
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 6): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

const CINEMA_PALETTES = [
  { bg1: '#07080d', bg2: '#1d1305', bg3: '#090b12', glow1: 'rgba(251,191,36,0.34)', glow2: 'rgba(249,115,22,0.18)', accent: '#FBBF24', accent2: '#FB923C' },
  { bg1: '#050911', bg2: '#072234', bg3: '#06080f', glow1: 'rgba(34,211,238,0.32)', glow2: 'rgba(59,130,246,0.2)', accent: '#22D3EE', accent2: '#60A5FA' },
  { bg1: '#0a050b', bg2: '#2a0d1c', bg3: '#08060c', glow1: 'rgba(244,63,94,0.3)', glow2: 'rgba(168,85,247,0.2)', accent: '#FB7185', accent2: '#C084FC' },
  { bg1: '#050c0a', bg2: '#08291e', bg3: '#060a0d', glow1: 'rgba(52,211,153,0.3)', glow2: 'rgba(34,211,238,0.18)', accent: '#34D399', accent2: '#22D3EE' },
  { bg1: '#090612', bg2: '#1e1038', bg3: '#07080f', glow1: 'rgba(167,139,250,0.34)', glow2: 'rgba(236,72,153,0.18)', accent: '#A78BFA', accent2: '#F472B6' },
];

export async function generateStudioSlidePng(opts: {
  sceneNumber: number;
  totalScenes: number;
  headline: string;
  bodyText: string;
  projectCode: string;
  durationSec: number;
  themeIndex?: number;
}): Promise<Blob> {
  const w = 1080;
  const h = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable.');

  const pal = CINEMA_PALETTES[(opts.themeIndex ?? opts.sceneNumber - 1) % CINEMA_PALETTES.length];

  // Rich Midnight Cinema multi-stop gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, pal.bg1);
  grad.addColorStop(0.48, pal.bg2);
  grad.addColorStop(1, pal.bg3);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Dual volumetric studio spotlights
  const r1 = ctx.createRadialGradient(w * 0.25, h * 0.24, 30, w * 0.25, h * 0.24, 720);
  r1.addColorStop(0, pal.glow1);
  r1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = r1;
  ctx.fillRect(0, 0, w, h);

  const r2 = ctx.createRadialGradient(w * 0.8, h * 0.72, 20, w * 0.8, h * 0.72, 680);
  r2.addColorStop(0, pal.glow2);
  r2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = r2;
  ctx.fillRect(0, 0, w, h);

  // Subtle diagonal cinema light ray
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.rotate(-0.42);
  const ray = ctx.createLinearGradient(-220, -1000, 220, 1000);
  ray.addColorStop(0, 'rgba(255,255,255,0)');
  ray.addColorStop(0.5, 'rgba(255,255,255,0.045)');
  ray.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = ray;
  ctx.fillRect(-210, -1200, 420, 2400);
  ctx.restore();

  // Subtle studio depth grid dots
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let gx = 90; gx < w; gx += 90) {
    for (let gy = 140; gy < h - 120; gy += 90) {
      ctx.beginPath();
      ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Luminous bokeh circles
  const bokeh = [
    { x: 180, y: 420, r: 95, a: 0.06 },
    { x: 920, y: 540, r: 130, a: 0.05 },
    { x: 240, y: 1480, r: 140, a: 0.045 },
    { x: 860, y: 1310, r: 80, a: 0.06 },
  ];
  for (const b of bokeh) {
    const bg = ctx.createRadialGradient(b.x, b.y, 10, b.x, b.y, b.r);
    bg.addColorStop(0, pal.accent);
    bg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = b.a;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Cinematic thin corner brackets
  const brLen = 68;
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.65;
  // TL
  ctx.beginPath(); ctx.moveTo(64, 110 + brLen); ctx.lineTo(64, 110); ctx.lineTo(64 + brLen, 110); ctx.stroke();
  // TR
  ctx.beginPath(); ctx.moveTo(w - 64 - brLen, 110); ctx.lineTo(w - 64, 110); ctx.lineTo(w - 64, 110 + brLen); ctx.stroke();
  // BL
  ctx.beginPath(); ctx.moveTo(64, h - 110 - brLen); ctx.lineTo(64, h - 110); ctx.lineTo(64 + brLen, h - 110); ctx.stroke();
  // BR
  ctx.beginPath(); ctx.moveTo(w - 64 - brLen, h - 110); ctx.lineTo(w - 64, h - 110); ctx.lineTo(w - 64, h - 110 - brLen); ctx.stroke();
  ctx.globalAlpha = 1;

  // Top Pill Badge
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  drawRoundedRect(ctx, 100, 152, 340, 62, 31);
  ctx.fill();
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = pal.accent;
  ctx.font = '800 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCENE 0${opts.sceneNumber} / 0${opts.totalScenes}`, 270, 193);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.font = '700 27px monospace';
  ctx.fillText(`${opts.projectCode} · ${opts.durationSec}s`, w - 104, 193);

  // Giant ambient depth watermark number
  ctx.save();
  ctx.fillStyle = pal.accent;
  ctx.globalAlpha = 0.06;
  ctx.font = '900 540px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`0${opts.sceneNumber}`, w / 2, h * 0.43);
  ctx.restore();

  // Headline with cinema glow shadow
  ctx.save();
  ctx.shadowColor = pal.accent;
  ctx.shadowBlur = 32;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 84px sans-serif';
  ctx.textAlign = 'center';
  const headLines = wrapLines(ctx, (opts.headline || `SCENE ${opts.sceneNumber}`).toUpperCase(), w - 180, 3);
  let y = h * 0.39;
  for (const ln of headLines) {
    ctx.fillText(ln, w / 2, y);
    y += 98;
  }
  ctx.restore();

  // Accent dual-color bar
  const barGrad = ctx.createLinearGradient(w / 2 - 110, 0, w / 2 + 110, 0);
  barGrad.addColorStop(0, pal.accent);
  barGrad.addColorStop(1, pal.accent2);
  ctx.fillStyle = barGrad;
  drawRoundedRect(ctx, w / 2 - 110, y - 30, 220, 10, 5);
  ctx.fill();

  // Frosted Glass Script Visual Card
  const cardY = y + 26;
  const cardH = 440;
  ctx.fillStyle = 'rgba(10, 13, 22, 0.72)';
  drawRoundedRect(ctx, 88, cardY, w - 176, cardH, 34);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Accent top edge highlight on glass card
  ctx.fillStyle = barGrad;
  drawRoundedRect(ctx, 180, cardY, w - 360, 5, 3);
  ctx.fill();

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '600 48px sans-serif';
  ctx.textAlign = 'center';
  const bodyLines = wrapLines(ctx, opts.bodyText, w - 250, 5);
  let by = cardY + cardH / 2 - ((bodyLines.length - 1) * 66) / 2 + 16;
  for (const bl of bodyLines) {
    ctx.fillText(bl, w / 2, by);
    by += 66;
  }

  // Bottom Studio Signature
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '700 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PIYUSH AI AGENCY · CINEMA EDITION', w / 2, h - 150);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('PNG export failed.'))),
      'image/png',
      0.95
    );
  });
}

export async function generateReelCoverPng(opts: {
  title: string;
  subtitle: string;
  projectCode: string;
}): Promise<Blob> {
  const w = 1080;
  const h = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable.');

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#05060b');
  grad.addColorStop(0.45, '#1d1208');
  grad.addColorStop(0.75, '#071b29');
  grad.addColorStop(1, '#05060b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Molten Gold Center Aura + Cyan Rim Light
  const rGold = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.45, 720);
  rGold.addColorStop(0, 'rgba(251,191,36,0.42)');
  rGold.addColorStop(0.5, 'rgba(249,115,22,0.14)');
  rGold.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rGold;
  ctx.fillRect(0, 0, w, h);

  const rCyan = ctx.createRadialGradient(w * 0.85, h * 0.78, 20, w * 0.85, h * 0.78, 560);
  rCyan.addColorStop(0, 'rgba(34,211,238,0.28)');
  rCyan.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rCyan;
  ctx.fillRect(0, 0, w, h);

  // 4:5 Instagram profile grid safe zone frame
  ctx.strokeStyle = 'rgba(251,191,36,0.34)';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 80, 290, w - 160, h - 580, 52);
  ctx.stroke();

  // Top Pill Badge
  const pillGrad = ctx.createLinearGradient(w / 2 - 190, 0, w / 2 + 190, 0);
  pillGrad.addColorStop(0, '#F59E0B');
  pillGrad.addColorStop(1, '#F97316');
  ctx.fillStyle = pillGrad;
  drawRoundedRect(ctx, w / 2 - 190, 448, 380, 74, 37);
  ctx.fill();
  ctx.fillStyle = '#090a0f';
  ctx.font = '900 30px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`★ ${opts.projectCode} ★`, w / 2, 496);

  // Massive Bold Viral Cover Headline
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 40;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 112px sans-serif';
  const wordsTitle = opts.title.replace(/^\[DEMO\]\s*/i, '').trim().toUpperCase();
  const titleLines = wrapLines(ctx, wordsTitle, w - 210, 4);
  let y = h * 0.45 - ((titleLines.length - 1) * 124) / 2 + 30;
  for (const tl of titleLines) {
    ctx.fillText(tl, w / 2, y);
    y += 126;
  }
  ctx.restore();

  // Glowing Cyan Accent Subtitle
  ctx.fillStyle = '#22D3EE';
  ctx.font = '800 46px sans-serif';
  const subLines = wrapLines(ctx, opts.subtitle, w - 240, 2);
  let sy = y + 48;
  for (const sl of subLines) {
    ctx.fillText(sl, w / 2, sy);
    sy += 58;
  }

  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '700 30px sans-serif';
  ctx.fillText('PIYUSH AI AGENCY', w / 2, h - 365);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Cover PNG export failed.'))),
      'image/png',
      0.95
    );
  });
}
