import { paintCharacter } from './painter';
import { parkAudio } from './audio';
import { t } from '../i18n';
import type { Dir, Look } from '../shared/protocol';

export type PhotoPose = 'smile' | 'silly' | 'cheers' | 'buddy' | 'hug';
export type PhotoBackdrop = 'sunset' | 'starry' | 'meadow' | 'carnival';
export type PhotoLayout = 'strip' | 'postcard' | 'gold';

export interface PhotoPerson {
  id: string;
  name: string;
  look: Look;
  self: boolean;
  npc: boolean;
  /** Distance from the photo booth center in world px. */
  dist: number;
}

export interface PhotoAlbumEntry {
  id: string;
  at: number;
  caption: string;
  names: string[];
  layout: PhotoLayout;
  dataUrl: string;
}

export interface PhotoBoothOptions {
  self: PhotoPerson;
  friends: PhotoPerson[];
  onSnap: (names: string[], layout: PhotoLayout) => void;
  onClose: () => void;
}

const ALBUM_KEY = 'togetherland-photos-v1';
const MAX_ALBUM = 16;
const MAX_FRIENDS = 3;

const POSES: { id: PhotoPose; label: string; icon: string }[] = [
  { id: 'smile', label: 'Smile', icon: '😊' },
  { id: 'silly', label: 'Silly', icon: '🤪' },
  { id: 'cheers', label: 'Cheers', icon: '🎉' },
  { id: 'buddy', label: 'Buddy', icon: '✌️' },
  { id: 'hug', label: 'Huddle', icon: '🤗' },
];

const BACKDROPS: { id: PhotoBackdrop; label: string; swatch: string }[] = [
  { id: 'sunset', label: 'Sunset Wheel', swatch: 'linear-gradient(135deg,#ff9a76,#ffd166)' },
  { id: 'starry', label: 'Starry Night', swatch: 'linear-gradient(135deg,#2b2345,#5a467d)' },
  { id: 'meadow', label: 'Meadow Picnic', swatch: 'linear-gradient(135deg,#8ad6f2,#98d68f)' },
  { id: 'carnival', label: 'Booth Curtains', swatch: 'linear-gradient(135deg,#ff6b6b 45%,#fff3dc 45%)' },
];

const LAYOUTS: { id: PhotoLayout; label: string; icon: string }[] = [
  { id: 'postcard', label: 'Postcard', icon: '🖼️' },
  { id: 'strip', label: 'Photo Strip', icon: '🎞️' },
  { id: 'gold', label: 'Gold Frame', icon: '✨' },
];

function loadAlbum(): PhotoAlbumEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem(ALBUM_KEY) || '[]');
    return Array.isArray(raw) ? (raw as PhotoAlbumEntry[]) : [];
  } catch {
    return [];
  }
}

function saveAlbum(entries: PhotoAlbumEntry[]): void {
  try {
    localStorage.setItem(ALBUM_KEY, JSON.stringify(entries.slice(0, MAX_ALBUM)));
  } catch {
    // Private browsing or quota full — silently keep newest ones if possible.
    try {
      localStorage.setItem(ALBUM_KEY, JSON.stringify(entries.slice(0, 4)));
    } catch {
      /* ignore */
    }
  }
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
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

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 20, size / 20);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 7);
  ctx.bezierCurveTo(-12, -4, -12, -13, 0, -6);
  ctx.bezierCurveTo(12, -13, 12, -4, 0, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.36;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function paintBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, backdrop: PhotoBackdrop): void {
  if (backdrop === 'sunset') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#ff8e7a');
    g.addColorStop(0.55, '#ffc886');
    g.addColorStop(1, '#fff0c4');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Sun glow
    ctx.fillStyle = 'rgba(255, 250, 224, 0.7)';
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.34, h * 0.16, 0, Math.PI * 2);
    ctx.fill();

    // Distant hills
    ctx.fillStyle = '#d98f7c';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    ctx.quadraticCurveTo(w * 0.25, h * 0.56, w * 0.55, h * 0.68);
    ctx.quadraticCurveTo(w * 0.82, h * 0.52, w, h * 0.66);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Silhouetted Sky Wheel
    const wx = w * 0.22;
    const wy = h * 0.44;
    const wr = h * 0.23;
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 68, 78, 0.42)';
    ctx.lineWidth = Math.max(2, w * 0.008);
    ctx.beginPath();
    ctx.arc(wx, wy, wr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx - wr * 0.45, wy + wr * 1.15);
    ctx.lineTo(wx, wy);
    ctx.lineTo(wx + wr * 0.45, wy + wr * 1.15);
    ctx.stroke();
    ctx.lineWidth = Math.max(1, w * 0.003);
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 240, 180, 0.85)';
      ctx.beginPath();
      ctx.arc(wx + Math.cos(a) * wr, wy + Math.sin(a) * wr, Math.max(2.5, w * 0.009), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Ground grass strip
    ctx.fillStyle = '#89b778';
    ctx.fillRect(0, h * 0.78, w, h * 0.22);
    ctx.fillStyle = '#a3cc8f';
    ctx.fillRect(0, h * 0.78, w, h * 0.04);
  } else if (backdrop === 'starry') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#221b3b');
    g.addColorStop(0.6, '#3c2e61');
    g.addColorStop(1, '#614a85');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Twinkling stars
    const stars = [
      [0.12, 0.14, 4.5], [0.28, 0.24, 3], [0.46, 0.11, 4], [0.62, 0.22, 3.2],
      [0.86, 0.16, 4.5], [0.18, 0.38, 2.5], [0.74, 0.35, 3], [0.91, 0.32, 2.6],
      [0.37, 0.34, 2.2], [0.55, 0.28, 2.2],
    ];
    for (const [sx, sy, sr] of stars) drawStar(ctx, w * sx, h * sy, sr * (w / 320), '#ffe6a3');

    // Crescent moon
    ctx.save();
    ctx.fillStyle = '#fff0b8';
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.2, h * 0.095, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#302550';
    ctx.beginPath();
    ctx.arc(w * 0.815, h * 0.175, h * 0.085, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Soft string lights
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.35)';
    ctx.lineWidth = Math.max(1.2, w * 0.004);
    ctx.beginPath();
    ctx.moveTo(0, h * 0.08);
    ctx.quadraticCurveTo(w * 0.5, h * 0.24, w, h * 0.08);
    ctx.stroke();
    for (let i = 1; i <= 7; i += 1) {
      const tPos = i / 8;
      const lx = w * tPos;
      const ly = h * 0.08 + 4 * tPos * (1 - tPos) * h * 0.08;
      ctx.fillStyle = i % 2 ? '#ffd166' : '#ff9eb5';
      ctx.beginPath();
      ctx.arc(lx, ly, Math.max(2.5, w * 0.011), 0, Math.PI * 2);
      ctx.fill();
    }

    // Velvet hill floor
    ctx.fillStyle = '#334d55';
    ctx.fillRect(0, h * 0.79, w, h * 0.21);
  } else if (backdrop === 'meadow') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#80cef0');
    g.addColorStop(0.65, '#c7ecfb');
    g.addColorStop(1, '#e8f8e1');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Puffy clouds
    const cloud = (cx: number, cy: number, s: number): void => {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.beginPath();
      ctx.arc(cx, cy, s, 0, Math.PI * 2);
      ctx.arc(cx - s * 0.85, cy + s * 0.25, s * 0.72, 0, Math.PI * 2);
      ctx.arc(cx + s * 0.85, cy + s * 0.25, s * 0.68, 0, Math.PI * 2);
      ctx.fill();
    };
    cloud(w * 0.22, h * 0.2, h * 0.075);
    cloud(w * 0.76, h * 0.25, h * 0.065);

    // Rolling hills
    ctx.fillStyle = '#a2dc88';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.64);
    ctx.quadraticCurveTo(w * 0.3, h * 0.48, w * 0.62, h * 0.63);
    ctx.quadraticCurveTo(w * 0.86, h * 0.54, w, h * 0.62);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#7ec371';
    ctx.fillRect(0, h * 0.78, w, h * 0.22);

    // Little daisies
    for (const [fx, fy] of [[0.14, 0.85], [0.28, 0.9], [0.72, 0.87], [0.88, 0.84], [0.54, 0.92]]) {
      const dx = w * fx;
      const dy = h * fy;
      const r = Math.max(2, w * 0.008);
      ctx.fillStyle = '#fffdf8';
      ctx.beginPath();
      ctx.arc(dx - r, dy, r * 0.85, 0, Math.PI * 2);
      ctx.arc(dx + r, dy, r * 0.85, 0, Math.PI * 2);
      ctx.arc(dx, dy - r, r * 0.85, 0, Math.PI * 2);
      ctx.arc(dx, dy + r, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffc857';
      ctx.beginPath();
      ctx.arc(dx, dy, r * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Carnival striped booth curtains
    const stripes = 9;
    const sw = w / stripes;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#ffe6d4' : '#ff9f9b';
      ctx.fillRect(i * sw, 0, sw + 1, h);
    }
    // Soft vignette behind the subjects
    const v = ctx.createRadialGradient(w / 2, h * 0.55, w * 0.08, w / 2, h * 0.55, w * 0.72);
    v.addColorStop(0, 'rgba(255, 250, 240, 0.26)');
    v.addColorStop(1, 'rgba(110, 44, 58, 0.24)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);

    // Top bunting flags
    const flags = 7;
    const fw = w / flags;
    const colors = ['#ff6b6b', '#ffc857', '#5fd3ad', '#80bfff'];
    ctx.strokeStyle = 'rgba(52, 38, 63, 0.35)';
    ctx.lineWidth = Math.max(1.5, w * 0.005);
    ctx.beginPath();
    ctx.moveTo(0, h * 0.06);
    ctx.lineTo(w, h * 0.06);
    ctx.stroke();
    for (let i = 0; i < flags; i += 1) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.moveTo(i * fw + 2, h * 0.06);
      ctx.lineTo((i + 1) * fw - 2, h * 0.06);
      ctx.lineTo((i + 0.5) * fw, h * 0.17);
      ctx.closePath();
      ctx.fill();
    }

    // Wooden booth bench floor
    ctx.fillStyle = '#b98962';
    ctx.fillRect(0, h * 0.8, w, h * 0.2);
    ctx.fillStyle = '#cfa079';
    ctx.fillRect(0, h * 0.8, w, h * 0.035);
  }
}

function paintSceneFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cast: PhotoPerson[],
  pose: PhotoPose,
  backdrop: PhotoBackdrop,
): void {
  ctx.save();
  rr(ctx, x, y, w, h, Math.max(6, Math.min(w, h) * 0.04));
  ctx.clip();
  ctx.translate(x, y);

  paintBackdrop(ctx, w, h, backdrop);

  const count = cast.length;
  const maxSpread = w * (count >= 4 ? 0.72 : count === 3 ? 0.62 : count === 2 ? 0.42 : 0);
  const tight = pose === 'hug' ? 0.68 : pose === 'buddy' ? 0.84 : 1;
  const spread = maxSpread * tight;
  const charScale = (h / 100) * (count >= 4 ? 1.18 : count === 3 ? 1.24 : 1.32);
  const baseFeetY = h * 0.89;

  cast.forEach((person, i) => {
    const frac = count === 1 ? 0 : i / (count - 1) - 0.5;
    const cx = w / 2 + frac * spread;
    let tilt = 0;
    let hop = 0;
    let turn = 0;
    let dir: Dir = 'down';
    let blink = false;
    let happy = true;
    let squash = 1;

    if (pose === 'silly') {
      tilt = (i % 2 === 0 ? -0.14 : 0.14);
      hop = (i % 2 === 0 ? -h * 0.025 : 0);
      blink = i % 2 === 1;
      squash = i % 2 === 0 ? 1.06 : 0.96;
      turn = i % 2 === 0 ? -0.25 : 0.25;
    } else if (pose === 'cheers') {
      hop = -h * (0.055 + (i % 2) * 0.02);
      tilt = (i % 2 === 0 ? -0.07 : 0.07);
      squash = 1.04;
    } else if (pose === 'buddy') {
      tilt = frac < 0 ? 0.08 : frac > 0 ? -0.08 : 0;
      turn = frac < 0 ? 0.3 : frac > 0 ? -0.3 : 0;
      dir = 'down';
    } else if (pose === 'hug') {
      tilt = frac < 0 ? 0.12 : frac > 0 ? -0.12 : 0;
      turn = frac < 0 ? 0.35 : frac > 0 ? -0.35 : 0;
      hop = -h * 0.01;
    }

    // Draw character without parked ride so everyone fits snugly in the booth.
    const boothLook: Look = { ...person.look, vehicle: 'none' };

    ctx.save();
    ctx.translate(cx, baseFeetY + hop);
    ctx.rotate(tilt);
    ctx.scale(charScale, charScale);
    ctx.translate(-22, -60.5);
    paintCharacter(ctx, boothLook, dir, {
      turn,
      walk: pose === 'cheers' ? 0.22 : 0,
      blink,
      happy,
      squash,
    });
    ctx.restore();
  });

  // Floating decorative pose accents
  if (pose === 'hug') {
    drawHeart(ctx, w * 0.5, h * 0.22, Math.max(11, w * 0.065), '#ff6b8b');
    drawHeart(ctx, w * 0.33, h * 0.3, Math.max(8, w * 0.042), '#ff9fb3');
    drawHeart(ctx, w * 0.67, h * 0.28, Math.max(8, w * 0.042), '#ffd166');
  } else if (pose === 'cheers') {
    const bits: [number, number, string][] = [
      [0.2, 0.22, '#ffd166'], [0.8, 0.2, '#ff6b6b'], [0.5, 0.16, '#fff3c4'],
      [0.14, 0.42, '#5fd3ad'], [0.86, 0.4, '#80bfff'], [0.35, 0.19, '#ff9fb3'],
    ];
    for (const [bx, by, col] of bits) drawStar(ctx, w * bx, h * by, Math.max(5, w * 0.025), col);
  } else if (pose === 'buddy') {
    drawHeart(ctx, w * 0.5, h * 0.2, Math.max(8, w * 0.045), '#ffc857');
  } else if (pose === 'silly') {
    drawStar(ctx, w * 0.18, h * 0.25, Math.max(6, w * 0.03), '#ffd166');
    drawStar(ctx, w * 0.82, h * 0.24, Math.max(6, w * 0.03), '#ff9fb3');
  }

  ctx.restore();
}

function formatDate(at: number): string {
  try {
    return new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  } catch {
    return 'Togetherland';
  }
}

export function renderSouvenirCanvas(
  cast: PhotoPerson[],
  pose: PhotoPose,
  backdrop: PhotoBackdrop,
  layout: PhotoLayout,
  caption: string,
  at = Date.now(),
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const cleanCaption = caption.trim().slice(0, 42);
  const namesLine = cast.map((p) => p.name).join(' · ');
  const dateLine = formatDate(at);

  if (layout === 'strip') {
    canvas.width = 400;
    canvas.height = 820;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fffaf0';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Classic dark filmstrip inner backing
    ctx.fillStyle = '#2d2336';
    rr(ctx, 18, 18, 364, 784, 16);
    ctx.fill();

    // Sprocket holes down both edges
    ctx.fillStyle = '#fff6e6';
    for (let sy = 44; sy < 760; sy += 46) {
      rr(ctx, 28, sy, 12, 22, 4);
      ctx.fill();
      rr(ctx, 360, sy, 12, 22, 4);
      ctx.fill();
    }

    const poses: PhotoPose[] = [
      'smile',
      pose,
      pose === 'cheers' ? 'hug' : 'cheers',
    ];
    poses.forEach((p, idx) => {
      paintSceneFrame(ctx, 52, 40 + idx * 224, 296, 206, cast, p, backdrop);
    });

    // Footer imprint
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 22px "Baloo 2", Nunito, system-ui, sans-serif';
    ctx.fillText('TOGETHERLAND', 200, 738);
    ctx.fillStyle = '#fff6e6';
    ctx.font = '700 13px Nunito, system-ui, sans-serif';
    ctx.fillText(cleanCaption || namesLine, 200, 762, 310);
    ctx.fillStyle = 'rgba(255, 246, 230, 0.7)';
    ctx.font = '700 11px Nunito, system-ui, sans-serif';
    ctx.fillText(dateLine, 200, 782);
    return canvas;
  }

  if (layout === 'gold') {
    canvas.width = 640;
    canvas.height = 500;
    const ctx = canvas.getContext('2d')!;
    const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    bg.addColorStop(0, '#f3ca6b');
    bg.addColorStop(0.5, '#ffe7a6');
    bg.addColorStop(1, '#cf993e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Ornate bevelled inner matte
    ctx.fillStyle = '#9c6e26';
    rr(ctx, 20, 20, 600, 460, 18);
    ctx.fill();
    ctx.fillStyle = '#fffaf0';
    rr(ctx, 28, 28, 584, 444, 14);
    ctx.fill();

    paintSceneFrame(ctx, 48, 48, 544, 336, cast, pose, backdrop);

    drawStar(ctx, 32, 32, 12, '#fff5cc');
    drawStar(ctx, 608, 32, 12, '#fff5cc');
    drawStar(ctx, 32, 468, 12, '#fff5cc');
    drawStar(ctx, 608, 468, 12, '#fff5cc');

    ctx.textAlign = 'center';
    ctx.fillStyle = '#34263f';
    ctx.font = '800 24px "Baloo 2", Nunito, system-ui, sans-serif';
    ctx.fillText(cleanCaption || namesLine, 320, 422, 520);
    ctx.fillStyle = '#9c6e26';
    ctx.font = '800 13px Nunito, system-ui, sans-serif';
    ctx.fillText('TOGETHERLAND  ·  ' + dateLine.toUpperCase(), 320, 450);
    return canvas;
  }

  // Default: Postcard / Polaroid keepsake
  canvas.width = 640;
  canvas.height = 500;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'rgba(52, 38, 63, 0.14)';
  ctx.lineWidth = 4;
  rr(ctx, 10, 10, 620, 480, 22);
  ctx.stroke();

  paintSceneFrame(ctx, 34, 34, 572, 356, cast, pose, backdrop);

  // Cute coral corner tape
  ctx.save();
  ctx.translate(48, 40);
  ctx.rotate(-0.42);
  ctx.fillStyle = 'rgba(255, 107, 107, 0.42)';
  rr(ctx, -28, -9, 56, 18, 4);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(592, 40);
  ctx.rotate(0.42);
  ctx.fillStyle = 'rgba(95, 211, 173, 0.45)';
  rr(ctx, -28, -9, 56, 18, 4);
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#34263f';
  ctx.font = '800 25px "Baloo 2", Nunito, system-ui, sans-serif';
  ctx.fillText(cleanCaption || t('Best day at Togetherland!'), 40, 430, 410);
  ctx.fillStyle = '#7b6a88';
  ctx.font = '700 14px Nunito, system-ui, sans-serif';
  ctx.fillText(namesLine, 40, 456, 410);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#e14d4d';
  ctx.font = '800 14px "Baloo 2", Nunito, system-ui, sans-serif';
  ctx.fillText('TOGETHERLAND', 600, 430);
  ctx.fillStyle = '#7b6a88';
  ctx.font = '700 13px Nunito, system-ui, sans-serif';
  ctx.fillText(dateLine, 600, 456);
  return canvas;
}

function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.click();
}

let activeClose: (() => void) | null = null;

export function isPhotoBoothOpen(): boolean {
  return activeClose !== null;
}

export function openPhotoBooth(options: PhotoBoothOptions): void {
  if (activeClose) activeClose();

  const nearby = options.friends.filter((f) => f.dist <= 260);
  const preselected = new Set<string>(nearby.slice(0, MAX_FRIENDS).map((f) => f.id));

  let pose: PhotoPose = 'smile';
  let backdrop: PhotoBackdrop = 'sunset';
  let layout: PhotoLayout = 'postcard';
  let caption = '';
  let tab: 'studio' | 'album' = 'studio';
  let snappedDataUrl: string | null = null;
  let busy = false;
  let album = loadAlbum();

  const layer = document.createElement('div');
  layer.className = 'pb-layer';
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-modal', 'true');
  layer.setAttribute('aria-label', t('Photo booth'));

  const card = document.createElement('div');
  card.className = 'pb-card';
  layer.appendChild(card);

  const head = document.createElement('div');
  head.className = 'pb-head';
  const headText = document.createElement('div');
  const eyebrow = document.createElement('p');
  eyebrow.className = 'modal-eyebrow';
  eyebrow.textContent = t('PHOTO BOOTH');
  const title = document.createElement('h2');
  title.textContent = t('Say cheese with friends');
  headText.append(eyebrow, title);

  const headActions = document.createElement('div');
  headActions.className = 'pb-head-actions';
  const tabStudio = document.createElement('button');
  tabStudio.type = 'button';
  tabStudio.className = 'pb-tab is-active';
  tabStudio.textContent = t('Studio');
  const tabAlbum = document.createElement('button');
  tabAlbum.type = 'button';
  tabAlbum.className = 'pb-tab';
  const updateAlbumTab = (): void => {
    tabAlbum.textContent = album.length ? `${t('Album')} (${album.length})` : t('Album');
  };
  updateAlbumTab();
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'modal-close pb-close';
  closeBtn.setAttribute('aria-label', t('Close'));
  closeBtn.textContent = '×';
  headActions.append(tabStudio, tabAlbum, closeBtn);
  head.append(headText, headActions);
  card.appendChild(head);

  const studioPane = document.createElement('div');
  studioPane.className = 'pb-studio';
  const albumPane = document.createElement('div');
  albumPane.className = 'pb-album';
  albumPane.hidden = true;
  card.append(studioPane, albumPane);

  // --- Studio preview side ---
  const previewWrap = document.createElement('div');
  previewWrap.className = 'pb-preview-wrap';
  const stage = document.createElement('div');
  stage.className = 'pb-stage';
  const previewCanvas = document.createElement('canvas');
  previewCanvas.className = 'pb-preview';
  const flashEl = document.createElement('div');
  flashEl.className = 'pb-flash';
  const countdownEl = document.createElement('div');
  countdownEl.className = 'pb-countdown';
  countdownEl.hidden = true;
  stage.append(previewCanvas, flashEl, countdownEl);
  previewWrap.appendChild(stage);

  const previewActions = document.createElement('div');
  previewActions.className = 'pb-preview-actions';
  const snapBtn = document.createElement('button');
  snapBtn.type = 'button';
  snapBtn.className = 'primary-btn pb-snap-btn';
  snapBtn.innerHTML = `<span>${t('Snap souvenir')}</span><span class="btn-arrow">📷</span>`;

  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'primary-btn pb-save-btn';
  saveBtn.hidden = true;
  saveBtn.innerHTML = `<span>${t('Download PNG')}</span><span class="btn-arrow">↓</span>`;

  const retakeBtn = document.createElement('button');
  retakeBtn.type = 'button';
  retakeBtn.className = 'ghost-btn pb-retake-btn';
  retakeBtn.hidden = true;
  retakeBtn.textContent = t('Take another');

  previewActions.append(snapBtn, saveBtn, retakeBtn);
  previewWrap.appendChild(previewActions);

  // --- Studio controls side ---
  const controls = document.createElement('div');
  controls.className = 'pb-controls';

  const makeGroup = (labelText: string): HTMLDivElement => {
    const g = document.createElement('div');
    g.className = 'pb-group';
    const h = document.createElement('h3');
    h.textContent = t(labelText);
    g.appendChild(h);
    controls.appendChild(g);
    return g;
  };

  // Friends selector
  const friendGroup = makeGroup('Pose with (up to 3 friends)');
  const friendList = document.createElement('div');
  friendList.className = 'pb-chips';
  const selectableFriends = [...options.friends].slice(0, 12);
  if (selectableFriends.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'pb-empty-note';
    empty.textContent = t('Solo shot — walk over with friends anytime!');
    friendGroup.appendChild(empty);
  } else {
    friendGroup.appendChild(friendList);
  }

  // Pose selector
  const poseGroup = makeGroup('Pose');
  const poseRow = document.createElement('div');
  poseRow.className = 'pb-chips';
  poseGroup.appendChild(poseRow);

  // Backdrop selector
  const backdropGroup = makeGroup('Backdrop');
  const backdropRow = document.createElement('div');
  backdropRow.className = 'pb-swatches';
  backdropGroup.appendChild(backdropRow);

  // Layout selector
  const layoutGroup = makeGroup('Frame');
  const layoutRow = document.createElement('div');
  layoutRow.className = 'pb-chips';
  layoutGroup.appendChild(layoutRow);

  // Caption input
  const captionGroup = makeGroup('Souvenir caption');
  const captionInput = document.createElement('input');
  captionInput.type = 'text';
  captionInput.className = 'pb-input';
  captionInput.maxLength = 42;
  captionInput.placeholder = t('Best day at Togetherland!');
  captionGroup.appendChild(captionInput);

  studioPane.append(previewWrap, controls);

  const currentCast = (): PhotoPerson[] => [
    options.self,
    ...options.friends.filter((f) => preselected.has(f.id)).slice(0, MAX_FRIENDS),
  ];

  const redraw = (): void => {
    const out = renderSouvenirCanvas(currentCast(), pose, backdrop, layout, caption);
    previewCanvas.width = out.width;
    previewCanvas.height = out.height;
    previewCanvas.classList.toggle('is-strip', layout === 'strip');
    const pctx = previewCanvas.getContext('2d')!;
    pctx.drawImage(out, 0, 0);
  };

  const renderControls = (): void => {
    friendList.textContent = '';
    selectableFriends.forEach((f) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const active = preselected.has(f.id);
      btn.className = 'pb-chip' + (active ? ' is-active' : '');
      const isNear = f.dist <= 260;
      btn.textContent = (isNear ? '📍 ' : f.npc ? '✨ ' : '👋 ') + f.name;
      btn.title = isNear ? t('Right by the booth!') : t('Invite into the photo');
      if (isNear && !f.npc) btn.dataset.near = '1';
      btn.addEventListener('click', () => {
        if (busy) return;
        if (preselected.has(f.id)) preselected.delete(f.id);
        else {
          if (preselected.size >= MAX_FRIENDS) {
            const oldest = preselected.values().next().value;
            if (oldest) preselected.delete(oldest);
          }
          preselected.add(f.id);
        }
        parkAudio.sfx('tick');
        snappedDataUrl = null;
        syncButtons();
        renderControls();
        redraw();
      });
      friendList.appendChild(btn);
    });

    poseRow.textContent = '';
    POSES.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pb-chip' + (pose === p.id ? ' is-active' : '');
      btn.textContent = `${p.icon} ${t(p.label)}`;
      btn.addEventListener('click', () => {
        if (busy) return;
        pose = p.id;
        snappedDataUrl = null;
        parkAudio.sfx('tick');
        syncButtons();
        renderControls();
        redraw();
      });
      poseRow.appendChild(btn);
    });

    backdropRow.textContent = '';
    BACKDROPS.forEach((b) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pb-swatch' + (backdrop === b.id ? ' is-active' : '');
      btn.style.background = b.swatch;
      btn.title = t(b.label);
      btn.setAttribute('aria-label', t(b.label));
      btn.addEventListener('click', () => {
        if (busy) return;
        backdrop = b.id;
        snappedDataUrl = null;
        parkAudio.sfx('tick');
        syncButtons();
        renderControls();
        redraw();
      });
      backdropRow.appendChild(btn);
    });

    layoutRow.textContent = '';
    LAYOUTS.forEach((l) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pb-chip' + (layout === l.id ? ' is-active' : '');
      btn.textContent = `${l.icon} ${t(l.label)}`;
      btn.addEventListener('click', () => {
        if (busy) return;
        layout = l.id;
        snappedDataUrl = null;
        parkAudio.sfx('tick');
        syncButtons();
        renderControls();
        redraw();
      });
      layoutRow.appendChild(btn);
    });
  };

  const syncButtons = (): void => {
    const done = snappedDataUrl !== null;
    snapBtn.hidden = done;
    saveBtn.hidden = !done;
    retakeBtn.hidden = !done;
  };

  const renderAlbum = (): void => {
    albumPane.textContent = '';
    if (!album.length) {
      const empty = document.createElement('p');
      empty.className = 'pb-empty-album';
      empty.textContent = t('No snapshots yet — snap your first souvenir in the Studio!');
      albumPane.appendChild(empty);
      return;
    }
    const grid = document.createElement('div');
    grid.className = 'pb-album-grid';
    album.forEach((entry) => {
      const tile = document.createElement('div');
      tile.className = 'pb-album-tile';
      const img = document.createElement('img');
      img.src = entry.dataUrl;
      img.alt = entry.caption || entry.names.join(', ');
      const meta = document.createElement('div');
      meta.className = 'pb-album-meta';
      const label = document.createElement('span');
      label.textContent = entry.caption || entry.names.join(' · ');
      const date = document.createElement('small');
      date.textContent = formatDate(entry.at);
      meta.append(label, date);

      const row = document.createElement('div');
      row.className = 'pb-album-btns';
      const dl = document.createElement('button');
      dl.type = 'button';
      dl.className = 'pb-mini';
      dl.textContent = '↓ PNG';
      dl.addEventListener('click', () => downloadDataUrl(entry.dataUrl, `togetherland-photo-${entry.id}.png`));
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'pb-mini pb-mini-del';
      del.textContent = '×';
      del.title = t('Remove');
      del.addEventListener('click', () => {
        album = album.filter((e) => e.id !== entry.id);
        saveAlbum(album);
        updateAlbumTab();
        renderAlbum();
      });
      row.append(dl, del);
      tile.append(img, meta, row);
      grid.appendChild(tile);
    });
    albumPane.appendChild(grid);
  };

  captionInput.addEventListener('input', () => {
    caption = captionInput.value;
    snappedDataUrl = null;
    syncButtons();
    redraw();
  });

  const switchTab = (next: 'studio' | 'album'): void => {
    tab = next;
    tabStudio.classList.toggle('is-active', tab === 'studio');
    tabAlbum.classList.toggle('is-active', tab === 'album');
    studioPane.hidden = tab !== 'studio';
    albumPane.hidden = tab !== 'album';
    if (tab === 'album') renderAlbum();
  };
  tabStudio.addEventListener('click', () => switchTab('studio'));
  tabAlbum.addEventListener('click', () => switchTab('album'));

  let countdownTimers: number[] = [];
  const clearTimers = (): void => {
    countdownTimers.forEach((id) => window.clearTimeout(id));
    countdownTimers = [];
  };

  snapBtn.addEventListener('click', () => {
    if (busy) return;
    busy = true;
    snapBtn.disabled = true;
    countdownEl.hidden = false;
    const steps = ['3', '2', '1'];
    steps.forEach((label, idx) => {
      const id = window.setTimeout(() => {
        countdownEl.textContent = label;
        countdownEl.classList.remove('is-pop');
        void countdownEl.offsetWidth;
        countdownEl.classList.add('is-pop');
        parkAudio.sfx('beep');
      }, idx * 520);
      countdownTimers.push(id);
    });

    const fireId = window.setTimeout(() => {
      countdownEl.hidden = true;
      flashEl.classList.remove('is-firing');
      void flashEl.offsetWidth;
      flashEl.classList.add('is-firing');
      parkAudio.sfx('shutter');

      const cast = currentCast();
      const out = renderSouvenirCanvas(cast, pose, backdrop, layout, caption);
      const dataUrl = out.toDataURL('image/png');
      snappedDataUrl = dataUrl;

      // Save compact copy to local souvenir album
      const entry: PhotoAlbumEntry = {
        id: String(Date.now()),
        at: Date.now(),
        caption: caption.trim().slice(0, 42),
        names: cast.map((c) => c.name),
        layout,
        dataUrl: out.toDataURL('image/jpeg', 0.86),
      };
      album = [entry, ...album].slice(0, MAX_ALBUM);
      saveAlbum(album);
      updateAlbumTab();

      previewCanvas.width = out.width;
      previewCanvas.height = out.height;
      previewCanvas.getContext('2d')!.drawImage(out, 0, 0);

      busy = false;
      snapBtn.disabled = false;
      syncButtons();
      options.onSnap(cast.map((c) => c.name), layout);
    }, steps.length * 520);
    countdownTimers.push(fireId);
  });

  saveBtn.addEventListener('click', () => {
    if (!snappedDataUrl) return;
    downloadDataUrl(snappedDataUrl, `togetherland-snapshot-${Date.now()}.png`);
    parkAudio.sfx('coin');
  });

  retakeBtn.addEventListener('click', () => {
    snappedDataUrl = null;
    syncButtons();
    redraw();
  });

  const close = (): void => {
    clearTimers();
    window.removeEventListener('keydown', onKey);
    layer.remove();
    activeClose = null;
    options.onClose();
  };

  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
    }
  };

  closeBtn.addEventListener('click', close);
  layer.addEventListener('click', (e) => {
    if (e.target === layer) close();
  });
  window.addEventListener('keydown', onKey);

  activeClose = close;
  renderControls();
  syncButtons();
  redraw();
  document.body.appendChild(layer);
  closeBtn.focus();
}
