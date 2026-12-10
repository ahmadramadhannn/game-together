import { GAME_BOOTHS } from '../src/game/games/booths';
import { COW_PEN, isWalkable, moveWithCollision, POND } from '../src/game/world';

const checks: Array<[string, number, number, number?]> = [];
for (const b of Object.values(GAME_BOOTHS)) checks.push([b.id + ' stand', b.standX, b.standY, 14]);

const flags = [
  [1660, 2375],
  [1980, 2500],
  [2250, 2380],
  [2500, 2200],
  [2200, 2100],
  [1850, 2160],
];
flags.forEach(([x, y], i) => checks.push(['flag ' + i, x, y, 14]));

const mud = [
  [1830, 2440],
  [2100, 2440],
  [2380, 2290],
  [2060, 2170],
];
mud.forEach(([x, y], i) => checks.push(['mud ' + i, x, y, 14]));

const seek = [
  [170, 1172],
  [1100, 1422],
  [2290, 1300],
  [1608, 1872],
  [3880, 932],
  [2150, 2455],
  [900, 2202],
  [3620, 1300],
];
seek.forEach(([x, y], i) => checks.push(['hider ' + i, x, y, 12]));

const milk = [
  ['milk gate outside', 2780, 2640, 13],
  ['milk gate inside', 2780, 2608, 13],
  ['milk spot', 2838, 2558, 13],
  ['milk booth walk approach', 2600, 2750, 13],
  ['cow booth stand', GAME_BOOTHS['game-cow'].standX, GAME_BOOTHS['game-cow'].standY, 13],
] as Array<[string, number, number, number]>;
checks.push(...milk);

const entry = { x: POND.x + Math.cos(-1.5) * POND.rx * 0.72, y: POND.y + Math.sin(-1.5) * POND.ry * 0.72 };
console.log('splash entry', entry);
const buoys = [
  [-0.9, 0.8],
  [-0.1, 0.55],
  [0.9, 0.8],
  [1.75, 0.6],
  [2.7, 0.8],
];
buoys.forEach(([a, r], i) => {
  const p = { x: POND.x + Math.cos(a) * POND.rx * r, y: POND.y + Math.sin(a) * POND.ry * r };
  console.log('buoy', i, p, 'norm', Math.hypot((p.x - POND.x) / POND.rx, (p.y - POND.y) / POND.ry));
});

let bad = 0;
for (const [name, x, y, r] of checks) {
  const ok = isWalkable(x, y, r ?? 14);
  if (!ok) bad += 1;
  console.log(ok ? 'OK  ' : 'FAIL', name, x, y);
}

// Verify the gate approach can actually reach the milking spot.
let p = { x: 2780, y: 2700 };
for (const target of [{ x: 2780, y: 2610 }, { x: 2838, y: 2558 }]) {
  let stuck = false;
  for (let i = 0; i < 240; i += 1) {
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) break;
    const step = Math.min(3, d);
    const nx = p.x + (dx / d) * step;
    const ny = p.y + (dy / d) * step;
    p = moveWithCollision(p.x, p.y, nx - p.x, ny - p.y, 13);
    if (Math.hypot(target.x - p.x, target.y - p.y) > d + 1) {
      stuck = true;
      break;
    }
  }
  console.log(stuck ? 'FAIL' : 'OK  ', 'gate walk to', target, 'ended', p);
  if (stuck) bad += 1;
}

console.log('COW_PEN', COW_PEN);
console.log(bad === 0 ? 'ALL CLEAR' : bad + ' PROBLEMS');
