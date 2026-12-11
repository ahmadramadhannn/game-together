import Phaser from 'phaser';
import { canvasOf, ellipse, fillAt, rr, shade, strokeAt, type Ctx } from './art';
import { EAST_POND, PROPS, moveWithCollision, type PropDef } from './world';

/**
 * The park's wildlife: cats prowling the lawns, dogs trotting the lanes,
 * squirrels dashing between their home trees, songbirds circling overhead,
 * butterflies over the flower beds and ducklings on the East Gardens pond.
 *
 * Like the west pond's ducks and the drifting petals, wildlife is local
 * ambience — every visitor's park is alive with the same cast, each animal
 * simply spotted at a slightly different moment. Ground animals keep to
 * walkable ground via the same collision slide the visitors use.
 */

const INK = '#34263f';

function addTexture(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement): void {
  if (!scene.textures.exists(key)) scene.textures.addCanvas(key, canvas);
}

function shadow(ctx: Ctx, w: number, h: number, cy: number): void {
  fillAt(ctx, 'rgba(52,38,63,0.18)', () => ellipse(ctx, w / 2, cy, w * 0.3, 4));
}

// ------------------------------------------------------------------ cats ---

function catTexture(coat: string, opts: { stripes?: boolean; sitting?: boolean } = {}): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(60, 46);
  const dark = shade(coat, -32);
  shadow(ctx, 60, 46, 42);
  if (opts.sitting) {
    // Haunched cat: big hindquarter, upright front legs, curled-up tail.
    fillAt(ctx, coat, () => ellipse(ctx, 28, 32, 17, 12));
    fillAt(ctx, dark, () => ellipse(ctx, 16, 36, 9, 6));
    fillAt(ctx, coat, () => {
      ctx.moveTo(36, 18);
      ctx.lineTo(44, 22);
      ctx.lineTo(45, 40);
      ctx.lineTo(37, 40);
      ctx.closePath();
    });
    strokeAt(ctx, coat, 5, () => {
      ctx.moveTo(14, 36);
      ctx.quadraticCurveTo(4, 34, 8, 26);
      ctx.quadraticCurveTo(10, 22, 15, 24);
    });
    catHead(ctx, 40, 13, coat, dark, opts.stripes);
    return canvas;
  }
  // Walking cat, tail held high.
  strokeAt(ctx, coat, 5, () => {
    ctx.moveTo(13, 26);
    ctx.quadraticCurveTo(4, 16, 8, 6);
    ctx.quadraticCurveTo(10, 2, 14, 4);
  });
  fillAt(ctx, coat, () => ellipse(ctx, 30, 27, 19, 10));
  for (const x of [20, 38]) {
    fillAt(ctx, dark, () => rr(ctx, x, 32, 5, 10, 2));
  }
  if (opts.stripes) {
    strokeAt(ctx, dark, 3, () => {
      ctx.moveTo(24, 19);
      ctx.lineTo(25, 27);
      ctx.moveTo(33, 18);
      ctx.lineTo(34, 27);
    });
  }
  catHead(ctx, 47, 18, coat, dark, opts.stripes);
  return canvas;
}

function catHead(ctx: Ctx, x: number, y: number, coat: string, dark: string, stripes?: boolean): void {
  fillAt(ctx, coat, () => {
    ctx.moveTo(x - 8, y - 4);
    ctx.lineTo(x - 9, y - 13);
    ctx.lineTo(x - 2, y - 8);
    ctx.closePath();
    ctx.moveTo(x + 3, y - 8);
    ctx.lineTo(x + 9, y - 13);
    ctx.lineTo(x + 9, y - 3);
    ctx.closePath();
  });
  fillAt(ctx, '#e8a0a8', () => {
    ctx.moveTo(x - 7, y - 9);
    ctx.lineTo(x - 3, y - 8);
    ctx.lineTo(x - 7, y - 6);
    ctx.closePath();
  });
  fillAt(ctx, coat, () => ellipse(ctx, x, y, 10, 9));
  if (stripes) {
    strokeAt(ctx, dark, 2, () => {
      ctx.moveTo(x - 3, y - 8);
      ctx.lineTo(x - 3, y - 5);
      ctx.moveTo(x + 2, y - 8);
      ctx.lineTo(x + 2, y - 5);
    });
  }
  fillAt(ctx, INK, () => ellipse(ctx, x + 4, y - 1, 1.7, 2.2));
  fillAt(ctx, '#e88a96', () => ellipse(ctx, x + 9, y + 2, 1.8, 1.4));
  strokeAt(ctx, 'rgba(255,255,255,0.75)', 0.8, () => {
    ctx.moveTo(x + 6, y + 2);
    ctx.lineTo(x + 14, y);
    ctx.moveTo(x + 6, y + 4);
    ctx.lineTo(x + 13, y + 6);
  });
}

// ------------------------------------------------------------------ dogs ---

function dogTexture(coat: string, ear: string, opts: { spots?: boolean } = {}): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(74, 52);
  const dark = shade(coat, -26);
  shadow(ctx, 74, 52, 47);
  // Tail up and wagging-ready.
  strokeAt(ctx, coat, 6, () => {
    ctx.moveTo(8, 24);
    ctx.quadraticCurveTo(1, 12, 6, 4);
  });
  fillAt(ctx, coat, () => ellipse(ctx, 36, 28, 24, 12));
  if (opts.spots) {
    fillAt(ctx, ear, () => {
      ellipse(ctx, 30, 25, 7, 5, 0.4);
      ellipse(ctx, 46, 30, 5, 4, -0.3);
    });
  }
  for (const x of [22, 32, 44, 54]) {
    fillAt(ctx, dark, () => rr(ctx, x, 34, 6, 13, 3));
  }
  // Head with snout and a floppy ear.
  fillAt(ctx, coat, () => ellipse(ctx, 58, 19, 12, 10));
  fillAt(ctx, coat, () => ellipse(ctx, 68, 23, 7, 5));
  fillAt(ctx, INK, () => ellipse(ctx, 74, 21, 2.6, 2.2));
  fillAt(ctx, ear, () => ellipse(ctx, 52, 16, 5, 9, 0.35));
  fillAt(ctx, INK, () => ellipse(ctx, 61, 17, 2, 2.6));
  fillAt(ctx, '#c8434f', () => rr(ctx, 50, 26, 7, 5, 2));
  fillAt(ctx, '#ffd94a', () => ellipse(ctx, 53, 32, 2, 2));
  return canvas;
}

// --------------------------------------------------------------- squirrel ---

function squirrelTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(46, 52);
  const fur = '#c97e4e';
  const dark = shade(fur, -30);
  shadow(ctx, 46, 52, 48);
  // The great tail, held up behind the body.
  fillAt(ctx, fur, () => {
    ctx.moveTo(16, 44);
    ctx.quadraticCurveTo(2, 30, 8, 14);
    ctx.quadraticCurveTo(12, 3, 22, 4);
    ctx.quadraticCurveTo(30, 6, 29, 16);
    ctx.quadraticCurveTo(28, 28, 22, 36);
    ctx.closePath();
  });
  fillAt(ctx, '#e8b98a', () => {
    ctx.moveTo(17, 40);
    ctx.quadraticCurveTo(10, 28, 14, 16);
    ctx.quadraticCurveTo(17, 9, 22, 10);
    ctx.quadraticCurveTo(24, 20, 21, 32);
    ctx.closePath();
  });
  // Upright body, cream belly, head with ear tufts.
  fillAt(ctx, fur, () => ellipse(ctx, 28, 32, 11, 14, -0.15));
  fillAt(ctx, '#f7e3c2', () => ellipse(ctx, 31, 34, 7, 10, -0.15));
  fillAt(ctx, dark, () => ellipse(ctx, 33, 37, 7, 3.4, 0.2));
  fillAt(ctx, fur, () => ellipse(ctx, 30, 15, 9, 8));
  fillAt(ctx, fur, () => {
    ctx.moveTo(24, 10);
    ctx.lineTo(22, 2);
    ctx.lineTo(28, 7);
    ctx.closePath();
    ctx.moveTo(33, 7);
    ctx.lineTo(37, 1);
    ctx.lineTo(38, 10);
    ctx.closePath();
  });
  fillAt(ctx, INK, () => ellipse(ctx, 33, 14, 1.8, 2.2));
  fillAt(ctx, '#34263f', () => ellipse(ctx, 38, 18, 1.8, 1.4));
  fillAt(ctx, fur, () => ellipse(ctx, 33, 28, 3.4, 6, 0.5));
  return canvas;
}

// ------------------------------------------------------------ bird / wings ---

function birdTexture(body: string, belly: string, wingsUp: boolean): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(44, 30);
  // Tail feathers.
  fillAt(ctx, shade(body, -24), () => {
    ctx.moveTo(12, 16);
    ctx.lineTo(2, 12);
    ctx.lineTo(3, 19);
    ctx.lineTo(12, 20);
    ctx.closePath();
  });
  fillAt(ctx, body, () => ellipse(ctx, 22, 17, 13, 8, -0.1));
  fillAt(ctx, belly, () => ellipse(ctx, 27, 20, 8, 5, -0.1));
  // Wing: raised on one frame, swept down on the other.
  fillAt(ctx, shade(body, -18), () =>
    wingsUp ? ellipse(ctx, 20, 8, 13, 5, -0.7) : ellipse(ctx, 20, 24, 13, 5, 0.7),
  );
  fillAt(ctx, body, () => ellipse(ctx, 33, 13, 7, 6));
  fillAt(ctx, '#f29b38', () => {
    ctx.moveTo(39, 12);
    ctx.lineTo(45, 14);
    ctx.lineTo(39, 16);
    ctx.closePath();
  });
  fillAt(ctx, INK, () => ellipse(ctx, 35, 12, 1.5, 1.8));
  return canvas;
}

function butterflyTexture(color: string, open: boolean): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(32, 26);
  const wing = (cx: number, cy: number, rx: number, ry: number, rot: number) =>
    fillAt(ctx, color, () => ellipse(ctx, cx, cy, rx, ry, rot));
  if (open) {
    wing(9, 9, 8, 5, -0.6);
    wing(23, 9, 8, 5, 0.6);
    wing(10, 17, 6, 4, 0.5);
    wing(22, 17, 6, 4, -0.5);
  } else {
    wing(13, 11, 3, 9, 0.25);
    wing(19, 11, 3, 9, -0.25);
  }
  fillAt(ctx, INK, () => ellipse(ctx, 16, 13, 2.2, 7));
  strokeAt(ctx, INK, 1.1, () => {
    ctx.moveTo(16, 6);
    ctx.quadraticCurveTo(12, 2, 9, 2);
    ctx.moveTo(16, 6);
    ctx.quadraticCurveTo(20, 2, 23, 2);
  });
  return canvas;
}

function ducklingTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(44, 32);
  fillAt(ctx, '#ffd98a', () => ellipse(ctx, 21, 21, 12, 8));
  fillAt(ctx, '#f0b95b', () => ellipse(ctx, 19, 24, 8, 4));
  fillAt(ctx, '#ffd98a', () => ellipse(ctx, 31, 12, 7, 7));
  fillAt(ctx, '#ffb347', () => {
    ctx.moveTo(37, 11);
    ctx.lineTo(44, 13);
    ctx.lineTo(37, 15);
    ctx.closePath();
  });
  fillAt(ctx, INK, () => ellipse(ctx, 33, 11, 1.4, 1.6));
  fillAt(ctx, 'rgba(255,255,255,0.55)', () => ellipse(ctx, 24, 17, 5, 2.6, -0.4));
  return canvas;
}

// ------------------------------------------------------------------- data ---

interface RoamerDef {
  home: [number, number];
  radius: number;
  speed: number;
  coat: string;
}

const CATS: (RoamerDef & { stripes?: boolean })[] = [
  { home: [980, 1180], radius: 240, speed: 44, coat: '#e8a558', stripes: true },
  { home: [2850, 1250], radius: 280, speed: 40, coat: '#5b5f6b' },
  { home: [3400, 1680], radius: 260, speed: 46, coat: '#f0e4cf' },
  { home: [950, 2520], radius: 300, speed: 42, coat: '#453f4f' },
  { home: [1900, 2320], radius: 240, speed: 38, coat: '#c97b4a', stripes: true },
  { home: [1580, 900], radius: 300, speed: 44, coat: '#93aebf' },
  { home: [7000, 4700], radius: 300, speed: 42, coat: '#8a6f4d', stripes: true },
  { home: [1300, 4700], radius: 320, speed: 40, coat: '#d9c9a8' },
];

const DOGS: (RoamerDef & { ear: string; spots?: boolean })[] = [
  { home: [1450, 1650], radius: 340, speed: 82, coat: '#b57e4f', ear: '#7c5233' },
  { home: [2250, 1300], radius: 320, speed: 76, coat: '#e6d3ae', ear: '#a97c51', spots: true },
  { home: [4050, 1850], radius: 360, speed: 88, coat: '#6b4a35', ear: '#3f2d20' },
  { home: [1250, 2780], radius: 340, speed: 80, coat: '#dedbd4', ear: '#8f8f8f' },
  { home: [760, 880], radius: 300, speed: 84, coat: '#a56a42', ear: '#6e4526' },
  { home: [7600, 1700], radius: 340, speed: 80, coat: '#c9a06a', ear: '#7c5233', spots: true },
  { home: [1300, 5400], radius: 340, speed: 78, coat: '#9b8b7a', ear: '#5f5245' },
];

const BIRD_LOOPS: { c: [number, number]; r: number; speed: number; body: string; belly: string }[] = [
  { c: [1300, 1000], r: 520, speed: 0.11, body: '#6db3e8', belly: '#dcefff' },
  { c: [470, 1400], r: 360, speed: 0.14, body: '#e85d5d', belly: '#ffd9d9' },
  { c: [3520, 1000], r: 430, speed: 0.12, body: '#f2c14e', belly: '#fff3cf' },
  { c: [1300, 2500], r: 560, speed: 0.1, body: '#7fb069', belly: '#eef7dc' },
  { c: [2000, 900], r: 400, speed: 0.13, body: '#9b8bd4', belly: '#e9e4ff' },
  { c: [3900, 2400], r: 460, speed: 0.11, body: '#6db3e8', belly: '#ffe3c2' },
  { c: [7600, 1200], r: 480, speed: 0.12, body: '#e88bb1', belly: '#ffe3ef' },
  { c: [7600, 3800], r: 540, speed: 0.1, body: '#58b7c9', belly: '#dcf6ff' },
  { c: [1300, 4500], r: 560, speed: 0.11, body: '#f2c14e', belly: '#fff3cf' },
];

const BUTTERFLY_COLORS = ['#ff9b8b', '#a9d6ff', '#ffd166', '#e3c6ff', '#ffb3d9'];

/** Tree-animal territories: squirrels work the trees of one grove each. */
const SQUIRREL_GROVES: ((t: PropDef) => boolean)[] = [
  (t) => t.x < 520, // west grove
  (t) => t.y > 1700 && t.y < 2000 && t.x < 2600, // the old south-gate trees
  (t) => t.x > 2600 && t.y < 1600, // East Gardens grove
  (t) => t.y > 2100 && t.y <= 3000, // South Gardens trees
  (t) => t.x > 4600 && t.y < 3000, // Far East Gardens trees
  (t) => t.x > 4600 && t.y >= 3000, // Far East lake grove
  (t) => t.y > 3000 && t.x <= 4600, // Deep South Gardens trees
];

interface Roamer {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  tx: number;
  ty: number;
  hx: number;
  hy: number;
  radius: number;
  speed: number;
  kind: 'cat' | 'dog';
  walkKey: string;
  sitKey?: string;
  state: 'walk' | 'pause';
  timer: number;
  phase: number;
}

interface Squirrel {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  trees: { x: number; y: number }[];
  state: 'nibble' | 'dash';
  tx: number;
  ty: number;
  timer: number;
  phase: number;
}

interface Floater {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  tx: number;
  ty: number;
  ax: number;
  ay: number;
  phase: number;
  flap: number;
  keys: [string, string];
  flapRate: number;
  speed: number;
}

export class Wildlife {
  private readonly roamers: Roamer[] = [];
  private readonly squirrels: Squirrel[] = [];
  private readonly birds: { img: Phaser.GameObjects.Image; loop: (typeof BIRD_LOOPS)[number]; angle: number; flap: number; keys: [string, string] }[] = [];
  private readonly butterflies: Floater[] = [];
  private readonly ducklings: { img: Phaser.GameObjects.Image; angle: number; speed: number; squash: number }[] = [];
  private player: { x: number; y: number; still: number } | null = null;
  private followCat: Roamer | null = null;

  /** The park passes the visitor's position + how long they've been
   *  standing still, so the nearest cat can come sit with them. */
  setPlayer(x: number, y: number, stillSeconds: number): void {
    this.player = { x, y, still: stillSeconds };
  }

  /** Live position of the cat nearest (x,y) — for lost-cat favors. */
  nearestCatPos(x: number, y: number): { x: number; y: number } | null {
    let best: Roamer | null = null;
    let bestD = Infinity;
    for (const a of this.roamers) {
      if (a.kind !== 'cat') continue;
      const d = Math.hypot(a.x - x, a.y - y);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    return best ? { x: best.x, y: best.y } : null;
  }

  constructor(scene: Phaser.Scene) {
    addTexture(scene, 'duckling', ducklingTexture());
    addTexture(scene, 'squirrel', squirrelTexture());

    CATS.forEach((def, i) => {
      const walkKey = 'cat-' + i;
      const sitKey = 'cat-sit-' + i;
      addTexture(scene, walkKey, catTexture(def.coat, { stripes: def.stripes }));
      addTexture(scene, sitKey, catTexture(def.coat, { stripes: def.stripes, sitting: true }));
      this.spawnRoamer(scene, def, 'cat', walkKey, sitKey);
    });
    DOGS.forEach((def, i) => {
      const walkKey = 'dog-' + i;
      addTexture(scene, walkKey, dogTexture(def.coat, def.ear, { spots: def.spots }));
      this.spawnRoamer(scene, def, 'dog', walkKey);
    });

    for (const grove of SQUIRREL_GROVES) {
      const trees = PROPS.filter((p) => p.kind === 'tree' && grove(p)).map((p) => ({ x: p.x, y: p.y }));
      if (!trees.length) continue;
      const start = trees[Math.floor(Math.random() * trees.length)];
      const img = scene.add.image(start.x + 14, start.y + 16, 'squirrel').setOrigin(0.5, 1);
      this.squirrels.push({
        img,
        x: start.x + 14,
        y: start.y + 16,
        trees,
        state: 'nibble',
        tx: start.x + 14,
        ty: start.y + 16,
        timer: 2 + Math.random() * 4,
        phase: Math.random() * Math.PI * 2,
      });
    }

    BIRD_LOOPS.forEach((loop, i) => {
      const up = 'bird-' + i + '-up';
      const down = 'bird-' + i + '-down';
      addTexture(scene, up, birdTexture(loop.body, loop.belly, true));
      addTexture(scene, down, birdTexture(loop.body, loop.belly, false));
      const img = scene.add.image(loop.c[0] + loop.r, loop.c[1], up).setOrigin(0.5, 0.5).setDepth(8600);
      this.birds.push({ img, loop, angle: (i / BIRD_LOOPS.length) * Math.PI * 2, flap: 0, keys: [up, down] });
    });

    const flowerBeds = PROPS.filter((p) => p.kind === 'flowers');
    const stride = Math.max(1, Math.floor(flowerBeds.length / 10));
    for (let i = 0; i < flowerBeds.length && this.butterflies.length < 10; i += stride) {
      const bed = flowerBeds[i];
      const color = BUTTERFLY_COLORS[this.butterflies.length % BUTTERFLY_COLORS.length];
      const open = 'bfly-' + this.butterflies.length + '-open';
      const shut = 'bfly-' + this.butterflies.length + '-shut';
      addTexture(scene, open, butterflyTexture(color, true));
      addTexture(scene, shut, butterflyTexture(color, false));
      const img = scene.add.image(bed.x, bed.y - 14, open).setOrigin(0.5, 0.5);
      this.butterflies.push({
        img,
        x: bed.x,
        y: bed.y - 14,
        tx: bed.x,
        ty: bed.y - 14,
        ax: bed.x,
        ay: bed.y - 10,
        phase: Math.random() * Math.PI * 2,
        flap: 0,
        keys: [open, shut],
        flapRate: 9,
        speed: 26,
      });
    }

    for (let i = 0; i < 2; i += 1) {
      const img = scene.add.image(EAST_POND.x, EAST_POND.y, 'duckling').setOrigin(0.5, 0.6).setDepth(EAST_POND.y - 4).setScale(0.85);
      this.ducklings.push({ img, angle: i * 2.4, speed: 0.14 + i * 0.03, squash: EAST_POND.rx * (0.42 + i * 0.12) });
    }
  }

  private spawnRoamer(scene: Phaser.Scene, def: RoamerDef, kind: Roamer['kind'], walkKey: string, sitKey?: string): void {
    const img = scene.add.image(def.home[0], def.home[1], walkKey).setOrigin(0.5, 0.94);
    this.roamers.push({
      img,
      x: def.home[0],
      y: def.home[1],
      tx: def.home[0],
      ty: def.home[1],
      hx: def.home[0],
      hy: def.home[1],
      radius: def.radius,
      speed: def.speed * (0.85 + Math.random() * 0.3),
      kind,
      walkKey,
      sitKey,
      state: 'pause',
      timer: Math.random() * 3,
      phase: Math.random() * Math.PI * 2,
    });
  }

  update(dt: number, time: number): void {
    // The closest cat (within calling distance) becomes the follower.
    this.followCat = null;
    if (this.player) {
      let best = 380;
      for (const a of this.roamers) {
        if (a.kind !== 'cat') continue;
        const d = Math.hypot(a.x - this.player.x, a.y - this.player.y);
        if (d < best) {
          best = d;
          this.followCat = a;
        }
      }
    }
    for (const a of this.roamers) this.updateRoamer(a, dt, time);
    for (const s of this.squirrels) this.updateSquirrel(s, dt, time);
    for (const b of this.birds) this.updateBird(b, dt, time);
    for (const f of this.butterflies) this.updateButterfly(f, dt, time);
    for (const d of this.ducklings) {
      d.angle += dt * d.speed;
      const x = EAST_POND.x + Math.cos(d.angle) * d.squash;
      const y = EAST_POND.y + Math.sin(d.angle) * d.squash * 0.55;
      d.img.setPosition(x, y + Math.sin(d.angle * 3) * 1.5);
      d.img.setFlipX(Math.cos(d.angle) < 0);
      d.img.setDepth(y - 2);
    }
  }

  private pickTarget(a: Roamer): void {
    const angle = Math.random() * Math.PI * 2;
    const dist = a.radius * (0.35 + Math.random() * 0.65);
    a.tx = a.hx + Math.cos(angle) * dist;
    a.ty = a.hy + Math.sin(angle) * dist * 0.8;
  }

  private updateRoamer(a: Roamer, dt: number, time: number): void {
    a.timer -= dt;
    // A cat that has claimed a still visitor pads over and sits with
    // them for as long as they stay put, then goes back to prowling.
    if (a === this.followCat && this.player && this.player.still > 2.5) {
      const tx = this.player.x + 52;
      const ty = this.player.y + 26;
      if (Math.hypot(tx - a.x, ty - a.y) > 26) {
        a.tx = tx;
        a.ty = ty;
        a.state = 'walk';
        a.timer = 30;
        if (a.sitKey) a.img.setTexture(a.walkKey);
      } else if (a.state === 'walk') {
        a.state = 'pause';
        a.timer = 2;
      } else {
        a.timer = Math.max(a.timer, 1.5);
      }
    }
    if (a.state === 'pause') {
      if (a.kind === 'cat' && a.sitKey && a.img.texture.key !== a.sitKey) a.img.setTexture(a.sitKey);
      // Dogs stay standing but shift their weight; cats sit and groom.
      const idleBob = a.kind === 'dog' ? Math.max(0, Math.sin(time * 2.2 + a.phase)) * 2 : 0;
      a.img.setPosition(a.x, a.y - idleBob);
      a.img.setDepth(a.y + 2);
      a.img.setScale(1, a.kind === 'cat' ? 1 - Math.max(0, Math.sin(time * 1.7 + a.phase)) * 0.03 : 1);
      if (a.timer <= 0) {
        a.state = 'walk';
        a.timer = 9; // give up on unreachable targets (fences, pond banks)
        this.pickTarget(a);
        if (a.kind === 'cat') a.img.setTexture(a.walkKey);
      }
      return;
    }
    const dx = a.tx - a.x;
    const dy = a.ty - a.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 7 || a.timer <= 0) {
      a.state = 'pause';
      a.timer = a.kind === 'cat' ? 2 + Math.random() * 5 : 1 + Math.random() * 2.5;
      return;
    }
    const step = (a.speed * dt) / dist;
    const moved = moveWithCollision(a.x, a.y, dx * step, dy * step, 10);
    a.x = moved.x;
    a.y = moved.y;
    if (Math.abs(dx) > 4) a.img.setFlipX(dx < 0);
    const bob = Math.abs(Math.sin(time * (a.kind === 'dog' ? 11 : 8) + a.phase)) * 2.4;
    a.img.setPosition(a.x, a.y - bob);
    a.img.setDepth(a.y + 2);
    a.img.setScale(1, 1);
  }

  private updateSquirrel(s: Squirrel, dt: number, time: number): void {
    s.timer -= dt;
    if (s.state === 'nibble') {
      // Upright at a tree base, nibbling, paws busy.
      s.img.setScale(1, 0.95 + Math.sin(time * 6 + s.phase) * 0.045);
      s.img.setPosition(s.x, s.y);
      s.img.setDepth(s.y + 2);
      if (s.timer <= 0) {
        const tree = s.trees[Math.floor(Math.random() * s.trees.length)];
        s.tx = tree.x + (Math.random() > 0.5 ? 16 : -16);
        s.ty = tree.y + 18;
        s.state = 'dash';
        s.timer = 5;
        s.img.setScale(1, 1);
      }
      return;
    }
    const dx = s.tx - s.x;
    const dy = s.ty - s.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 6 || s.timer <= 0) {
      s.state = 'nibble';
      s.timer = 2 + Math.random() * 5;
      s.x = s.tx;
      s.y = s.ty;
      return;
    }
    const step = Math.min(170 * dt, dist) / dist;
    const moved = moveWithCollision(s.x, s.y, dx * step, dy * step, 8);
    s.x = moved.x;
    s.y = moved.y;
    if (Math.abs(dx) > 3) s.img.setFlipX(dx < 0);
    const bob = Math.abs(Math.sin(time * 18 + s.phase)) * 3;
    s.img.setPosition(s.x, s.y - bob);
    s.img.setDepth(s.y + 2);
    s.img.setRotation(Math.sin(time * 18 + s.phase) * 0.08);
  }

  private updateBird(
    b: { img: Phaser.GameObjects.Image; loop: (typeof BIRD_LOOPS)[number]; angle: number; flap: number; keys: [string, string] },
    dt: number,
    time: number,
  ): void {
    b.angle += dt * b.loop.speed;
    b.flap += dt;
    if (b.flap > 0.17) {
      b.flap = 0;
      const next = b.img.texture.key === b.keys[0] ? b.keys[1] : b.keys[0];
      b.img.setTexture(next);
    }
    const x = b.loop.c[0] + Math.cos(b.angle) * b.loop.r;
    const y = b.loop.c[1] + Math.sin(b.angle) * b.loop.r * 0.34 + Math.sin(time * 2.1 + b.angle * 3) * 10;
    b.img.setPosition(x, y);
    // Face the way the loop carries them (counterclockwise seen from above).
    b.img.setFlipX(Math.sin(b.angle) > 0);
  }

  private updateButterfly(f: Floater, dt: number, time: number): void {
    f.flap += dt * f.flapRate;
    const frame = Math.sin(f.flap * Math.PI) > 0 ? f.keys[0] : f.keys[1];
    if (f.img.texture.key !== frame) f.img.setTexture(frame);
    const dx = f.tx - f.x;
    const dy = f.ty - f.y;
    if (Math.hypot(dx, dy) < 6) {
      const angle = Math.random() * Math.PI * 2;
      f.tx = f.ax + Math.cos(angle) * 130;
      f.ty = f.ay + Math.sin(angle) * 80;
    }
    const sway = Math.sin(time * 3 + f.phase) * 14;
    f.x += (dx * f.speed * dt) / Math.max(20, Math.hypot(dx, dy)) + sway * dt * 0.4;
    f.y += (dy * f.speed * dt) / Math.max(20, Math.hypot(dx, dy));
    const hover = f.y - 12 + Math.sin(time * 5 + f.phase) * 5;
    f.img.setPosition(f.x, hover);
    f.img.setDepth(f.y + 20);
  }
}
