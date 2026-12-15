/**
 * Headless probe for the shared life planner: runs the exact server tick over
 * the staff cast and reports how close residents get to one another. Used to
 * catch "the whole park is standing on one lawn" regressions without a
 * browser. `npm run sim:life -- 300` runs five minutes of park time.
 */
import { STAFF } from '../src/shared/staff';
import { initLife, stepLife, type LifeNpc } from '../src/shared/life';
import { vehicleWanderSpeed } from '../src/data/customization';

const MINUTES = Number(process.argv[2] ?? 5);
const TICK_MS = 160;
const countNpc = (): LifeNpc[] =>
  STAFF.map((s, i) => ({
    id: 'npc-' + i,
    name: s.name,
    vehicle: s.look.vehicle,
    x: s.spot[0],
    y: s.spot[1],
    dir: 'down' as const,
    moving: false,
    speed: vehicleWanderSpeed(s.look.vehicle) || 62 + ((i * 37) % 30),
    waitUntil: 0,
  }));

const npcs = countNpc();
const start = 1_000_000;
for (const n of npcs) initLife(n, start);

let now = start;
const samples: { t: number; maxCluster: number; closePairs: number; plans: number }[] = [];

const ticks = Math.round((MINUTES * 60_000) / TICK_MS);
for (let i = 0; i < ticks; i += 1) {
  now += TICK_MS;
  stepLife({ npcs, emit: () => {} }, TICK_MS, now);
  if (i % 25 === 0) {
    // Single-linkage clusters under 55px: how big is the biggest knot?
    const parent = npcs.map((_, k) => k);
    const find = (k: number): number => (parent[k] === k ? k : (parent[k] = find(parent[k])));
    let closePairs = 0;
    for (let a = 0; a < npcs.length; a += 1) {
      for (let b = a + 1; b < npcs.length; b += 1) {
        if (Math.hypot(npcs[a].x - npcs[b].x, npcs[a].y - npcs[b].y) < 55) {
          closePairs += 1;
          parent[find(a)] = find(b);
        }
      }
    }
    const sizes = new Map<number, number>();
    for (let a = 0; a < npcs.length; a += 1) sizes.set(find(a), (sizes.get(find(a)) ?? 0) + 1);
    samples.push({
      t: now - start,
      maxCluster: Math.max(...sizes.values()),
      closePairs,
      plans: npcs.filter((n) => n.plan).length,
    });
  }
}

const worst = [...samples].sort((a, b) => b.maxCluster - a.maxCluster).slice(0, 8);
console.log('worst clusters (55px single-linkage):');
for (const s of worst) console.log(`  t=${(s.t / 1000).toFixed(0)}s cluster=${s.maxCluster} close=${s.closePairs} plans=${s.plans}`);
const avg = samples.reduce((a, s) => a + s.maxCluster, 0) / samples.length;
const avgClose = samples.reduce((a, s) => a + s.closePairs, 0) / samples.length;
console.log(`avg biggest cluster=${avg.toFixed(2)} avg close pairs=${avgClose.toFixed(2)} samples=${samples.length}`);

// Where is everyone at the end, and how many share a 300px grid cell?
const cells = new Map<string, LifeNpc[]>();
for (const n of npcs) {
  const key = `${Math.floor(n.x / 300)},${Math.floor(n.y / 300)}`;
  const list = cells.get(key) ?? [];
  list.push(n);
  cells.set(key, list);
}
console.log('end-of-run grid cells with 2+ residents:');
for (const [key, list] of cells) if (list.length > 1) console.log(`  ${key}: ${list.map((n) => n.name).join(', ')}`);
