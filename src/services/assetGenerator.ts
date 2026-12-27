/**
 * Creator 2 (AGT-06) & Thumbnail Artist (AGT-10) Real Asset Engine
 * 1) Free external AI image fetch via Pollinations.ai (no API key; ~1 image / 45s per network)
 * 2) Instant 1080×1920 Studio Graphic PNG renderer (100% local, offline, zero watermark)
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

const PALETTES = [
  { bg1: '#090a0f', bg2: '#1a1510', glow: 'rgba(230,169,60,0.26)', accent: '#E6A93C' },
  { bg1: '#080c12', bg2: '#10202b', glow: 'rgba(56,189,248,0.24)', accent: '#38BDF8' },
  { bg1: '#070f0c', bg2: '#0f231b', glow: 'rgba(34,197,94,0.24)', accent: '#22C55E' },
  { bg1: '#100c11', bg2: '#231620', glow: 'rgba(244,114,182,0.22)', accent: '#F472B6' },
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

  const pal = PALETTES[(opts.themeIndex ?? opts.sceneNumber - 1) % PALETTES.length];

  // Rich vertical studio gradient
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, pal.bg1);
  grad.addColorStop(0.55, pal.bg2);
  grad.addColorStop(1, '#06070a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle ambient studio key light
  const rad = ctx.createRadialGradient(w * 0.5, h * 0.34, 40, w * 0.5, h * 0.34, 720);
  rad.addColorStop(0, pal.glow);
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, w, h);

  // Minimalist hairline frame
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 56, 92, w - 112, h - 184, 42);
  ctx.stroke();

  // Top badge
  ctx.fillStyle = pal.accent;
  ctx.font = '700 30px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SCENE 0${opts.sceneNumber} / 0${opts.totalScenes}`, 108, 185);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '600 28px monospace';
  ctx.fillText(`${opts.projectCode} · ${opts.durationSec}s`, w - 108, 185);

  // Progress bar segments
  const segGap = 14;
  const barW = w - 216;
  const segW = (barW - segGap * Math.max(0, opts.totalScenes - 1)) / Math.max(1, opts.totalScenes);
  for (let i = 0; i < opts.totalScenes; i++) {
    ctx.fillStyle = i < opts.sceneNumber ? pal.accent : 'rgba(255,255,255,0.14)';
    drawRoundedRect(ctx, 108 + i * (segW + segGap), 220, segW, 10, 5);
    ctx.fill();
  }

  // Center giant number watermark
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  ctx.font = '800 420px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`0${opts.sceneNumber}`, w / 2, h * 0.44);

  // Bold Caption Headline
  ctx.fillStyle = pal.accent;
  ctx.font = '800 78px sans-serif';
  ctx.textAlign = 'center';
  const headLines = wrapLines(ctx, (opts.headline || `SCENE ${opts.sceneNumber}`).toUpperCase(), w - 200, 3);
  let y = h * 0.44;
  for (const ln of headLines) {
    ctx.fillText(ln, w / 2, y);
    y += 92;
  }

  // Accent divider
  ctx.fillStyle = pal.accent;
  drawRoundedRect(ctx, w / 2 - 70, y - 34, 140, 8, 4);
  ctx.fill();

  // Spoken Dialogue Card
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  drawRoundedRect(ctx, 96, y + 18, w - 192, 420, 30);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#F5F5F4';
  ctx.font = '500 46px sans-serif';
  const bodyLines = wrapLines(ctx, opts.bodyText, w - 260, 6);
  let by = y + 110;
  for (const bl of bodyLines) {
    ctx.fillText(bl, w / 2, by);
    by += 62;
  }

  // Subtle creator brand footer
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '600 28px sans-serif';
  ctx.fillText('PIYUSH AI AGENCY · STUDIO SLIDE', w / 2, h - 140);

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
  grad.addColorStop(0, '#07080b');
  grad.addColorStop(0.5, '#19140e');
  grad.addColorStop(1, '#090a0e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const rad = ctx.createRadialGradient(w * 0.5, h * 0.48, 50, w * 0.5, h * 0.48, 700);
  rad.addColorStop(0, 'rgba(230,169,60,0.34)');
  rad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, w, h);

  // 4:5 Instagram profile grid safe zone guide (invisible subtly)
  ctx.strokeStyle = 'rgba(230,169,60,0.22)';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 84, 300, w - 168, h - 600, 48);
  ctx.stroke();

  // Top Pill
  ctx.fillStyle = 'rgba(230,169,60,0.18)';
  drawRoundedRect(ctx, w / 2 - 180, 460, 360, 70, 35);
  ctx.fill();
  ctx.fillStyle = '#E6A93C';
  ctx.font = '800 30px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(opts.projectCode, w / 2, 507);

  // Massive crisp cover title (3-5 words ideal)
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 108px sans-serif';
  const wordsTitle = opts.title.replace(/^\[DEMO\]\s*/i, '').trim().toUpperCase();
  const titleLines = wrapLines(ctx, wordsTitle, w - 220, 4);
  let y = h * 0.44 - ((titleLines.length - 1) * 120) / 2 + 40;
  for (const tl of titleLines) {
    ctx.fillText(tl, w / 2, y);
    y += 122;
  }

  // Subtitle
  ctx.fillStyle = '#E6A93C';
  ctx.font = '700 44px sans-serif';
  const subLines = wrapLines(ctx, opts.subtitle, w - 260, 2);
  let sy = y + 40;
  for (const sl of subLines) {
    ctx.fillText(sl, w / 2, sy);
    sy += 56;
  }

  ctx.fillStyle = 'rgba(255,255,255,0.52)';
  ctx.font = '700 30px sans-serif';
  ctx.fillText('PIYUSH AI AGENCY', w / 2, h - 380);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Cover PNG export failed.'))),
      'image/png',
      0.95
    );
  });
}
