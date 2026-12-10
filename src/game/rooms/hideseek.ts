import Phaser from 'phaser';
import { canvasOf, ellipse, fillAt, rgba, rr, strokeAt } from '../art';
import { CharacterView, type Actor } from '../character-view';
import { STAFF } from '../../shared/staff';
import type { GameHudState } from '../park';
import type { GameId } from '../games/booths';
import { RoomGame, type RoomBlock, type RoomShellView } from './room-base';
import { addBackdrop, flowerPatch, grassBase, hedgeBorder, treeBlob, vignette } from './paint';

const W = 1500;
const H = 1100;
const TIME = 90;

type PropKind = 'hedge' | 'barrel' | 'crate' | 'well' | 'statue' | 'bench' | 'bush' | 'wheelbarrow';

interface Spot {
  x: number;
  y: number;
  kind: PropKind;
  label: string;
}

/** Hiding spots: the visitor stands in front of the prop; the hider tucks behind it. */
const SPOTS: Spot[] = [
  { x: 285, y: 300, kind: 'hedge', label: 'the tall hedge' },
  { x: 700, y: 250, kind: 'well', label: 'the garden well' },
  { x: 1180, y: 290, kind: 'statue', label: 'the stone statue' },
  { x: 1270, y: 680, kind: 'barrel', label: 'the barrel stack' },
  { x: 880, y: 870, kind: 'bench', label: 'the garden bench' },
  { x: 330, y: 820, kind: 'crate', label: 'the packing crates' },
  { x: 560, y: 620, kind: 'bush', label: 'the fat bush' },
  { x: 1090, y: 520, kind: 'wheelbarrow', label: 'the wheelbarrow' },
];

const GIGGLES = ['hehe…', 'tee-hee!', 'psst! over here…', "you'll never find me!", 'giggle…'];

function propTexture(kind: PropKind): HTMLCanvasElement {
  const size = { hedge: [150, 150], barrel: [110, 140], crate: [140, 120], well: [170, 160], statue: [130, 190], bench: [180, 120], bush: [150, 130], wheelbarrow: [190, 130] }[kind];
  const [w, h] = size;
  const { canvas, ctx } = canvasOf(w, h);
  const base = h - 8;
  fillAt(ctx, 'rgba(46, 40, 30, 0.2)', () => ellipse(ctx, w / 2, base + 2, w * 0.42, 10));
  if (kind === 'hedge') {
    fillAt(ctx, '#4f8b58', () => rr(ctx, 10, 20, w - 20, base - 20, 26));
    const rand = [22, 58, 94, 126];
    for (const x of rand) {
      fillAt(ctx, 'rgba(110, 176, 112, 0.75)', () => ellipse(ctx, x, 60 + (x % 40), 26, 22));
    }
    for (let i = 0; i < 16; i += 1) {
      fillAt(ctx, i % 2 ? '#7fb87a' : '#5fa062', () => ellipse(ctx, 20 + i * 7.4, 40 + (i * 37) % (base - 60), 13, 11));
    }
    strokeAt(ctx, 'rgba(40, 70, 44, 0.35)', 2, () => rr(ctx, 10, 20, w - 20, base - 20, 26));
  } else if (kind === 'barrel') {
    fillAt(ctx, '#b07a4a', () => rr(ctx, 14, 34, w - 28, base - 34, 14));
    fillAt(ctx, '#c98f5a', () => rr(ctx, 22, 30, w - 44, base - 40, 12));
    for (const y of [46, 80, 114]) {
      fillAt(ctx, '#7d6248', () => ctx.fillRect(12, y, w - 24, 7));
    }
    fillAt(ctx, '#d8a06a', () => ellipse(ctx, w / 2, 30, (w - 44) / 2, 11));
    fillAt(ctx, '#9b6b42', () => ellipse(ctx, w / 2, 31, (w - 54) / 2, 7));
  } else if (kind === 'crate') {
    fillAt(ctx, '#d3a369', () => rr(ctx, 8, 26, w - 16, base - 26, 8));
    fillAt(ctx, '#e2b77e', () => {
      ctx.fillRect(8, 26, w - 16, 10);
      ctx.fillRect(8, base - 26, w - 16, 10);
    });
    strokeAt(ctx, '#a87a49', 6, () => {
      ctx.moveTo(14, 32);
      ctx.lineTo(w - 14, base - 20);
      ctx.moveTo(w - 14, 32);
      ctx.lineTo(14, base - 20);
    });
    strokeAt(ctx, '#a87a49', 5, () => rr(ctx, 8, 26, w - 16, base - 26, 8));
  } else if (kind === 'well') {
    fillAt(ctx, '#9c9a92', () => ellipse(ctx, w / 2, base - 22, w * 0.42, 26));
    fillAt(ctx, '#b6b3a8', () => rr(ctx, w * 0.12, 52, w * 0.76, base - 74, 8));
    for (let y = 60; y < base - 20; y += 18) {
      fillAt(ctx, 'rgba(120, 118, 108, 0.5)', () => ctx.fillRect(w * 0.12, y, w * 0.76, 3));
    }
    fillAt(ctx, '#7c5136', () => {
      rr(ctx, w * 0.06, 40, 8, 40, 3);
      rr(ctx, w - 22, 40, 8, 40, 3);
    });
    fillAt(ctx, '#c0533f', () => {
      ctx.beginPath();
      ctx.moveTo(0, 44);
      ctx.lineTo(w / 2, 12);
      ctx.lineTo(w, 44);
      ctx.closePath();
      ctx.fill();
    });
    fillAt(ctx, '#a54231', () => ctx.fillRect(0, 40, w, 8));
  } else if (kind === 'statue') {
    fillAt(ctx, '#b9b3a3', () => rr(ctx, w * 0.16, base - 24, w * 0.68, 26, 6));
    fillAt(ctx, '#cbc5b4', () => {
      rr(ctx, w * 0.3, 60, w * 0.4, base - 80, 16);
      ellipse(ctx, w / 2, 50, 22, 24);
      ellipse(ctx, w / 2 - 26, 84, 10, 26);
      ellipse(ctx, w / 2 + 26, 84, 10, 26);
    });
    fillAt(ctx, 'rgba(90, 86, 76, 0.18)', () => ellipse(ctx, w / 2 + 8, 100, 14, 30));
    fillAt(ctx, '#a9a394', () => ellipse(ctx, w / 2, 44, 20, 18));
  } else if (kind === 'bench') {
    fillAt(ctx, '#8a6748', () => {
      rr(ctx, 12, base - 34, 12, 32, 4);
      rr(ctx, w - 24, base - 34, 12, 32, 4);
      rr(ctx, 12, 40, 12, 40, 4);
      rr(ctx, w - 24, 40, 12, 40, 4);
    });
    fillAt(ctx, '#c98f5a', () => {
      rr(ctx, 6, 58, w - 12, 14, 6);
      rr(ctx, 6, 92, w - 12, 16, 6);
      rr(ctx, 6, 30, w - 12, 12, 6);
    });
    fillAt(ctx, '#e0b183', () => rr(ctx, 6, 26, w - 12, 5, 2));
  } else if (kind === 'bush') {
    fillAt(ctx, '#4f8b58', () => {
      ellipse(ctx, w / 2, base - 34, w * 0.44, 40);
      ellipse(ctx, w * 0.34, base - 56, 30, 26);
      ellipse(ctx, w * 0.66, base - 62, 32, 28);
      ellipse(ctx, w * 0.5, base - 78, 26, 24);
    });
    fillAt(ctx, 'rgba(120, 180, 120, 0.6)', () => {
      ellipse(ctx, w * 0.42, base - 60, 16, 12);
      ellipse(ctx, w * 0.6, base - 44, 14, 10);
    });
    for (const [bx, by] of [[0.36, -30], [0.62, -24], [0.5, -54]]) {
      fillAt(ctx, '#ff8fa3', () => ellipse(ctx, w * bx, base + by, 7, 7));
    }
  } else {
    // Wheelbarrow.
    fillAt(ctx, '#8b6b4a', () => {
      rr(ctx, w * 0.62, base - 46, 8, 46, 3);
      rr(ctx, w * 0.9, base - 46, 8, 46, 3);
    });
    fillAt(ctx, '#b7553f', () => {
      ctx.beginPath();
      ctx.moveTo(16, base - 62);
      ctx.lineTo(w - 18, base - 56);
      ctx.lineTo(w - 34, base - 22);
      ctx.lineTo(28, base - 26);
      ctx.closePath();
      ctx.fill();
    });
    fillAt(ctx, '#5c4632', () => ellipse(ctx, 28, base - 16, 20, 20));
    fillAt(ctx, '#8a7358', () => ellipse(ctx, 28, base - 16, 8, 8));
    fillAt(ctx, '#7ac48a', () => ellipse(ctx, w * 0.45, base - 66, 34, 14));
    fillAt(ctx, '#8a6748', () => rr(ctx, 0, base - 58, 26, 7, 3));
  }
  return canvas;
}

interface Hider {
  actor: Actor;
  view: CharacterView;
  spot: number;
  found: boolean;
  giggleAt: number;
}

export class HideSeekRoom extends RoomGame {
  readonly id: GameId = 'game-hide-seek';
  readonly title = '🙈 Hide & Seek';
  readonly width = W;
  readonly height = H;
  override readonly start = { x: W / 2, y: H - 150 };

  private readonly hiders: Hider[] = [];
  private stage: 'run' | 'done' = 'run';
  private startedAt = 0;
  private remain = TIME;
  private found = 0;
  private coins = 0;
  private lastHud = -1;
  private hint = '';
  private foundAt = 0;

  create(): void {
    const scene = this.shell.gameScene;
    addBackdrop(scene, 'hideseek', W, H, (ctx) => {
      grassBase(ctx, W, H, 23, '#93d18d');
      // Winding gravel path.
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#efe0bd';
      ctx.lineWidth = 92;
      ctx.beginPath();
      ctx.moveTo(W / 2, H - 60);
      ctx.quadraticCurveTo(W / 2 - 60, H / 2 + 120, 430, H / 2 + 40);
      ctx.quadraticCurveTo(300, 420, 560, 300);
      ctx.quadraticCurveTo(900, 180, 1240, 380);
      ctx.quadraticCurveTo(1340, 620, 1050, 760);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 250, 236, 0.5)';
      ctx.lineWidth = 52;
      ctx.stroke();
      ctx.restore();
      hedgeBorder(ctx, W, H, 60, '#4f8b58');
      treeBlob(ctx, 150, 240, 52, 2);
      treeBlob(ctx, 1380, 200, 48, 5);
      treeBlob(ctx, 1420, 960, 52, 9);
      treeBlob(ctx, 120, 990, 50, 4);
      flowerPatch(ctx, 760, 980, 80, 3);
      flowerPatch(ctx, 250, 520, 70, 6);
      flowerPatch(ctx, 1180, 920, 70, 8);
      vignette(ctx, W, H, 0.3);
    });

    // A hedge maze hint on the ground: little hedge blocks as scenery.
    const decoBlocks: [number, number, number, number][] = [
      [470, 420, 160, 44],
      [980, 640, 44, 180],
      [700, 740, 170, 42],
      [1210, 430, 44, 150],
    ];
    for (const [x, y, w, h] of decoBlocks) {
      const g = scene.add.graphics().setDepth(y);
      g.fillStyle(0x4f8b58, 1);
      g.fillRoundedRect(x - w / 2, y - h / 2, w, h, Math.min(22, Math.min(w, h) / 2));
      g.fillStyle(0x6fb06c, 1);
      for (let i = 0; i < Math.floor(w / 34); i += 1) {
        g.fillCircle(x - w / 2 + 18 + i * 34, y - h / 2 + 10 + (i % 3) * 8, 10);
      }
      this.blockersList.push({ kind: 'rect', x, y, w: w + 10, h: h + 10 });
    }

    for (const [i, spot] of SPOTS.entries()) {
      const key = 'seek-prop-' + spot.kind;
      if (!scene.textures.exists(key)) scene.textures.addCanvas(key, propTexture(spot.kind));
      const img = scene.add.image(spot.x, spot.y, key).setOrigin(0.5, 1).setDepth(spot.y);
      this.blockersList.push({ kind: 'rect', x: spot.x, y: spot.y - 22, w: img.width * 0.8, h: 44 });
      void i;
    }

    // Three friends pick three spots.
    const order = Phaser.Utils.Array.Shuffle(SPOTS.map((_, i) => i)).slice(0, 3);
    const looks = Phaser.Utils.Array.Shuffle(STAFF.slice()).slice(0, 3);
    for (const [i, spotIndex] of order.entries()) {
      const spot = SPOTS[spotIndex];
      const member = looks[i];
      const actor: Actor = {
        id: 'hider-' + i,
        name: member.name,
        look: member.look,
        npc: true,
        self: false,
        x: spot.x + (i % 2 === 0 ? 26 : -26),
        y: spot.y - 46,
        dir: 'down',
        moving: false,
        speed: 0,
        waitUntil: 0,
        view: null as unknown as CharacterView,
      };
      const view = new CharacterView(scene, actor);
      view.setTagVisible(false);
      actor.view = view;
      this.hiders.push({ actor, view, spot: spotIndex, found: false, giggleAt: 0 });
    }
    this.startedAt = scene.time.now;
    scene.cameras.main.fadeIn(300, 16, 24, 18);
    this.hud();
  }

  private readonly blockersList: RoomBlock[] = [];

  blockers(): RoomBlock[] {
    return this.blockersList;
  }

  update(_dt: number, time: number): void {
    if (this.stage === 'done') {
      for (const h of this.hiders) h.view.update(time, 16);
      return;
    }
    this.remain = Math.max(0, TIME - (time - this.startedAt) / 1000);
    const p = this.shell.player;
    for (const h of this.hiders) {
      h.view.setFocus(p.x, p.y);
      h.view.update(time, 16);
      if (h.found) continue;
      const spot = SPOTS[h.spot];
      const d = Math.hypot(spot.x - p.x, spot.y - p.y);
      if (d < 92) {
        this.reveal(h);
        continue;
      }
      if (d < 300 && time > h.giggleAt) {
        h.giggleAt = time + 4200 + Math.random() * 2000;
        h.view.say(GIGGLES[Math.floor(Math.random() * GIGGLES.length)], 1200);
        h.view.hop();
      }
    }
    const open = this.hiders.filter((h) => !h.found);
    if (!open.length) {
      this.finishRun(time);
      return;
    }
    if (this.remain <= 0) {
      this.finishRun(time);
      return;
    }
    const nearest = Math.min(...open.map((h) => Math.hypot(SPOTS[h.spot].x - p.x, SPOTS[h.spot].y - p.y)));
    this.hint =
      nearest < 170 ? '🔥 Burning hot!' : nearest < 340 ? '🌞 Warm — right nearby.' : nearest < 620 ? '🌤️ Getting warmer…' : nearest < 1000 ? '🥶 Chilly…' : '🧊 Ice cold!';
    if (time - this.lastHud > 140) {
      this.lastHud = time;
      this.hud();
    }
  }

  private reveal(h: Hider): void {
    h.found = true;
    this.found += 1;
    this.coins += 3;
    h.view.setTagVisible(true);
    h.view.say('You found me!', 2200);
    h.view.hop();
    h.actor.x += h.actor.x > this.shell.player.x ? 40 : -40;
    h.actor.y += 26;
    this.shell.toast(`Found ${h.actor.name} by ${SPOTS[h.spot].label}!`);
    this.hud();
  }

  private finishRun(time: number): void {
    this.stage = 'done';
    this.foundAt = time;
    for (const h of this.hiders) {
      if (!h.found) {
        h.found = true;
        h.view.setTagVisible(true);
        h.view.hop();
      }
    }
    const won = this.found === this.hiders.length;
    if (won) this.coins += 18;
    this.shell.player.view.emote(won ? 'jump' : 'laugh');
    this.shell.finish(
      {
        coins: this.coins,
        prize: won ? 'trophy' : undefined,
        message: won
          ? `🙈 All three found! A trophy and ${this.coins} coins.`
          : `🙈 You found ${this.found}/3 — ${this.coins} coins for the search.`,
      },
      won ? 'ALL FOUND!' : 'TIME!',
      won ? 'Three friends, three good hiding spots.' : `${this.found}/3 found — the others were still giggling.`,
    );
  }

  hud(): void {
    this.shell.hud(this.hudState());
  }

  hudState(): GameHudState {
    if (this.stage === 'done') {
      return { title: this.title, big: `${this.found}/3`, sub: 'Back to the park…', pct: this.found / 3, canStop: false };
    }
    return {
      title: this.title,
      big: Math.ceil(this.remain) + 's',
      sub: `Found ${this.found}/3 · ${this.hint || 'Listen for giggles…'}`,
      pct: this.found / 3,
      canStop: false,
    };
  }

  override speed(): number {
    return 250;
  }
}
