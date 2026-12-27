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
/** The Far East Gardens' lake, ringed by shore lanes in the south-east. */
export const LAKE = { x: 7600, y: 3800, rx: 340, ry: 210 } as const;
export const SPAWN = { x: 1300, y: 1700 } as const;
/** The vintage carnival photo booth by the east rim of Fountain Plaza. */
export const PHOTO_BOOTH = { id: 'photo-booth', x: 1610, y: 1110 } as const;
/** Food trucks parked on the lawns — East Gardens, the Far East lake shore
 *  and the Deep South crossing. Their serving side faces the path. */
export const FOOD_TRUCKS = [
  { id: 'truck-east', x: 4300, y: 1750 },
  { id: 'truck-lake', x: 6750, y: 3680 },
  { id: 'truck-south', x: 2150, y: 4920 },
] as const;
/** Milly the cow's pen in the South Gardens east meadow (fenced, gated south). */

export interface PathDef {
  points: [number, number][];
  width: number;
  style?: 'main' | 'lane' | 'stone';
}

export const PATHS: PathDef[] = [
  // Main promenade: fountain plaza south through the gates, the South
  // Gardens and on through the south arch into the Deep South Gardens.
  { points: [[1300, 5985], [1300, 1210]], width: 230, style: 'main' },
  { points: [[1050, 1030], [830, 1040], [650, 1130]], width: 150, style: 'lane' },
  { points: [[1540, 950], [1790, 910], [1960, 1030]], width: 150, style: 'lane' },
  // Snack lane continues east as the East Gardens' high street, all the
  // way into the Far East Gardens.
  { points: [[1470, 1470], [2380, 1470], [3400, 1470], [4450, 1470], [6050, 1470], [7600, 1470], [9050, 1470]], width: 170, style: 'stone' },
  { points: [[1590, 1230], [1700, 1370], [1750, 1470]], width: 130, style: 'lane' },
  { points: [[1010, 1420], [780, 1480], [590, 1390], [620, 1378]], width: 130, style: 'lane' },
  // The north lane runs the full width of the doubled park.
  { points: [[900, 750], [1700, 750], [2800, 750], [4450, 750], [6050, 750], [7600, 750], [9050, 750]], width: 140, style: 'lane' },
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
  { points: [[650, 2400], [650, 2720], [650, 3800], [650, 4700], [650, 5600]], width: 120, style: 'lane' },
  { points: [[1950, 2400], [2700, 2200], [3400, 1900]], width: 130, style: 'lane' },
  // A spur from the diagonal ride down to Milly's gate and the milk-bar kiosk.
  { points: [[2700, 2200], [2580, 2390], [2555, 2580], [2570, 2700]], width: 100, style: 'lane' },
  // South-east lawn lanes continue the East Gardens' spine southward.
  { points: [[3400, 1900], [3400, 2450], [3400, 2850], [3400, 3800], [3400, 4700], [3400, 5600]], width: 130, style: 'lane' },
  { points: [[3400, 2450], [4250, 2450]], width: 120, style: 'lane' },
  { points: [[3400, 2850], [4300, 2850]], width: 120, style: 'lane' },
  // Far East Gardens: a west spine and an east spine joined by the high
  // street, the north lane and three cross lanes, with a loop of shore
  // lanes around the lake.
  { points: [[6050, 750], [5900, 1100], [6050, 1470], [5900, 1900], [6050, 2450], [6200, 3400], [6050, 4700], [6200, 5850]], width: 130, style: 'lane' },
  { points: [[9050, 750], [8900, 1470], [9050, 2450], [8900, 3400], [9050, 4700], [8900, 5850]], width: 130, style: 'lane' },
  { points: [[6050, 2450], [7600, 2400], [9050, 2450]], width: 130, style: 'lane' },
  { points: [[6200, 3400], [6900, 3450], [7600, 3400], [8300, 3450], [8900, 3400]], width: 120, style: 'lane' },
  { points: [[6200, 4200], [6900, 4150], [7600, 4200], [8300, 4150], [8900, 4200]], width: 120, style: 'lane' },
  { points: [[6200, 3400], [6150, 3800], [6200, 4200]], width: 110, style: 'lane' },
  { points: [[8900, 3400], [8950, 3800], [8900, 4200]], width: 110, style: 'lane' },
  { points: [[6050, 4700], [7600, 4750], [9050, 4700]], width: 130, style: 'lane' },
  { points: [[7600, 2450], [7600, 3000], [7600, 3400]], width: 120, style: 'lane' },
  { points: [[7600, 4200], [7600, 4700]], width: 120, style: 'lane' },
  // Diagonal from the old south-east lawn down to the lake's west shore.
  { points: [[3400, 2850], [4700, 3100], [6050, 3400]], width: 130, style: 'lane' },
  // Deep South Gardens lanes: three cross lanes under the old south edge,
  // joined by the promenade, the west lane, a mid lane and the x=3400 spine.
  { points: [[650, 3800], [1300, 3800], [2400, 3800], [3400, 3800]], width: 130, style: 'lane' },
  { points: [[650, 4700], [1300, 4700], [2400, 4750], [3400, 4700]], width: 130, style: 'lane' },
  { points: [[650, 5600], [1300, 5600], [2400, 5600], [3400, 5600]], width: 120, style: 'lane' },
  { points: [[2400, 3800], [2400, 4700], [2400, 5600]], width: 120, style: 'lane' },
  // The Deep South's east edge reaches the Far East lake's west shore.
  { points: [[3400, 3800], [4700, 3700], [6170, 3620]], width: 120, style: 'lane' },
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
  { kind: 'tree', x: 1500, y: 1820, variant: 0 },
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
  // Far East Gardens: the north boundary and the far corners.
  { kind: 'tree', x: 4750, y: 650, variant: 1 },
  { kind: 'tree', x: 5150, y: 645, variant: 0 },
  { kind: 'tree', x: 5550, y: 650, variant: 2 },
  { kind: 'tree', x: 6400, y: 650, variant: 0 },
  { kind: 'tree', x: 6800, y: 645, variant: 1 },
  { kind: 'tree', x: 7200, y: 650, variant: 2 },
  { kind: 'tree', x: 8000, y: 650, variant: 0 },
  { kind: 'tree', x: 8400, y: 645, variant: 1 },
  { kind: 'tree', x: 8800, y: 650, variant: 2 },
  { kind: 'tree', x: 8850, y: 1150, variant: 0 },
  { kind: 'tree', x: 8850, y: 2050, variant: 1 },
  { kind: 'tree', x: 8850, y: 2950, variant: 2 },
  { kind: 'tree', x: 4900, y: 2050, variant: 0 },
  { kind: 'tree', x: 4900, y: 2850, variant: 1 },
  { kind: 'tree', x: 6600, y: 5850, variant: 2 },
  { kind: 'tree', x: 7300, y: 5850, variant: 0 },
  { kind: 'tree', x: 8100, y: 5850, variant: 1 },
  { kind: 'tree', x: 8800, y: 5850, variant: 2 },
  // Deep South Gardens: the south boundary and promenade pairs.
  { kind: 'tree', x: 300, y: 5850, variant: 0 },
  { kind: 'tree', x: 1050, y: 5850, variant: 1 },
  { kind: 'tree', x: 1550, y: 5850, variant: 2 },
  { kind: 'tree', x: 2000, y: 5850, variant: 0 },
  { kind: 'tree', x: 2700, y: 5850, variant: 1 },
  { kind: 'tree', x: 3200, y: 5850, variant: 2 },
  { kind: 'tree', x: 3900, y: 5850, variant: 0 },
  { kind: 'tree', x: 4300, y: 5850, variant: 1 },
  { kind: 'tree', x: 1050, y: 3400, variant: 2 },
  { kind: 'tree', x: 1550, y: 3400, variant: 0 },
  { kind: 'tree', x: 1050, y: 4300, variant: 1 },
  { kind: 'tree', x: 1550, y: 4300, variant: 2 },
  { kind: 'tree', x: 1050, y: 5200, variant: 0 },
  { kind: 'tree', x: 1550, y: 5200, variant: 1 },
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
  // Far East Gardens lamps: high street, north lane, cross lane, lake banks.
  { kind: 'lamp', x: 4800, y: 1620 },
  { kind: 'lamp', x: 5400, y: 1620 },
  { kind: 'lamp', x: 6600, y: 1620 },
  { kind: 'lamp', x: 7200, y: 1620 },
  { kind: 'lamp', x: 7800, y: 1620 },
  { kind: 'lamp', x: 8400, y: 1620 },
  { kind: 'lamp', x: 4700, y: 900 },
  { kind: 'lamp', x: 6800, y: 860 },
  { kind: 'lamp', x: 8400, y: 860 },
  { kind: 'lamp', x: 6600, y: 2320 },
  { kind: 'lamp', x: 8200, y: 2320 },
  { kind: 'lamp', x: 7300, y: 3520 },
  { kind: 'lamp', x: 7900, y: 3520 },
  { kind: 'lamp', x: 7300, y: 4020 },
  { kind: 'lamp', x: 7900, y: 4020 },
  { kind: 'lamp', x: 6800, y: 4580 },
  { kind: 'lamp', x: 8400, y: 4580 },
  // Deep South Gardens lamps: promenade pairs and the cross lanes.
  { kind: 'lamp', x: 1160, y: 3400 },
  { kind: 'lamp', x: 1440, y: 3400 },
  { kind: 'lamp', x: 1160, y: 4300 },
  { kind: 'lamp', x: 1440, y: 4300 },
  { kind: 'lamp', x: 1160, y: 5200 },
  { kind: 'lamp', x: 1440, y: 5200 },
  { kind: 'lamp', x: 900, y: 3920 },
  { kind: 'lamp', x: 2000, y: 3920 },
  { kind: 'lamp', x: 2900, y: 3920 },
  { kind: 'lamp', x: 900, y: 4820 },
  { kind: 'lamp', x: 2000, y: 4820 },
  { kind: 'lamp', x: 2900, y: 4820 },
  { kind: 'lamp', x: 900, y: 5480 },
  { kind: 'lamp', x: 2000, y: 5480 },
  { kind: 'lamp', x: 2900, y: 5480 },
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
  // Far East Gardens benches: cross lane, high street and the lake banks.
  { kind: 'bench', x: 6250, y: 2320, flip: false },
  { kind: 'bench', x: 7450, y: 2320, flip: true },
  { kind: 'bench', x: 7900, y: 2320, flip: false },
  { kind: 'bench', x: 8800, y: 2320, flip: true },
  { kind: 'bench', x: 7000, y: 1620, flip: true },
  { kind: 'bench', x: 8300, y: 1620, flip: false },
  { kind: 'bench', x: 7100, y: 3550, flip: false },
  { kind: 'bench', x: 8200, y: 3550, flip: true },
  { kind: 'bench', x: 7100, y: 4050, flip: true },
  { kind: 'bench', x: 8200, y: 4050, flip: false },
  // Deep South Gardens benches: promenade seats and lane corners.
  { kind: 'bench', x: 1080, y: 4100, flip: true },
  { kind: 'bench', x: 1520, y: 4100, flip: false },
  { kind: 'bench', x: 1080, y: 5000, flip: true },
  { kind: 'bench', x: 1520, y: 5000, flip: false },
  { kind: 'bench', x: 900, y: 3920, flip: false },
  { kind: 'bench', x: 2150, y: 4820, flip: true },
  { kind: 'bench', x: 2900, y: 3920, flip: false },
];

const stalls: PropDef[] = [
  { kind: 'stall', x: 1660, y: 1390, variant: 0, label: 'Popcorn' },
  { kind: 'stall', x: 1870, y: 1390, variant: 1, label: 'Lemonade' },
  { kind: 'stall', x: 2080, y: 1390, variant: 2, label: 'Ice cream' },
  { kind: 'stall', x: 2290, y: 1390, variant: 3, label: 'Cafe' },
  // East Gardens stalls continue the snack lane (variants cycle the schemes).
  { kind: 'stall', x: 3620, y: 1390, variant: 4, label: 'Candy floss' },
  { kind: 'stall', x: 3930, y: 1390, variant: 5, label: 'Toffee apples' },
  // Far East Gardens stalls keep the high street's snack run going, kept
  // clear of the matchday pitch footprint so nothing overlaps the field.
  { kind: 'stall', x: 4300, y: 1390, variant: 4, label: 'Pretzels' },
  { kind: 'stall', x: 5550, y: 1790, variant: 5, label: 'Restaurant' },
  { kind: 'stall', x: 6400, y: 1390, variant: 6, label: 'Popcorn' },
  { kind: 'stall', x: 7000, y: 1390, variant: 7, label: 'Lemonade' },
  { kind: 'stall', x: 7900, y: 1390, variant: 8, label: 'Ice cream' },
  { kind: 'stall', x: 8500, y: 1390, variant: 9, label: 'Candy floss' },
  // Deep South Gardens stalls along the first cross lane.
  { kind: 'stall', x: 1750, y: 3710, variant: 10, label: 'Popcorn' },
  { kind: 'stall', x: 2900, y: 3710, variant: 11, label: 'Ice cream' },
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
  // Far East Gardens beds, including the lake banks.
  { kind: 'flowers', x: 7250, y: 3540, variant: 0 },
  { kind: 'flowers', x: 7950, y: 3540, variant: 1 },
  { kind: 'flowers', x: 7250, y: 4060, variant: 2 },
  { kind: 'flowers', x: 7950, y: 4060, variant: 0 },
  { kind: 'flowers', x: 6250, y: 1950, variant: 1 },
  { kind: 'flowers', x: 8750, y: 1950, variant: 2 },
  // Deep South Gardens beds between the promenade and the lanes.
  { kind: 'flowers', x: 1000, y: 4450, variant: 1 },
  { kind: 'flowers', x: 1600, y: 4450, variant: 2 },
  { kind: 'flowers', x: 1000, y: 5350, variant: 0 },
  { kind: 'flowers', x: 1600, y: 5350, variant: 1 },
  { kind: 'flowers', x: 2700, y: 5150, variant: 2 },
  { kind: 'flowers', x: 2700, y: 4250, variant: 0 },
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
  // Far East Gardens: topiary pairs flanking the spines and the lake path.
  { kind: 'topiary', x: 5920, y: 1680, variant: 0 },
  { kind: 'topiary', x: 6180, y: 1680, variant: 0 },
  { kind: 'topiary', x: 7470, y: 2620, variant: 1 },
  { kind: 'topiary', x: 7730, y: 2620, variant: 1 },
  { kind: 'topiary', x: 5920, y: 4850, variant: 0 },
  { kind: 'topiary', x: 6180, y: 4850, variant: 0 },
  // Deep South Gardens: formal pairs along the promenade.
  { kind: 'topiary', x: 1080, y: 3550, variant: 1 },
  { kind: 'topiary', x: 1520, y: 3550, variant: 1 },
  { kind: 'topiary', x: 1080, y: 4550, variant: 0 },
  { kind: 'topiary', x: 1520, y: 4550, variant: 0 },
  { kind: 'topiary', x: 1080, y: 5750, variant: 1 },
  { kind: 'topiary', x: 1520, y: 5750, variant: 1 },
];

const extras: PropDef[] = [
  { kind: 'hereboard', x: 1180, y: 1690, label: 'The Gates' },
  { kind: 'hereboard', x: 1580, y: 1340, label: 'Fountain Plaza' },
  { kind: 'hereboard', x: 5760, y: 1430, label: 'Matchday Pitch' },
  { kind: 'signpost', x: 1470, y: 1260 },
  { kind: 'signpost', x: 1130, y: 1260 },
  { kind: 'bin', x: 1180, y: 1300 },
  { kind: 'bin', x: 1420, y: 1300 },
  { kind: 'bin', x: 1600, y: 1580 },
  { kind: 'bin', x: 1000, y: 1560 },
  { kind: 'ballooncart', x: 1520, y: 1660 },
  { kind: 'photobooth', x: PHOTO_BOOTH.x, y: PHOTO_BOOTH.y },
  { kind: 'trampoline', x: 2450, y: 2250 },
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
  // Far East Gardens: a gateway arch on the old east edge, a second
  // bandstand above the cross lane, and picnic lawns by the lake.
  { kind: 'arch', x: 4720, y: 1560 },
  { kind: 'bandstand', x: 7600, y: 2250 },
  { kind: 'signpost', x: 6200, y: 1580 },
  { kind: 'signpost', x: 7750, y: 2520 },
  { kind: 'bin', x: 6180, y: 1580 },
  { kind: 'bin', x: 7520, y: 1580 },
  { kind: 'bin', x: 8800, y: 1580 },
  { kind: 'picnic', x: 7000, y: 3650 },
  { kind: 'picnic', x: 8300, y: 3650 },
  { kind: 'picnic', x: 7000, y: 3950 },
  { kind: 'picnic', x: 8300, y: 3950 },
  // The matchday pitch on the Far East lawn: residents meet here for 1v1
  // and 2v2 kickabouts, and Coach Rafa's kiosk runs the visitor matches.
  { kind: 'footballpitch', x: 5250, y: 1100 },
  // Badminton courts on five lawns — a painted court and a net on the
  // grass, ready for two residents to rally on. (Life spots live in
  // shared/life.ts; keep the court centres in step.)
  { kind: 'badmintoncourt', x: 1810, y: 1840 },
  { kind: 'badmintoncourt', x: 3750, y: 1890 },
  { kind: 'badmintoncourt', x: 2120, y: 2220 },
  { kind: 'badmintoncourt', x: 6650, y: 2790 },
  { kind: 'badmintoncourt', x: 1850, y: 4490 },
  // Deep South Gardens: signposts at the lane crossings, bins and lawns.
  { kind: 'signpost', x: 1470, y: 3850 },
  { kind: 'signpost', x: 1470, y: 4750 },
  { kind: 'signpost', x: 3550, y: 3850 },
  { kind: 'bin', x: 1150, y: 3950 },
  { kind: 'bin', x: 1450, y: 4850 },
  { kind: 'bin', x: 4200, y: 4780 },
  { kind: 'picnic', x: 950, y: 4350 },
  { kind: 'picnic', x: 1900, y: 5200 },
  { kind: 'picnic', x: 2900, y: 4350 },
  ...FOOD_TRUCKS.map((truck, i) => ({ kind: 'foodtruck', x: truck.x, y: truck.y, variant: i }) as PropDef),
];

// ------------------------------------------------- generated planting --
// The hand-placed lists above mark the landmarks; the sheer acreage of the
// Far East and Deep South Gardens is planted by this seeded scatter so the
// new lawns match the old park's density. A candidate must clear every
// path, the lake, the bandstand and arch footprints, and its neighbours.
function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

/** Signed distance from the nearest path edge: negative means on the path. */
function pathClearance(x: number, y: number): number {
  let best = Infinity;
  for (const path of PATHS) {
    for (let i = 0; i + 1 < path.points.length; i += 1) {
      const [x1, y1] = path.points[i];
      const [x2, y2] = path.points[i + 1];
      best = Math.min(best, distToSegment(x, y, x1, y1, x2, y2) - path.width / 2);
    }
  }
  return best;
}

function inNewGround(x: number, y: number): boolean {
  return (x >= 4650 && x <= 9100 && y >= 620 && y <= 5920) || (x >= 120 && x < 4650 && y >= 3050 && y <= 5920);
}

function inLake(x: number, y: number, padX: number, padY: number): boolean {
  const nx = (x - LAKE.x) / (LAKE.rx + padX);
  const ny = (y - LAKE.y) / (LAKE.ry + padY);
  return nx * nx + ny * ny < 1;
}

const BLOCKED_RECTS: [number, number, number, number][] = [
  // The matchday pitch, its kiosk and the scarf queue stay clear of the
  // generated tree scatter (see shared/life.ts for the scene spots).
  [4550, 770, 5980, 1430],
  // Lawn-activity clearings in the planted ground: badminton courts,
  // frisbee/kite lawns (see shared/life.ts).
  [1930, 2010, 2310, 2260],
  [6430, 2660, 6870, 2860],
  [1620, 4360, 2080, 4560],
  [2420, 5040, 2880, 5260],
  [7330, 1830, 7870, 2070],
  [6750, 1100, 7250, 1400],
  [7150, 4900, 7650, 5200],
  [1500, 5150, 2000, 5450],
  // Far East bandstand stage and gateway arch footprints.
  [7380, 2020, 7820, 2420],
  [4490, 1460, 4950, 1600],
  // Food truck footprints.
  [4170, 1600, 4430, 1760],
  [6620, 3530, 6880, 3690],
  [2020, 4770, 2280, 4930],
];

const scatterSpots: [number, number][] = [
  ...trees, ...lamps, ...benches, ...stalls, ...flowers, ...topiary, ...extras,
].map((p) => [p.x, p.y]);

function tooCloseToProps(x: number, y: number, minDist: number): boolean {
  for (const [px, py] of scatterSpots) {
    const dx = x - px;
    const dy = y - py;
    if (dx * dx + dy * dy < minDist * minDist) return true;
  }
  return false;
}

function scatterBlocked(x: number, y: number): boolean {
  return BLOCKED_RECTS.some(([x1, y1, x2, y2]) => x > x1 && x < x2 && y > y1 && y < y2);
}

{
  const rng = mulberry32(20260215);
  const regions = [
    { minX: 4750, maxX: 9050, minY: 680, maxY: 5850, trees: 85, flowers: 22 },
    { minX: 180, maxX: 4450, minY: 3150, maxY: 5850, trees: 50, flowers: 14 },
  ];
  for (const region of regions) {
    let placedTrees = 0;
    for (let tries = 0; tries < region.trees * 40 && placedTrees < region.trees; tries += 1) {
      const x = region.minX + rng() * (region.maxX - region.minX);
      const y = region.minY + rng() * (region.maxY - region.minY);
      if (inLake(x, y, 120, 90) || scatterBlocked(x, y)) continue;
      if (pathClearance(x, y) < 58 || tooCloseToProps(x, y, 150)) continue;
      const spot: [number, number] = [Math.round(x), Math.round(y)];
      trees.push({ kind: 'tree', x: spot[0], y: spot[1], variant: Math.floor(rng() * 3) });
      scatterSpots.push(spot);
      placedTrees += 1;
    }
    let placedFlowers = 0;
    for (let tries = 0; tries < region.flowers * 40 && placedFlowers < region.flowers; tries += 1) {
      const x = region.minX + rng() * (region.maxX - region.minX);
      const y = region.minY + rng() * (region.maxY - region.minY);
      if (inLake(x, y, 60, 45) || scatterBlocked(x, y)) continue;
      if (pathClearance(x, y) < 34 || tooCloseToProps(x, y, 110)) continue;
      const spot: [number, number] = [Math.round(x), Math.round(y)];
      flowers.push({ kind: 'flowers', x: spot[0], y: spot[1], variant: Math.floor(rng() * 3) });
      scatterSpots.push(spot);
      placedFlowers += 1;
    }
  }
  // Lamps line the new paths: sample a point along a random path segment
  // (weighted by length) and step sideways off the path's edge.
  interface Seg { x1: number; y1: number; x2: number; y2: number; width: number; len: number }
  const segs: Seg[] = [];
  for (const path of PATHS) {
    for (let i = 0; i + 1 < path.points.length; i += 1) {
      const [x1, y1] = path.points[i];
      const [x2, y2] = path.points[i + 1];
      segs.push({ x1, y1, x2, y2, width: path.width, len: Math.hypot(x2 - x1, y2 - y1) });
    }
  }
  const totalLen = segs.reduce((sum, s) => sum + s.len, 0);
  let placedLamps = 0;
  for (let tries = 0; tries < 3000 && placedLamps < 26; tries += 1) {
    let pick = rng() * totalLen;
    const seg = segs.find((s) => (pick -= s.len) <= 0) ?? segs[segs.length - 1];
    const t = rng();
    const x = seg.x1 + (seg.x2 - seg.x1) * t;
    const y = seg.y1 + (seg.y2 - seg.y1) * t;
    const dx = seg.x2 - seg.x1;
    const dy = seg.y2 - seg.y1;
    const segLen = Math.max(1, Math.hypot(dx, dy));
    const side = rng() > 0.5 ? 1 : -1;
    const off = seg.width / 2 + 30 + rng() * 25;
    const lx = x + (-dy / segLen) * off * side;
    const ly = y + (dx / segLen) * off * side;
    if (!inNewGround(lx, ly) || inLake(lx, ly, 50, 40) || scatterBlocked(lx, ly)) continue;
    if (tooCloseToProps(lx, ly, 170)) continue;
    const spot: [number, number] = [Math.round(lx), Math.round(ly)];
    lamps.push({ kind: 'lamp', x: spot[0], y: spot[1] });
    scatterSpots.push(spot);
    placedLamps += 1;
  }
}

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
  { kind: 'ellipse', x: LAKE.x, y: LAKE.y, rx: LAKE.rx + 10, ry: LAKE.ry + 8 },
  // The fishing jetty ends over the water, so its rail keeps you on the bank.
  { kind: 'rect', x: POND.x - 62, y: POND.y + POND.ry + 6, w: 136, h: 10 },
  { kind: 'rect', x: 1118, y: 1905, w: 66, h: 90 },
  { kind: 'rect', x: 1482, y: 1905, w: 66, h: 90 },
  { kind: 'rect', x: 1520, y: 1648, w: 78, h: 44 },
  { kind: 'rect', x: PHOTO_BOOTH.x, y: PHOTO_BOOTH.y - 24, w: 124, h: 64 },
  { kind: 'rect', x: 880, y: 1318, w: 104, h: 46 },
  { kind: 'rect', x: 2160, y: 1698, w: 104, h: 46 },
  { kind: 'rect', x: 960, y: 1648, w: 104, h: 46 },
  { kind: 'rect', x: 3050, y: 1738, w: 104, h: 46 },
  { kind: 'rect', x: 4000, y: 1688, w: 104, h: 46 },
  { kind: 'rect', x: 900, y: 2568, w: 104, h: 46 },
  { kind: 'rect', x: 1900, y: 2808, w: 104, h: 46 },
  { kind: 'rect', x: 3950, y: 2638, w: 104, h: 46 },
  // Far East lake picnic blankets, the second bandstand and Deep South lawns.
  { kind: 'rect', x: 7000, y: 3638, w: 104, h: 46 },
  { kind: 'rect', x: 8300, y: 3638, w: 104, h: 46 },
  { kind: 'rect', x: 7000, y: 3938, w: 104, h: 46 },
  { kind: 'rect', x: 8300, y: 3938, w: 104, h: 46 },
  { kind: 'rect', x: 7600, y: 2220, w: 300, h: 110 },
  { kind: 'rect', x: 950, y: 4338, w: 104, h: 46 },
  { kind: 'rect', x: 1900, y: 5188, w: 104, h: 46 },
  { kind: 'rect', x: 2900, y: 4338, w: 104, h: 46 },
  // South bandstand stage and the south gate's posts.
  { kind: 'rect', x: 2150, y: 2530, w: 300, h: 110 },
  // Milly's pen fence (gate gap in the south side) and Milly herself.
  { kind: 'rect', x: 1130, y: 2920, w: 60, h: 50 },
  { kind: 'rect', x: 1470, y: 2920, w: 60, h: 50 },
  // Solid round game islands. The patch in front of each booth stays clear.
  ...Object.values(GAME_BOOTHS).map((b) => ({ kind: 'rect', x: b.x, y: b.y - 64, w: 232, h: 92 }) as WalkRect),
  ...extras.filter((p) => p.kind === 'bin' || p.kind === 'signpost').map((p) => ({ kind: 'circle', x: p.x, y: p.y, r: 14 }) as WalkCircle),
  ...stalls.map((s) => ({ kind: 'rect', x: s.x, y: s.y - 20, w: 190, h: 100 }) as WalkRect),
  ...FOOD_TRUCKS.map((truck) => ({ kind: 'rect', x: truck.x, y: truck.y - 30, w: 260, h: 80 }) as WalkRect),
  ...benches.map((b) => ({ kind: 'rect', x: b.x, y: b.y - 8, w: 86, h: 34 }) as WalkRect),
  ...trees.map((t) => ({ kind: 'circle', x: t.x, y: t.y - 4, r: 20 }) as WalkCircle),
];

export const WALK_BOUNDS = { minX: 90, maxX: WORLD.w - 90, minY: 585, maxY: WORLD.h - 70 };

// Spatial broadphase for collision queries: each collider is bucketed into
// every 256px grid cell its bounding box (grown by QUERY_PAD) overlaps, so a
// point query only tests the handful of colliders in its own cell instead of
// all ~340. Queries use radii up to ~20px, well under QUERY_PAD, which keeps
// the single-cell lookup exact (see the equivalence check in git history).
const CELL = 256;
const QUERY_PAD = 64;
const COLLIDER_GRID = new Map<string, Collider[]>();
for (const c of COLLIDERS) {
  const halfW = c.kind === 'rect' ? c.w / 2 : c.kind === 'circle' ? c.r : c.rx;
  const halfH = c.kind === 'rect' ? c.h / 2 : c.kind === 'circle' ? c.r : c.ry;
  const x0 = Math.floor((c.x - halfW - QUERY_PAD) / CELL);
  const x1 = Math.floor((c.x + halfW + QUERY_PAD) / CELL);
  const y0 = Math.floor((c.y - halfH - QUERY_PAD) / CELL);
  const y1 = Math.floor((c.y + halfH + QUERY_PAD) / CELL);
  for (let gy = y0; gy <= y1; gy += 1) {
    for (let gx = x0; gx <= x1; gx += 1) {
      const key = gx + ',' + gy;
      const bucket = COLLIDER_GRID.get(key);
      if (bucket) bucket.push(c);
      else COLLIDER_GRID.set(key, [c]);
    }
  }
}

function hitsCollider(x: number, y: number, radius: number): boolean {
  const bucket = COLLIDER_GRID.get(Math.floor(x / CELL) + ',' + Math.floor(y / CELL));
  if (!bucket) return false;
  for (const c of bucket) {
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
  [1300, 1620], [1300, 1350], [1180, 1160], [1050, 960], [902, 828],
  [760, 1120], [660, 1200], [871, 1361], [760, 1450], [560, 1320],
  [1000, 1470], [1300, 1520], [1540, 1520], [1780, 1560], [2000, 1500],
  [2200, 1440], [2220, 1300], [1968, 1164], [1740, 1000], [1700, 780],
  [1300, 780], [1500, 900], [1634, 1517],
  // East Gardens wander-loop: spine, pond bank, high street and far lawns.
  [3400, 850], [3150, 1050], [3300, 1350], [3600, 1520],
  [4000, 1600], [4300, 1200], [4050, 900], [2900, 1000],
  [2950, 1860], [4208, 1781], [2700, 1250],
  // South Gardens and south-east lawn loop.
  [1300, 2300], [1300, 2650], [900, 2500], [1750, 2560],
  [2150, 2680], [700, 2550], [3400, 2200], [3800, 2450],
  [4200, 2600], [3600, 2850], [3000, 2100],
  // Far East Gardens wander-loop: spines, high street and the lake shores.
  [6050, 900], [6050, 1470], [6400, 2450], [7600, 2450],
  [9050, 1470], [9050, 2450], [7600, 3400], [7600, 4200],
  [6200, 3800], [6050, 4700], [7600, 4700], [9050, 4700], [6200, 5800],
  // Deep South Gardens loop: promenade, cross lanes and the east spine.
  [1300, 3400], [1300, 4300], [1300, 5200], [1300, 5800],
  [900, 3800], [2400, 3800], [3400, 4300], [900, 4700],
  [2400, 5200], [900, 5600], [2400, 5600], [3400, 5600],
];

export type Zone = 'plaza' | 'ferris' | 'carousel' | 'snacks' | 'pond' | 'bandstand' | 'gardens' | 'entrance' | 'east' | 'south' | 'fareast' | 'deepsouth';

export function zoneAt(x: number, y: number): Zone {
  if (Math.hypot(x - POND.x, y - POND.y) < 420) return 'pond';
  // The doubled park: everything past the old east edge is the Far East,
  // everything past the old south edge (west of it) is the Deep South.
  if (x > 4600) return 'fareast';
  if (y > 3000) return 'deepsouth';
  // The grown park: everything past the original east or south edges.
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
  fareast: 'Far East Gardens',
  deepsouth: 'Deep South Gardens',
};
