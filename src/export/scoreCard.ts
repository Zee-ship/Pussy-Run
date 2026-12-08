import { PIKA_CUTOUT_DATA_URL } from '../assets/pikaCutout';

export interface ScoreCardData {
  playerName: string;
  score: number;
  fishCount: number;
  bestScore: number;
  isNewBest: boolean;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load Pika artwork'));
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export async function renderScoreCardBlob(data: ScoreCardData): Promise<Blob> {
  const W = 1200;
  const H = 675;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D unavailable');
  }

  // 1. Dusk sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, 560);
  sky.addColorStop(0, '#180c42');
  sky.addColorStop(0.55, '#3b1f7a');
  sky.addColorStop(1, '#c94c6d');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // 2. Setting sun
  ctx.fillStyle = 'rgba(255, 214, 10, 0.18)';
  ctx.beginPath();
  ctx.arc(1030, 145, 96, 0, Math.PI * 2);
  ctx.fill();
  const sunGrad = ctx.createLinearGradient(0, 80, 0, 210);
  sunGrad.addColorStop(0, '#FFD60A');
  sunGrad.addColorStop(1, '#FB7185');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(1030, 145, 62, 0, Math.PI * 2);
  ctx.fill();

  // 3. Skyline silhouette
  const buildings = [
    [40, 350, 95, 215],
    [145, 290, 115, 275],
    [275, 370, 90, 195],
    [820, 360, 100, 205],
    [935, 300, 125, 265],
    [1075, 345, 100, 220],
  ];
  ctx.fillStyle = '#140933';
  for (const [bx, by, bw, bh] of buildings) {
    ctx.fillRect(bx, by, bw, bh);
  }

  // Street floor
  ctx.fillStyle = '#1b0f40';
  ctx.fillRect(0, 565, W, H - 565);
  ctx.fillStyle = '#FFD60A';
  ctx.fillRect(0, 565, W, 6);

  // 4. Pika character artwork
  try {
    const pikaImg = await loadImage(PIKA_CUTOUT_DATA_URL);
    ctx.fillStyle = 'rgba(255, 214, 10, 0.16)';
    ctx.beginPath();
    ctx.arc(245, 345, 185, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(pikaImg, 75, 130, 340, 395);
  } catch {
    // Fallback if image load fails
  }

  // 5. Right-side Score Card Panel
  ctx.fillStyle = 'rgba(26, 15, 64, 0.88)';
  ctx.strokeStyle = 'rgba(255, 214, 10, 0.65)';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 455, 76, 680, 448, 36);
  ctx.fill();
  ctx.stroke();

  // Title & NEW BEST badge
  ctx.textAlign = 'left';
  ctx.font = '800 58px "Baloo 2", system-ui, sans-serif';
  ctx.fillStyle = '#b45309';
  ctx.fillText('PUSSY RUN', 504, 156);
  ctx.fillStyle = '#FFD60A';
  ctx.fillText('PUSSY RUN', 500, 150);

  if (data.isNewBest) {
    ctx.fillStyle = '#EF4444';
    drawRoundedRect(ctx, 845, 106, 200, 46, 23);
    ctx.fill();
    ctx.font = '800 22px "Baloo 2", system-ui, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText('NEW BEST!', 945, 137);
  }

  // Player Name (safe plain text)
  ctx.textAlign = 'left';
  ctx.font = '700 32px "Baloo 2", system-ui, sans-serif';
  ctx.fillStyle = '#e0d7ff';
  ctx.fillText(`Runner: ${data.playerName || 'Player'}`, 502, 210);

  // 3 Stat Tiles
  const stats = [
    { label: 'SCORE', val: String(data.score), color: '#FFD60A' },
    { label: 'FISH', val: String(data.fishCount), color: '#7dd3fc' },
    { label: 'BEST', val: String(data.bestScore), color: '#fde68a' },
  ];
  stats.forEach((st, idx) => {
    const sx = 500 + idx * 204;
    const sy = 250;
    ctx.fillStyle = 'rgba(15, 8, 40, 0.85)';
    drawRoundedRect(ctx, sx, sy, 186, 152, 24);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.font = '700 20px "Baloo 2", system-ui, sans-serif';
    ctx.fillStyle = '#c4b5fd';
    ctx.fillText(st.label, sx + 93, sy + 44);

    ctx.font = '800 50px "Baloo 2", system-ui, sans-serif';
    ctx.fillStyle = st.color;
    ctx.fillText(st.val, sx + 93, sy + 114);
  });

  // Footer Tagline
  ctx.textAlign = 'left';
  ctx.font = '600 24px "Baloo 2", system-ui, sans-serif';
  ctx.fillStyle = '#fde68a';
  ctx.fillText('The streets are yours. How far can you go?', 502, 470);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Unable to export PNG'));
      },
      'image/png',
      1
    );
  });
}

export async function downloadScoreCardPng(data: ScoreCardData): Promise<void> {
  const blob = await renderScoreCardBlob(data);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pussy-run-score-${data.score}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyScoreCardPng(
  data: ScoreCardData
): Promise<'copied' | 'downloaded'> {
  const blob = await renderScoreCardBlob(data);
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof ClipboardItem !== 'undefined'
  ) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob }),
      ]);
      return 'copied';
    } catch {
      // Fallback to download if clipboard write is blocked
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pussy-run-score-${data.score}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
