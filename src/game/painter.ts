import type { Dir, Look } from '../shared/protocol';
import {
  DEFAULT_LOOK,
  HAIR_COLORS,
  HAT_COLORS,
  OUTFIT_COLORS,
  SHOE_COLORS,
  SKIN_TONES,
  colorOf,
} from '../data/customization';

/**
 * Every visitor in Togetherland is drawn with canvas calls. This painter is the
 * single source of truth for that look: the big creator portrait, the option
 * thumbnails and every sprite in the park all call paintCharacter().
 */

export const SPRITE_W = 44;
export const SPRITE_H = 64;

type Ctx = CanvasRenderingContext2D;
type View = 'front' | 'back' | 'side';

export interface PaintOptions {
  turn?: number;
  walk?: number;
  blink?: boolean;
  scale?: number;
  squash?: number;
  happy?: boolean;
  clipTop?: number;
}

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number | [number, number, number, number]): void {
  const radii = typeof r === 'number' ? [r, r, r, r] : r;
  const rmax = Math.min(w, h) / 2;
  const [tl, tr, br, bl] = radii.map((v) => Math.min(Math.max(v, 0), rmax));
  ctx.moveTo(x + tl!, y);
  ctx.lineTo(x + w - tr!, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr!);
  ctx.lineTo(x + w, y + h - br!);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br!, y + h);
  ctx.lineTo(x + bl!, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bl!);
  ctx.lineTo(x, y + tl!);
  ctx.quadraticCurveTo(x, y, x + tl!, y);
  ctx.closePath();
}

function ellipse(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot = 0): void {
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2);
}

function fillAt(ctx: Ctx, color: string, draw: () => void): void {
  ctx.beginPath();
  ctx.fillStyle = color;
  draw();
  ctx.fill();
}

function strokeAt(ctx: Ctx, color: string, width: number, draw: () => void): void {
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  draw();
  ctx.stroke();
}

function lighten(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (v: number) => Math.round(v + (255 - v) * amount);
  return 'rgb(' + mix((n >> 16) & 255) + ', ' + mix((n >> 8) & 255) + ', ' + mix(n & 255) + ')';
}

function rgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return 'rgba(' + ((n >> 16) & 255) + ', ' + ((n >> 8) & 255) + ', ' + (n & 255) + ', ' + alpha + ')';
}

export interface Colors {
  skin: string;
  skinShade: string;
  skinLight: string;
  hair: string;
  hairShade: string;
  hairLight: string;
  hat: string;
  hatShade: string;
  hatLight: string;
  outfit: string;
  outfitShade: string;
  outfitLight: string;
  shoe: string;
  shoeShade: string;
}

const colorCache = new Map<string, Colors>();

function colorsFor(look: Look): Colors {
  const key = look.skin + '|' + look.hairColor + '|' + look.hatColor + '|' + look.outfitColor + '|' + look.shoeColor;
  const hit = colorCache.get(key);
  if (hit) return hit;
  const skin = colorOf(SKIN_TONES, look.skin);
  const hair = colorOf(HAIR_COLORS, look.hairColor);
  const hat = colorOf(HAT_COLORS, look.hatColor);
  const outfit = colorOf(OUTFIT_COLORS, look.outfitColor);
  const shoe = colorOf(SHOE_COLORS, look.shoeColor);
  const colors: Colors = {
    skin: skin.hex,
    skinShade: skin.shade,
    skinLight: lighten(skin.hex, 0.24),
    hair: hair.hex,
    hairShade: hair.shade,
    hairLight: lighten(hair.hex, 0.2),
    hat: hat.hex,
    hatShade: hat.shade,
    hatLight: lighten(hat.hex, 0.26),
    outfit: outfit.hex,
    outfitShade: outfit.shade,
    outfitLight: lighten(outfit.hex, 0.22),
    shoe: shoe.hex,
    shoeShade: shoe.shade,
  };
  colorCache.set(key, colors);
  return colors;
}

// ---------------------------------------------------------------- hair ----

function drawBackHair(ctx: Ctx, style: string, col: Colors, view: View, yaw: number): void {
  const cx = 22;
  const headY = 24.5;
  const spread = view === 'back' ? 1 : 0.8 - Math.abs(yaw) * 0.3;

  const curtain = (w: number, h: number, color = col.hairShade) => {
    fillAt(ctx, color, () => {
      ctx.beginPath();
      ctx.moveTo(cx - w, headY);
      ctx.bezierCurveTo(cx - w - 1.5, headY + h * 0.5, cx - w * 0.6, headY + h, cx, headY + h);
      ctx.bezierCurveTo(cx + w * 0.6, headY + h, cx + w + 1.5, headY + h * 0.5, cx + w, headY);
      ctx.closePath();
    });
  };

  if (view === 'back') curtain(9.6, 11, col.hair);

  // A hair mass behind the skull gives the profile a soft back-of-head.
  if (view === 'side') {
    fillAt(ctx, col.hairShade, () => ellipse(ctx, cx - yaw * 1.9, headY - 0.2, 9.9, 9.5));
    fillAt(ctx, col.hair, () => ellipse(ctx, cx - yaw * 2.2, headY - 0.5, 9.4, 9));
  }

  switch (style) {
    case 'long':
    case 'wavy':
      curtain(9.4 * spread + 0.8, style === 'wavy' ? 15 : 18);
      break;
    case 'bob':
      curtain(9.6 * spread + 0.8, 11);
      break;
    case 'ponytail':
      if (view !== 'front') {
        fillAt(ctx, col.hairShade, () => {
          ctx.beginPath();
          ctx.moveTo(cx, headY + 1);
          ctx.quadraticCurveTo(cx + 3 + yaw * 2, headY + 9, cx + 1.4 + yaw * 3, headY + 19);
          ctx.quadraticCurveTo(cx - 2 + yaw * 3, headY + 20, cx - 2.4, headY + 12);
          ctx.closePath();
        });
      }
      break;
    case 'buns':
      fillAt(ctx, col.hairShade, () => {
        ellipse(ctx, cx - 9.2, headY - 4.4, 3.8, 3.8);
        ellipse(ctx, cx + 9.2, headY - 4.4, 3.8, 3.8);
      });
      fillAt(ctx, col.hair, () => {
        ellipse(ctx, cx - 9.2, headY - 4.8, 3.1, 3.1);
        ellipse(ctx, cx + 9.2, headY - 4.8, 3.1, 3.1);
      });
      break;
    case 'mohawk':
      fillAt(ctx, col.hairShade, () => rr(ctx, cx - 2.6, headY - 9, 5.2, 15, 2.4));
      break;
    case 'curly':
      fillAt(ctx, col.hairShade, () => {
        for (let i = 0; i < 5; i++) {
          const a = (-140 + i * 34) * (Math.PI / 180);
          ellipse(ctx, cx + Math.cos(a) * 10.6, headY + Math.sin(a) * 9.6, 3.4, 3.4);
        }
      });
      break;
    default:
      break;
  }
}

function drawFrontHair(ctx: Ctx, style: string, col: Colors, view: View, yaw: number, walk: number): void {
  const cx = 22;
  const headY = 24.5;
  const bob = Math.sin(walk * Math.PI * 2) * 0.35;
  const y = headY + bob;

  if (style === 'bald') {
    fillAt(ctx, 'rgba(255,255,255,0.3)', () => ellipse(ctx, cx - 3.4, y - 6.4, 2.8, 1.5, -0.4));
    return;
  }

  if (view === 'back') {
    fillAt(ctx, col.hair, () => ellipse(ctx, cx, y - 0.4, 9.8, 9.6));
    fillAt(ctx, rgba(col.hairLight, 0.55), () => ellipse(ctx, cx - 3, y - 4, 4.4, 2.4, -0.5));
    return;
  }

  fillAt(ctx, col.hair, () => {
    ctx.beginPath();
    ctx.ellipse(cx, y - 0.6, 10, 9.7, 0, Math.PI * 1.02, Math.PI * 1.98);
    if (view === 'front') {
      ctx.quadraticCurveTo(cx + 8.4, y - 1.4, cx + 7.2, y - 3);
      ctx.quadraticCurveTo(cx + 5.6, y - 0.2, cx + 3.2, y - 2.8);
      ctx.quadraticCurveTo(cx + 1.4, y + 0.2, cx - 1, y - 2.8);
      ctx.quadraticCurveTo(cx - 3.2, y + 0.2, cx - 5.4, y - 2.6);
      ctx.quadraticCurveTo(cx - 7.4, y - 0.4, cx - 9.4, y - 3.4);
    } else {
      ctx.lineTo(cx - 9.8, y - 1.2);
      ctx.lineTo(cx + 9.8, y - 1.2);
    }
    ctx.closePath();
  });

  switch (style) {
    case 'buzz':
      fillAt(ctx, rgba(col.hair, 0.55), () => {
        for (let i = 0; i < 6; i++) {
          const a = Math.PI + 0.5 + i * 0.38;
          ellipse(ctx, cx + Math.cos(a) * 7.6, y + Math.sin(a) * 7.4, 0.6, 0.6);
        }
      });
      break;
    case 'spiky':
      fillAt(ctx, col.hair, () => {
        ctx.moveTo(cx - 9.4, y - 2.6);
        [-8, -4.6, -1, 2.6, 6, 8.6].forEach((sx, i) => {
          const tipX = cx + sx + (i % 2 === 0 ? -1.6 : 1.4);
          const tipY = y - 13.6 - (i % 3) * 1.2;
          ctx.moveTo(cx + sx - 2.8, y - 3.6);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(cx + sx + 2.8, y - 3);
          ctx.closePath();
        });
      });
      break;
    case 'mohawk':
      fillAt(ctx, col.hair, () => {
        ctx.beginPath();
        ctx.moveTo(cx - 2.6, y - 3.4);
        ctx.lineTo(cx - 1.6, y - 15.4);
        ctx.lineTo(cx + 0.4, y - 11.4);
        ctx.lineTo(cx + 2.2, y - 15.8);
        ctx.lineTo(cx + 2.8, y - 3.4);
        ctx.closePath();
      });
      break;
    case 'curly':
      fillAt(ctx, col.hair, () => {
        for (let i = 0; i < 9; i++) {
          const a = Math.PI + 0.2 + i * 0.33;
          ellipse(ctx, cx + Math.cos(a) * 9.4, y + Math.sin(a) * 9.2, 3.2, 3.1);
        }
      });
      fillAt(ctx, rgba(col.hairLight, 0.5), () => ellipse(ctx, cx - 4.2, y - 7, 2.4, 1.6, -0.5));
      break;
    default:
      fillAt(ctx, rgba(col.hairLight, 0.55), () => ellipse(ctx, cx - 3.2, y - 5.4, 4.4, 2, -0.45));
      break;
  }

  if (view === 'front') {
    fillAt(ctx, col.hair, () => {
      ctx.beginPath();
      ctx.moveTo(cx + 6, y - 6.4);
      ctx.quadraticCurveTo(cx + 8.6, y - 2, cx + 6.4, y + 1.6);
      ctx.quadraticCurveTo(cx + 6.8, y - 2.6, cx + 4.2, y - 5.4);
      ctx.closePath();
    });
  }
}

// ----------------------------------------------------------------- hats ---

function drawHat(ctx: Ctx, id: string, col: Colors, view: View, walk: number): void {
  if (!id || id === 'none') return;
  const cx = 22;
  const y = 20.6 + Math.sin(walk * Math.PI * 2) * 0.3;
  const front = view === 'front';
  const back = view === 'back';
  const flap = Math.sin(walk * Math.PI * 2);

  switch (id) {
    case 'cap': {
      const cy = y - 2.4;
      fillAt(ctx, col.hat, () => {
        ctx.ellipse(cx, cy - 1.2, 9.8, 7, 0, Math.PI, Math.PI * 2);
        ctx.closePath();
      });
      if (!back) {
        fillAt(ctx, col.hat, () => {
          ctx.ellipse(cx + (view === 'side' ? 1.8 : 0), cy, 10.2, 2.6, 0, 0, Math.PI);
        });
        fillAt(ctx, col.hatShade, () => {
          ctx.ellipse(cx + (view === 'side' ? 1.8 : 0), cy + 0.3, 9.7, 1.1, 0, 0, Math.PI);
        });
      }
      fillAt(ctx, col.hatShade, () => rr(ctx, cx - 2, cy - 6.4, 4, 1.9, 1));
      fillAt(ctx, rgba(col.hatLight, 0.75), () => ellipse(ctx, cx - 3.4, cy - 4, 3.2, 1.5, -0.5));
      if (front) fillAt(ctx, col.hatLight, () => rr(ctx, cx + 1.4, cy - 2.6, 2.8, 2.2, 0.6));
      break;
    }
    case 'beanie':
      fillAt(ctx, col.hat, () => {
        ctx.beginPath();
        ctx.ellipse(cx, y - 0.6, 10.6, 10, 0, Math.PI, Math.PI * 2);
        ctx.lineTo(cx + 10.6, y + 3.2);
        ctx.lineTo(cx - 10.6, y + 3.2);
        ctx.closePath();
      });
      fillAt(ctx, col.hatShade, () => rr(ctx, cx - 10.6, y + 1.2, 21.2, 3.8, 1.8));
      fillAt(ctx, col.hatLight, () => ellipse(ctx, cx, y - 10.8, 2.6, 2.6));
      if (!back) fillAt(ctx, 'rgba(255,255,255,0.25)', () => ellipse(ctx, cx - 3.6, y - 5.4, 3, 1.4, -0.5));
      break;
    case 'bucket':
      fillAt(ctx, col.hat, () => {
        ctx.beginPath();
        ctx.moveTo(cx - 8.6, y - 0.4);
        ctx.lineTo(cx - 9.4, y - 10.6);
        ctx.quadraticCurveTo(cx, y - 15.6, cx + 9.4, y - 10.6);
        ctx.lineTo(cx + 8.6, y - 0.4);
        ctx.closePath();
      });
      fillAt(ctx, col.hatShade, () => rr(ctx, cx - 9.2, y - 11.6, 18.4, 1.8, 0.9));
      fillAt(ctx, col.hatShade, () => {
        ctx.beginPath();
        ctx.ellipse(cx, y + 0.6, 12.4, 3.6, 0, 0, Math.PI);
        ctx.fill();
      });
      fillAt(ctx, col.hat, () => {
        ctx.beginPath();
        ctx.ellipse(cx, y - 0.6, 12.4, 3.2, 0, Math.PI, Math.PI * 2);
        ctx.closePath();
      });
      break;
    case 'tophat':
      fillAt(ctx, col.hatShade, () => ellipse(ctx, cx, y - 0.2, 12.6, 3.4));
      fillAt(ctx, col.hat, () => ellipse(ctx, cx, y - 1.4, 11.4, 2.8));
      fillAt(ctx, col.hat, () => rr(ctx, cx - 7.4, y - 16.6, 14.8, 15.2, [1.6, 1.6, 0.4, 0.4]));
      fillAt(ctx, col.hatShade, () => rr(ctx, cx - 7.4, y - 5.4, 14.8, 3, 0.4));
      fillAt(ctx, 'rgba(255,255,255,0.2)', () => rr(ctx, cx - 5.6, y - 15, 1.6, 9, 0.8));
      if (front) fillAt(ctx, '#ff6b9a', () => rr(ctx, cx - 1.8, y - 11, 3.6, 1.6, 0.6));
      break;
    case 'sunhat':
      fillAt(ctx, col.hatShade, () => ellipse(ctx, cx, y + 0.2, 15.4, 4.6));
      fillAt(ctx, col.hat, () => ellipse(ctx, cx, y - 1.2, 14.6, 4.2));
      fillAt(ctx, col.hat, () => {
        ctx.beginPath();
        ctx.ellipse(cx, y - 1.8, 8.4, 8.2, 0, Math.PI, Math.PI * 2);
        ctx.closePath();
      });
      fillAt(ctx, col.hatShade, () => rr(ctx, cx - 8.4, y - 3.6, 16.8, 2.6, 1.3));
      if (front) {
        fillAt(ctx, '#ffd9e6', () => ellipse(ctx, cx + 6.2, y - 3.4, 2, 1.6, -0.4));
        fillAt(ctx, '#ffffff', () => ellipse(ctx, cx - 6.6, y - 3.2, 1.6, 1.2));
      }
      break;
    case 'crown':
      fillAt(ctx, '#ffcf3f', () => {
        ctx.beginPath();
        ctx.moveTo(cx - 8.4, y - 4.2);
        ctx.lineTo(cx - 8.4, y - 12.6);
        ctx.lineTo(cx - 4.2, y - 8.4);
        ctx.lineTo(cx, y - 14.8);
        ctx.lineTo(cx + 4.2, y - 8.4);
        ctx.lineTo(cx + 8.4, y - 12.6);
        ctx.lineTo(cx + 8.4, y - 4.2);
        ctx.closePath();
      });
      fillAt(ctx, '#f2a93b', () => rr(ctx, cx - 8.4, y - 5.6, 16.8, 2.2, 1));
      fillAt(ctx, '#ffffff', () => {
        ellipse(ctx, cx - 8.2, y - 12.4, 1.1, 1.1);
        ellipse(ctx, cx, y - 14.6, 1.2, 1.2);
        ellipse(ctx, cx + 8.2, y - 12.4, 1.1, 1.1);
      });
      fillAt(ctx, '#ff6b9a', () => ellipse(ctx, cx, y - 7.6, 1.6, 1.6));
      break;
    case 'party':
      fillAt(ctx, col.hat, () => {
        ctx.beginPath();
        ctx.moveTo(cx - 7.4, y - 3.2);
        ctx.lineTo(cx + flap * 1.6, y - 16.2);
        ctx.lineTo(cx + 7.4, y - 3.2);
        ctx.closePath();
      });
      fillAt(ctx, 'rgba(255,255,255,0.8)', () => {
        for (let i = 0; i < 3; i++) ellipse(ctx, cx - 2.6 + i * 2.8, y - 6.4 - i * 3.6, 1.1, 1.1);
      });
      fillAt(ctx, '#ffd93f', () => ellipse(ctx, cx + flap * 1.6, y - 16.8, 2, 2));
      break;
    case 'headphones':
      strokeAt(ctx, '#4b4258', 2.2, () => {
        ctx.beginPath();
        ctx.ellipse(cx, y - 3.2, 10.4, 9.4, 0, Math.PI * 1.05, Math.PI * 1.95);
        ctx.stroke();
      });
      fillAt(ctx, col.hat, () => {
        rr(ctx, cx - 12.8, y - 3.6, 4.8, 7.6, 2.3);
        rr(ctx, cx + 8, y - 3.6, 4.8, 7.6, 2.3);
      });
      fillAt(ctx, col.hatShade, () => {
        rr(ctx, cx - 12, y - 2.6, 2.6, 5.6, 1.2);
        rr(ctx, cx + 9.4, y - 2.6, 2.6, 5.6, 1.2);
      });
      break;
    case 'bow':
      fillAt(ctx, col.hat, () => {
        ctx.beginPath();
        ctx.moveTo(cx + 2, y - 8.6);
        ctx.quadraticCurveTo(cx + 6, y - 13.4, cx + 9.6, y - 11.4);
        ctx.quadraticCurveTo(cx + 8.6, y - 6.8, cx + 2, y - 8.2);
        ctx.closePath();
        ctx.moveTo(cx + 2, y - 8.6);
        ctx.quadraticCurveTo(cx - 2, y - 13.4, cx - 5.6, y - 12.2);
        ctx.quadraticCurveTo(cx - 3.6, y - 7, cx + 2, y - 8.2);
        ctx.closePath();
      });
      fillAt(ctx, col.hatShade, () => ellipse(ctx, cx + 2, y - 8.4, 1.8, 1.8));
      break;
    case 'cowboy':
      fillAt(ctx, col.hatShade, () => ellipse(ctx, cx, y + 0.4, 15, 3.8));
      fillAt(ctx, col.hat, () => ellipse(ctx, cx, y - 1, 14, 3.4));
      fillAt(ctx, col.hat, () => {
        ctx.beginPath();
        ctx.moveTo(cx - 6.6, y - 3);
        ctx.quadraticCurveTo(cx - 7, y - 13.4, cx, y - 14);
        ctx.quadraticCurveTo(cx + 7, y - 13.4, cx + 6.6, y - 3);
        ctx.closePath();
      });
      fillAt(ctx, col.hatShade, () => rr(ctx, cx - 6.8, y - 5.6, 13.6, 2.2, 1));
      fillAt(ctx, '#d9a441', () => rr(ctx, cx - 1.4, y - 5.4, 2.8, 2, 0.6));
      break;
    case 'flower':
      fillAt(ctx, col.hat, () => {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          ellipse(ctx, cx + 7.6 + Math.cos(a) * 2.3, y - 8 + Math.sin(a) * 2.3, 1.8, 1.8);
        }
      });
      fillAt(ctx, '#ffe066', () => ellipse(ctx, cx + 7.6, y - 8, 1.5, 1.5));
      break;
    case 'starclip': {
      // A gold star hairclip at the hairline (Star Catch streak unlock).
      const sx = cx + 8.2;
      const sy = y - 7.2;
      strokeAt(ctx, '#b97e10', 0.8, () => {
        ctx.beginPath();
        for (let i = 0; i < 10; i += 1) {
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          const rad = i % 2 === 0 ? 4.3 : 1.9;
          const px = sx + Math.cos(a) * rad;
          const py = sy + Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = '#ffc857';
        ctx.fill();
        ctx.stroke();
      });
      break;
    }
    default:
      break;
  }
}

// -------------------------------------------------------------- outfits ---

const SEATED_VEHICLES = ['bicycle', 'longbike', 'tricycle', 'wheelchair', 'moped', 'parkcart', 'helicopter', 'boat', 'unicycle', 'hotairballoon'];

/** Where the shoes rest on a ridden vehicle (sprite coords); pedals crank with `walk`. */
function vehicleShoeSpots(vehicle: string, view: View, yaw: number, walk: number): { x: number; y: number }[] {
  const step = Math.sin(walk * Math.PI * 2);
  if (view === 'side') {
    if (vehicle === 'wheelchair') return [{ x: 22 + yaw * 7.5, y: 55.2 }, { x: 22 + yaw * 6.2, y: 55.8 }];
    if (vehicle === 'moped' || vehicle === 'parkcart') return [{ x: 22 + yaw * 4, y: 54.6 }, { x: 22 - yaw * 2.5, y: 55.2 }];
    if (vehicle === 'helicopter') return [{ x: 22 + yaw * 6, y: 55.6 }, { x: 22 + yaw * 3, y: 56.2 }];
    if (vehicle === 'boat') return [{ x: 22 + yaw * 3, y: 55.8 }, { x: 22 - yaw * 2, y: 56.2 }];
    if (vehicle === 'hotairballoon') return [{ x: 22 + yaw * 2.5, y: 56.4 }, { x: 22 - yaw * 2.5, y: 56.6 }];
    // Unicycle: one foot on each crank arm.
    if (vehicle === 'unicycle') {
      const ph = walk * Math.PI * 2;
      return [
        { x: 22 + Math.cos(ph) * 3, y: 54.8 + Math.sin(ph) * 1.4 },
        { x: 22 - Math.cos(ph) * 3, y: 54.8 - Math.sin(ph) * 1.4 },
      ];
    }
    // Bicycle / long bike / tricycle: shoes ride opposite ends of the crank.
    const ph = walk * Math.PI * 2;
    const cx = 22 + yaw * (vehicle === 'longbike' ? 2 : 1);
    return [
      { x: cx + Math.cos(ph) * 3.2 * yaw, y: 53.8 + Math.sin(ph) * 1.7 },
      { x: cx - Math.cos(ph) * 3.2 * yaw, y: 53.8 - Math.sin(ph) * 1.7 },
    ];
  }
  if (vehicle === 'wheelchair') return [{ x: 17.8, y: 55.4 }, { x: 26.2, y: 55.4 }];
  if (vehicle === 'moped' || vehicle === 'parkcart') return [{ x: 18.4, y: 55 }, { x: 25.6, y: 55 }];
  if (vehicle === 'longbike') return [{ x: 17.4, y: 54.8 }, { x: 26.6, y: 54.8 }];
  if (vehicle === 'helicopter') return [{ x: 19.4, y: 55.6 }, { x: 24.6, y: 55.6 }];
  if (vehicle === 'boat') return [{ x: 18.2, y: 55.8 }, { x: 25.8, y: 55.8 }];
  if (vehicle === 'unicycle') return [{ x: 19.4, y: 55.2 }, { x: 24.6, y: 55.2 }];
  if (vehicle === 'hotairballoon') return [{ x: 18.6, y: 56.4 }, { x: 25.4, y: 56.4 }];
  return [
    { x: 18.3, y: 54.8 - (step > 0 ? 1.6 : 0) },
    { x: 25.7, y: 54.8 - (step < 0 ? 1.6 : 0) },
  ];
}

// ------------------------------------------------------------- vehicles --
// Two layers wrap the rider: `drawVehicleBack` (far wheels, frames, seats and
// backrests) is painted before the body, `drawVehicleFront` (handlebars and
// hands, baskets, shields and cart panels) after it, so the visitor reads as
// sitting *in* the ride rather than standing behind it.

const VEHICLE_FRAME: Record<string, string> = {
  bicycle: '#ff6b6b',
  tricycle: '#3fbf8f',
  scooter: '#5aa2e8',
  wheelchair: '#8494ad',
  skateboard: '#ffb84d',
  moped: '#ff9f6b',
  parkcart: '#6db56f',
  longbike: '#ff9f43',
  hoverboard: '#7c5cff',
  unicycle: '#ff6b9d',
  boat: '#38b6c8',
  helicopter: '#5aa9e6',
  hotairballoon: '#ff8a5c',
};

function wheelSide(ctx: Ctx, x: number, y: number, r: number, phase: number): void {
  strokeAt(ctx, '#3c3346', Math.max(1.6, r * 0.24), () => ellipse(ctx, x, y, r, r));
  strokeAt(ctx, 'rgba(255,250,240,0.9)', Math.max(0.7, r * 0.14), () => {
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(phase) * r * 0.8, y - Math.sin(phase) * r * 0.8);
    ctx.lineTo(x + Math.cos(phase) * r * 0.8, y + Math.sin(phase) * r * 0.8);
    ctx.moveTo(x - Math.sin(phase) * r * 0.8, y + Math.cos(phase) * r * 0.8);
    ctx.lineTo(x + Math.sin(phase) * r * 0.8, y - Math.cos(phase) * r * 0.8);
    ctx.stroke();
  });
  fillAt(ctx, '#d9cdb4', () => ellipse(ctx, x, y, Math.max(1, r * 0.18), Math.max(1, r * 0.18)));
}

function wheelFront(ctx: Ctx, x: number, y: number, rx: number, ry: number): void {
  strokeAt(ctx, '#3c3346', 1.8, () => ellipse(ctx, x, y, rx, ry));
  strokeAt(ctx, 'rgba(255,250,240,0.85)', 0.8, () => {
    ctx.beginPath();
    ctx.moveTo(x, y - ry + 1);
    ctx.lineTo(x, y + ry - 1);
    ctx.stroke();
  });
}

function frameLine(ctx: Ctx, color: string, width: number, pts: [number, number][]): void {
  strokeAt(ctx, color, width, () => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
  });
}

function gripHands(ctx: Ctx, col: Colors, pts: [number, number][], sleeve: string): void {
  for (const [x, y] of pts) {
    fillAt(ctx, col.skin, () => ellipse(ctx, x, y, 2, 1.8));
    fillAt(ctx, sleeve, () => ellipse(ctx, x, y - 1.2, 2.2, 1));
  }
}

function drawVehicleBack(ctx: Ctx, vehicle: string, view: View, yaw: number, walk: number): void {
  const frame = VEHICLE_FRAME[vehicle] ?? '#ff6b6b';
  const phase = walk * Math.PI * 4;
  const side = view === 'side';
  const fwd = 22 + yaw * 11; // front of the ride in profile
  const rear = 22 - yaw * 11;

  if (vehicle === 'bicycle' || vehicle === 'tricycle') {
    if (side) {
      wheelSide(ctx, rear, 54, 7.2, phase);
      wheelSide(ctx, fwd + yaw, 54, 7.2, phase);
      frameLine(ctx, frame, 2.2, [[rear, 54], [23, 53.5], [22 + yaw * 9, 45]]);
      frameLine(ctx, frame, 2.2, [[23, 53.5], [22 - yaw * 2, 45]]);
      frameLine(ctx, frame, 2, [[22 + yaw * 9, 45], [fwd + yaw, 54]]);
      frameLine(ctx, '#3c3346', 1.8, [[22 - yaw * 2, 45], [22 - yaw * 2, 43.4]]);
      fillAt(ctx, '#6d4a35', () => rr(ctx, 22 - yaw * 2 - 3.4, 42.2, 6.8, 2.4, 1.2));
      if (vehicle === 'tricycle') {
        wheelSide(ctx, rear - yaw * 2.5, 54, 6.4, phase);
        frameLine(ctx, frame, 1.8, [[rear, 54], [rear - yaw * 2.5, 54]]);
      }
    } else {
      const front = view === 'front';
      wheelFront(ctx, 22, 55, 2.8, 6.2);
      if (vehicle === 'tricycle') {
        wheelFront(ctx, 10.5, 55.5, 2.8, 6);
        wheelFront(ctx, 33.5, 55.5, 2.8, 6);
      }
      frameLine(ctx, frame, 2.2, [[22, 51], [22, 46]]);
      if (front) fillAt(ctx, '#6d4a35', () => rr(ctx, 18.5, 47, 7, 2.2, 1.1));
    }
    return;
  }

  if (vehicle === 'scooter') {
    if (side) {
      frameLine(ctx, frame, 3, [[22 - yaw * 10, 57.4], [22 + yaw * 9, 56.8]]);
      wheelSide(ctx, 22 - yaw * 10, 58, 2.8, phase);
      wheelSide(ctx, 22 + yaw * 10, 57.6, 3, phase);
      frameLine(ctx, frame, 2.4, [[22 + yaw * 9, 56.8], [22 + yaw * 6.5, 40]]);
    } else {
      fillAt(ctx, frame, () => ellipse(ctx, 22, 58.4, 9, 2.4));
      wheelFront(ctx, 22, 57.5, 1.6, 3.2);
      frameLine(ctx, frame, 2.6, [[22, 56.5], [22, 44]]);
    }
    return;
  }

  if (vehicle === 'wheelchair') {
    if (side) {
      wheelSide(ctx, 22 - yaw * 3, 49.5, 10.5, phase);
      strokeAt(ctx, frame, 1.6, () => ellipse(ctx, 22 - yaw * 3, 49.5, 12.3, 12.3));
      wheelSide(ctx, 22 + yaw * 10.5, 57.4, 3.2, phase);
      frameLine(ctx, frame, 2, [[22 - yaw * 3, 49.5], [22 + yaw * 4, 47.5], [22 + yaw * 7.5, 54.5]]);
      fillAt(ctx, '#3c4a63', () => rr(ctx, 22 - yaw * 7.5, 45.5, 11, 3.6, 1.6));
      fillAt(ctx, '#46587a', () => rr(ctx, 22 - yaw * 8.6, 35, 4.2, 12.5, 1.8));
    } else {
      wheelFront(ctx, 7.5, 49.5, 3.6, 10.5);
      wheelFront(ctx, 36.5, 49.5, 3.6, 10.5);
      wheelFront(ctx, 12, 57.5, 2, 3.6);
      wheelFront(ctx, 32, 57.5, 2, 3.6);
      fillAt(ctx, '#3c4a63', () => rr(ctx, 13, 46, 18, 4, 1.8));
      if (view === 'back') fillAt(ctx, '#46587a', () => rr(ctx, 11.5, 34, 21, 14, 3));
      frameLine(ctx, frame, 1.8, [[11, 49], [15, 55], [29, 55], [33, 49]]);
    }
    return;
  }

  if (vehicle === 'skateboard') {
    if (side) {
      fillAt(ctx, frame, () => rr(ctx, 11, 57.6, 22, 3, 1.5));
      fillAt(ctx, '#ff6b6b', () => rr(ctx, 11, 57.6, 22, 1.2, 0.6));
    } else {
      fillAt(ctx, frame, () => ellipse(ctx, 22, 58.8, 11, 2.6));
      fillAt(ctx, '#ff6b6b', () => ellipse(ctx, 22, 58, 9, 1.4));
    }
    return;
  }

  if (vehicle === 'moped') {
    if (side) {
      wheelSide(ctx, rear, 55.5, 5.4, phase);
      wheelSide(ctx, fwd, 55.5, 5.4, phase);
      fillAt(ctx, frame, () => {
        ctx.beginPath();
        ctx.ellipse(22 - yaw * 4, 47, 10, 4.6, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      fillAt(ctx, '#6d4a35', () => rr(ctx, 22 - yaw * 6.5, 42.6, 9, 3, 1.4));
      frameLine(ctx, frame, 3, [[22 + yaw * 4, 53], [22 + yaw * 8, 41]]);
    } else {
      fillAt(ctx, frame, () => rr(ctx, 15.5, 43, 13, 14, 4));
      fillAt(ctx, '#fff3c4', () => ellipse(ctx, 22, 47.5, 2.6, 2.6));
      wheelFront(ctx, 11, 56, 2.4, 5);
      wheelFront(ctx, 33, 56, 2.4, 5);
      fillAt(ctx, '#6d4a35', () => rr(ctx, 17.5, 42.4, 9, 2.6, 1.2));
    }
    return;
  }

  if (vehicle === 'parkcart') {
    if (side) {
      wheelSide(ctx, rear, 55.5, 5, phase);
      wheelSide(ctx, fwd, 55.5, 5, phase);
      fillAt(ctx, frame, () => rr(ctx, 11, 47.5, 22, 8, 3));
      fillAt(ctx, '#fff6e6', () => rr(ctx, 11, 47.5, 22, 2.2, 1.1));
      fillAt(ctx, '#8a5a3c', () => rr(ctx, 22 - yaw * 8.5, 34.5, 4.5, 13, 2));
    } else {
      wheelFront(ctx, 7, 56, 2.6, 4.8);
      wheelFront(ctx, 37, 56, 2.6, 4.8);
      fillAt(ctx, frame, () => rr(ctx, 8, 46, 28, 11, 3.5));
      fillAt(ctx, '#fff6e6', () => rr(ctx, 8, 46, 28, 2.4, 1.2));
      if (view === 'back') fillAt(ctx, '#8a5a3c', () => rr(ctx, 10, 35, 24, 12, 3.5));
    }
  }

  if (vehicle === 'longbike') {
    if (side) {
      const rearX = 22 - yaw * 13;
      const frontX = 22 + yaw * 14;
      wheelSide(ctx, rearX, 54.5, 6.4, phase);
      wheelSide(ctx, frontX, 54.5, 6.4, phase);
      // One long step-through frame instead of a single diamond.
      frameLine(ctx, frame, 2.8, [[rearX, 54.5], [22 - yaw * 7, 49], [22 + yaw * 5, 47.5], [frontX, 54.5]]);
      frameLine(ctx, frame, 2.2, [[22 - yaw * 7, 49], [22 - yaw * 6, 42.5]]);
      // Bench saddle with cushions for the whole crew.
      fillAt(ctx, '#6d4a35', () => rr(ctx, 12, 41.8, 20, 3.4, 1.7));
      for (const sx of [15, 22, 29]) {
        fillAt(ctx, '#8a5a3c', () => ellipse(ctx, sx, 41.8, 3.4, 1.7));
      }
      fillAt(ctx, '#8a5a3c', () => rr(ctx, 22 - yaw * 10 - 1.6, 37.4, 3.2, 5.6, 1.4));
      fillAt(ctx, '#d9cdb4', () => ellipse(ctx, 22 - yaw * 1, 49.8, 3, 3));
    } else {
      wheelFront(ctx, 22, 55.5, 2.6, 6);
      fillAt(ctx, '#6d4a35', () => rr(ctx, 12, 42.4, 20, 3.2, 1.6));
      frameLine(ctx, frame, 2.2, [[22, 50], [22, 46]]);
      frameLine(ctx, frame, 2, [[7, 57.5], [22, 52], [37, 57.5]]);
      fillAt(ctx, frame, () => {
        rr(ctx, 6.5, 50.4, 2.4, 7.2, 1.2);
        rr(ctx, 35.1, 50.4, 2.4, 7.2, 1.2);
      });
    }
    return;
  }

  if (vehicle === 'hoverboard') {
    if (side) {
      fillAt(ctx, 'rgba(124,92,255,0.26)', () => ellipse(ctx, 22, 60.8, 14, 3.2));
      fillAt(ctx, frame, () => rr(ctx, 9.5, 57.4, 25, 3.6, 1.8));
      fillAt(ctx, '#fff3c4', () => rr(ctx, 12, 57.8, 20, 1.2, 0.6));
      fillAt(ctx, 'rgba(124,92,255,0.8)', () => ellipse(ctx, 22, 60.6, 8, 1.6));
    } else {
      fillAt(ctx, 'rgba(124,92,255,0.3)', () => ellipse(ctx, 22, 60.6, 12, 3));
      fillAt(ctx, frame, () => ellipse(ctx, 22, 58.6, 11, 2.6));
      fillAt(ctx, '#fff3c4', () => ellipse(ctx, 22, 58.2, 9, 1.2));
    }
    return;
  }

  if (vehicle === 'unicycle') {
    if (side) {
      wheelSide(ctx, 22, 54.6, 9.2, phase);
      frameLine(ctx, frame, 2.2, [[22, 45.2], [22, 48.6]]);
      fillAt(ctx, '#6d4a35', () => rr(ctx, 18.2, 43.2, 7.6, 2.6, 1.3));
      fillAt(ctx, '#d9cdb4', () => ellipse(ctx, 22, 54.6, 2, 2));
      frameLine(ctx, '#3c3346', 2, [[22, 54.6], [22 + Math.cos(phase) * 3.4, 54.6 + Math.sin(phase) * 1.6]]);
    } else {
      wheelFront(ctx, 22, 54.6, 2.6, 9.2);
      fillAt(ctx, frame, () => {
        rr(ctx, 17.6, 45.4, 2.2, 7, 1.1);
        rr(ctx, 24.2, 45.4, 2.2, 7, 1.1);
      });
      fillAt(ctx, '#6d4a35', () => rr(ctx, 18.2, 43.2, 7.6, 2.6, 1.3));
      fillAt(ctx, '#d9cdb4', () => ellipse(ctx, 22, 54.6, 2, 2));
    }
    return;
  }

  if (vehicle === 'boat') {
    if (side) {
      const bow = 22 + yaw * 18;
      const stern = 22 - yaw * 16;
      fillAt(ctx, frame, () => {
        ctx.moveTo(stern, 50);
        ctx.quadraticCurveTo(22 - yaw * 12, 62, 22, 61);
        ctx.quadraticCurveTo(22 + yaw * 13, 60, bow, 49);
        ctx.quadraticCurveTo(22 + yaw * 6, 45.5, 22 - yaw * 2, 46.5);
        ctx.lineTo(22 - yaw * 9, 47.5);
        ctx.closePath();
      });
      fillAt(ctx, '#fff6e6', () => ellipse(ctx, 22, 51.2, 13, 3.2));
      fillAt(ctx, '#8a5a3c', () => ellipse(ctx, 22, 54.2, 10, 2.6));
      fillAt(ctx, '#3c3346', () => rr(ctx, stern - (yaw > 0 ? 3 : 0), 44, 3.2, 8, 1.4));
      const flagX = 22 - yaw * 12;
      strokeAt(ctx, '#8a6748', 1.4, () => {
        ctx.moveTo(flagX, 47);
        ctx.lineTo(flagX, 37.5);
      });
      fillAt(ctx, '#ff6b6b', () => {
        ctx.moveTo(flagX, 37.5);
        ctx.lineTo(flagX + yaw * 6, 39.4);
        ctx.lineTo(flagX, 41.2);
        ctx.closePath();
        ctx.fill();
      });
    } else {
      fillAt(ctx, frame, () => {
        ctx.moveTo(22, 61);
        ctx.quadraticCurveTo(7, 57, 8, 48);
        ctx.lineTo(36, 48);
        ctx.quadraticCurveTo(37, 57, 22, 61);
        ctx.closePath();
      });
      fillAt(ctx, '#fff6e6', () => rr(ctx, 12.5, 48.6, 19, 2.8, 1.4));
      fillAt(ctx, '#8a5a3c', () => rr(ctx, 15.5, 51.8, 13, 3, 1.4));
      fillAt(ctx, 'rgba(127,191,255,0.55)', () => ellipse(ctx, 22, 55.6, 8, 2.4));
      strokeAt(ctx, '#d9cdb4', 1.4, () => {
        ctx.moveTo(9, 48.4);
        ctx.quadraticCurveTo(22, 44.6, 35, 48.4);
      });
    }
    return;
  }

  if (vehicle === 'helicopter') {
    // Rotor mast and spinning blade blur (the head is painted over the mast).
    strokeAt(ctx, '#3c3346', 2.2, () => {
      ctx.moveTo(22, 26);
      ctx.lineTo(22, 7);
    });
    const blade = Math.cos(phase);
    // A faint full disc under the turning blade sells the spin at a glance,
    // then the mast fairing and hub cap finish the rotor head.
    fillAt(ctx, 'rgba(60,51,70,0.16)', () => ellipse(ctx, 22, 7, 21, 2.1));
    fillAt(ctx, 'rgba(60,51,70,0.85)', () => ellipse(ctx, 22, 7, Math.abs(blade) * 20 + 2, 1.7));
    fillAt(ctx, 'rgba(60,51,70,0.45)', () => ellipse(ctx, 22 + Math.sin(phase) * 12, 7.4, 6.5, 1));
    fillAt(ctx, frame, () => {
      ctx.beginPath();
      ctx.moveTo(18.4, 12.4);
      ctx.lineTo(25.6, 12.4);
      ctx.lineTo(22.8, 6.8);
      ctx.lineTo(21.2, 6.8);
      ctx.closePath();
      ctx.fill();
    });
    fillAt(ctx, 'rgba(255,250,240,0.95)', () => ellipse(ctx, 22, 6.6, 2.4, 2.4));

    if (side) {
      // Tail boom, fin and tail rotor behind the cabin.
      frameLine(ctx, frame, 5, [[22 - yaw * 2, 53], [22 - yaw * 19, 48.5]]);
      fillAt(ctx, frame, () => {
        ctx.moveTo(22 - yaw * 19, 48.5);
        ctx.lineTo(22 - yaw * 19, 43.6);
        ctx.lineTo(22 - yaw * 15.5, 47);
        ctx.closePath();
        ctx.fill();
      });
      strokeAt(ctx, 'rgba(255,250,240,0.85)', 1.1, () => {
        ctx.moveTo(22 - yaw * 19 - Math.cos(phase) * 4, 46.6 - Math.sin(phase) * 4);
        ctx.lineTo(22 - yaw * 19 + Math.cos(phase) * 4, 46.6 + Math.sin(phase) * 4);
      });
      fillAt(ctx, frame, () => ellipse(ctx, 22 - yaw * 1, 55, 13, 7.4));
      fillAt(ctx, '#fff6e6', () => ellipse(ctx, 22 - yaw * 1, 52.4, 9, 3.4));
      fillAt(ctx, 'rgba(127,191,255,0.75)', () => ellipse(ctx, 22 + yaw * 4, 51.4, 5.6, 3.2));
      fillAt(ctx, '#3c3346', () => rr(ctx, 12, 61, 21, 2, 1));
      strokeAt(ctx, '#3c3346', 1.6, () => {
        ctx.moveTo(15, 55);
        ctx.lineTo(15, 61);
        ctx.moveTo(29, 55);
        ctx.lineTo(29, 61);
      });
    } else {
      fillAt(ctx, frame, () => rr(ctx, 10.5, 44.5, 23, 15, 7));
      fillAt(ctx, '#fff6e6', () => rr(ctx, 13, 42, 18, 3.4, 1.7));
      fillAt(ctx, 'rgba(127,191,255,0.8)', () => rr(ctx, 14, 45.5, 16, 6.4, 3.2));
      fillAt(ctx, '#3c3346', () => rr(ctx, 9, 61, 26, 2, 1));
      strokeAt(ctx, '#3c3346', 1.6, () => {
        ctx.moveTo(13, 56);
        ctx.lineTo(13, 61);
        ctx.moveTo(31, 56);
        ctx.lineTo(31, 61);
      });
      fillAt(ctx, 'rgba(255,255,255,0.28)', () => rr(ctx, 12, 45, 20, 2.4, 1.2));
    }
    return;
  }

  if (vehicle === 'hotairballoon') {
    // Striped envelope, then the ropes down to the basket.
    ctx.save();
    ctx.beginPath();
    ellipse(ctx, 22, 14, 15, 13.5);
    ctx.clip();
    fillAt(ctx, '#ff8a5c', () => ctx.fillRect(0, 0, 44, 30));
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = i % 2 ? '#ffd98a' : '#fff6e6';
      ctx.beginPath();
      ctx.moveTo(22, -2);
      ctx.lineTo(22 + (i - 2) * 8 - 3, 30);
      ctx.lineTo(22 + (i - 2) * 8 + 3, 30);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    strokeAt(ctx, 'rgba(52,38,63,0.35)', 1.2, () => ellipse(ctx, 22, 14, 15, 13.5));
    fillAt(ctx, 'rgba(255,255,255,0.4)', () => ellipse(ctx, 16, 8, 4.5, 2.8, -0.5));
    strokeAt(ctx, '#8a6748', 1, () => {
      ctx.moveTo(10, 22);
      ctx.lineTo(14.5, 45);
      ctx.moveTo(34, 22);
      ctx.lineTo(29.5, 45);
      ctx.moveTo(18, 26);
      ctx.lineTo(18.5, 45);
      ctx.moveTo(26, 26);
      ctx.lineTo(25.5, 45);
    });
    // The wicker basket's back rim; its front panel is painted over the legs.
    fillAt(ctx, '#d9a06b', () => rr(ctx, 12.5, 45.6, 19, 3.2, 1.6));
    return;
  }
}

function drawVehicleFront(
  ctx: Ctx,
  vehicle: string,
  view: View,
  yaw: number,
  col: Colors,
  hands = true,
): void {
  const frame = VEHICLE_FRAME[vehicle] ?? '#ff6b6b';
  const side = view === 'side';
  const sleeve = col.outfit;
  const grip: typeof gripHands = hands ? gripHands : () => undefined;

  if (vehicle === 'bicycle' || vehicle === 'tricycle') {
    if (side) {
      frameLine(ctx, '#3c3346', 2, [[22 + yaw * 9, 45], [22 + yaw * 8, 40.5]]);
      frameLine(ctx, '#3c3346', 1.8, [[22 + yaw * 5.5, 40.5], [22 + yaw * 10.5, 40.5]]);
      grip(ctx, col, [[22 + yaw * 8, 41.5]], sleeve);
      if (vehicle === 'tricycle') {
        fillAt(ctx, '#d9a06b', () => rr(ctx, 22 + yaw * 8.5 - 2.5, 43.5, 7, 5, 1.2));
        fillAt(ctx, '#b97f4a', () => rr(ctx, 22 + yaw * 8.5 - 2.5, 43.5, 7, 1.6, 0.8));
      }
    } else {
      // Wide swept bars dipping to the stem, so the bar reads as a bar in
      // front of the rider instead of a belt across the torso.
      frameLine(ctx, '#3c3346', 2, [[11, 45.5], [22, 48.5], [33, 45.5]]);
      grip(ctx, col, [[11.5, 46], [32.5, 46]], sleeve);
      if (vehicle === 'tricycle') {
        fillAt(ctx, '#d9a06b', () => rr(ctx, 16.5, 48, 11, 6, 1.6));
        fillAt(ctx, '#b97f4a', () => rr(ctx, 16.5, 48, 11, 1.8, 0.9));
      }
    }
    return;
  }

  if (vehicle === 'scooter') {
    if (side) {
      frameLine(ctx, '#3c3346', 2, [[22 + yaw * 4.8, 39.8], [22 + yaw * 9, 39.8]]);
      grip(ctx, col, [[22 + yaw * 6.5, 40.8]], sleeve);
    } else {
      frameLine(ctx, '#3c3346', 2, [[12, 45], [22, 48], [32, 45]]);
      grip(ctx, col, [[12.5, 45.5], [31.5, 45.5]], sleeve);
    }
    return;
  }

  if (vehicle === 'wheelchair') {
    if (side) {
      // Hands rest on the big wheels' push rims.
      strokeAt(ctx, frame, 1.8, () => ellipse(ctx, 22 - yaw * 3, 49.5, 12.3, 12.3));
      grip(ctx, col, [[22 - yaw * 3 + Math.cos(-0.7) * 12.3 * yaw, 49.5 + Math.sin(-0.7) * 12.3]], sleeve);
      fillAt(ctx, frame, () => rr(ctx, 22 + yaw * 6.5, 54.4, 5.5, 1.8, 0.9));
    } else {
      fillAt(ctx, frame, () => rr(ctx, 15, 54.6, 14, 2, 1));
      grip(ctx, col, [[7.5, 42], [36.5, 42]], sleeve);
    }
    return;
  }

  if (vehicle === 'skateboard') {
    if (side) {
      fillAt(ctx, '#3c3346', () => {
        ellipse(ctx, 15, 61.4, 1.8, 1.6);
        ellipse(ctx, 29, 61.4, 1.8, 1.6);
      });
    } else {
      fillAt(ctx, '#3c3346', () => {
        ellipse(ctx, 16, 61.2, 1.8, 1.6);
        ellipse(ctx, 28, 61.2, 1.8, 1.6);
      });
    }
    return;
  }

  if (vehicle === 'moped') {
    if (side) {
      frameLine(ctx, frame, 3.4, [[22 + yaw * 7.5, 52], [22 + yaw * 8.5, 41]]);
      fillAt(ctx, '#fff3c4', () => ellipse(ctx, 22 + yaw * 9.5, 44.5, 1.8, 1.8));
      grip(ctx, col, [[22 + yaw * 6, 40.5]], sleeve);
    } else {
      frameLine(ctx, '#3c3346', 1.8, [[12, 47], [22, 49.5], [32, 47]]);
      grip(ctx, col, [[12.5, 47.5], [31.5, 47.5]], sleeve);
      frameLine(ctx, '#3c3346', 1.2, [[13, 47], [10.5, 41]]);
      frameLine(ctx, '#3c3346', 1.2, [[31, 47], [33.5, 41]]);
      fillAt(ctx, '#b8c4d4', () => {
        ellipse(ctx, 10, 40.6, 2, 1.6);
        ellipse(ctx, 34, 40.6, 2, 1.6);
      });
    }
    return;
  }

  if (vehicle === 'parkcart') {
    if (side) {
      strokeAt(ctx, '#3c3346', 1.6, () => ellipse(ctx, 22 + yaw * 6, 44.5, 3.2, 4.2, yaw * -0.5));
      grip(ctx, col, [[22 + yaw * 6, 44.5]], sleeve);
      fillAt(ctx, '#fff6e6', () => ellipse(ctx, 22 + yaw * 10.5, 50.5, 1.8, 1.8));
    } else {
      strokeAt(ctx, '#3c3346', 1.8, () => ellipse(ctx, 22, 47.5, 6, 3.4));
      grip(ctx, col, [[16.5, 47.5], [27.5, 47.5]], sleeve);
      fillAt(ctx, '#fff3c4', () => {
        ellipse(ctx, 12, 50.5, 1.8, 1.8);
        ellipse(ctx, 32, 50.5, 1.8, 1.8);
      });
    }
  }

  if (vehicle === 'longbike') {
    if (side) {
      frameLine(ctx, '#3c3346', 2, [[22 + yaw * 14, 46.5], [22 + yaw * 13, 41.5]]);
      frameLine(ctx, '#3c3346', 1.8, [[22 + yaw * 9.5, 41.5], [22 + yaw * 15.5, 41.5]]);
      grip(ctx, col, [[22 + yaw * 13, 42.2]], sleeve);
      // Front basket with a baguette poking out.
      fillAt(ctx, '#d9a06b', () => rr(ctx, 22 + yaw * 16 - 3, 43.2, 7, 5.5, 1.2));
      fillAt(ctx, '#b97f4a', () => rr(ctx, 22 + yaw * 16 - 3, 43.2, 7, 1.6, 0.8));
      fillAt(ctx, '#f2c77c', () => {
        ctx.beginPath();
        ctx.moveTo(22 + yaw * 16 - 2, 43.4);
        ctx.lineTo(22 + yaw * 16 + 4, 40.2);
        ctx.lineTo(22 + yaw * 16 + 4.6, 41.4);
        ctx.closePath();
        ctx.fill();
      });
    } else {
      frameLine(ctx, '#3c3346', 2, [[8, 45.5], [22, 48.5], [36, 45.5]]);
      grip(ctx, col, [[8.5, 46], [35.5, 46]], sleeve);
      fillAt(ctx, '#d9a06b', () => rr(ctx, 15.5, 48.4, 13, 5.6, 1.6));
      fillAt(ctx, '#b97f4a', () => rr(ctx, 15.5, 48.4, 13, 1.8, 0.9));
    }
    return;
  }

  if (vehicle === 'hoverboard') {
    fillAt(ctx, 'rgba(255,243,196,0.85)', () => {
      ellipse(ctx, 9, 59.8, 1.4, 1.4);
      ellipse(ctx, 35, 59.8, 1.4, 1.4);
    });
    return;
  }

  if (vehicle === 'unicycle') {
    if (side) {
      frameLine(ctx, '#3c3346', 1.8, [[22, 44.8], [22 + yaw * 3.5, 41.8]]);
      grip(ctx, col, [[22 + yaw * 3.5, 42]], sleeve);
    } else {
      frameLine(ctx, '#3c3346', 1.8, [[18, 45.6], [26, 45.6]]);
      grip(ctx, col, [[15.5, 45.6], [28.5, 45.6]], sleeve);
    }
    return;
  }

  if (vehicle === 'boat') {
    if (side) {
      ctx.save();
      ctx.translate(22 + yaw * 11, 43.2);
      ctx.rotate(yaw * -0.25);
      fillAt(ctx, 'rgba(180,230,255,0.72)', () => rr(ctx, -7, -4.5, 14, 9, 3));
      strokeAt(ctx, 'rgba(255,246,230,0.9)', 1.4, () => rr(ctx, -7, -4.5, 14, 9, 3));
      ctx.restore();
      grip(ctx, col, [[22 + yaw * 9, 45.6]], sleeve);
    } else {
      ctx.save();
      ctx.translate(22, 44.6);
      ctx.rotate(-0.08);
      fillAt(ctx, 'rgba(180,230,255,0.72)', () => rr(ctx, -8, -3.5, 16, 7, 3));
      strokeAt(ctx, 'rgba(255,246,230,0.9)', 1.4, () => rr(ctx, -8, -3.5, 16, 7, 3));
      ctx.restore();
      grip(ctx, col, [[14, 47.4], [30, 47.4]], sleeve);
    }
    return;
  }

  if (vehicle === 'helicopter') {
    if (side) {
      strokeAt(ctx, '#3c3346', 1.4, () => ellipse(ctx, 22 + yaw * 7, 48.5, 5, 3.4, -0.25));
      grip(ctx, col, [[22 + yaw * 4.5, 48.5]], sleeve);
    } else {
      strokeAt(ctx, '#3c3346', 1.6, () => ellipse(ctx, 22, 49.5, 6, 2.4));
      grip(ctx, col, [[17, 49.5], [27, 49.5]], sleeve);
    }
    return;
  }

  if (vehicle === 'hotairballoon') {
    // Wicker basket front, woven over the rider's legs; hands on the rim.
    fillAt(ctx, '#b9803f', () => rr(ctx, 12.5, 48, 19, 12, 3));
    fillAt(ctx, '#d9a06b', () => rr(ctx, 12.5, 46.6, 19, 3.4, 1.7));
    strokeAt(ctx, 'rgba(122,82,52,0.55)', 0.9, () => {
      for (let y = 52; y < 59; y += 3) {
        ctx.moveTo(14, y);
        ctx.lineTo(30, y);
      }
      for (let x = 16; x < 30; x += 4) {
        ctx.moveTo(x, 50);
        ctx.lineTo(x, 59);
      }
    });
    grip(ctx, col, [[14.5, 47.6], [29.5, 47.6]], sleeve);
    return;
  }
}

/** The ride on its own, parked beside its rider: back layer plus the front
 *  layer without the rider's hands, so it reads as an empty vehicle. */
export function paintParkedVehicle(ctx: Ctx, vehicle: string, dir: Dir): void {
  const view: View = dir === 'up' ? 'back' : dir === 'left' || dir === 'right' ? 'side' : 'front';
  const yaw = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  drawVehicleBack(ctx, vehicle, view, yaw, 0);
  drawVehicleFront(ctx, vehicle, view, yaw, colorsFor(DEFAULT_LOOK), false);
}

function drawVehicleShoes(ctx: Ctx, style: string, col: Colors, vehicle: string, view: View, yaw: number, walk: number): void {
  const spots = vehicleShoeSpots(vehicle, view, yaw, walk);
  for (const s of spots) {
    if (style === 'boots') {
      fillAt(ctx, col.shoe, () => rr(ctx, s.x - 2.6, s.y - 4.5, 6.2, 6.4, [1.4, 1.4, 1.8, 1.8]));
    } else {
      fillAt(ctx, col.shoe, () => rr(ctx, s.x - 3, s.y - 2.4, 6.6, 3.8, [1.6, 1.6, 1.8, 1.8]));
    }
    fillAt(ctx, col.shoeShade, () => rr(ctx, s.x - 3.2, s.y + 0.8, 7, 1.5, 0.7));
  }
}

function drawBody(ctx: Ctx, style: string, col: Colors, view: View, yaw: number, vehicle = 'none', walk = 0): void {
  const bx = 22 + (view === 'side' ? 0.6 : 0);
  const top = 35;
  const legY = 47.4;
  const seated = SEATED_VEHICLES.includes(vehicle);

  const torso = (fill: string, bottom = 49.6) => {
    fillAt(ctx, fill, () => rr(ctx, bx - 8.6, top, 17.2, bottom - top, [6, 6, 3.4, 3.4]));
  };
  const sleeve = (fill: string, len: number) => {
    fillAt(ctx, fill, () => {
      if (view === 'side') {
        rr(ctx, 23.2 + yaw * 1.6, top + 0.6, 4.4, 5 + len, [2.2, 2.2, 1.6, 1.6]);
        return;
      }
      rr(ctx, 8.4, top + 0.6, 4.4, 5 + len, [2.2, 2.2, 1.6, 1.6]);
      rr(ctx, 31.2, top + 0.6, 4.4, 5 + len, [2.2, 2.2, 1.6, 1.6]);
    });
  };
  const legs = (fill: string, fromY = legY) => {
    if (seated) {
      // Bent legs: thighs drop from the seat, shins angle out to the pedals
      // or footrest. Stroke with round caps so the joint stays soft.
      const spots = vehicleShoeSpots(vehicle, view, yaw, walk);
      strokeAt(ctx, fill, 4.8, () => {
        ctx.beginPath();
        if (view === 'side') {
          ctx.moveTo(bx + yaw * 0.5, fromY + 0.5);
          const s0 = spots[0]!;
          ctx.lineTo(s0.x, s0.y - 1.2);
          ctx.moveTo(bx - yaw * 1.5, fromY + 0.5);
          const s1 = spots[1] ?? s0;
          ctx.lineTo(s1.x, s1.y - 1.2);
        } else {
          ctx.moveTo(bx - 3.4, fromY + 0.5);
          ctx.lineTo(spots[0]!.x + 1, spots[0]!.y - 1.2);
          ctx.moveTo(bx + 3.4, fromY + 0.5);
          const s1 = spots[1] ?? spots[0]!;
          ctx.lineTo(s1.x + 2, s1.y - 1.2);
        }
        ctx.stroke();
      });
      return;
    }
    fillAt(ctx, fill, () => {
      rr(ctx, bx - 6.6, fromY, 5.4, 56.4 - fromY, [1.4, 1.4, 1.2, 1.2]);
      rr(ctx, bx + 1.2, fromY, 5.4, 56.4 - fromY, [1.4, 1.4, 1.2, 1.2]);
    });
  };

  switch (style) {
    case 'hoodie':
      legs(col.outfitShade);
      torso(col.outfit);
      sleeve(col.outfit, 6.4);
      if (view !== 'front') fillAt(ctx, col.outfitShade, () => rr(ctx, bx - 6.6, top - 3.6, 13.2, 5, [2.6, 2.6, 0.6, 0.6]));
      fillAt(ctx, col.outfitLight, () => rr(ctx, bx - 3.4, 40, 6.8, 3.6, 1.4));
      fillAt(ctx, col.outfitShade, () => rr(ctx, bx - 7.4, 46.4, 14.8, 3, 1.2));
      strokeAt(ctx, col.outfitShade, 0.8, () => {
        ctx.beginPath();
        ctx.moveTo(bx - 2.4, 36.6);
        ctx.lineTo(bx - 0.6, 39.4);
        ctx.moveTo(bx + 2.4, 36.6);
        ctx.lineTo(bx + 0.6, 39.4);
        ctx.stroke();
      });
      break;
    case 'overalls':
      legs(col.outfit);
      torso(col.outfit, 49.4);
      sleeve(col.skin, -1.2);
      fillAt(ctx, col.outfit, () => {
        rr(ctx, bx - 8.6, 35.4, 4.8, 15, [2.4, 1, 0.6, 1]);
        rr(ctx, bx + 3.8, 35.4, 4.8, 15, [1, 2.4, 1, 0.6]);
      });
      if (view === 'front') {
        fillAt(ctx, '#ffd76b', () => {
          ellipse(ctx, bx - 5.4, 36.6, 0.9, 0.9);
          ellipse(ctx, bx + 5.4, 36.6, 0.9, 0.9);
        });
        fillAt(ctx, col.outfitShade, () => rr(ctx, bx - 3.6, 41, 7.2, 4.6, 1));
        strokeAt(ctx, col.outfitLight, 0.7, () => {
          ctx.beginPath();
          ctx.moveTo(bx - 3, 41.4);
          ctx.lineTo(bx + 3, 45.2);
          ctx.stroke();
        });
      }
      fillAt(ctx, col.outfitShade, () => rr(ctx, bx - 8.8, 40.6, 17.6, 2.4, 1));
      break;
    case 'jacket':
      legs(col.outfitShade);
      torso('#fff6e6', 49.4);
      fillAt(ctx, col.outfit, () => {
        rr(ctx, bx - 8.8, top, 5.6, 14.6, [4, 0.8, 0.6, 1]);
        rr(ctx, bx + 3.2, top, 5.6, 14.6, [0.8, 4, 1, 0.6]);
      });
      sleeve(col.outfit, 6.6);
      fillAt(ctx, col.outfitShade, () => {
        rr(ctx, bx - 8.8, top, 3.4, 4.6, [2, 1.2, 0.6, 0.6]);
        rr(ctx, bx + 5.4, top, 3.4, 4.6, [1.2, 2, 0.6, 0.6]);
        rr(ctx, bx - 8.8, 43.4, 17.6, 2.2, 0.8);
      });
      fillAt(ctx, '#ffd76b', () => ellipse(ctx, bx, 40.6, 0.8, 0.8));
      break;
    case 'dress':
      legs(col.skin, 48.4);
      fillAt(ctx, col.outfit, () => {
        ctx.beginPath();
        ctx.moveTo(bx - 7.8, top + 0.6);
        ctx.quadraticCurveTo(bx - 9.6, 42, bx - 10.6, 48.8);
        ctx.quadraticCurveTo(bx, 51.6, bx + 10.6, 48.8);
        ctx.quadraticCurveTo(bx + 9.6, 42, bx + 7.8, top + 0.6);
        ctx.closePath();
      });
      sleeve(col.outfit, -3.4);
      fillAt(ctx, col.outfitShade, () => {
        ctx.beginPath();
        ctx.moveTo(bx - 6.4, top + 1.4);
        ctx.lineTo(bx, top + 6.2);
        ctx.lineTo(bx + 6.4, top + 1.4);
        ctx.closePath();
      });
      fillAt(ctx, 'rgba(255,255,255,0.5)', () => rr(ctx, bx - 10, 45.6, 20, 1.8, 0.9));
      break;
    case 'sweater':
      legs(col.outfitShade);
      torso(col.outfit, 50.4);
      sleeve(col.outfit, 7.4);
      fillAt(ctx, col.outfitShade, () => rr(ctx, bx - 8, 46.6, 16, 3.4, 1.4));
      strokeAt(ctx, 'rgba(255,255,255,0.3)', 0.9, () => {
        for (let i = 0; i < 7; i++) {
          ctx.beginPath();
          ctx.moveTo(bx - 6.4 + i * 2, top + 2.4);
          ctx.lineTo(bx - 4.4 + i * 2, 44.6);
          ctx.stroke();
        }
      });
      break;
    case 'vest':
      legs(col.outfitShade);
      torso('#fff6e6', 49.4);
      fillAt(ctx, col.outfit, () => {
        rr(ctx, bx - 8.6, top + 2, 6, 12.4, [1.8, 1, 1, 1.8]);
        rr(ctx, bx + 2.6, top + 2, 6, 12.4, [1, 1.8, 1.8, 1]);
      });
      fillAt(ctx, col.skin, () => {
        if (view === 'side') {
          rr(ctx, 23.2 + yaw * 1.6, top + 2.6, 4.4, 5.6, [2, 2, 1.4, 1.4]);
          return;
        }
        rr(ctx, 8.4, top + 2.6, 4.4, 5.6, [2, 2, 1.4, 1.4]);
        rr(ctx, 31.2, top + 2.6, 4.4, 5.6, [2, 2, 1.4, 1.4]);
      });
      fillAt(ctx, col.outfitShade, () => {
        ellipse(ctx, bx - 3.4, 38.6, 0.7, 0.7);
        ellipse(ctx, bx - 3.4, 41.6, 0.7, 0.7);
        ellipse(ctx, bx + 3.4, 38.6, 0.7, 0.7);
        ellipse(ctx, bx + 3.4, 41.6, 0.7, 0.7);
      });
      break;
    case 'uniform':
      legs(col.outfitShade);
      torso(col.outfit, 49.4);
      sleeve(col.outfit, 1.4);
      fillAt(ctx, '#fff6e6', () => {
        ctx.beginPath();
        ctx.moveTo(bx - 3.6, top + 0.4);
        ctx.lineTo(bx, top + 4.6);
        ctx.lineTo(bx + 3.6, top + 0.4);
        ctx.closePath();
      });
      fillAt(ctx, '#e7b44a', () => {
        rr(ctx, bx + 4.8, 40, 2.6, 2.6, 0.6);
        ellipse(ctx, bx, 38.8, 0.8, 0.8);
        ellipse(ctx, bx, 42.8, 0.8, 0.8);
      });
      break;
    case 'raincoat':
      legs(col.outfitShade);
      torso(col.outfit, 50.6);
      sleeve(col.outfit, 7);
      fillAt(ctx, col.outfitShade, () => {
        rr(ctx, bx - 8.6, top - 2.6, 17.2, 4, [3.8, 3.8, 0, 0]);
        rr(ctx, bx - 8.6, 47.4, 17.2, 2.4, 1);
        ellipse(ctx, bx - 4.2, 42.6, 0.9, 0.9);
        ellipse(ctx, bx + 0.4, 42.6, 0.9, 0.9);
        ellipse(ctx, bx + 5, 42.6, 0.9, 0.9);
      });
      fillAt(ctx, 'rgba(255,255,255,0.4)', () => rr(ctx, bx - 6, top + 4, 1.8, 8, 0.9));
      break;
    default:
      legs(col.skin);
      fillAt(ctx, '#6b7fa8', () => {
        rr(ctx, bx - 6.6, 45, 6.2, 10.4, [1.4, 1.4, 1.2, 1.2]);
        rr(ctx, bx + 0.4, 45, 6.2, 10.4, [1.4, 1.4, 1.2, 1.2]);
      });
      torso(col.outfit, 48.6);
      sleeve(col.outfit, -0.6);
      fillAt(ctx, col.outfitShade, () => {
        ctx.beginPath();
        ctx.ellipse(bx, top + 0.6, 3.4, 1.8, 0, 0, Math.PI);
        ctx.fill();
      });
      if (view === 'front') {
        fillAt(ctx, 'rgba(255,255,255,0.62)', () => {
          ctx.beginPath();
          ctx.moveTo(bx - 2.2, 38.6);
          ctx.lineTo(bx, 41.6);
          ctx.lineTo(bx + 2.2, 38.6);
          ctx.lineTo(bx + 1.1, 37.9);
          ctx.lineTo(bx, 40.1);
          ctx.lineTo(bx - 1.1, 37.9);
          ctx.closePath();
        });
      }
      break;
  }

  if (view !== 'back') {
    fillAt(ctx, 'rgba(255,255,255,0.14)', () => rr(ctx, bx - 6.6, top + 2.6, 2.4, 8, 1.2));
  }
}

function drawFeet(ctx: Ctx, style: string, col: Colors, view: View, flap: number): void {
  const footY = 55.4;
  const leftLift = flap > 0 ? -1.4 : 0;
  const rightLift = flap < 0 ? -1.4 : 0;

  const shoe = (x: number, lift: number) => {
    switch (style) {
      case 'boots':
        fillAt(ctx, col.shoe, () => rr(ctx, x, footY - 6.6 + lift, 6.4, 8.6, [1.6, 1.6, 2, 2]));
        fillAt(ctx, col.shoeShade, () => rr(ctx, x - 0.6, footY + 1.6 + lift, 7.6, 1.8, 0.9));
        fillAt(ctx, 'rgba(255,255,255,0.28)', () => rr(ctx, x + 0.9, footY - 5.4 + lift, 1.2, 4, 0.6));
        break;
      case 'sandals':
        fillAt(ctx, col.skin, () => rr(ctx, x + 0.5, footY - 3.4 + lift, 5.4, 5, [1.4, 1.4, 1.6, 1.6]));
        fillAt(ctx, col.shoeShade, () => rr(ctx, x - 0.2, footY + 0.6 + lift, 6.8, 2.4, 1.1));
        strokeAt(ctx, col.shoe, 1.4, () => {
          ctx.beginPath();
          ctx.moveTo(x + 0.8, footY - 1.8 + lift);
          ctx.lineTo(x + 5.6, footY - 2.8 + lift);
          ctx.stroke();
        });
        break;
      case 'slippers':
        fillAt(ctx, col.shoe, () => rr(ctx, x - 0.6, footY - 1.2 + lift, 7.6, 4.6, [2.8, 2.8, 1.6, 1.6]));
        fillAt(ctx, 'rgba(255,255,255,0.6)', () => ellipse(ctx, x + 3.2, footY - 1.4 + lift, 1.7, 1.1));
        break;
      case 'maryjanes':
        fillAt(ctx, col.shoe, () => rr(ctx, x, footY - 2.6 + lift, 6.4, 5.8, [2.6, 2.6, 1.4, 1.4]));
        fillAt(ctx, col.shoeShade, () => rr(ctx, x, footY + 1.4 + lift, 6.4, 1.4, 0.7));
        fillAt(ctx, '#ffd76b', () => ellipse(ctx, x + 4.4, footY - 1 + lift, 1, 1));
        break;
      case 'hightops':
        fillAt(ctx, col.shoe, () => rr(ctx, x, footY - 5.4 + lift, 6.4, 8.4, [2.2, 2.2, 1.4, 1.4]));
        fillAt(ctx, '#fffaf0', () => rr(ctx, x - 0.6, footY + 1.2 + lift, 7.6, 2.2, [1, 1, 1.8, 1.8]));
        fillAt(ctx, 'rgba(255,255,255,0.5)', () => rr(ctx, x + 0.9, footY - 4 + lift, 1.2, 5, 0.6));
        break;
      default:
        fillAt(ctx, col.shoe, () => rr(ctx, x - 0.4, footY - 1.6 + lift, 7.2, 4.2, [2.6, 2.6, 1.6, 1.6]));
        fillAt(ctx, '#fffaf0', () => rr(ctx, x - 0.4, footY + 1 + lift, 7.2, 1.8, [0.5, 0.5, 1.6, 1.6]));
        fillAt(ctx, col.shoeShade, () => rr(ctx, x + 1.6, footY - 2 + lift, 4, 0.9, 0.4));
        break;
    }
  };

  if (view === 'side') shoe(19.2, 0);
  else {
    shoe(15.6, leftLift);
    shoe(22.4, rightLift);
  }
}

// ---------------------------------------------------------- face + bits ---

function drawFace(ctx: Ctx, col: Colors, view: View, yaw: number, blink: boolean, happy: boolean, walk: number): void {
  if (view === 'back') return;
  const cx = 22;
  const y = 24.5 + Math.sin(walk * Math.PI * 2) * 0.25;
  const side = view === 'side';
  const shift = 0;
  const eyeY = y + 1.4;
  const eyeL = side ? cx + yaw * 2 : cx - 3.6;
  const eyeR = cx + 3.6;

  fillAt(ctx, 'rgba(255, 150, 140, 0.32)', () => {
    ellipse(ctx, eyeL - (side ? 0 : 1.2), eyeY + 3.4, 2.4, 1.5);
    if (!side) ellipse(ctx, eyeR + 1.2, eyeY + 3.4, 2.4, 1.5);
  });

  if (blink || happy) {
    strokeAt(ctx, '#33263d', 1.3, () => {
      ctx.beginPath();
      ctx.arc(eyeL, eyeY + 0.5, 1.6, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      if (!side) {
        ctx.beginPath();
        ctx.arc(eyeR, eyeY + 0.5, 1.6, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
    });
  } else {
    fillAt(ctx, '#33263d', () => {
      ellipse(ctx, eyeL, eyeY, 1.5, 1.8);
      if (!side) ellipse(ctx, eyeR, eyeY, 1.5, 1.8);
    });
    fillAt(ctx, '#ffffff', () => {
      ellipse(ctx, eyeL + 0.5, eyeY - 0.7, 0.55, 0.55);
      if (!side) ellipse(ctx, eyeR + 0.5, eyeY - 0.7, 0.55, 0.55);
    });
  }

  const mouthX = side ? cx + yaw * 3.2 : cx;

  if (happy) {
    fillAt(ctx, '#5a2f4a', () => {
      ctx.beginPath();
      ctx.ellipse(mouthX, eyeY + 4.2, 2.2, 1.8, 0, 0, Math.PI);
      ctx.fill();
    });
    fillAt(ctx, '#ff9aa8', () => ellipse(ctx, mouthX, eyeY + 5, 1.2, 0.7));
  } else {
    strokeAt(ctx, '#7a4a4f', 1.1, () => {
      ctx.beginPath();
      ctx.arc(mouthX, eyeY + 2.2, 1.9, Math.PI * 0.18, Math.PI * 0.82);
      ctx.stroke();
    });
  }
  void shift;
}

function drawAccessory(ctx: Ctx, id: string, col: Colors, view: View, yaw: number, walk: number): void {
  void col;
  const cx = 22;
  const y = 24.5 + Math.sin(walk * Math.PI * 2) * 0.25;
  const side = view === 'side';
  const shift = 0;

  if (id === 'glasses' && view !== 'back') {
    strokeAt(ctx, '#3c3346', 1.1, () => {
      if (side) {
        ctx.arc(cx + yaw * 1.8, y + 1.4, 2.7, 0, Math.PI * 2);
        ctx.moveTo(cx + yaw * 1.8 + yaw * 2.7, y + 1.4);
        ctx.lineTo(cx + yaw * 7.4, y + 1.4);
        ctx.stroke();
        return;
      }
      ctx.arc(cx - 3.6 + shift, y + 1.4, 2.7, 0, Math.PI * 2);
      ctx.moveTo(cx + 6.3, y + 1.4);
      ctx.arc(cx + 3.6 + shift, y + 1.4, 2.7, 0, Math.PI * 2);
      ctx.moveTo(cx - 0.9 + shift, y + 1.4);
      ctx.lineTo(cx + 0.9 + shift, y + 1.4);
      ctx.stroke();
    });
    fillAt(ctx, 'rgba(255,255,255,0.4)', () => ellipse(ctx, cx - 4.4 + shift, y + 0.6, 1.1, 0.7, -0.5));
  }

  if (id === 'shades' && view !== 'back') {
    fillAt(ctx, '#2f2a3a', () => {
      if (side) rr(ctx, cx + yaw * 1.8 - 2.8, y + 0.2, 5.6, 3.2, [1.2, 0.8, 1.6, 1.2]);
      else {
        rr(ctx, cx - 6.6 + shift, y + 0.2, 5.6, 3.2, [1.2, 0.8, 1.6, 1.2]);
        rr(ctx, cx + 1 + shift, y + 0.2, 5.6, 3.2, [0.8, 1.2, 1.2, 1.6]);
      }
    });
    fillAt(ctx, 'rgba(255,255,255,0.5)', () => ellipse(ctx, cx - 4.8 + shift, y + 1, 0.9, 0.4, -0.4));
  }

  if (id === 'scarf') {
    fillAt(ctx, '#f76b8a', () => {
      rr(ctx, cx - 8.8, 32, 17.6, 3.8, [1.8, 1.8, 1, 1]);
      rr(ctx, cx + 4, 34.4, 3.4, 6.6, [0.8, 0.8, 1.2, 1.2]);
    });
    fillAt(ctx, 'rgba(255,255,255,0.45)', () => {
      for (let i = 0; i < 5; i++) rr(ctx, cx - 7.4 + i * 3.2, 32.8, 1.4, 1, 0.4);
    });
  }

  if (id === 'backpack') {
    if (view === 'back') {
      fillAt(ctx, '#7a8fd8', () => rr(ctx, cx - 7, 36.4, 14, 12.4, 3.4));
      fillAt(ctx, '#6376c2', () => rr(ctx, cx - 5.4, 41, 10.8, 4.4, 1.6));
      fillAt(ctx, '#ffd76b', () => ellipse(ctx, cx, 40, 1.1, 1.1));
    } else {
      fillAt(ctx, '#6376c2', () => {
        rr(ctx, cx - 11.4, 36.4, 2.6, 10.4, 1.2);
        rr(ctx, cx + 8.8, 36.4, 2.6, 10.4, 1.2);
      });
    }
  }

  if (id === 'balloon' || id === 'balloonBlue') {
    const sway = Math.sin(walk * Math.PI * 2 + 0.6) * 1.2;
    const color = id === 'balloon' ? '#ff7b8f' : '#7cb8f5';
    strokeAt(ctx, 'rgba(60,45,70,0.45)', 0.8, () => {
      ctx.beginPath();
      ctx.moveTo(31.8, 53);
      ctx.quadraticCurveTo(36, 46, 36.6 + sway, 37.8);
      ctx.stroke();
    });
    fillAt(ctx, color, () => ellipse(ctx, 36.8 + sway, 31.8, 4.4, 5.4));
    fillAt(ctx, 'rgba(255,255,255,0.45)', () => ellipse(ctx, 35.2 + sway, 29.8, 1.4, 2, -0.4));
    fillAt(ctx, id === 'balloon' ? '#e0576f' : '#5e97d6', () => {
      ctx.beginPath();
      ctx.moveTo(36.8 + sway, 37.8);
      ctx.lineTo(35.9 + sway, 40.2);
      ctx.lineTo(37.7 + sway, 40.2);
      ctx.closePath();
    });
  }

  if (id === 'medalpin') {
    // A winner's medal pinned at the chest (golden Flag Dash unlock).
    const mx = side ? cx + yaw * 4.4 : cx + 4.6;
    fillAt(ctx, '#e2607a', () => rr(ctx, mx - 2.6, 33.4, 2.2, 5, 0.8));
    fillAt(ctx, '#7cb8f5', () => rr(ctx, mx + 0.6, 33.4, 2.2, 5, 0.8));
    fillAt(ctx, '#ffc857', () => ellipse(ctx, mx, 41.4, 3.5, 3.5));
    strokeAt(ctx, '#b97e10', 0.9, () => ellipse(ctx, mx, 41.4, 3.5, 3.5));
    fillAt(ctx, '#fff3cf', () => ellipse(ctx, mx, 41.4, 1.3, 1.3));
  }

  if (id === 'plushcow' && view !== 'back') {
    // The plush cow prize, carried against the belly (milking unlock).
    const px = side ? cx + yaw * 2.6 : cx;
    const bobY = Math.sin(walk * Math.PI * 2) * 0.5;
    fillAt(ctx, '#fffaf0', () => ellipse(ctx, px, 45 + bobY, 6.8, 5.6));
    fillAt(ctx, '#8a5a3b', () => ellipse(ctx, px - 3.4, 46.4 + bobY, 1.8, 1.3, 0.5));
    fillAt(ctx, '#8a5a3b', () => ellipse(ctx, px + 3.2, 43.8 + bobY, 1.5, 1.1, -0.4));
    fillAt(ctx, '#fffaf0', () => ellipse(ctx, px, 38.6 + bobY, 4.4, 4.2));
    fillAt(ctx, '#f7c8d0', () => ellipse(ctx, px - 4.2, 36.8 + bobY, 1.7, 1.2, -0.5));
    fillAt(ctx, '#f7c8d0', () => ellipse(ctx, px + 4.2, 36.8 + bobY, 1.7, 1.2, 0.5));
    fillAt(ctx, '#f7c8d0', () => ellipse(ctx, px + (side ? yaw * 2.2 : 0), 40.2 + bobY, 2.5, 1.7));
    fillAt(ctx, '#3c3346', () => {
      if (side) ellipse(ctx, px + yaw * 1.8, 38 + bobY, 0.7, 0.9);
      else {
        ellipse(ctx, px - 1.8, 38 + bobY, 0.7, 0.9);
        ellipse(ctx, px + 1.8, 38 + bobY, 0.7, 0.9);
      }
    });
  }

  if (id === 'kite') {
    // A won kite trailing behind on its string (Star Catch prize).
    const flutter = Math.sin(walk * Math.PI * 4 + 1.2) * 1.6;
    const kx = side ? cx - yaw * 16 : view === 'back' ? cx + 16 : cx - 16;
    const ky = 27 + flutter;
    strokeAt(ctx, 'rgba(60,45,70,0.5)', 0.8, () => {
      ctx.beginPath();
      ctx.moveTo(31.8, 53);
      ctx.quadraticCurveTo((31.8 + kx) / 2, (53 + ky) / 2 + 6, kx, ky + 5);
      ctx.stroke();
    });
    fillAt(ctx, '#ff7b8f', () => {
      ctx.beginPath();
      ctx.moveTo(kx, ky - 6.5);
      ctx.lineTo(kx + 5.2, ky);
      ctx.lineTo(kx, ky + 6.5);
      ctx.lineTo(kx - 5.2, ky);
      ctx.closePath();
    });
    strokeAt(ctx, '#c94f66', 0.8, () => {
      ctx.beginPath();
      ctx.moveTo(kx, ky - 6.5);
      ctx.lineTo(kx, ky + 6.5);
      ctx.moveTo(kx - 5.2, ky);
      ctx.lineTo(kx + 5.2, ky);
      ctx.stroke();
    });
    strokeAt(ctx, 'rgba(60,45,70,0.55)', 0.7, () => {
      ctx.beginPath();
      ctx.moveTo(kx, ky + 6.5);
      ctx.quadraticCurveTo(kx + 2.5, ky + 12, kx - 1, ky + 17);
      ctx.stroke();
    });
    for (let i = 0; i < 3; i += 1) {
      const ty = ky + 9.5 + i * 3.6;
      const tx = kx + 0.8 + (i % 2 === 0 ? 0.9 : -0.4);
      fillAt(ctx, i % 2 === 0 ? '#ffc857' : '#7cb8f5', () => {
        ctx.beginPath();
        ctx.moveTo(tx - 1.6, ty);
        ctx.lineTo(tx + 1.6, ty);
        ctx.lineTo(tx, ty + 1.8);
        ctx.closePath();
      });
    }
  }
}

// --------------------------------------------------------------- painter --

export function paintCharacter(ctx: Ctx, look: Look, dir: Dir, opts: PaintOptions = {}): void {
  const { turn = 0, walk = 0, blink = false, scale = 1, squash = 1, happy = false, clipTop } = opts;
  const col = colorsFor(look);
  const view: View = dir === 'up' ? 'back' : dir === 'left' || dir === 'right' ? 'side' : 'front';
  const yaw = view === 'side' ? (dir === 'right' ? 1 : -1) : turn;
  const step = Math.sin(walk * Math.PI * 2);
  const vehicle = VEHICLE_FRAME[look.vehicle ?? ''] ? (look.vehicle as string) : 'none';
  const seatedRide = SEATED_VEHICLES.includes(vehicle);

  ctx.save();
  if (clipTop !== undefined) {
    ctx.beginPath();
    ctx.rect(-240, -240, 760, clipTop + 240);
    ctx.clip();
  }

  fillAt(ctx, 'rgba(52, 38, 63, 0.16)', () => ellipse(ctx, 22, 60.4, 11.4, 3.1));

  ctx.translate(22, 61);
  ctx.scale(scale, scale * squash);
  ctx.translate(-22, -61);
  ctx.translate(view === 'side' ? step * 0.6 : Math.abs(step) * 0.35, 0);

  if (vehicle !== 'none') drawVehicleBack(ctx, vehicle, view, yaw, walk);
  if (seatedRide) drawVehicleShoes(ctx, look.shoes, col, vehicle, view, yaw, walk);
  else drawFeet(ctx, look.shoes, col, view, view === 'side' || vehicle === 'skateboard' || vehicle === 'hoverboard' ? 0 : step);
  drawBackHair(ctx, look.hairStyle, col, view, yaw);

  // Arms sit behind the torso, so the shoulder is one continuous shape.
  // On a ride the hands stay on the grips/rim instead of swinging.
  const armSwing = vehicle !== 'none' ? 0 : view === 'side' ? step * 1.6 : step * 0.9;
  fillAt(ctx, col.skin, () => {
    if (view === 'side') {
      rr(ctx, 23.4 + yaw * 1.6, 37.2 + armSwing, 4, 11.4, [2, 2, 2, 2]);
    } else {
      rr(ctx, 8.6, 37.2 + armSwing, 4, 11.4, [2, 2, 2, 2]);
      rr(ctx, 31.4, 37.2 - armSwing, 4, 11.4, [2, 2, 2, 2]);
    }
  });

  drawBody(ctx, look.outfit, col, view, yaw, vehicle, walk);
  if (vehicle !== 'none') drawVehicleFront(ctx, vehicle, view, yaw, col);

  // In profile the head leads the body slightly; everything above the neck
  // moves together so hair, face and hat never drift apart.
  ctx.save();
  if (view === 'side') ctx.translate(yaw * 2.2, 0);

  fillAt(ctx, col.skinShade, () => rr(ctx, 19.8, 31, 4.4, 5.2, 1.4));

  if (view !== 'back') {
    fillAt(ctx, col.skin, () => ellipse(ctx, 22, 24.5, 9.2, 9.4));
    if (view === 'side') {
      fillAt(ctx, col.skin, () => ellipse(ctx, 22 + yaw * 9.2, 25.4, 2.3, 2.6));
      fillAt(ctx, col.skinShade, () => ellipse(ctx, 22 + yaw * 9.6, 27.2, 1.6, 1.1));
    }
  }

  drawFace(ctx, col, view, yaw, blink, happy, walk);
  drawAccessory(ctx, look.accessory, col, view, yaw, walk);
  drawFrontHair(ctx, look.hairStyle, col, view, yaw, walk);
  drawHat(ctx, look.hat, col, view, walk);
  ctx.restore();

  ctx.restore();
}

// ---------------------------------------------------------------- cache ---

const spriteCache = new Map<string, HTMLCanvasElement>();

export function lookKey(look: Look): string {
  return [look.skin, look.hairStyle, look.hairColor, look.hat, look.hatColor, look.outfit, look.outfitColor, look.shoes, look.shoeColor, look.accessory, look.vehicle ?? 'none'].join('|');
}

export function characterSprite(look: Look, dir: Dir, scale = 2): HTMLCanvasElement {
  const key = lookKey(look) + '|' + dir + '|' + scale;
  const hit = spriteCache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_W * scale;
  canvas.height = SPRITE_H * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  paintCharacter(ctx, look, dir, {});
  if (spriteCache.size > 600) spriteCache.clear();
  spriteCache.set(key, canvas);
  return canvas;
}

const frameCache = new Map<string, HTMLCanvasElement>();

/**
 * One pose of the walk cycle, rendered at the park's display scale. Frame 0
 * and 2 are contact poses, 1 and 3 pass each other.
 */
export function characterFrame(look: Look, dir: Dir, frame: number, scale = 2, blink = false): HTMLCanvasElement {
  const key = lookKey(look) + '|' + dir + '|' + frame + '|' + scale + (blink ? '|b' : '');
  const hit = frameCache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_W * scale;
  canvas.height = SPRITE_H * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  paintCharacter(ctx, look, dir, {
    walk: (frame % 4) / 4,
    blink,
    turn: dir === 'left' ? -0.08 : dir === 'right' ? 0.08 : 0,
  });
  if (frameCache.size > 900) frameCache.clear();
  frameCache.set(key, canvas);
  return canvas;
}

export function paintThumbnail(canvas: HTMLCanvasElement, look: Look, dir: Dir = 'down'): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const s = Math.min(w / (SPRITE_W + 8), h / (SPRITE_H + 6));
  ctx.save();
  ctx.translate(w / 2, h * 0.97);
  ctx.scale(s, s);
  ctx.translate(-22, -60.5);
  paintCharacter(ctx, look, dir, {});
  ctx.restore();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

export function paintAvatar(canvas: HTMLCanvasElement, look: Look, dir: Dir = 'down'): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#ffe9c2');
  grad.addColorStop(1, '#ffc9c0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  const s = (h / SPRITE_H) * 0.88;
  ctx.save();
  ctx.translate(w / 2, h * 0.88);
  ctx.scale(s, s);
  ctx.translate(-22, -60.5);
  paintCharacter(ctx, look, dir, {});
  ctx.restore();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

export interface PortraitHandle {
  stop(): void;
  repaint(): void;
}

/** Warm helper: soft sparkles drifting through the portrait. */
function paintPortraitMotes(ctx: Ctx, w: number, h: number, t: number, alpha = 0.7): void {
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let i = 0; i < 5; i += 1) {
    const phase = (t * 0.16 + i * 0.21) % 1;
    const x = w * (0.12 + ((i * 0.19 + 0.06) % 0.78));
    const y = h * (0.74 - phase * 0.55);
    const r = w * 0.008 + Math.sin(phase * Math.PI) * w * 0.006;
    ctx.globalAlpha = Math.sin(phase * Math.PI) * alpha;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The open-air park backdrop used on the splash-era portrait card. */
function paintParkScene(ctx: Ctx, w: number, h: number): void {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#ffe8bd');
  grad.addColorStop(0.55, '#ffd3c0');
  grad.addColorStop(1, '#ffc0c6');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft sun rings behind the visitor.
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = '#fff6df';
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.46, w * (0.28 + i * 0.1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Park ground with a lazy checker pattern.
  const groundY = h * 0.78;
  ctx.fillStyle = '#9ad9b4';
  ctx.beginPath();
  ctx.ellipse(w / 2, groundY + h * 0.12, w * 0.85, h * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * The dressing-room backdrop: striped wallpaper, bunting, a warm lamp, a
 * plank floor and a round rug — the room the visitor dresses up in.
 */
function paintRoomScene(ctx: Ctx, w: number, h: number): void {
  const floorY = h * 0.66;

  const wall = ctx.createLinearGradient(0, 0, 0, floorY);
  wall.addColorStop(0, '#f8e5c0');
  wall.addColorStop(1, '#eecf9f');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, w, floorY);

  // Wallpaper stripes.
  const stripe = w / 11;
  for (let i = 0; i < 11; i += 1) {
    if (i % 2) continue;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.fillRect(i * stripe, 0, stripe * 0.5, floorY);
  }

  // Bunting strung across the top of the wall.
  const flagY = h * 0.07;
  ctx.strokeStyle = 'rgba(52, 38, 63, 0.26)';
  ctx.lineWidth = Math.max(1, w * 0.004);
  ctx.beginPath();
  ctx.moveTo(-w * 0.05, flagY);
  ctx.quadraticCurveTo(w / 2, flagY + h * 0.06, w * 1.05, flagY);
  ctx.stroke();

  const flagColors = ['#ff6b6b', '#ffc857', '#5fd3ad', '#80bfff'];
  for (let i = 0; i < 9; i += 1) {
    const p = (i + 0.5) / 9;
    const x = p * w;
    const y = flagY + Math.sin(p * Math.PI) * h * 0.029;
    ctx.fillStyle = flagColors[i % flagColors.length];
    ctx.beginPath();
    ctx.moveTo(x - w * 0.023, y);
    ctx.lineTo(x + w * 0.023, y);
    ctx.lineTo(x, y + h * 0.042);
    ctx.closePath();
    ctx.fill();
  }

  // Warm lamp glow spilling in from the corner.
  const glow = ctx.createRadialGradient(w * 0.88, h * 0.1, 0, w * 0.88, h * 0.1, w * 0.7);
  glow.addColorStop(0, 'rgba(255, 241, 196, 0.9)');
  glow.addColorStop(1, 'rgba(255, 241, 196, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, floorY);

  // Wainscot rail.
  ctx.fillStyle = '#e3bf90';
  ctx.fillRect(0, floorY - h * 0.058, w, h * 0.058);
  ctx.fillStyle = 'rgba(52, 38, 63, 0.12)';
  ctx.fillRect(0, floorY - h * 0.062, w, h * 0.006);

  // Plank floor.
  const floor = ctx.createLinearGradient(0, floorY, 0, h);
  floor.addColorStop(0, '#d9a86f');
  floor.addColorStop(1, '#bf8a51');
  ctx.fillStyle = floor;
  ctx.fillRect(0, floorY, w, h - floorY);

  ctx.strokeStyle = 'rgba(94, 60, 32, 0.16)';
  ctx.lineWidth = Math.max(1, w * 0.0025);
  for (let i = 0; i <= 8; i += 1) {
    const x = (i / 8) * w;
    ctx.beginPath();
    ctx.moveTo(x, floorY);
    ctx.lineTo(x + (x - w / 2) * 0.22, h);
    ctx.stroke();
  }

  // Round rug beneath the visitor.
  ctx.fillStyle = 'rgba(94, 60, 32, 0.12)';
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.912, w * 0.34, h * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#efa99c';
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.9, w * 0.33, h * 0.048, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 250, 244, 0.75)';
  ctx.lineWidth = Math.max(1.5, w * 0.006);
  ctx.beginPath();
  ctx.ellipse(w / 2, h * 0.9, w * 0.26, h * 0.034, 0, 0, Math.PI * 2);
  ctx.stroke();
}

/**
 * Draws the big creator portrait: a bobbing character, blinking and the
 * occasional smile, indoors in the dressing room or out in the park.
 */
export function animatePortrait(
  canvas: HTMLCanvasElement,
  getLook: () => Look,
  options: { scene?: 'park' | 'room' } = {},
): PortraitHandle {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { stop() {}, repaint() {} };
  const room = options.scene === 'room';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0;
  let start = performance.now();
  let stopped = false;
  let lastPaint = 0;

  const draw = (now: number) => {
    // The portrait only bobs and blinks — 30fps is plenty, and full-scene
    // canvas repaints at display rate are a real battery cost on phones.
    if (!reduced && now - lastPaint < 33) {
      raf = requestAnimationFrame(draw);
      return;
    }
    lastPaint = now;
    const t = reduced ? 0 : (now - start) / 1000;
    const look = getLook();
    const w = canvas.width;
    const h = canvas.height;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);

    if (room) paintRoomScene(ctx, w, h);
    else paintParkScene(ctx, w, h);

    const scale = (h / SPRITE_H) * (room ? 0.7 : 0.74);
    const bob = Math.sin(t * 1.6) * 1.1;
    const blink = Math.sin(t * 0.9) > 0.985;
    const happy = Math.sin(t * 0.55) > 0.4;

    paintPortraitMotes(ctx, w, h, t, room ? 0.5 : 0.7);

    ctx.save();
    ctx.translate(w / 2, h * 0.855 + bob * 2);
    ctx.scale(scale, scale);
    ctx.translate(-22, -60.5);
    paintCharacter(ctx, look, 'down', {
      turn: reduced ? 0 : Math.sin(t * 1.1) * 0.1,
      blink,
      happy
    });
    ctx.restore();

    // Ground shadow, drawn under the feet.
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#34263f';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.872, w * 0.16, h * 0.026, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (!stopped) raf = requestAnimationFrame(draw);
  };

  raf = requestAnimationFrame(draw);

  return {
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
    },
    repaint() {
      start = performance.now();
    },
  };
}

export { colorsFor };
