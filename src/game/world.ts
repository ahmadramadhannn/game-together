// The park map: everything is measured in world pixels. The visitor's y
// position doubles as the depth, so props are placed by their footprint.
//
// The original park (x < 2600, y < 2000) keeps its layout untouched; the
// park has since grown east into the East Gardens and south beyond the old
// gates into the South Gardens, and most recently doubled in size to
// 9200x6000 — twice as wide and twice as tall — growing into the Far East
// Gardens (x >= 4600) and the Deep South Gardens (y >= 3000, x < 4600).

import { GAME_BOOTHS } from './games/booths';

export const WORLD = { w: 9200, h: 6000 } as const;

export const PLAZA = { x: 1300, y: 1000, r: 310 } as const;
export const ENTRANCE = { x: 1300, y: 1760, r: 230 } as const;
export const POND = { x: 470, y: 1560, rx: 265, ry: 165 } as const;
/** The East Gardens' pond — ducklings circle it while cats patrol its banks. */
export const EAST_POND = { x: 3520, y: 1060, rx: 255, ry: 160 } as const;
export const SPAWN = { x: 1300, y: 1700 } as const;
/** Milly the cow's pen in the South Gardens east meadow (fenced, gated south). */

export interface PathDef {
  points: [number, number][];
  width: number;
  style?: 'main' | 'lane' | 'stone';
}

export const PATHS: PathDef[] = [
  // Main promenade: fountain plaza south through the gates and on into the
  // South Gardens.
  { points: [[1300, 2985], [1300, 1210]], width: 230, style: 'main' },
  { points: [[1050, 1030], [830, 1040], [650, 1130]], width: 150, style: 'lane' },
  { points: [[1540, 950], [1790, 910], [1960, 1030]], width: 150, style: 'lane' },
  // Snack lane continues east as the East Gardens' high street.
  { points: [[1470, 1470], [2380, 1470], [3400, 1470], [4450, 1470]], width: 170, style: 'stone' },
  { points: [[1590, 1230], [1700, 1370], [1750, 1470]], width: 130, style: 'lane' },
  { points: [[1010, 1420], [780, 1480], [590, 1390], [620, 1378]], width: 130, style: 'lane' },
  // The north lane runs the full width of the enlarged park.
  { points: [[900, 750], [1700, 750], [2800, 750], [4450, 750]], width: 140, style: 'lane' },
  { points: [[2060, 1250], [2060, 1480]], width: 120, style: 'lane' },
  { points: [[2110, 1050], [2260, 1210], [2260, 1470]], width: 130, style: 'lane' },
  { points: [[1300, 1460], [1300, 1560]], width: 150, style: 'lane' },
  // East Gardens: a spine that curves around the east pond's west bank.
  { points: [[3400, 750], [3150, 920], [3120, 1160], [3260, 1360], [3400, 1470], [3400, 1900]], width: 130, style: 'lane' },
  { points: [[2250, 1030], [2700, 1000], [3050, 1020]], width: 130, style: 'lane' },
  { points: [[3400, 1470], [3460, 1310], [3520, 1250]], width: 120, style: 'lane' },
  // South Gardens lanes, joined to the East Gardens by a diagonal ride.
  { points: [[650, 2400], [1300, 2380], [1950, 2400]], width: 130, style: 'lane' },
  { points: [[650, 2720], [1300, 2700], [2100, 2720]], width: 130, style: 'lane' },
  { points: [[650, 2400], [650, 2720]], width: 120, style: 'lane' },
  { points: [[1950, 2400], [2700, 2200], [3400, 1900]], width: 130, style: 'lane' },
  // A spur from the diagonal ride down to Milly's gate and the milk-bar kiosk.
  { points: [[2700, 2200], [2580, 2390], [2555, 2580], [2570, 2700]], width: 100, style: 'lane' },
  // South-east lawn lanes continue the East Gardens' spine southward.
  { points: [[3400, 1900], [3400, 2450], [3400, 2850]], width: 130, style: 'lane' },
  { points: [[3400, 2450], [4250, 2450]], width: 120, style: 'lane' },
  { points: [[3400, 2850], [4300, 2850]], width: 120, style: 'lane' },
];

export interface PropDef {
  kind: string;
  x: number;
  y: number;
  variant?: number;
  label?: string;
  flip?: boolean;
}

const trees: PropDef[] = [
  { kind: 'tree', x: 250, y: 640, variant: 0 },
  { kind: 'tree', x: 400, y: 720, variant: 2 },
  { kind: 'tree', x: 180, y: 860, variant: 1 },
  { kind: 'tree', x: 300, y: 1040, variant: 0 },
  { kind: 'tree', x: 170, y: 1220, variant: 2 },
  { kind: 'tree', x: 300, y: 1350, variant: 1 },
  { kind: 'tree', x: 110, y: 1650, variant: 0 },
  { kind: 'tree', x: 300, y: 1770, variant: 2 },
  { kind: 'tree', x: 800, y: 1860, variant: 1 },
  { kind: 'tree', x: 650, y: 1900, variant: 0 },
  { kind: 'tree', x: 1040, y: 1900, variant: 1 },
  { kind: 'tree', x: 1560, y: 1910, variant: 2 },
  { kind: 'tree', x: 1820, y: 1850, variant: 0 },
  { kind: 'tree', x: 2050, y: 1900, variant: 1 },
  { kind: 'tree', x: 2340, y: 1840, variant: 2 },
  { kind: 'tree', x: 2460, y: 1640, variant: 0 },
  { kind: 'tree', x: 2420, y: 1400, variant: 1 },
  { kind: 'tree', x: 2480, y: 1120, variant: 2 },
  { kind: 'tree', x: 2420, y: 900, variant: 0 },
  { kind: 'tree', x: 2340, y: 700, variant: 1 },
  { kind: 'tree', x: 760, y: 1660, variant: 2 },
  { kind: 'tree', x: 980, y: 1720, variant: 0 },
  { kind: 'tree', x: 2180, y: 800, variant: 1 },
  // East Gardens: the north boundary, the pond banks and the far lawns.
  { kind: 'tree', x: 2750, y: 655, variant: 0 },
  { kind: 'tree', x: 3050, y: 640, variant: 2 },
  { kind: 'tree', x: 3750, y: 650, variant: 1 },
  { kind: 'tree', x: 4100, y: 660, variant: 0 },
  { kind: 'tree', x: 4400, y: 700, variant: 2 },
  { kind: 'tree', x: 4480, y: 900, variant: 1 },
  { kind: 'tree', x: 4500, y: 1200, variant: 0 },
  { kind: 'tree', x: 4460, y: 1650, variant: 2 },
  { kind: 'tree', x: 3880, y: 980, variant: 0 },
  { kind: 'tree', x: 3920, y: 1180, variant: 2 },
  { kind: 'tree', x: 3350, y: 855, variant: 1 },
  { kind: 'tree', x: 3950, y: 1750, variant: 0 },
  { kind: 'tree', x: 4250, y: 1850, variant: 1 },
  { kind: 'tree', x: 3000, y: 1800, variant: 2 },
  { kind: 'tree', x: 2850, y: 1650, variant: 1 },
  { kind: 'tree', x: 2680, y: 1300, variant: 0 },
  { kind: 'tree', x: 2750, y: 880, variant: 2 },
  // South Gardens: the far boundary, the meadow and the south-east lawn.
  { kind: 'tree', x: 300, y: 2880, variant: 0 },
  { kind: 'tree', x: 650, y: 2880, variant: 2 },
  { kind: 'tree', x: 1000, y: 2880, variant: 1 },
  { kind: 'tree', x: 1700, y: 2880, variant: 2 },
  { kind: 'tree', x: 2050, y: 2880, variant: 0 },
  { kind: 'tree', x: 2300, y: 2880, variant: 1 },
  { kind: 'tree', x: 170, y: 2200, variant: 2 },
  { kind: 'tree', x: 180, y: 2550, variant: 0 },
  { kind: 'tree', x: 900, y: 2250, variant: 2 },
  { kind: 'tree', x: 1750, y: 2250, variant: 0 },
  { kind: 'tree', x: 2050, y: 2580, variant: 1 },
  { kind: 'tree', x: 1080, y: 2150, variant: 0 },
  { kind: 'tree', x: 1520, y: 2150, variant: 2 },
  { kind: 'tree', x: 2800, y: 2050, variant: 1 },
  { kind: 'tree', x: 3800, y: 2100, variant: 2 },
  { kind: 'tree', x: 4300, y: 2300, variant: 0 },
  { kind: 'tree', x: 3900, y: 2700, variant: 1 },
  { kind: 'tree', x: 4400, y: 2750, variant: 2 },
  { kind: 'tree', x: 3100, y: 2600, variant: 0 },
  { kind: 'tree', x: 2850, y: 2800, variant: 2 },
];

const lamps: PropDef[] = [
  { kind: 'lamp', x: 1170, y: 1880 },
  { kind: 'lamp', x: 1440, y: 1880 },
  { kind: 'lamp', x: 1160, y: 1560 },
  { kind: 'lamp', x: 1450, y: 1560 },
  { kind: 'lamp', x: 1020, y: 1180 },
  { kind: 'lamp', x: 1740, y: 1240 },
  { kind: 'lamp', x: 1080, y: 860 },
  { kind: 'lamp', x: 1520, y: 860 },
  { kind: 'lamp', x: 780, y: 1180 },
  { kind: 'lamp', x: 1830, y: 1080 },
  { kind: 'lamp', x: 1640, y: 1560 },
  { kind: 'lamp', x: 1940, y: 1560 },
  { kind: 'lamp', x: 2240, y: 1380 },
  { kind: 'lamp', x: 1980, y: 1250 },
  // East Gardens lamps along the spine, the pond bank and the high street.
  { kind: 'lamp', x: 2900, y: 860 },
  { kind: 'lamp', x: 3600, y: 860 },
  { kind: 'lamp', x: 3020, y: 1080 },
  { kind: 'lamp', x: 3180, y: 1330 },
  { kind: 'lamp', x: 2700, y: 1120 },
  { kind: 'lamp', x: 3900, y: 830 },
  { kind: 'lamp', x: 3550, y: 1590 },
  { kind: 'lamp', x: 4100, y: 1590 },
  // South Gardens lamps along the promenade and lanes; south-east lawn too.
  { kind: 'lamp', x: 1160, y: 2300 },
  { kind: 'lamp', x: 1450, y: 2300 },
  { kind: 'lamp', x: 1160, y: 2620 },
  { kind: 'lamp', x: 1450, y: 2620 },
  { kind: 'lamp', x: 800, y: 2320 },
  { kind: 'lamp', x: 2020, y: 2470 },
  { kind: 'lamp', x: 800, y: 2640 },
  { kind: 'lamp', x: 1850, y: 2640 },
  { kind: 'lamp', x: 3320, y: 2200 },
  { kind: 'lamp', x: 3600, y: 2380 },
  { kind: 'lamp', x: 4100, y: 2380 },
  { kind: 'lamp', x: 3650, y: 2780 },
];

const benches: PropDef[] = [
  { kind: 'bench', x: 1080, y: 1240, flip: true },
  { kind: 'bench', x: 1520, y: 1240, flip: false },
  { kind: 'bench', x: 900, y: 800, flip: false },
  { kind: 'bench', x: 1500, y: 800, flip: true },
  { kind: 'bench', x: 760, y: 1390, flip: false },
  { kind: 'bench', x: 1660, y: 1560, flip: false },
  { kind: 'bench', x: 1860, y: 1560, flip: true },
  { kind: 'bench', x: 2230, y: 1560, flip: false },
  // East Gardens: pond-bank seats and high-street benches.
  { kind: 'bench', x: 3300, y: 1305, flip: true },
  { kind: 'bench', x: 3750, y: 1305, flip: false },
  { kind: 'bench', x: 3050, y: 1620, flip: false },
  { kind: 'bench', x: 4200, y: 1620, flip: true },
  { kind: 'bench', x: 3850, y: 880, flip: false },
  // South Gardens: promenade seats, a bandstand bench and lawn benches.
  { kind: 'bench', x: 1080, y: 2480, flip: true },
  { kind: 'bench', x: 1520, y: 2480, flip: false },
  { kind: 'bench', x: 1080, y: 2820, flip: true },
  { kind: 'bench', x: 1520, y: 2820, flip: false },
  { kind: 'bench', x: 2280, y: 2620, flip: true },
  { kind: 'bench', x: 3550, y: 2320, flip: false },
  { kind: 'bench', x: 4150, y: 2320, flip: true },
  { kind: 'bench', x: 3550, y: 2720, flip: false },
];

const stalls: PropDef[] = [
  { kind: 'stall', x: 1660, y: 1390, variant: 0, label: 'Popcorn' },
  { kind: 'stall', x: 1870, y: 1390, variant: 1, label: 'Lemonade' },
  { kind: 'stall', x: 2080, y: 1390, variant: 2, label: 'Ice cream' },
  { kind: 'stall', x: 2290, y: 1390, variant: 3, label: 'Balloons' },
  // East Gardens stalls continue the snack lane (variants cycle the schemes).
  { kind: 'stall', x: 3620, y: 1390, variant: 4, label: 'Candy floss' },
  { kind: 'stall', x: 3930, y: 1390, variant: 5, label: 'Toffee apples' },
];

const flowers: PropDef[] = [
  { kind: 'flowers', x: 980, y: 1110, variant: 0 },
  { kind: 'flowers', x: 1800, y: 1120, variant: 1 },
  { kind: 'flowers', x: 1160, y: 690, variant: 2 },
  { kind: 'flowers', x: 1450, y: 690, variant: 0 },
  { kind: 'flowers', x: 880, y: 1350, variant: 1 },
  { kind: 'flowers', x: 2010, y: 1590, variant: 2 },
  { kind: 'flowers', x: 2360, y: 1580, variant: 0 },
  { kind: 'flowers', x: 320, y: 1480, variant: 1 },
  { kind: 'flowers', x: 2140, y: 1180, variant: 2 },
  // East Gardens flower beds.
  { kind: 'flowers', x: 2950, y: 1180, variant: 0 },
  { kind: 'flowers', x: 2950, y: 660, variant: 1 },
  { kind: 'flowers', x: 4000, y: 1350, variant: 2 },
  { kind: 'flowers', x: 3750, y: 880, variant: 0 },
  { kind: 'flowers', x: 2900, y: 1600, variant: 1 },
  { kind: 'flowers', x: 4300, y: 1700, variant: 2 },
  // South Gardens meadow beds between the lanes, and south-east beds.
  { kind: 'flowers', x: 950, y: 2500, variant: 0 },
  { kind: 'flowers', x: 1650, y: 2500, variant: 1 },
  { kind: 'flowers', x: 950, y: 2150, variant: 2 },
  { kind: 'flowers', x: 1650, y: 2150, variant: 0 },
  { kind: 'flowers', x: 2050, y: 2820, variant: 1 },
  { kind: 'flowers', x: 3000, y: 2300, variant: 2 },
  { kind: 'flowers', x: 3800, y: 2600, variant: 0 },
  { kind: 'flowers', x: 4200, y: 2750, variant: 1 },
];

const topiary: PropDef[] = [
  { kind: 'topiary', x: 1150, y: 1750, variant: 0 },
  { kind: 'topiary', x: 1450, y: 1750, variant: 0 },
  { kind: 'topiary', x: 1100, y: 1470, variant: 1 },
  { kind: 'topiary', x: 1500, y: 1470, variant: 1 },
  // East Gardens: topiary pairs flanking the spine's two ends.
  { kind: 'topiary', x: 3260, y: 820, variant: 0 },
  { kind: 'topiary', x: 3540, y: 820, variant: 0 },
  { kind: 'topiary', x: 3220, y: 1565, variant: 1 },
  { kind: 'topiary', x: 3580, y: 1565, variant: 1 },
  // South Gardens: formal topiary pairs along the promenade, and a pair
  // flanking the south-east spine where the lanes cross.
  { kind: 'topiary', x: 1080, y: 2250, variant: 1 },
  { kind: 'topiary', x: 1520, y: 2250, variant: 1 },
  { kind: 'topiary', x: 1080, y: 2580, variant: 0 },
  { kind: 'topiary', x: 1520, y: 2580, variant: 0 },
  { kind: 'topiary', x: 3320, y: 2380, variant: 0 },
  { kind: 'topiary', x: 3480, y: 2380, variant: 0 },
];

const extras: PropDef[] = [
  { kind: 'signpost', x: 1470, y: 1260 },
  { kind: 'signpost', x: 1130, y: 1260 },
  { kind: 'bin', x: 1180, y: 1300 },
  { kind: 'bin', x: 1420, y: 1300 },
  { kind: 'bin', x: 1600, y: 1580 },
  { kind: 'bin', x: 1000, y: 1560 },
  { kind: 'ballooncart', x: 1520, y: 1660 },
  { kind: 'picnic', x: 880, y: 1330 },
  { kind: 'picnic', x: 2160, y: 1710 },
  { kind: 'picnic', x: 960, y: 1660 },
  // East Gardens: signpost at the spine junction, bins and picnic lawns.
  { kind: 'signpost', x: 3500, y: 1560 },
  { kind: 'bin', x: 3380, y: 1535 },
  { kind: 'bin', x: 4100, y: 1520 },
  { kind: 'picnic', x: 3050, y: 1750 },
  { kind: 'picnic', x: 4000, y: 1700 },
  // South Gardens: a bandstand in the east meadow, the south gate arch,
  // a signpost by the promenade junction, bins and picnic lawns.
  { kind: 'bandstand', x: 2150, y: 2560 },
  { kind: 'arch', x: 1300, y: 2940 },
  { kind: 'signpost', x: 1470, y: 2500 },
  { kind: 'bin', x: 1150, y: 2450 },
  { kind: 'bin', x: 4200, y: 2380 },
  { kind: 'picnic', x: 900, y: 2580 },
  { kind: 'picnic', x: 1900, y: 2820 },
  { kind: 'picnic', x: 3950, y: 2650 },
];

export const PROPS: PropDef[] = [
  ...trees,
  ...lamps,
  ...benches,
  ...stalls,
  ...flowers,
  ...topiary,
  ...extras,
];

export interface WalkRect { kind: 'rect'; x: number; y: number; w: number; h: number }
export interface WalkCircle { kind: 'circle'; x: number; y: number; r: number }
export interface WalkEllipse { kind: 'ellipse'; x: number; y: number; rx: number; ry: number }
export type Collider = WalkRect | WalkCircle | WalkEllipse;

export const COLLIDERS: Collider[] = [
  { kind: 'circle', x: 1300, y: 1000, r: 168 },
  { kind: 'circle', x: 1960, y: 940, r: 205 },
  { kind: 'rect', x: 620, y: 1010, w: 250, h: 120 },
  { kind: 'rect', x: 520, y: 880, w: 200, h: 80 },
  { kind: 'circle', x: 2060, y: 1290, r: 118 },
  { kind: 'ellipse', x: POND.x, y: POND.y, rx: POND.rx + 10, ry: POND.ry + 8 },
  { kind: 'ellipse', x: EAST_POND.x, y: EAST_POND.y, rx: EAST_POND.rx + 10, ry: EAST_POND.ry + 8 },
  // The fishing jetty ends over the water, so its rail keeps you on the bank.
  { kind: 'rect', x: POND.x - 62, y: POND.y + POND.ry + 6, w: 136, h: 10 },
  { kind: 'rect', x: 1118, y: 1905, w: 66, h: 90 },
  { kind: 'rect', x: 1482, y: 1905, w: 66, h: 90 },
  { kind: 'rect', x: 1520, y: 1648, w: 78, h: 44 },
  { kind: 'rect', x: 880, y: 1318, w: 104, h: 46 },
  { kind: 'rect', x: 2160, y: 1698, w: 104, h: 46 },
  { kind: 'rect', x: 960, y: 1648, w: 104, h: 46 },
  { kind: 'rect', x: 3050, y: 1738, w: 104, h: 46 },
  { kind: 'rect', x: 4000, y: 1688, w: 104, h: 46 },
  { kind: 'rect', x: 900, y: 2568, w: 104, h: 46 },
  { kind: 'rect', x: 1900, y: 2808, w: 104, h: 46 },
  { kind: 'rect', x: 3950, y: 2638, w: 104, h: 46 },
  // South bandstand stage and the south gate's posts.
  { kind: 'rect', x: 2150, y: 2530, w: 300, h: 110 },
  // Milly's pen fence (gate gap in the south side) and Milly herself.
  { kind: 'rect', x: 1130, y: 2920, w: 60, h: 50 },
  { kind: 'rect', x: 1470, y: 2920, w: 60, h: 50 },
  // Solid fairground counters. The patch in front of each booth stays clear.
  ...Object.values(GAME_BOOTHS).map((b) => ({ kind: 'rect', x: b.x, y: b.y - 70, w: 216, h: 100 }) as WalkRect),
  ...extras.filter((p) => p.kind === 'bin' || p.kind === 'signpost').map((p) => ({ kind: 'circle', x: p.x, y: p.y, r: 14 }) as WalkCircle),
  ...stalls.map((s) => ({ kind: 'rect', x: s.x, y: s.y - 20, w: 190, h: 100 }) as WalkRect),
  ...benches.map((b) => ({ kind: 'rect', x: b.x, y: b.y - 8, w: 86, h: 34 }) as WalkRect),
  ...trees.map((t) => ({ kind: 'circle', x: t.x, y: t.y - 4, r: 20 }) as WalkCircle),
];

export const WALK_BOUNDS = { minX: 90, maxX: WORLD.w - 90, minY: 585, maxY: WORLD.h - 70 };

function hitsCollider(x: number, y: number, radius: number): boolean {
  for (const c of COLLIDERS) {
    if (c.kind === 'rect') {
      const nx = Math.max(c.x - c.w / 2, Math.min(x, c.x + c.w / 2));
      const ny = Math.max(c.y - c.h / 2, Math.min(y, c.y + c.h / 2));
      const dx = x - nx;
      const dy = y - ny;
      if (dx * dx + dy * dy < radius * radius) return true;
    } else if (c.kind === 'circle') {
      const dx = x - c.x;
      const dy = y - c.y;
      const rr = c.r + radius;
      if (dx * dx + dy * dy < rr * rr) return true;
    } else {
      const nx = (x - c.x) / (c.rx + radius);
      const ny = (y - c.y) / (c.ry + radius);
      if (nx * nx + ny * ny < 1) return true;
    }
  }
  return false;
}

export function isWalkable(x: number, y: number, radius = 14): boolean {
  if (x < WALK_BOUNDS.minX || x > WALK_BOUNDS.maxX) return false;
  if (y < WALK_BOUNDS.minY || y > WALK_BOUNDS.maxY) return false;
  return !hitsCollider(x, y, radius);
}

/**
 * Tries the intended step one axis at a time so visitors slide along
 * fences, stalls and the fountain instead of sticking to them.
 */
export function moveWithCollision(
  x: number,
  y: number,
  dx: number,
  dy: number,
  radius = 14,
): { x: number; y: number } {
  let nx = x;
  let ny = y;
  if (dx !== 0 && isWalkable(x + dx, y, radius)) nx = x + dx;
  if (dy !== 0 && isWalkable(nx, y + dy, radius)) ny = y + dy;
  return { x: nx, y: ny };
}

export const NPC_WAYPOINTS: [number, number][] = [
  [1300, 1620], [1300, 1350], [1180, 1160], [1050, 960], [900, 820],
  [760, 1120], [660, 1200], [860, 1350], [760, 1450], [560, 1320],
  [1000, 1470], [1300, 1520], [1540, 1520], [1780, 1560], [2000, 1500],
  [2200, 1440], [2220, 1300], [1960, 1150], [1740, 1000], [1700, 780],
  [1300, 780], [1500, 900], [1640, 1540],
  // East Gardens wander-loop: spine, pond bank, high street and far lawns.
  [3400, 850], [3150, 1050], [3300, 1350], [3600, 1520],
  [4000, 1600], [4300, 1200], [4050, 900], [2900, 1000],
  [2950, 1860], [4200, 1750], [2700, 1250],
  // South Gardens and south-east lawn loop.
  [1300, 2300], [1300, 2650], [900, 2500], [1750, 2560],
  [2150, 2680], [700, 2550], [3400, 2200], [3800, 2450],
  [4200, 2600], [3600, 2850], [3000, 2100],
];

export type Zone = 'plaza' | 'ferris' | 'carousel' | 'snacks' | 'pond' | 'bandstand' | 'gardens' | 'entrance' | 'east' | 'south';

export function zoneAt(x: number, y: number): Zone {
  if (Math.hypot(x - POND.x, y - POND.y) < 420) return 'pond';
  // The grown park: everything past the old east edge or the old south edge.
  if (x > 2550) return 'east';
  if (y > 2050) return 'south';
  if (y > 1380 && x > 1420) return 'snacks';
  if (y > 1600) return 'entrance';
  if (Math.hypot(x - PLAZA.x, y - PLAZA.y) < 380) return 'plaza';
  if (x < 880 && y < 1250) return 'ferris';
  if (x > 1700 && y < 1120) return 'carousel';
  if (Math.hypot(x - 2060, y - 1300) < 240) return 'bandstand';
  return 'gardens';
}

export const ZONE_NAMES: Record<Zone, string> = {
  plaza: 'Fountain Plaza',
  ferris: 'Sky Wheel Green',
  carousel: 'Carousel Court',
  snacks: 'Snack Lane',
  pond: 'Duck Pond',
  bandstand: 'Bandstand',
  gardens: 'Flower Gardens',
  entrance: 'The Gates',
  east: 'East Gardens',
  south: 'South Gardens',
};
