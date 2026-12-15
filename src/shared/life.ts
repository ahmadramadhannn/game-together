import type { ActionKind, Dir, EmoteKind, Item, ItemKind } from './protocol';
import { HARVEST, HARVEST_SPOTS, harvestReach, spotCrop } from './harvest';
import { FOOD_TRUCKS, NPC_WAYPOINTS, PROPS, isWalkable, moveWithCollision } from '../game/world';
import { kioskByLabel } from './kiosks';

/**
 * The park's shared lawn life: residents don't just wander — they meet up.
 * This planner is pure simulation (no rendering, no sockets), so the Node
 * server, the Cloudflare Worker and the solo-mode client all run the exact
 * same behaviour and merely translate its effects differently:
 *   - servers broadcast move/chat/emote/action messages,
 *   - the solo client applies them to its local actors.
 *
 * An NPC is either wandering (mode 'wander') or following a little plan
 * (mode 'plan'): walk somewhere, face someone, sync up with a partner,
 * chat, emote, buy a snack, feed the ducks… then wander off again. Scenes
 * are picked by nearest-anchor scoring, so whoever happens to be nearby
 * gets cast together — that is what makes the green fields feel met-upon
 * rather than staged.
 */

export type LifeFx =
  /** `text` keeps its `{name}` placeholder; `partner` is the name to fill it
   *  with. Clients localize via the shared dictionary — the planner stays
   *  language-agnostic and never bakes a translation (or a name) in. */
  | { t: 'chat'; text: string; partner?: string }
  | { t: 'emote'; emote: EmoteKind }
  | { t: 'action'; action: ActionKind; target: string; item?: Item };

export interface LifeFxStep {
  action: ActionKind;
  target: string;
  itemKind?: ItemKind;
  everyMs: number;
}

export type LifeStep =
  | { k: 'go'; x: number; y: number; timeoutMs?: number }
  | { k: 'face'; dir?: Dir; partner?: boolean; x?: number; y?: number }
  | { k: 'sync' }
  | { k: 'wait'; ms: number; lines?: string[]; chatEveryMs?: number; emote?: EmoteKind; emoteEveryMs?: number; fx?: LifeFxStep }
  | { k: 'fx'; fx: LifeFx }
  | { k: 'sit'; spotId: string }
  | { k: 'stand'; spotId: string };

/** The slice of a park resident both simulators (server guest, client actor) share. */
export interface LifeNpc {
  id: string;
  name: string;
  /** Ride id ('none' on foot) — wheeled residents skip physical lawn games. */
  vehicle?: string;
  x: number;
  y: number;
  dir: Dir;
  moving: boolean;
  mounted?: boolean;
  /** Flying-ride altitude in px (0/absent = grounded); replicated in move packets. */
  alt?: number;
  speed: number;
  target?: { x: number; y: number };
  waitUntil: number;
  // -- life state (managed by this module) --
  mode?: 'wander' | 'plan';
  plan?: LifeStep[];
  stepIdx?: number;
  stepKey?: string;
  planSeq?: number;
  stepUntil?: number;
  nextChatAt?: number;
  nextFxAt?: number;
  nextEmoteAt?: number;
  lineIdx?: number;
  role?: number;
  activity?: string;
  /** Kiosk id when this resident keeps a stall: they never wander or join
   *  scenes, they stand at their counter and call to passers-by. */
  vendor?: string;
  partnerId?: string;
  sceneId?: string;
  freeAt?: number;
  greetAt?: number;
  syncReady?: boolean;
  syncExtends?: number;
  /** Waypoint index currently claimed as this resident's walk target, so
   *  two wanderers never pick the same lamp post at the same time. */
  wpIdx?: number;
  /** Where this resident belongs (their spawn); wandering leans home. */
  home?: { x: number; y: number };
  sideParity?: number;
  detourX?: number;
  detourY?: number;
  goBest?: number;
  goCheckAt?: number;
  stuckTicks?: number;
}

export interface LifeEnv {
  npcs: LifeNpc[];
  emit: (npc: LifeNpc, fx: LifeFx) => void;
  /** Optional separation push (solo client only; the server never had one). */
  avoid?: (npc: LifeNpc) => { x: number; y: number };
}

// ------------------------------------------------------------------ data ---

/** Sit spots used by plans. Coordinates must match SIT_SPOTS in game/actions.ts. */
const SIT: Record<string, { x: number; y: number }> = {
  'bench-2': { x: 900, y: 802 },
  'bench-5': { x: 1660, y: 1562 },
  'bench-6': { x: 1860, y: 1562 },
  'bench-7': { x: 2230, y: 1562 },
  'bench-8': { x: 6250, y: 2322 },
  'bench-11': { x: 8800, y: 2322 },
  'bench-12': { x: 7000, y: 1622 },
  'bench-13': { x: 8300, y: 1622 },
  'bench-14': { x: 7100, y: 3552 },
  'bench-18': { x: 1080, y: 4102 },
  'bench-24': { x: 2900, y: 3922 },
  'bench-25': { x: 3300, y: 1307 },
  'bench-26': { x: 3750, y: 1307 },
  'bench-28': { x: 4200, y: 1622 },
  'bench-30': { x: 1080, y: 2482 },
  'picnic-0': { x: 880, y: 1334 },
  'picnic-1': { x: 2160, y: 1714 },
  'picnic-3': { x: 7000, y: 3654 },
  'picnic-7': { x: 950, y: 4354 },
  'picnic-8': { x: 1900, y: 5204 },
  'picnic-10': { x: 3050, y: 1754 },
  'picnic-11': { x: 4000, y: 1704 },
  'picnic-12': { x: 900, y: 2584 },
};

type Pt = [number, number];

interface SceneDef {
  id: string;
  kind: string;
  /** Anchor the scheduler scores distance against. */
  x: number;
  y: number;
  need: 1 | 2 | 4;
  /** Solo scenes may still gain a partner when one is near. */
  pairOk?: boolean;
  /** Stand points / loop / furniture for the plan builder. */
  spots: Pt[];
  sitId?: string;
  targetId?: string;
  snack?: ItemKind;
  faceDir?: Dir;
  facePt?: Pt;
  crop?: ItemKind;
}

/** First walkable stand point at/near (x,y), trying a ring of offsets. */
function standNear(x: number, y: number): Pt {
  if (isWalkable(x, y, 13)) return [x, y];
  const offs: Pt[] = [[-52, 26], [52, 26], [0, 52], [-64, -8], [64, -8], [0, -44], [-80, 40], [80, 40], [-30, 70], [30, 70]];
  for (const [dx, dy] of offs) {
    if (isWalkable(x + dx, y + dy, 13)) return [x + dx, y + dy];
  }
  return [x, y];
}

const SIT_AFTER_STALL = [
  'bench-5', 'bench-6', 'picnic-1', 'bench-7', 'bench-26', 'bench-28', 'bench-8',
  'bench-8', 'bench-12', 'bench-13', 'bench-12', 'bench-11', 'picnic-7', 'bench-24',
];

function buildScenes(): SceneDef[] {
  const scenes: SceneDef[] = [];
  const add = (s: SceneDef) => scenes.push(s);

  // Badminton courts (the net props stand in world.ts `extras`).
  // Court 2 moved east: its old west spot sat 70px inside the promenade path.
  // Spots sit on the painted ground court (prop base y - 32); keep in step with world.ts extras.
  const courts: Pt[] = [[1810, 1800], [3750, 1850], [2120, 2188], [6650, 2750], [1850, 4450]];
  courts.forEach(([cx, cy], i) => {
    add({ id: 'badminton-' + i, kind: 'badminton', x: cx, y: cy, need: 2, spots: [[cx - 125, cy], [cx + 125, cy]] });
  });
  // Frisbee lawns.
  const frisbees: Pt[] = [[980, 2240], [4130, 880], [7600, 1950], [2650, 5150]];
  frisbees.forEach(([cx, cy], i) => {
    add({ id: 'frisbee-' + i, kind: 'frisbee', x: cx, y: cy, need: 2, spots: [[cx - 150, cy], [cx + 150, cy]] });
  });
  // Picnic blankets: pairs settle down together.
  for (const id of ['picnic-0', 'picnic-1', 'picnic-3', 'picnic-7', 'picnic-10', 'picnic-11', 'picnic-12']) {
    const s = SIT[id];
    add({ id: 'picnic-' + id, kind: 'picnic', x: s.x, y: s.y, need: 2, spots: [[s.x - 70, s.y + 8], [s.x + 70, s.y + 8]], sitId: id });
  }
  // Bench chats.
  for (const id of ['bench-2', 'bench-5', 'bench-14', 'bench-18', 'bench-25', 'bench-30']) {
    const s = SIT[id];
    add({ id: 'bench-' + id, kind: 'bench', x: s.x, y: s.y, need: 2, spots: [[s.x, s.y], [s.x, s.y]], sitId: id });
  }
  // Snack stalls: queue, buy, then go and sit down with it.
  const stalls = PROPS.filter((p) => p.kind === 'stall');
  stalls.forEach((stall, i) => {
    const kiosk = kioskByLabel(stall.label);
    const snack = kiosk?.menu[0] ?? (['popcorn', 'lemonade', 'icecream'] as ItemKind[])[i % 3];
    add({
      id: 'snack-stall-' + i, kind: 'snack', x: stall.x, y: stall.y, need: 2, pairOk: true,
      spots: [[stall.x, stall.y + 82], [stall.x + 58, stall.y + 122]],
      sitId: SIT_AFTER_STALL[i % SIT_AFTER_STALL.length],
      targetId: kiosk?.id ?? 'stall-' + (stall.label ?? 'snacks').toLowerCase(), snack, facePt: [stall.x, stall.y - 100],
    });
  });
  // Food trucks.
  const truckSits = ['bench-28', 'picnic-3', 'picnic-8'];
  FOOD_TRUCKS.forEach((truck, i) => {
    add({
      id: 'snack-' + truck.id, kind: 'snack', x: truck.x, y: truck.y, need: 2, pairOk: true,
      spots: [[truck.x, truck.y + 78], [truck.x + 58, truck.y + 118]],
      sitId: truckSits[i % truckSits.length], targetId: truck.id, snack: (['icecream', 'popcorn', 'lemonade'] as ItemKind[])[i % 3],
      facePt: [truck.x, truck.y - 120],
    });
  });
  // Bins: the eternal wrapper toss.
  PROPS.filter((p) => p.kind === 'bin').forEach((bin, i) => {
    const cands: Pt[] = [[-54, 32], [54, 32], [-58, -26], [58, -26], [0, 54], [0, -54]];
    const found = cands.find(([dx, dy]) => isWalkable(bin.x + dx, bin.y + dy, 13)) ?? [-54, 32];
    add({
      id: 'bin-' + i, kind: 'bin', x: bin.x, y: bin.y, need: 1,
      spots: [[bin.x + found[0], bin.y + found[1]]], targetId: 'bin-' + i, facePt: [bin.x, bin.y],
    });
  });
  // Duck feeding banks.
  add({ id: 'feed-north', kind: 'feed', x: 470, y: 1360, need: 2, pairOk: true, spots: [[440, 1362], [512, 1362]], targetId: 'feed-north', facePt: [470, 1442] });
  add({ id: 'feed-east', kind: 'feed', x: 776, y: 1700, need: 2, pairOk: true, spots: [[776, 1700], [712, 1714]], targetId: 'feed-east', facePt: [660, 1640] });
  add({ id: 'feed-west', kind: 'feed', x: 150, y: 1500, need: 1, spots: [[150, 1500]], targetId: 'feed-west', facePt: [320, 1560] });
  // Fishing off the jetty.
  add({ id: 'fish-pond', kind: 'fish', x: 476, y: 1758, need: 1, spots: [[476, 1758]], faceDir: 'up' });
  // Harvesting whatever is ripe.
  for (const spot of HARVEST_SPOTS) {
    const r = harvestReach(spot);
    add({
      id: 'pick-' + spot.id, kind: 'pick', x: spot.x, y: spot.y, need: 1, pairOk: true,
      spots: [standNear(r.x, r.y), standNear(r.x - 52, r.y + 26)], targetId: spot.id, crop: spotCrop(spot), facePt: [spot.x, spot.y],
    });
  }
  // A balloon from the cart by the gate.
  add({ id: 'balloon-gate', kind: 'balloon', x: 1520, y: 1786, need: 1, spots: [[1520, 1786]], faceDir: 'up' });
  // Kite flying on the far lawns.
  for (const [x, y] of [[7000, 1240], [7400, 5050], [1750, 5320]] as Pt[]) {
    add({ id: 'kite-' + x + '-' + y, kind: 'kite', x, y, need: 1, spots: [[x, y]], faceDir: 'up' });
  }
  // Impromptu dancing in front of the bandstands.
  add({ id: 'dance-south', kind: 'dance', x: 2150, y: 2665, need: 2, spots: [[2080, 2665], [2220, 2665]] });
  add({ id: 'dance-fareast', kind: 'dance', x: 7600, y: 2405, need: 2, spots: [[7530, 2405], [7670, 2405]] });
  // The matchday pitch: residents meet for a 1v1 or a full 2v2 kickabout,
  // then drift over to the kiosk for a team scarf. (Pitch and kiosk live in
  // game/world.ts and game/games/booths.ts; keep these spots in step.)
  add({ id: 'football-1v1', kind: 'football', x: 5250, y: 1100, need: 2, spots: [[5060, 1040], [5440, 1040]] });
  add({ id: 'football-2v2', kind: 'football', x: 5250, y: 1100, need: 4, spots: [[5010, 960], [5150, 1210], [5350, 1210], [5490, 960]] });
  add({
    id: 'scarf-kiosk', kind: 'scarf', x: 5820, y: 1345, need: 2, pairOk: true,
    spots: [[5720, 1360], [5890, 1370]], sitId: 'bench-8', targetId: 'football-kiosk', snack: 'scarf',
    facePt: [5820, 1180],
  });
  // Say-cheese photo poses at the scenic spots.
  add({ id: 'pose-pond', kind: 'pose', x: 470, y: 1345, need: 2, spots: [[435, 1345], [505, 1345]], faceDir: 'down' });
  add({ id: 'pose-fountain', kind: 'pose', x: 1300, y: 1215, need: 2, spots: [[1240, 1215], [1360, 1215]], faceDir: 'up' });
  add({ id: 'pose-lake', kind: 'pose', x: 7600, y: 4175, need: 2, spots: [[7540, 4175], [7660, 4175]], faceDir: 'up' });
  // Strolls: pairs walk a little loop together, chatting at each stop.
  const loops: Pt[][] = [
    [[900, 860], [1300, 780], [1700, 780], [1930, 1210], [1480, 1400]],
    [[3400, 850], [3600, 1520], [4000, 1600], [4300, 1200]],
    [[1300, 2300], [900, 2500], [1300, 2650], [1750, 2560]],
    [[6050, 1470], [6400, 2450], [7600, 2450], [7600, 3400]],
    [[1300, 3400], [1300, 4300], [2400, 3800], [2400, 4700]],
  ];
  loops.forEach((loop, i) => {
    const cx = loop.reduce((a, p) => a + p[0], 0) / loop.length;
    const cy = loop.reduce((a, p) => a + p[1], 0) / loop.length;
    add({ id: 'stroll-' + i, kind: 'stroll', x: cx, y: cy, need: 2, spots: loop });
  });
  return scenes;
}

const SCENES = buildScenes();
const SCENE_BY_ID = new Map(SCENES.map((s) => [s.id, s]));

/** Scene/sit tables, exported for validation tooling. */
export const LIFE_SCENES = SCENES;
export const LIFE_SIT = SIT;

// ------------------------------------------------------------- chat lines ---

const LINES: Record<string, string[]> = {
  greet: [
    'Oh, {name}! Lovely to bump into you.',
    'Fancy meeting you here, {name}.',
    'You are a sight for sore eyes, {name}.',
    '{name}! I was just thinking about you.',
    'Well hello, {name}. Best bench luck.',
    'Mind if I say hi a proper hi? Hi!',
    'The park always improves when you show up, {name}.',
    '{name}! Save me from this wandering.',
  ],
  badminton: [
    'Ready when you are, {name}.',
    'Nice rally last time. This time I win.',
    'My serve is deadly today.',
    'Loser buys lemonade, deal?',
    'That shuttle has seen things.',
    'High ones are mine, low ones yours.',
    'I have been practising my flick.',
    'Best of three thousand, then.',
  ],
  frisbee: [
    'Heads up, {name} — coming in friendly.',
    'That one curved. The wind loves you.',
    'I meant to throw it that high.',
    'Catch of the century, watch this.',
    'Frisbee counts as sport, right?',
    'Again! My arm is warmed up now.',
  ],
  picnic: [
    'The blanket fits us perfectly.',
    'I brought snacks. I always bring snacks.',
    'This is the best seat in the park, {name}.',
    'Cloud of the day: a very good cloud.',
    'Tell me everything. Start with the ducks.',
    'Picnic rule: nobody leaves hungry.',
    'I could sit here until the lamps come on.',
  ],
  bench: [
    'Good bench. Great bench, actually.',
    'My feet said thank you.',
    'People-watch with me a while, {name}.',
    'This bench has the best view of the wandering.',
    'We should sit here more often.',
    'I can feel my worries filing out.',
  ],
  snack: [
    'Order anything. My treat-ish.',
    'The queue is half the fun, {name}.',
    'I have been craving this all morning.',
    'Today I am being brave: the big one.',
    'Smell that? Pure happiness.',
  ],
  scarf: [
    'One scarf, please. The windy kind.',
    'This scarf matches my boots exactly.',
    'Go on, wrap it round. Very fetching, {name}.',
    'Two scarves? One for me, one for the bench.',
    'Kiosk scarves are the warmest in the park.',
  ],
  football: [
    'Pass it here, {name}!',
    'One more goal and I am buying us scarves.',
    'Watch the keeper — she never blinks.',
    'That was almost a worldie.',
    'Back to your half, {name}.',
    'My left foot is famous in this park.',
    'Keep the ball moving, keep the ball moving!',
    'First to five. No excuses.',
    'The crowd is on its feet. Well. On the bench.',
    'One-two, then shoot — I believe in us.',
  ],
  feed: [
    'Easy, ducks. There is plenty.',
    'They know the words to our footsteps now.',
    'Best crumbs in the park, right here.',
    '{name}, you have an audience of ducks.',
    'One for you, one for the bold one.',
  ],
  dance: [
    'One, two — the bandstand is ours.',
    'I call this move the happy lamppost.',
    'You dance like nobody is watching.',
    '{name}, the ducks are judging our footwork.',
    'Encore! From nobody, for everybody.',
  ],
  pose: [
    'Say cheese, {name}!',
    'Chin up, smile wider…',
    'One more — the pigeons blinked.',
    'This one goes on the fridge.',
    'Perfect. Absolutely perfect timing.',
  ],
  stroll: [
    'Best walking weather ever.',
    'Race you to the next lamppost? No? Good.',
    'I love this loop. It loves us back.',
    'Tell me a secret while we walk, {name}.',
    'Left, right, left — companionable.',
    'The long way round is the short way.',
  ],
  kite: [
    'Higher… higher… that is the stuff.',
    'Higher still — the kite believes in us.',
    'Up, up — best view in the park.',
  ],
  fish: [
    'Patience, fish. Patience.',
    'One more cast. The pond owes me.',
    'Quiet now… they are listening.',
  ],
  pick: [
    'Come on, you ripe little beauty.',
    'Just a little twist… there you are.',
    'Ripe, sweet, and headed for my pocket.',
  ],
  bin: [
    'In you go. Nearly. There we go.',
    'Nearly missed. Nearly counts.',
    'Bin: beaten. Next.',
    'In you go — the park thanks you.',
  ],
  balloon: [
    'A balloon makes any walk better.',
    'Balloon logic: up is a mood.',
    'Hold on tight, little sky-friend.',
  ],
  vendor: [
    'Step right up! Fresh and tasty.',
    'What can I get you today?',
    'Best snacks in the park, right here.',
    'Made fresh this morning, promise.',
    'Something sweet? Something warm?',
    'Take your time — the queue is friendly.',
    'One bite and you will be back.',
    'The smell is free. The snacks are not.',
  ],
};

function splitLines(kind: string, role: number, solo: boolean): string[] {
  const pool = LINES[kind] ?? LINES.greet;
  if (solo) return pool;
  return pool.filter((_, i) => i % 2 === role);
}

// ------------------------------------------------------------- plan tools ---

const go = (x: number, y: number, timeoutMs?: number): LifeStep => ({ k: 'go', x, y, timeoutMs });
const facePt = (p: Pt): LifeStep => ({ k: 'face', x: p[0], y: p[1] });
const faceDir = (dir: Dir): LifeStep => ({ k: 'face', dir });
const facePartner = (): LifeStep => ({ k: 'face', partner: true });
const emoteStep = (emote: EmoteKind): LifeStep => ({ k: 'fx', fx: { t: 'emote', emote } });
const wheeled = (n: LifeNpc): boolean => Boolean(n.vehicle && n.vehicle !== 'none');

function exitStep(sitId: string, role: number): LifeStep {
  const s = SIT[sitId];
  return go(s.x + (role === 0 ? -56 : 56), s.y + 46, 12000);
}

function buildScene(scene: SceneDef, parts: LifeNpc[]): LifeStep[][] {
  const solo = parts.length === 1;
  const lines = (kind: string, role: number) => splitLines(kind, role, solo);
  switch (scene.kind) {
    case 'badminton':
    case 'frisbee': {
      const dur = scene.kind === 'badminton' ? 42000 + Math.random() * 16000 : 24000 + Math.random() * 10000;
      return parts.map((_, role) => [
        go(scene.spots[role][0], scene.spots[role][1]),
        facePartner(),
        { k: 'sync' },
        { k: 'wait', ms: dur, lines: lines(scene.kind, role), chatEveryMs: 8000, emote: 'laugh', emoteEveryMs: 17000 },
        { k: 'fx', fx: { t: 'emote', emote: 'heart' } },
        { k: 'wait', ms: 1400 },
      ]);
    }
    case 'picnic': {
      const dur = 34000 + Math.random() * 18000;
      return parts.map((_, role) => [
        go(scene.spots[role][0], scene.spots[role][1]),
        facePartner(),
        { k: 'sync' },
        { k: 'sit', spotId: scene.sitId! },
        {
          k: 'wait', ms: dur, lines: lines('picnic', role), chatEveryMs: 5200,
          emote: 'heart', emoteEveryMs: 15000,
          fx: { action: 'buy' as ActionKind, target: scene.sitId!, itemKind: (['popcorn', 'lemonade', 'icecream'] as ItemKind[])[role % 3], everyMs: 13000 },
        },
        { k: 'stand', spotId: scene.sitId! },
        go(scene.spots[role][0], scene.spots[role][1] + 44, 12000),
      ]);
    }
    case 'bench': {
      const dur = 30000 + Math.random() * 20000;
      return parts.map((_, role) => [
        go(scene.spots[role][0], scene.spots[role][1]),
        { k: 'sit', spotId: scene.sitId! },
        {
          k: 'wait', ms: dur, lines: lines('bench', role), chatEveryMs: 5400,
          emote: 'heart', emoteEveryMs: 17000,
          ...(Math.random() < 0.6
            ? { fx: { action: 'buy' as ActionKind, target: scene.sitId!, itemKind: 'popcorn' as ItemKind, everyMs: 16000 } }
            : {}),
        },
        { k: 'stand', spotId: scene.sitId! },
        exitStep(scene.sitId!, role),
      ]);
    }
    case 'snack': {
      const stand = scene.spots[0];
      const sit = SIT[scene.sitId!];
      return parts.map((_, role) => {
        const queue = role === 0 ? stand : scene.spots[1];
        const steps: LifeStep[] = [
          go(queue[0], queue[1]),
          facePt(scene.facePt!),
          ...(parts.length > 1 ? [{ k: 'wait', ms: role === 0 ? 2400 : 5600, lines: lines('snack', role), chatEveryMs: 4200 } satisfies LifeStep] : []),
          { k: 'fx', fx: { t: 'action', action: 'buy', target: scene.targetId!, item: snackItem(scene.snack!) } },
          { k: 'wait', ms: 1400 },
          go(sit.x, sit.y),
          { k: 'sit', spotId: scene.sitId! },
          {
            k: 'wait', ms: 17000 + Math.random() * 7000,
            lines: parts.length > 1 ? lines('snack', role) : undefined, chatEveryMs: 6000,
            emote: 'heart', emoteEveryMs: 12000,
            fx: { action: 'buy' as ActionKind, target: scene.targetId!, itemKind: scene.snack!, everyMs: 11000 },
          },
          { k: 'stand', spotId: scene.sitId! },
          go(sit.x + (role === 0 ? -56 : 56), sit.y + 46, 12000),
        ];
        return steps;
      });
    }
    case 'bin': {
      const steps: LifeStep[] = [
        go(scene.spots[0][0], scene.spots[0][1]),
        facePt(scene.facePt!),
        { k: 'wait', ms: 1500, lines: [LINES.bin[0]], chatEveryMs: 99999 },
        { k: 'fx', fx: { t: 'action', action: 'toss', target: scene.targetId! } },
        { k: 'wait', ms: 4300 },
        { k: 'fx', fx: { t: 'action', action: 'toss', target: scene.targetId! } },
        ...(Math.random() < 0.7 ? [emoteStep('laugh')] : []),
        { k: 'wait', ms: 4200 },
        { k: 'fx', fx: { t: 'action', action: 'toss', target: scene.targetId! } },
        { k: 'wait', ms: 1800 },
      ];
      return [steps];
    }
    case 'feed':
      return parts.map((_, role): LifeStep[] => [
        go(scene.spots[Math.min(role, scene.spots.length - 1)][0], scene.spots[Math.min(role, scene.spots.length - 1)][1]),
        facePt(scene.facePt!),
        ...(parts.length > 1 ? [{ k: 'sync' } satisfies LifeStep] : []),
        { k: 'wait', ms: 1800, lines: parts.length > 1 ? lines('feed', role) : undefined, chatEveryMs: 6500 },
        { k: 'fx', fx: { t: 'action', action: 'feed', target: scene.targetId! } },
        { k: 'wait', ms: 6500 },
        { k: 'fx', fx: { t: 'action', action: 'feed', target: scene.targetId! } },
        { k: 'wait', ms: 4200 },
      ]);
    case 'fish':
      return [[
        go(scene.spots[0][0], scene.spots[0][1]),
        faceDir('up'),
        { k: 'wait', ms: 1600 },
        { k: 'fx', fx: { t: 'action', action: 'fish', target: 'dock' } },
        { k: 'wait', ms: 9000, emote: 'heart', emoteEveryMs: 20000 },
        { k: 'fx', fx: { t: 'action', action: 'fish', target: 'dock' } },
        { k: 'wait', ms: 9000 },
        { k: 'fx', fx: { t: 'action', action: 'fish', target: 'dock' } },
        { k: 'wait', ms: 3500 },
      ]];
    case 'pick':
      return parts.map((_, role) => [
        go(scene.spots[Math.min(role, scene.spots.length - 1)][0], scene.spots[Math.min(role, scene.spots.length - 1)][1]),
        facePt(scene.facePt!),
        { k: 'wait', ms: 1400 },
        { k: 'fx', fx: { t: 'action', action: 'pick', target: scene.targetId!, item: harvestItem(scene.crop!) } },
        { k: 'wait', ms: 6200 },
        { k: 'fx', fx: { t: 'action', action: 'pick', target: scene.targetId!, item: harvestItem(scene.crop!) } },
        { k: 'wait', ms: 3000 },
      ]);
    case 'balloon':
      return [[
        go(scene.spots[0][0], scene.spots[0][1]),
        faceDir('up'),
        { k: 'wait', ms: 1300, lines: [LINES.balloon[0]], chatEveryMs: 99999 },
        { k: 'fx', fx: { t: 'action', action: 'balloon', target: 'balloon-cart' } },
        { k: 'wait', ms: 3600 },
      ]];
    case 'kite':
      return [[
        go(scene.spots[0][0], scene.spots[0][1]),
        faceDir('up'),
        { k: 'wait', ms: 32000 + Math.random() * 12000, lines: [LINES.kite[0]], chatEveryMs: 26000, emote: 'heart', emoteEveryMs: 18000 },
      ]];
    case 'football': {
      // A kickabout that actually goes end to end: three legs of play, with
      // the attacking side pushing up to a goal and the other side chasing.
      // The client draws the dribble and shot from these positions, so the
      // residents are moving with the ball instead of standing in a passing
      // circle.
      const cx = scene.x;
      const cy = scene.y;
      const teamSize = Math.max(1, parts.length / 2);
      return parts.map((_, role) => {
        const spot = scene.spots[Math.min(role, scene.spots.length - 1)];
        // In a 1v1 the two players need separate lanes or they overlap.
        const lane = parts.length === 2 ? cy + (role === 0 ? -58 : 58) : spot[1];
        const teamA = role < teamSize;
        const steps: LifeStep[] = [
          go(spot[0], spot[1]),
          { k: 'face', x: cx, y: cy },
          { k: 'sync' },
          // Kick-off: both sides close in on the centre before the first push.
          go(cx + (role % 2 === 0 ? -56 : 56), lane),
          { k: 'wait', ms: 1100 },
        ];
        for (let leg = 0; leg < 3; leg += 1) {
          const attackRight = leg % 2 === 0;
          const attacking = teamA === attackRight;
          const dir = attackRight ? 1 : -1;
          // Attackers run at the goal; defenders hold the middle ground.
          const depth = attacking ? 330 : 150;
          const lean = teamSize > 1 ? (role % 2 === 0 ? -20 : 20) : 0;
          steps.push(go(cx + dir * depth + lean, lane));
          steps.push({
            k: 'wait',
            ms: attacking ? 3400 : 2600,
            lines: lines('football', role),
            chatEveryMs: 5200,
            emote: attacking ? 'jump' : 'laugh',
            emoteEveryMs: 7600,
          });
        }
        steps.push({ k: 'fx', fx: { t: 'emote', emote: 'heart' } });
        steps.push({ k: 'wait', ms: 1500 });
        return steps;
      });
    }
    case 'scarf': {
      const stand = scene.spots[0];
      const sit = SIT[scene.sitId!];
      return parts.map((_, role) => {
        const queue = role === 0 ? stand : scene.spots[1];
        const steps: LifeStep[] = [
          go(queue[0], queue[1]),
          facePt(scene.facePt!),
          ...(parts.length > 1 ? [{ k: 'wait', ms: role === 0 ? 2300 : 5400, lines: lines('scarf', role), chatEveryMs: 4000 } satisfies LifeStep] : []),
          { k: 'fx', fx: { t: 'action', action: 'buy', target: scene.targetId!, item: snackItem(scene.snack!) } },
          { k: 'wait', ms: 1300 },
          go(sit.x, sit.y),
          { k: 'sit', spotId: scene.sitId! },
          { k: 'wait', ms: 14000 + Math.random() * 6000, emote: 'heart', emoteEveryMs: 12000 },
          { k: 'stand', spotId: scene.sitId! },
          go(sit.x + (role === 0 ? -56 : 56), sit.y + 46, 12000),
        ];
        return steps;
      });
    }
    case 'dance':
      return parts.map((_, role) => [
        go(scene.spots[role][0], scene.spots[role][1]),
        facePartner(),
        { k: 'sync' },
        { k: 'wait', ms: 26000, lines: lines('dance', role), chatEveryMs: 7000, emote: 'dance', emoteEveryMs: 2800 },
        { k: 'fx', fx: { t: 'emote', emote: 'heart' } },
        { k: 'wait', ms: 1200 },
      ]);
    case 'pose':
      return parts.map((_, role) => [
        go(scene.spots[role][0], scene.spots[role][1]),
        faceDir(scene.faceDir!),
        { k: 'sync' },
        { k: 'wait', ms: 17000, lines: lines('pose', role), chatEveryMs: 5600, emote: 'jump', emoteEveryMs: 5200 },
        { k: 'fx', fx: { t: 'emote', emote: 'heart' } },
        { k: 'wait', ms: 1200 },
      ]);
    case 'stroll': {
      const loop = scene.spots;
      return parts.map((_, role) => {
        const off: Pt = role === 0 ? [0, 0] : [44, 28];
        const steps: LifeStep[] = [
          go(loop[0][0] + off[0], loop[0][1] + off[1]),
          { k: 'sync' },
        ];
        for (let i = 1; i < loop.length; i += 1) {
          steps.push({ k: 'wait', ms: 2600, lines: lines('stroll', role), chatEveryMs: 2800 });
          steps.push(go(loop[i][0] + off[0], loop[i][1] + off[1]));
        }
        steps.push({ k: 'wait', ms: 3200, lines: lines('stroll', role), chatEveryMs: 3000 });
        return steps;
      });
    }
    default:
      return parts.map(() => []);
  }
}

let itemSeq = 0;
function snackItem(kind: ItemKind): Item {
  return { id: 'npc-item-' + ++itemSeq + '-' + Math.floor(Math.random() * 1e6), kind, variant: 'classic' };
}
function harvestItem(kind: ItemKind): Item {
  const variants = kind in HARVEST ? HARVEST[kind as keyof typeof HARVEST].variants : ['classic'];
  return { id: 'npc-item-' + ++itemSeq + '-' + Math.floor(Math.random() * 1e6), kind, variant: variants[Math.floor(Math.random() * variants.length)] };
}

// --------------------------------------------------------------- stepping ---

const PHYSICAL = new Set(['badminton', 'frisbee', 'kite', 'dance', 'football']);
const MAX_ACTIVE = 10;

function dirTo(x: number, y: number, tx: number, ty: number): Dir {
  const dx = tx - x;
  const dy = ty - y;
  return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
}

function partnerOf(env: LifeEnv, npc: LifeNpc): LifeNpc | undefined {
  return npc.partnerId ? env.npcs.find((n) => n.id === npc.partnerId) : undefined;
}

function stepAlong(env: LifeEnv, npc: LifeNpc, tx: number, ty: number, dt: number): boolean {
  const dx = tx - npc.x;
  const dy = ty - npc.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 10) {
    npc.moving = false;
    npc.stuckTicks = 0;
    return true;
  }
  let vx = dx / dist;
  let vy = dy / dist;
  const push = env.avoid?.(npc);
  if (push && (push.x !== 0 || push.y !== 0)) {
    vx += push.x * 1.6;
    vy += push.y * 1.6;
    const len = Math.hypot(vx, vy) || 1;
    vx /= len;
    vy /= len;
  }
  const step = npc.speed * dt;
  const moved = moveWithCollision(npc.x, npc.y, vx * step, vy * step, 13);
  const gained = Math.hypot(moved.x - npc.x, moved.y - npc.y);
  npc.x = moved.x;
  npc.y = moved.y;
  npc.dir = dirTo(npc.x, npc.y, tx, ty);
  npc.moving = gained > 0.05;
  if (gained < 0.15) {
    npc.stuckTicks = (npc.stuckTicks ?? 0) + 1;
    if (npc.stuckTicks > 5) {
      // Wedged against an obstacle: sidestep sideways (alternating) and keep
      // walking. Giving up here made scene pairs start their activity
      // wherever they got stuck — often on a path, nowhere near the court.
      npc.stuckTicks = 0;
      npc.sideParity = ((npc.sideParity ?? 0) + 1) % 2;
      const s = npc.sideParity ? 1 : -1;
      const m = moveWithCollision(npc.x, npc.y, -vy * s * 46, vx * s * 46, 13);
      npc.x = m.x;
      npc.y = m.y;
      npc.moving = true;
      return false;
    }
  } else {
    npc.stuckTicks = 0;
  }
  return false;
}

function emitAction(env: LifeEnv, npc: LifeNpc, fx: Extract<LifeFx, { t: 'action' }>): void {
  env.emit(npc, fx);
}

/**
 * Park-wide recent-lines memory, keyed by the env's NPC array (stable for
 * the life of a park in the server, the worker and the solo client).
 * Without it, several residents in the same kind of scene at once would
 * speak the same line in the same second — "In you go. Nearly. There we
 * go." from three mouths at once was the giveaway that broke the spell.
 */
const recentLinesByNpcs = new WeakMap<LifeNpc[], Map<string, number>>();
const LINE_COOLDOWN_MS = 60_000;

/**
 * Picks the next line from `pool` (starting after the npc's last one) that
 * nobody in the park has said within the cooldown window, and remembers
 * it park-wide. Returns undefined when every line is on cooldown — the
 * caller stays silent this beat and retries shortly.
 */
function pickFreshLine(env: LifeEnv, npc: LifeNpc, pool: string[], now: number): string | undefined {
  let recent = recentLinesByNpcs.get(env.npcs);
  if (!recent) {
    recent = new Map();
    recentLinesByNpcs.set(env.npcs, recent);
  }
  if (recent.size > 300) {
    for (const [line, at] of recent) if (now - at >= LINE_COOLDOWN_MS) recent.delete(line);
  }
  const start = npc.lineIdx ?? 0;
  for (let i = 0; i < pool.length; i += 1) {
    const idx = start + i;
    const line = pool[idx % pool.length];
    const lastAt = recent.get(line);
    if (lastAt === undefined || now - lastAt >= LINE_COOLDOWN_MS) {
      recent.set(line, now);
      npc.lineIdx = idx + 1;
      return line;
    }
  }
  npc.lineIdx = start + pool.length;
  return undefined;
}

function endPlan(npc: LifeNpc, now: number): void {
  const wasGreet = npc.activity === 'greet';
  npc.plan = undefined;
  npc.mode = 'wander';
  npc.target = undefined;
  npc.moving = false;
  npc.activity = undefined;
  npc.partnerId = undefined;
  npc.sceneId = undefined;
  npc.syncReady = false;
  npc.stepKey = undefined;
  npc.target = undefined;
  npc.wpIdx = undefined;
  npc.waitUntil = now + 1200 + Math.random() * 2800;
  npc.freeAt = now + (wasGreet ? 5000 : 6000 + Math.random() * 16000);
}

function initStep(env: LifeEnv, npc: LifeNpc, step: LifeStep, now: number): void {
  switch (step.k) {
    case 'go': {
      const dist = Math.hypot(step.x - npc.x, step.y - npc.y);
      const bySpeed = (dist / Math.max(30, npc.speed)) * 1000 + 7000;
      npc.stepUntil = now + (step.timeoutMs ?? Math.min(120000, Math.max(8000, bySpeed)));
      npc.stuckTicks = 0;
      npc.detourX = undefined;
      npc.detourY = undefined;
      npc.goBest = Infinity;
      npc.goCheckAt = now + 5000;
      break;
    }
    case 'wait':
      npc.stepUntil = now + step.ms;
      npc.nextChatAt = now + 1100 + (npc.role ?? 0) * 1600;
      npc.nextFxAt = now + 650;
      npc.nextEmoteAt = now + 900 + (npc.role ?? 0) * ((step.emoteEveryMs ?? 6000) / 2);
      // Start at a random line in the pool: two residents beginning the same
      // scene at the same moment no longer open with the identical line.
      npc.lineIdx = step.lines?.length ? Math.floor(Math.random() * step.lines.length) : 0;
      break;
    case 'sync':
      // Not ready until this resident actually stands on its spot: a `go`
      // step that timed out must not start badminton in the middle of a path.
      npc.syncReady = false;
      npc.syncExtends = 0;
      npc.stepUntil = now + 60000;
      break;
    default:
      break;
  }
  void env;
}

function processPlan(env: LifeEnv, npc: LifeNpc, dt: number, now: number): void {
  const plan = npc.plan;
  if (!plan) return;
  for (let guard = 0; guard < 10; guard += 1) {
    if ((npc.stepIdx ?? 0) >= plan.length) {
      endPlan(npc, now);
      return;
    }
    const step = plan[npc.stepIdx ?? 0];
    const key = (npc.planSeq ?? 0) + ':' + (npc.stepIdx ?? 0);
    if (npc.stepKey !== key) {
      npc.stepKey = key;
      initStep(env, npc, step, now);
    }
    const advance = () => {
      npc.stepIdx = (npc.stepIdx ?? 0) + 1;
    };
    switch (step.k) {
      case 'go': {
        if (now >= (npc.stepUntil ?? 0)) {
          npc.moving = false;
          advance();
          continue;
        }
        const detouring = npc.detourX !== undefined;
        const tx = detouring ? (npc.detourX as number) : step.x;
        const ty = detouring ? (npc.detourY as number) : step.y;
        if (stepAlong(env, npc, tx, ty, dt)) {
          if (!detouring) {
            advance();
            continue;
          }
          npc.detourX = undefined;
          npc.detourY = undefined;
          npc.goBest = Infinity;
          npc.goCheckAt = now + 5000;
          return;
        }
        if (!detouring) {
          // Progress watchdog: sliding along an obstacle can keep an NPC
          // "moving" forever without getting closer. If the distance to the
          // target stops improving, detour around the obstacle's side.
          const d = Math.hypot(step.x - npc.x, step.y - npc.y);
          if (d < (npc.goBest ?? Infinity) - 30) {
            npc.goBest = d;
            npc.goCheckAt = now + 5000;
          } else if (now >= (npc.goCheckAt ?? 0)) {
            npc.sideParity = ((npc.sideParity ?? 0) + 1) % 2;
            const s = npc.sideParity ? 1 : -1;
            const dx = step.x - npc.x;
            const dy = step.y - npc.y;
            const len = Math.hypot(dx, dy) || 1;
            npc.detourX = npc.x + (-dy / len) * s * 230 + (dx / len) * 90;
            npc.detourY = npc.y + (dx / len) * s * 230 + (dy / len) * 90;
            npc.goBest = Infinity;
            npc.goCheckAt = now + 8000;
          }
        }
        return;
      }
      case 'face': {
        const p = partnerOf(env, npc);
        if (step.partner && p) npc.dir = dirTo(npc.x, npc.y, p.x, p.y);
        else if (step.x !== undefined && step.y !== undefined) npc.dir = dirTo(npc.x, npc.y, step.x, step.y);
        else if (step.dir) npc.dir = step.dir;
        npc.moving = false;
        advance();
        break;
      }
      case 'sync': {
        // Wait for every peer sharing this scene, so a 2v2 only starts once
        // all four have reached the pitch — not just one teammate. Anyone
        // whose walk timed out keeps heading for their spot here instead of
        // beginning the game wherever they got wedged.
        const p = partnerOf(env, npc);
        const peers = env.npcs.filter((n) => n !== npc && n.plan && n.sceneId && n.sceneId === npc.sceneId);
        const scene = npc.sceneId ? SCENE_BY_ID.get(npc.sceneId) : undefined;
        const spot = scene?.spots[Math.min(npc.role ?? 0, scene.spots.length - 1)];
        const stray = Math.hypot((spot?.[0] ?? npc.x) - npc.x, (spot?.[1] ?? npc.y) - npc.y);
        if (spot && stray > 16) {
          npc.syncReady = false;
          if (!stepAlong(env, npc, spot[0], spot[1], dt)) return;
        }
        npc.syncReady = true;
        if (p) npc.dir = dirTo(npc.x, npc.y, p.x, p.y);
        npc.moving = false;
        const waiting = peers.length > 0 && !peers.every((n) => n.syncReady);
        if (!waiting) advance();
        else if (now >= (npc.stepUntil ?? 0)) {
          // Partner still travelling (slow feet, long walk): wait a little
          // longer instead of starting the scene wherever we happen to be
          // standing — roadside badminton helps nobody.
          const far = peers.filter((n) => Math.hypot(n.x - npc.x, n.y - npc.y) > 300);
          if (far.length && (npc.syncExtends ?? 0) < 3) {
            npc.syncExtends = (npc.syncExtends ?? 0) + 1;
            npc.stepUntil = now + 30000;
            return;
          }
          if (far.length) {
            // Someone never made it: dissolve the scene instead of playing
            // wherever we are standing. Everyone wanders off and re-picks later.
            endPlan(npc, now);
            for (const peer of peers) if (peer.plan) endPlan(peer, now);
            return;
          }
          advance();
        } else return;
        break;
      }
      case 'sit': {
        const spot = SIT[step.spotId];
        if (spot) {
          npc.x = spot.x;
          npc.y = spot.y;
        }
        npc.moving = false;
        emitAction(env, npc, { t: 'action', action: 'sit', target: step.spotId });
        advance();
        break;
      }
      case 'stand': {
        emitAction(env, npc, { t: 'action', action: 'stand', target: step.spotId });
        const spot = SIT[step.spotId];
        if (spot) {
          const exits: Pt[] = [
            [spot.x, spot.y + 30], [spot.x, spot.y + 44], [spot.x - 36, spot.y + 20],
            [spot.x + 36, spot.y + 20], [spot.x, spot.y - 44],
          ];
          for (const [ex, ey] of exits) {
            if (isWalkable(ex, ey, 13)) {
              npc.x = ex;
              npc.y = ey;
              break;
            }
          }
        }
        advance();
        break;
      }
      case 'fx': {
        env.emit(npc, step.fx);
        advance();
        break;
      }
      case 'wait': {
        npc.moving = false;
        if (step.lines?.length && now >= (npc.nextChatAt ?? 0)) {
          const partner = partnerOf(env, npc);
          const line = pickFreshLine(env, npc, step.lines, now);
          if (line !== undefined) {
            env.emit(
              npc,
              line.includes('{name}')
                ? { t: 'chat', text: line, partner: partner?.name ?? npc.name }
                : { t: 'chat', text: line },
            );
            npc.nextChatAt = now + (step.chatEveryMs ?? 5000) * (0.8 + Math.random() * 0.45);
          } else {
            // Every line in this pool was said park-wide moments ago:
            // stay quiet and retry soon instead of echoing someone else.
            npc.nextChatAt = now + Math.min(3000, (step.chatEveryMs ?? 5000) / 2);
          }
        }
        if (step.fx && now >= (npc.nextFxAt ?? 0)) {
          let item: Item | undefined;
          if (step.fx.action === 'buy') item = snackItem(step.fx.itemKind ?? 'popcorn');
          else if (step.fx.action === 'pick') item = harvestItem(step.fx.itemKind ?? 'apple');
          emitAction(env, npc, { t: 'action', action: step.fx.action, target: step.fx.target, item });
          npc.nextFxAt = now + step.fx.everyMs * (0.85 + Math.random() * 0.3);
        }
        if (step.emote && now >= (npc.nextEmoteAt ?? 0)) {
          env.emit(npc, { t: 'emote', emote: step.emote });
          npc.nextEmoteAt = now + (step.emoteEveryMs ?? 6000) * (0.85 + Math.random() * 0.3);
        }
        if (now >= (npc.stepUntil ?? 0)) advance();
        else return;
        break;
      }
    }
  }
}

function tryGreet(env: LifeEnv, npc: LifeNpc, now: number): boolean {
  if (now < (npc.greetAt ?? 0)) return false;
  for (const other of env.npcs) {
    if (other === npc || other.plan || other.vendor || now < (other.greetAt ?? 0)) continue;
    const d = Math.hypot(other.x - npc.x, other.y - npc.y);
    if (d < 44 || d > 135) continue;
    if (Math.random() > 0.12) continue;
    const dur = 4500 + Math.random() * 2500;
    const assign = (n: LifeNpc, role: number) => {
      n.plan = [
        { k: 'face', partner: true },
        ...(role === 0 ? [emoteStep('wave')] : []),
        { k: 'wait', ms: dur, lines: splitLines('greet', role, false), chatEveryMs: 2700 },
      ];
      n.planSeq = (n.planSeq ?? 0) + 1;
      n.stepIdx = 0;
      n.stepKey = undefined;
      n.mode = 'plan';
      n.role = role;
      n.activity = 'greet';
      n.partnerId = role === 0 ? other.id : npc.id;
      n.sceneId = 'greet';
      n.target = undefined;
      n.moving = false;
      n.greetAt = now + 90000 + Math.random() * 60000;
      n.syncReady = false;
    };
    assign(npc, 0);
    assign(other, 1);
    return true;
  }
  return false;
}

function vendorStep(env: LifeEnv, npc: LifeNpc, now: number): void {
  npc.moving = false;
  if (now < npc.waitUntil) return;
  const roll = Math.random();
  if (roll < 0.5) {
    const line = pickFreshLine(env, npc, LINES.vendor, now);
    if (line) env.emit(npc, { t: 'chat', text: line });
    npc.dir = 'down';
  } else if (roll < 0.72) {
    env.emit(npc, { t: 'emote', emote: Math.random() < 0.6 ? 'wave' : 'heart' });
    npc.dir = 'down';
  } else {
    // A glance down the lane, then back to the counter.
    npc.dir = (['left', 'right', 'down'] as Dir[])[Math.floor(Math.random() * 3)];
  }
  npc.waitUntil = now + 7000 + Math.random() * 11000;
}

function wanderStep(env: LifeEnv, npc: LifeNpc, dt: number, now: number): void {
  if (!npc.target) {
    if (now < npc.waitUntil) {
      npc.moving = false;
      return;
    }
    if (tryGreet(env, npc, now)) return;
    // Score a few waypoints instead of taking one at random. Travel distance
    // matters, but other residents' current goals matter more: without the
    // crowding penalty the plaza cast kept picking the same two lamp posts
    // and arrived as a pack. Claimed waypoints are skipped outright.
    const claimed = new Set(env.npcs.map((n) => n.wpIdx).filter((v): v is number => v !== undefined));
    const home = npc.home ?? npc;
    const near = (i: number, radius: number): boolean => {
      const [x, y] = NPC_WAYPOINTS[i];
      return Math.hypot(x - npc.x, y - npc.y) < radius;
    };
    const localIdx = NPC_WAYPOINTS.map((_, i) => i).filter((i) => !claimed.has(i) && near(i, 1700));
    const globalIdx = NPC_WAYPOINTS.map((_, i) => i).filter(
      (i) => !claimed.has(i) && Math.hypot(NPC_WAYPOINTS[i][0] - home.x, NPC_WAYPOINTS[i][1] - home.y) < 2300,
    );
    const pool = localIdx.length && Math.random() < 0.72 ? localIdx : globalIdx.length ? globalIdx : localIdx;
    if (!pool.length) {
      npc.waitUntil = now + 900;
      return;
    }
    let best = pool[Math.floor(Math.random() * pool.length)];
    let bestScore = Infinity;
    for (let t = 0; t < Math.min(7, pool.length); t += 1) {
      const i = pool[Math.floor(Math.random() * pool.length)];
      const [x, y] = NPC_WAYPOINTS[i];
      let crowd = 0;
      for (const other of env.npcs) {
        if (other === npc) continue;
        const ox = other.target ? other.target.x : other.x;
        const oy = other.target ? other.target.y : other.y;
        const d = Math.hypot(ox - x, oy - y);
        if (d < 130) crowd += 3;
        else if (d < 280) crowd += 1;
      }
      const score = Math.hypot(x - npc.x, y - npc.y) * 0.55 + crowd * 240 + Math.random() * 340;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
    npc.wpIdx = best;
    const [bx, by] = NPC_WAYPOINTS[best];
    // Keep the random scatter on walkable ground; a jittered target inside a
    // collider made residents grind against it and slide up and down.
    let tx = bx;
    let ty = by;
    for (let tries = 0; tries < 6; tries += 1) {
      const nx = bx + (Math.random() * 60 - 30);
      const ny = by + (Math.random() * 30 - 15);
      if (isWalkable(nx, ny, 16)) {
        tx = nx;
        ty = ny;
        break;
      }
    }
    npc.target = { x: tx, y: ty };
    return;
  }
  if (stepAlong(env, npc, npc.target.x, npc.target.y, dt)) {
    npc.target = undefined;
    npc.wpIdx = undefined;
    npc.moving = false;
    npc.waitUntil = now + 500 + Math.random() * 2000;
  }
}

function assignScene(scene: SceneDef, parts: LifeNpc[], now: number): void {
  const plans = buildScene(scene, parts);
  parts.forEach((npc, role) => {
    npc.plan = plans[role];
    npc.planSeq = (npc.planSeq ?? 0) + 1;
    npc.stepIdx = 0;
    npc.stepKey = undefined;
    npc.mode = 'plan';
    npc.role = role;
    npc.activity = scene.kind;
    npc.sceneId = scene.id;
    // Partner links form a ring: for pairs each faces the other, and for a
    // 2v2 every player has a neighbour to face/sync with.
    npc.partnerId = parts.length > 1 ? parts[(role + 1) % parts.length].id : undefined;
    npc.target = undefined;
    npc.wpIdx = undefined;
    npc.moving = false;
    npc.syncReady = false;
    void now;
  });
}

function tryStartActivity(env: LifeEnv, now: number): void {
  const free = env.npcs.filter((n) => !n.plan && !n.vendor && now >= (n.freeAt ?? 0));
  if (!free.length) return;
  const busyScenes = new Set(env.npcs.map((n) => n.sceneId).filter(Boolean));
  const shuffled = [...SCENES].sort(() => Math.random() - 0.5).slice(0, 20);
  // The matchday pitch hosts one kickabout at a time; a second overlapping
  // 1v1 would muddle the same painted goals.
  const pitchBusy = env.npcs.some((n) => n.activity === 'football');
  let best: { scene: SceneDef; leader: LifeNpc; partners: LifeNpc[]; score: number } | null = null;
  for (const scene of shuffled) {
    if (busyScenes.has(scene.id)) continue;
    const physical = PHYSICAL.has(scene.kind);
    const football = scene.kind === 'football';
    if (football && pitchBusy) continue;
    // Whoever is closest to this spot takes the lead. Picking a leader by
    // proximity (rather than at random) is what keeps a particular court or
    // the pitch in use instead of only the lawns next to one lucky resident.
    let leader: LifeNpc | null = null;
    let dLeader = Infinity;
    for (const cand of free) {
      if (physical && wheeled(cand)) continue;
      const d = Math.hypot(cand.x - scene.x, cand.y - scene.y);
      if (d < dLeader) {
        dLeader = d;
        leader = cand;
      }
    }
    if (!leader) continue;
    if (scene.kind === 'scarf' && dLeader > 2600) continue;
    const want = scene.need - 1;
    // Venue games are the park's fixtures, so they recruit from across the
    // lawns — a four-person 2v2 should not need four neighbours standing by.
    const reach = football || scene.need === 4 ? 5400 : scene.kind === 'scarf' ? 2400 : 3800;
    const partners = free
      .filter((cand) => cand !== leader && !cand.vendor && !(physical && wheeled(cand)))
      .map((cand) => ({ cand, d: Math.hypot(cand.x - scene.x, cand.y - scene.y) }))
      .filter(({ d }) => d < reach)
      .sort((a, b) => a.d - b.d)
      .slice(0, want)
      .map(({ cand }) => cand);
    // A pair scene may run solo (pairOk); a four-hander needs its full cast.
    if (partners.length < want && !(scene.need === 2 && scene.pairOk)) continue;
    // Paired lawn games (badminton/frisbee/dance/football) should feel like
    // fixtures of the park, not rare sightings — give them a strong home
    // advantage when partners are available, or the courts sit empty. The
    // pitch is a destination, so it gets the biggest pull of all.
    const homeBonus = partners.length ? (football ? 4200 : physical ? 1500 : 0) : 0;
    // Average partner distance keeps a full 2v2 from paying four times for
    // the same trip.
    const partnerDist = partners.length
      ? partners.reduce((sum, p) => sum + Math.hypot(p.x - scene.x, p.y - scene.y), 0) / partners.length
      : 0;
    const score = dLeader + partnerDist + Math.random() * 700 - homeBonus;
    if (!best || score < best.score) best = { scene, leader, partners, score };
  }
  if (!best) return;
  const parts = [best.leader, ...best.partners];
  assignScene(best.scene, parts, now);
}

/** Stagger each resident's first activity so the lawns don't all erupt at once. */
export function initLife(npc: LifeNpc, now: number): void {
  npc.mode = 'wander';
  npc.home = { x: npc.x, y: npc.y };
  npc.freeAt = now + 2000 + Math.random() * 12000;
  npc.greetAt = now + 15000 + Math.random() * 45000;
  if (npc.vendor) npc.waitUntil = now + 2500 + Math.random() * 9000;
}

/** Advance every resident by dtMs of park time, emitting effects via env.emit. */
export function stepLife(env: LifeEnv, dtMs: number, now: number): void {
  const dt = Math.max(0, dtMs / 1000);
  const busy = env.npcs.reduce((n, npc) => n + (npc.plan ? 1 : 0), 0);
  if (busy < MAX_ACTIVE && Math.random() < 0.3) tryStartActivity(env, now);
  for (const npc of env.npcs) {
    if (npc.vendor) vendorStep(env, npc, now);
    else if (npc.plan) processPlan(env, npc, dt, now);
    else wanderStep(env, npc, dt, now);
  }
}
