import Phaser from 'phaser';
import { canvasOf, ellipse, fillAt, rgba, rr, strokeAt } from '../art';
import { CharacterView, type Actor } from '../character-view';
import { STAFF } from '../../shared/staff';
import type { GameHudState } from '../park';
import type { GameId } from '../games/booths';
import { t } from '../../i18n';
import { RoomGame, type RoomBlock, type RoomShellView } from './room-base';
import { addBackdrop, flowerPatch, grassBase, hedgeBorder, treeBlob, vignette } from './paint';

const W = 1100;
const H = 820;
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
  { x: 214, y: 236, kind: 'hedge', label: 'the tall hedge' },
  { x: 350, y: 210, kind: 'well', label: 'the garden well' },
  { x: 862, y: 252, kind: 'statue', label: 'the stone statue' },
  { x: 944, y: 540, kind: 'barrel', label: 'the barrel stack' },
  { x: 252, y: 602, kind: 'crate', label: 'the packing crates' },
  { x: 718, y: 700, kind: 'hedge', label: 'the low hedge' },
  { x: 806, y: 420, kind: 'crate', label: 'the delivery crate' },
  { x: 548, y: 430, kind: 'barrel', label: 'the spare barrel' },
];

/** The bench is scenery — nobody hides behind something that short. */
const BENCH = { x: 664, y: 596 };

const GIGGLES = ['hehe…', 'tee-hee!', 'psst! over here…', "you'll never find me!", 'giggle…'];

export function propTexture(kind: PropKind): HTMLCanvasElement {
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
  override readonly fitCamera = true;
  override readonly bgColor = '#20301f';
  override readonly start = { x: W / 2, y: H - 96 };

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
      // Winding gravel loop through the garden.
      ctx.save();
      ctx.lineCap = 'round';
      const loop: [number, number][] = [
        [550, 836],
        [330, 700],
        [258, 500],
        [300, 336],
        [548, 300],
        [792, 300],
        [880, 430],
        [876, 590],
        [720, 700],
      ];
      ctx.beginPath();
      ctx.moveTo(loop[0][0], loop[0][1]);
      for (let i = 1; i < loop.length; i += 1) ctx.lineTo(loop[i][0], loop[i][1]);
      ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#d9c39a';
      ctx.lineWidth = 78;
      ctx.stroke();
      ctx.strokeStyle = '#ece0c0';
      ctx.lineWidth = 58;
      ctx.stroke();
      ctx.restore();
      // Stepping stones inward.
      for (let i = 0; i < 9; i += 1) {
        const a = (i / 9) * Math.PI * 2;
        fillAt(ctx, 'rgba(198, 178, 140, 0.7)', () => ellipse(ctx, 550 + Math.cos(a) * 128, 462 + Math.sin(a) * 98, 15, 8));
      }
      hedgeBorder(ctx, W, H, 48, '#4c8858');
      // Flower beds at the four corners.
      flowerPatch(ctx, 150, 130, 62, 2);
      flowerPatch(ctx, 960, 140, 58, 5);
      flowerPatch(ctx, 130, 720, 54, 9);
      flowerPatch(ctx, 980, 720, 60, 4);
      flowerPatch(ctx, 640, 150, 40, 7);
      // Garden arch over the entrance path.
      strokeAt(ctx, '#8a9c6b', 9, () => {
        ctx.moveTo(474, 806);
        ctx.quadraticCurveTo(470, 700, 550, 690);
        ctx.quadraticCurveTo(630, 700, 626, 806);
      });
      for (let i = 0; i < 7; i += 1) {
        const t = i / 6;
        const x = 474 + (626 - 474) * t;
        const y = 806 - Math.sin(Math.PI * t) * 108;
        fillAt(ctx, i % 2 ? '#ffd166' : '#fff3f0', () => ellipse(ctx, x, y, 6, 6));
      }
      treeBlob(ctx, 96, 420, 34, 3);
      treeBlob(ctx, 1010, 380, 36, 8);
      vignette(ctx, W, H, 0.26);
    });

    // Dipped hedge beds, painted into the ground and blocked for walking.
    const decoBlocks: [number, number, number, number][] = [
      [340, 548, 132, 38],
      [748, 544, 38, 126],
      [636, 386, 150, 36],
      [368, 660, 40, 96],
    ];
    for (const [x, y, w, h] of decoBlocks) {
      const g = scene.add.graphics().setDepth(y + h / 2);
      g.fillStyle(0x4f8b58, 1);
      g.fillRoundedRect(x - w / 2, y - h / 2, w, h, Math.min(20, Math.min(w, h) / 2));
      g.fillStyle(0x6fb06c, 1);
      for (let i = 0; i < Math.floor((w + h) / 30); i += 1) {
        g.fillCircle(x - w / 2 + 14 + ((i * 29) % Math.max(1, w - 20)), y - h / 2 + 8 + (i % 3) * 7, 8);
      }
      this.blockersList.push({ kind: 'rect', x, y, w: w + 8, h: h + 8 });
    }

    // A garden bench in the middle, purely for the look of the place.
    if (!scene.textures.exists('seek-prop-bench')) scene.textures.addCanvas('seek-prop-bench', propTexture('bench'));
    scene.add.image(BENCH.x, BENCH.y, 'seek-prop-bench').setOrigin(0.5, 1).setDepth(BENCH.y);
    this.blockersList.push({ kind: 'rect', x: BENCH.x, y: BENCH.y - 22, w: 150, h: 40 });

    for (const spot of SPOTS) {
      const key = 'seek-prop-' + spot.kind;
      if (!scene.textures.exists(key)) scene.textures.addCanvas(key, propTexture(spot.kind));
      const img = scene.add.image(spot.x, spot.y, key).setOrigin(0.5, 1).setDepth(spot.y);
      this.blockersList.push({ kind: 'rect', x: spot.x, y: spot.y - 22, w: img.width * 0.8, h: 44 });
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
        x: spot.x + (i % 2 === 0 ? 14 : -14),
        y: spot.y - 30,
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
    // Clock armed on first update() — see Star Catch for why create() is unsafe.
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
    if (this.startedAt === 0) this.startedAt = time;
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
        h.view.say(t(GIGGLES[Math.floor(Math.random() * GIGGLES.length)]), 1200);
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
    h.view.say(t('You found me!'), 2200);
    h.view.hop();
    h.actor.x += h.actor.x > this.shell.player.x ? 46 : -46;
    h.actor.y += 44;
    this.shell.toast(t('Found {name} by {spot}!', { name: h.actor.name, spot: t(SPOTS[h.spot].label) }));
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
        score: this.found,
        timeMs: won ? Math.round(this.foundAt - this.startedAt) : undefined,
        message: won
          ? t('🙈 All three found! A trophy and {coins} coins.', { coins: this.coins })
          : t('🙈 You found {found}/3 — {coins} coins for the search.', { found: this.found, coins: this.coins }),
      },
      won ? t('ALL FOUND!') : t('TIME!'),
      won
        ? t('Three friends, three good hiding spots.')
        : t('{found}/3 found — the others were still giggling.', { found: this.found }),
    );
  }

  hud(): void {
    this.shell.hud(this.hudState());
  }

  hudState(): GameHudState {
    if (this.stage === 'done') {
      return { title: t(this.title), big: `${this.found}/3`, sub: t('Back to the park…'), pct: this.found / 3, canStop: false };
    }
    return {
      title: t(this.title),
      big: Math.ceil(this.remain) + 's',
      sub: t('Found {found}/3 · {hint}', {
        found: this.found,
        hint: this.hint ? t(this.hint) : t('Listen for giggles…'),
      }),
      pct: this.found / 3,
      canStop: false,
    };
  }

  override speed(): number {
    return 250;
  }
}
