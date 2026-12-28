import Phaser from 'phaser';
import { FLY_MAX_ALT } from '../data/customization';
import { characterFrame, lookKey } from './painter';
import { EMOTE_ICONS, ITEM_ICONS, type Dir, type EmoteKind, type Look } from '../shared/protocol';
import { isSnackKind, type SnackKind } from '../shared/kiosks';
import type { LifeStep } from '../shared/life';
import { reduceMotion, textScale } from './settings';

export interface Actor {
  id: string;
  name: string;
  look: Look;
  npc: boolean;
  self: boolean;
  x: number;
  y: number;
  dir: Dir;
  moving: boolean;
  speed: number;
  target?: { x: number; y: number };
  netTarget?: { x: number; y: number };
  waitUntil: number;
  /** Set while the visitor is parked on a bench or picnic blanket. */
  seated?: boolean;
  /** False when the visitor's ride is parked beside them and they are on
   *  foot; undefined counts as mounted. Uses the bare (ride-less) pose. */
  mounted?: boolean;
  /**
   * Set while the visitor is a passenger on a ride vehicle (a Sky Wheel
   * gondola or a Skyline Run car). While riding, the view shrinks the
   * visitor into the seat, hides the ground shadow (there is no ground
   * under a gondola at the top of the wheel!) and pins the sprite to the
   * vehicle's depth so the cabin front / car body can cover their legs.
   */
  riding?: boolean;
  /** Scale multiplier while riding (tweened in on boarding, out on landing). */
  rideScale?: number;
  /** Explicit depth while riding; overrides the usual feet-y depth. */
  rideDepth?: number;
  /** Vehicle sway applied to the sprite while riding, in radians. */
  rideAngle?: number;
  /** Set while the visitor is in the water: sunken, squashed, tinted wet. */
  swimming?: boolean;
  /**
   * Height in px above the ground for flying rides (the helicopter).
   * 0/absent = on the ground. The park simulation eases this toward
   * `flyTarget`; the view lifts the sprite (and its tag/bubble) by it
   * while the shadow stays behind on the grass, shrinking as it climbs.
   */
  flyAlt?: number;
  /** Where `flyAlt` is heading, in px (hover / cruise / max / landed). */
  flyTarget?: number;
  /** Ride id ('none' on foot) — the shared life planner reads this. */
  vehicle?: string;
  // -- shared life-planner state (see shared/life.ts; solo NPCs only) --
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
  /** Lawn activity shared with partnerId (badminton, frisbee, kite…). */
  activity?: string;
  /** Kiosk id when this resident keeps a stall counter. */
  vendor?: string;
  partnerId?: string;
  sceneId?: string;
  freeAt?: number;
  greetAt?: number;
  syncReady?: boolean;
  stuckTicks?: number;
  view: CharacterView;
}

const FEET_Y = 60.5;
const SPRITE_H = 64;
const SCALE = 2;

const DIRS: Dir[] = ['down', 'up', 'left', 'right'];

let tagSeed = 0;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function makeTag(name: string, self: boolean): HTMLCanvasElement {
  const dpr = 2;
  const sc = textScale();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  ctx.font = `800 ${21 * sc}px "Baloo 2", Nunito, system-ui, sans-serif`;
  const textW = Math.ceil(ctx.measureText(name).width);
  const w = textW + (40 + (self ? 22 : 0)) * sc;
  const h = 38 * sc;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  ctx.fillStyle = 'rgba(52, 38, 63, 0.82)';
  roundRect(ctx, 1, 1, w - 2, h - 2, 19);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 246, 230, 0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  let tx = w / 2 + (self ? 11 : 0);
  if (self) {
    const sx = 20 * sc;
    const sy = h / 2;
    ctx.fillStyle = '#ffc857';
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = (i % 2 === 0 ? 7.5 : 3.5) * sc;
      const px = sx + Math.cos(a) * rad;
      const py = sy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    tx = w / 2 + 11;
  }
  ctx.fillStyle = '#fff6e6';
  ctx.font = `800 ${21 * sc}px "Baloo 2", Nunito, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, tx, h / 2 + 1);
  return canvas;
}

let bubbleMeasureCtx: CanvasRenderingContext2D | null = null;

function getBubbleMeasureCtx(): CanvasRenderingContext2D {
  if (!bubbleMeasureCtx) {
    bubbleMeasureCtx = document.createElement('canvas').getContext('2d')!;
  }
  return bubbleMeasureCtx;
}

function isCompactViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth <= 760 || window.innerHeight <= 560;
}

function makeBubble(text: string): HTMLCanvasElement {
  const dpr = 2;
  const compact = isCompactViewport();
  const sc = textScale() * (compact ? 0.68 : 1);
  const fontSize = Math.round(21 * sc);
  const font = `600 ${fontSize}px "Nunito", system-ui, sans-serif`;
  const pad = (compact ? 8 : 12) * (textScale());
  const maxW = (compact ? 140 : 185) * textScale();
  const maxLines = compact ? 2 : 4;
  const radius = compact ? 12 : 18;
  const tailH = compact ? 8 : 12;
  const measure = getBubbleMeasureCtx();
  measure.font = font;
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (measure.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  if (!lines.length) lines.push('');
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (last.length > 1 && measure.measureText(last + '…').width > maxW) last = last.slice(0, -1).trimEnd();
    lines[maxLines - 1] = last + '…';
  }
  const textW = Math.max(...lines.map((l) => measure.measureText(l).width));
  const w = Math.ceil(textW + pad * 2);
  const lh = Math.round(26 * sc);
  const h = lines.length * lh + pad * 2 + (compact ? 4 : 10);
  const boxX = compact ? 5 : 7;
  const boxY = compact ? 3 : 5;
  const canvas = document.createElement('canvas');
  canvas.width = (w + boxX * 2 + 2) * dpr;
  canvas.height = (h + boxY + tailH + 4) * dpr;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);
  ctx.fillStyle = 'rgba(52, 38, 63, 0.14)';
  roundRect(ctx, boxX + 2, boxY + 4, w, h, radius);
  ctx.fill();
  ctx.fillStyle = '#fffaf0';
  roundRect(ctx, boxX, boxY, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 38, 63, 0.18)';
  ctx.lineWidth = compact ? 1.5 : 2;
  ctx.stroke();
  const cx = boxX + w / 2;
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.moveTo(cx - (compact ? 6 : 8), boxY + h - 1);
  ctx.lineTo(cx + (compact ? 6 : 8), boxY + h - 1);
  ctx.lineTo(cx, boxY + h + tailH);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#34263f';
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, cx, boxY + pad + (compact ? 2 : 5) + lh * (i + 0.5)));
  return canvas;
}

const PENDING_KEY = 'visitor-pending';

/** Soft ground shadow blob every actor stands on. Created once per game —
 *  without it Phaser draws the green missing-texture placeholder. */
function shadowTexture(scene: Phaser.Scene): string {
  if (!scene.textures.exists('actor-shadow')) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 24;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(32, 12, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    scene.textures.addCanvas('actor-shadow', c);
  }
  return 'actor-shadow';
}

/** Shared stand-in worn until a far-off actor's real pose set is painted. */
function pendingTexture(scene: Phaser.Scene): string {
  if (!scene.textures.exists(PENDING_KEY)) {
    const c = document.createElement('canvas');
    c.width = 48;
    c.height = 72;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#b8a6c9';
    ctx.beginPath();
    ctx.arc(24, 44, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8c39e';
    ctx.beginPath();
    ctx.arc(24, 18, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a6d4f';
    ctx.beginPath();
    ctx.arc(24, 13, 11, Math.PI, Math.PI * 2);
    ctx.fill();
    scene.textures.addCanvas(PENDING_KEY, c);
  }
  return PENDING_KEY;
}

export class CharacterView {
  readonly actor: Actor;
  private readonly scene: Phaser.Scene;
  private sprite: Phaser.GameObjects.Sprite;
  private shadow: Phaser.GameObjects.Image;
  private tag: Phaser.GameObjects.Image;
  private bubble?: Phaser.GameObjects.Image;
  private bubbleUntil = 0;
  private bubbleKey?: string;
  private fadingBubble?: { img: Phaser.GameObjects.Image; key?: string };
  /** Resting height of this actor's bubble above their feet. Staggered by id
   *  so partners chatting side by side don't plaster over each other. */
  private bubbleLift = 132;
  private tagKey: string;
  private emoteIcon?: Phaser.GameObjects.Text;
  private readonly hash: string;
  private blinkAt = 0;
  private idleAt = 0;
  private hopUntil = 0;
  private hopStart = 0;
  private bounce = 0;
  private lookStart = 0;
  private lookUntil = 0;
  private gestureAt = 0;
  private trickStart = 0;
  private trickUntil = 0;
  private trickKind: 'spin' | 'wheelie' | null = null;
  private eatKind: SnackKind | null = null;
  private eatStart = 0;
  private eatUntil = 0;
  private eatNextBite = 0;
  private eatBites = 0;
  private eatHeld?: Phaser.GameObjects.Text;
  private spriteDepth = Number.NaN;
  private shadowDepth = Number.NaN;
  private focusX = 0;
  private focusY = 0;
  private wasSwimming = false;
  private tagHidden = false;

  constructor(scene: Phaser.Scene, actor: Actor) {
    this.scene = scene;
    this.actor = actor;
    this.hash = lookKey(actor.look);
    // Only the player paints their pose set up front; everyone else starts
    // on the shared placeholder and builds for real when the camera nears.
    if (actor.self) this.ensureCurrentSet();

    this.shadow = scene.add.image(actor.x, actor.y + 3, shadowTexture(scene)).setAlpha(0.28).setDepth(actor.y - 1);
    this.sprite = scene.add.sprite(actor.x, actor.y, actor.self ? this.texKey(actor.dir, 0) : pendingTexture(scene)).setOrigin(0.5, FEET_Y / SPRITE_H);
    this.sprite.setDepth(actor.y);

    const tagCanvas = makeTag(actor.name, actor.self);
    this.tagKey = 'tag-' + tagSeed++;
    scene.textures.addCanvas(this.tagKey, tagCanvas);
    this.tag = scene.add
      .image(actor.x, actor.y - 128, this.tagKey)
      .setOrigin(0.5, 1)
      .setDisplaySize(tagCanvas.width / 2, tagCanvas.height / 2)
      .setDepth(actor.self ? 90500 : 90000);

    this.blinkAt = scene.time.now + 1800 + Math.random() * 3800;
    this.idleAt = scene.time.now + 4000 + Math.random() * 6000;
    this.gestureAt = scene.time.now + 5000 + Math.random() * 9000;
  }

  /**
   * The same visitor without their ride. While seated, swimming or aboard
   * a park ride the vehicle is parked, so those poses use this bare set;
   * everywhere else (walking, rolling, standing) the ride shows.
   */
  private get bare(): boolean {
    const a = this.actor;
    return Boolean(a.mounted === false || a.seated || a.swimming || a.riding);
  }

  private bareHashValue?: string;
  private bareHashLook?: Look;

  private get bareHash(): string {
    // Cached by look identity: update() asks every frame, and lookKey would
    // otherwise rebuild a spread object + string ~50×/second per actor.
    if (this.bareHashLook !== this.actor.look) {
      this.bareHashLook = this.actor.look;
      this.bareHashValue = lookKey({ ...this.actor.look, vehicle: 'none' });
    }
    return this.bareHashValue as string;
  }

  /** Texture/anim keys are immutable per (kind, bare, dir) — build once. */
  private readonly keyCache = new Map<string, string>();
  private keyFor(kind: 'idle' | 'blink' | 'walk', dir: Dir): string {
    const cacheKey = kind + '|' + (this.bare ? 'b' : 'm') + '|' + dir;
    let key = this.keyCache.get(cacheKey);
    if (!key) {
      const hash = this.bare ? this.bareHash : this.hash;
      key =
        kind === 'walk'
          ? 'walk-' + hash + '-' + dir
          : kind === 'blink'
            ? 'visitor-' + hash + '-' + dir + '-blink'
            : 'visitor-' + hash + '-' + dir + '-0';
      this.keyCache.set(cacheKey, key);
    }
    return key;
  }

  private texKey(dir: Dir, frame: number, bare = this.bare): string {
    return 'visitor-' + (bare ? this.bareHash : this.hash) + '-' + dir + '-' + frame;
  }

  /** Pose sets already painted (mounted hash / bare hash). */
  private readonly builtSets = new Set<string>();

  private ensureSet(hash: string, look: Look): void {
    if (this.builtSets.has(hash)) return;
    this.builtSets.add(hash);
    for (const dir of DIRS) {
      for (let frame = 0; frame < 4; frame += 1) {
        const key = 'visitor-' + hash + '-' + dir + '-' + frame;
        if (this.scene.textures.exists(key)) continue;
        this.scene.textures.addCanvas(key, characterFrame(look, dir, frame, SCALE));
      }
      const blinkKey = 'visitor-' + hash + '-' + dir + '-blink';
      if (!this.scene.textures.exists(blinkKey)) {
        this.scene.textures.addCanvas(blinkKey, characterFrame(look, dir, 0, SCALE, true));
      }
    }
    this.ensureAnims(hash);
  }

  /**
   * Paint only the pose set the actor is in right now (mounted or bare).
   * The other set is built lazily on first need — most vehicle riders never
   * sit/swim in a given session, and each set is ~0.9MB of textures.
   */
  /** Is the pose set this actor needs right now already painted? */
  private setReady(): boolean {
    const needBare = this.bare && (this.actor.look.vehicle ?? 'none') !== 'none';
    return this.builtSets.has(needBare ? this.bareHash : this.hash);
  }

  private ensureCurrentSet(): void {
    if (this.bare && (this.actor.look.vehicle ?? 'none') !== 'none') {
      this.ensureSet(this.bareHash, { ...this.actor.look, vehicle: 'none' });
    } else {
      this.ensureSet(this.hash, this.actor.look);
    }
  }

  private ensureAnims(hash: string): void {
    for (const dir of DIRS) {
      const key = 'walk-' + hash + '-' + dir;
      if (this.scene.anims.exists(key)) continue;
      this.scene.anims.create({
        key,
        frames: [0, 1, 2, 3].map((frame) => ({ key: 'visitor-' + hash + '-' + dir + '-' + frame })),
        frameRate: 8,
        repeat: -1,
      });
    }
  }

  get object(): Phaser.GameObjects.Sprite {
    return this.sprite;
  }

  setDir(dir: Dir): void {
    if (this.actor.dir === dir) return;
    this.actor.dir = dir;
    if (!this.actor.moving && this.setReady()) {
      this.sprite.setTexture(this.keyFor('idle', dir));
    }
  }

  hop(): void {
    const now = this.scene.time.now;
    if (now < this.hopUntil) return;
    this.hopStart = now;
    this.hopUntil = now + 650;
  }

  /** Height in px above the ground while bouncing on a trampoline. */
  setBounce(px: number): void {
    this.bounce = Math.max(0, px);
  }

  /** A little look-around wiggle for a visitor standing still a while. */
  lookAround(): void {
    const now = this.scene.time.now;
    this.lookStart = now;
    this.lookUntil = now + 1300;
  }

  /** A soft yawn drifting up — idle body language (feedback 4.7). */
  private yawnIcon(): void {
    const t = this.scene.add
      .text(this.actor.x, this.actor.y - 104 - (this.actor.flyAlt ?? 0), '🥱', { fontSize: '22px' })
      .setOrigin(0.5, 1)
      .setDepth(90002)
      .setAlpha(0.9);
    this.scene.tweens.add({ targets: t, y: t.y - 16, alpha: 0, duration: 1400, ease: 'Quad.out', onComplete: () => t.destroy() });
  }

  /** A ride trick (feedback 5): a full spin or a bike wheelie, with a hop. */
  trick(kind: 'spin' | 'wheelie'): void {
    const now = this.scene.time.now;
    if (now < this.trickUntil) return;
    this.hop();
    this.trickKind = kind;
    this.trickStart = now;
    this.trickUntil = now + (kind === 'spin' ? 620 : 700);
  }

  /** Holds a snack up to the mouth and takes three happy bites. */
  eat(kind: string): void {
    if (!isSnackKind(kind)) return;
    const a = this.actor;
    if (a.riding || a.swimming) return;
    this.finishEat();
    const now = this.scene.time.now;
    this.eatKind = kind;
    this.eatStart = now;
    this.eatUntil = now + 2600;
    this.eatBites = 0;
    this.eatNextBite = now + 620;
    this.eatHeld = this.scene.add
      .text(a.x, a.y - 70, ITEM_ICONS[kind], { fontSize: '26px' })
      .setOrigin(0.5, 0.5)
      .setDepth(90003)
      .setAlpha(0);
  }

  private clearBubble(img?: Phaser.GameObjects.Image, key?: string): void {
    if (img) {
      this.scene.tweens?.killTweensOf(img);
      if (img.active) img.destroy();
    }
    if (key && this.scene.textures?.exists(key)) this.scene.textures.remove(key);
  }

  private finishEat(): void {
    if (this.eatHeld) {
      this.scene.tweens?.killTweensOf(this.eatHeld);
      if (this.eatHeld.active) this.eatHeld.destroy();
    }
    this.eatHeld = undefined;
    this.eatKind = null;
  }

  /** Tiny copies of the snack tumble away on each bite. */
  private spawnEatCrumbs(): void {
    if (!this.eatKind) return;
    const a = this.actor;
    const icon = ITEM_ICONS[this.eatKind];
    const side = a.dir === 'left' ? -1 : a.dir === 'right' ? 1 : 0;
    const x = a.x + side * 16;
    const y = a.y - (a.seated ? 52 : 78) - (a.flyAlt ?? 0);
    for (let i = 0; i < 2; i += 1) {
      const crumb = this.scene.add
        .text(x + (i === 0 ? -5 : 5), y + 6, icon, { fontSize: '13px' })
        .setOrigin(0.5)
        .setDepth(90003);
      this.scene.tweens.add({
        targets: crumb,
        x: crumb.x + (i === 0 ? -10 : 10),
        y: crumb.y + 14 + Math.random() * 8,
        alpha: 0,
        scale: 0.6,
        duration: 480,
        ease: 'Quad.out',
        onComplete: () => crumb.destroy(),
      });
    }
  }

  say(text: string, ms?: number): void {
    const canvas = makeBubble(text);
    this.clearBubble(this.bubble, this.bubbleKey);
    this.bubble = undefined;
    this.bubbleKey = undefined;
    if (this.fadingBubble) {
      this.clearBubble(this.fadingBubble.img, this.fadingBubble.key);
      this.fadingBubble = undefined;
    }
    this.bubbleKey = 'bubble-' + this.hash + '-' + tagSeed++;
    this.scene.textures.addCanvas(this.bubbleKey, canvas);
    const compact = isCompactViewport();
    const idStagger = [...this.actor.id].reduce((n, c) => n + c.charCodeAt(0), 0) % 2;
    this.bubbleLift = (compact ? 118 : 132) + idStagger * (compact ? 16 : 26);
    this.bubble = this.scene.add
      .image(this.actor.x, this.actor.y - this.bubbleLift + 8, this.bubbleKey)
      .setOrigin(0.5, 1)
      .setDisplaySize(canvas.width / 2, canvas.height / 2)
      .setDepth(90001)
      .setAlpha(0);
    this.scene.tweens.add({ targets: this.bubble, alpha: 1, y: this.actor.y - this.bubbleLift, duration: 180, ease: 'Back.out' });
    // Short lines linger briefly; long ones get reading time. The chat log
    // keeps the full text either way.
    const defaultDur = compact
      ? Math.min(4200, Math.max(2400, 1800 + text.length * 42))
      : Math.min(6500, Math.max(3200, 2400 + text.length * 60));
    const dur = ms ?? defaultDur;
    this.bubbleUntil = this.scene.time.now + dur;
  }

  emote(kind: EmoteKind): void {
    this.hop();
    const icon = EMOTE_ICONS[kind] ?? '✨';
    if (this.emoteIcon) {
      this.scene.tweens?.killTweensOf(this.emoteIcon);
      if (this.emoteIcon.active) this.emoteIcon.destroy();
    }
    const t = this.scene.add
      .text(this.actor.x, this.actor.y - 132 - (this.actor.flyAlt ?? 0), icon, { fontSize: '34px' })
      .setOrigin(0.5, 1)
      .setDepth(90002);
    this.emoteIcon = t;
    this.scene.tweens.add({
      targets: t,
      y: t.y - 54,
      alpha: { from: 1, to: 0 },
      scale: { from: 0.7, to: 1.35 },
      duration: 1100,
      ease: 'Cubic.out',
      onComplete: () => {
        if (t.active) t.destroy();
        if (this.emoteIcon === t) this.emoteIcon = undefined;
      },
    });
  }

  /** Hides the name tag (hide-and-seek hiders reveal it when found). */
  setTagVisible(visible: boolean): void {
    this.tagHidden = !visible;
    this.tag.setVisible(visible);
  }

  setFocus(x: number, y: number): void {
    this.focusX = x;
    this.focusY = y;
  }

  update(time: number, delta: number): void {
    const a = this.actor;
    if (!this.setReady()) {
      const v = this.scene.cameras.main.worldView;
      const nearView = a.x > v.x - 280 && a.x < v.right + 280 && a.y > v.y - 280 && a.y < v.bottom + 280;
      if (nearView) {
        this.ensureCurrentSet();
        this.sprite.setTexture(this.keyFor('idle', a.dir));
      }
    }
    // Altitude: a flying ride lifts the whole sprite off its shadow.
    // Bare poses (seated, swimming, aboard a park ride, or on foot next to
    // the parked copter) are never airborne — the park snaps flyAlt to 0
    // there, and the view belts-and-braces it.
    const barePose = Boolean(a.mounted === false || a.seated || a.swimming || a.riding);
    const alt = barePose ? 0 : (a.flyAlt ?? 0);
    if (this.eatKind && (time >= this.eatUntil || a.riding || a.swimming)) this.finishEat();
    const altK = Math.min(1, alt / FLY_MAX_ALT);
    // A copter in the air never sits still: a slow hover bob/sway that grows
    // with altitude replaces the grounded idle bob.
    const hoverBob = alt > 2 ? Math.sin(time * 0.0024 + a.x * 0.013 + a.y * 0.007) * (2 + 3 * altK) : 0;
    const wheelchair = a.look.vehicle === 'wheelchair';
    const bob = alt > 2 ? hoverBob : a.moving || a.riding || reduceMotion() || wheelchair ? 0 : Math.sin(time * 0.002 + a.x * 0.01) * 1.2;
    const hopT = time < this.hopUntil ? Math.sin(((time - this.hopStart) / 650) * Math.PI) : 0;
    const hopY = -hopT * 14 * (reduceMotion() ? 0.4 : 1);
    const bounceK = Math.min(1, this.bounce / 170);
    const lookAngle = time < this.lookUntil ? Math.sin(((time - this.lookStart) / 1300) * Math.PI * 2) * 5 : 0;
    let trickAngle = 0;
    if (this.trickKind && time < this.trickUntil) {
      const p = Math.min(1, (time - this.trickStart) / (this.trickKind === 'spin' ? 620 : 700));
      trickAngle = this.trickKind === 'spin' ? -(1 - Math.pow(1 - p, 3)) * 360 : -16 * Math.sin(p * Math.PI);
    }
    const extraAngle = lookAngle + trickAngle;

    // Sitting drops the body onto the seat instead of leaving it hovering.
    // A rider's feet are already placed on the vehicle floor by the park.
    const seatDrop = a.seated && !a.riding ? 10 : 0;
    const swimSink = a.swimming ? 16 : 0;
    const spriteY = a.y + bob + hopY - this.bounce + seatDrop + swimSink - alt;
    this.sprite.setPosition(a.x, spriteY);
    // Depth follows the feet (rounded), not the visual bob: setDepth marks
    // the display list depth-dirty, and re-sorting ~900 park objects every
    // frame because an idle sprite bobs ±1px is pure waste on phones.
    // In the air the depth rides up with the altitude, so the copter draws
    // over the canopies and rooftops it is flying above.
    const spriteDepth = Math.round(a.riding && a.rideDepth !== undefined ? a.rideDepth + hopT * 2 : a.y + alt);
    if (spriteDepth !== this.spriteDepth) {
      this.spriteDepth = spriteDepth;
      this.sprite.setDepth(spriteDepth);
    }
    this.shadow.setPosition(a.x, a.y + 3);
    const shadowDepth = Math.round(a.y) - 1;
    if (shadowDepth !== this.shadowDepth) {
      this.shadowDepth = shadowDepth;
      this.shadow.setDepth(shadowDepth);
    }
    this.shadow.setVisible(!a.riding && !a.swimming);
    if (a.swimming !== this.wasSwimming) {
      this.wasSwimming = Boolean(a.swimming);
      if (a.swimming) this.sprite.setTint(0x8fcbe8);
      else this.sprite.clearTint();
    }
    // The shadow stays on the grass and thins/shrinks with altitude — the
    // oldest trick for reading height in a 2.5D park.
    this.shadow.setScale((1 + hopT * 0.1 + bounceK * 0.16) * (1 - 0.45 * altK), 1 - 0.3 * altK);
    this.shadow.setAlpha(Math.max(0.06, 0.28 - hopT * 0.12 - bounceK * 0.17 - 0.17 * altK));

    // A helicopter's rotor spins whenever it is off the ground — even
    // hovering still — so the walk cycle (which turns the rotor) keeps
    // playing while airborne, banking gently into the travel direction.
    const rotorOn = alt > 2 && !barePose;
    if (!this.setReady()) {
      if (this.sprite.anims.isPlaying) this.sprite.stop();
    } else if ((a.moving && !a.riding) || rotorOn) {
      const key = this.keyFor('walk', a.dir);
      if (this.sprite.anims.currentAnim?.key !== key || !this.sprite.anims.isPlaying) {
        this.sprite.play(key, true);
      }
      if (rotorOn) {
        const bank = a.moving ? (a.dir === 'left' ? -4 : a.dir === 'right' ? 4 : 0) : 0;
        const sway = Math.sin(time * 0.0016 + a.y * 0.01) * 1.6 * altK;
        this.sprite.setAngle(bank + sway + extraAngle);
      } else {
        this.sprite.setAngle((a.dir === 'left' ? -1 : a.dir === 'right' ? 1 : 0) * 1.5 + extraAngle);
      }
    } else {
      if (this.sprite.anims.isPlaying) this.sprite.stop();
      const blink = time < this.blinkAt + 160;
      const tex = blink ? this.keyFor('blink', a.dir) : this.keyFor('idle', a.dir);
      if (this.sprite.texture.key !== tex) this.sprite.setTexture(tex);
      if (time > this.blinkAt + 160) this.blinkAt = time + 2600 + Math.random() * 4200;
      // Idle body language: glance around, bounce, or yawn now and then.
      if (time > this.gestureAt && !(a.flyAlt ?? 0)) {
        this.gestureAt = time + 6000 + Math.random() * 9000;
        const r = Math.random();
        if (r < 0.4) this.lookAround();
        else if (r < 0.62 && !wheelchair) this.hop();
        else this.yawnIcon();
      }
      // A passenger leans with the vehicle's sway instead of snapping upright.
      this.sprite.setAngle((a.riding ? (a.rideAngle ?? 0) * 0.85 : 0) + extraAngle);
    }

    if (a.riding) {
      // Tucked into the seat: smaller, and squashed like the bench pose so
      // the vehicle's front panel / car body finishes the illusion.
      const s = a.rideScale ?? 1;
      this.sprite.setScale(s * 1.02, s * (0.74 - hopT * 0.04));
    } else if (a.swimming) this.sprite.setScale(1.04 + hopT * 0.03, 0.74 - hopT * 0.05);
    else if (a.seated) this.sprite.setScale(1.06 + hopT * 0.04, 0.76 - hopT * 0.05);
    else if (time < this.hopUntil) {
      // Squash-and-stretch: stretch up through the air, squash on landing.
      const p = Math.min(1, (time - this.hopStart) / 650);
      const stretch = Math.sin(p * Math.PI);
      const land = p > 0.78 ? Math.sin(((p - 0.78) / 0.22) * Math.PI) : 0;
      this.sprite.setScale(1 - stretch * 0.08 + land * 0.13, 1 + stretch * 0.12 - land * 0.14);
    } else if (this.bounce > 1) {
      this.sprite.setScale(1 - bounceK * 0.07, 1 + bounceK * 0.12);
    } else this.sprite.setScale(1 + hopT * 0.04, 1 - hopT * 0.06);
    if (this.eatKind) {
      // Little chomps while the snack is at the mouth.
      const chomp = Math.max(0, Math.sin((time - this.eatStart) * 0.019));
      this.sprite.setScale(this.sprite.scaleX, this.sprite.scaleY * (1 - chomp * 0.035 * (reduceMotion() ? 0.4 : 1)));
    }

    if (this.eatKind && this.eatHeld) {
      if (time >= this.eatNextBite && this.eatBites < 3) {
        this.eatBites += 1;
        this.eatNextBite = time + 520;
        this.spawnEatCrumbs();
      }
      const p = Math.min(1, Math.max(0, (time - this.eatStart) / (this.eatUntil - this.eatStart)));
      const side = a.dir === 'left' ? -1 : a.dir === 'right' ? 1 : 0;
      const seatedPose = Boolean(a.seated && !a.riding);
      const mouthY = spriteY - (seatedPose ? 58 : 82);
      const restY = spriteY - (seatedPose ? 36 : 50);
      let x = a.x + side * 10;
      let y = restY;
      let alpha = 1;
      let heldScale = 1 - Math.min(3, this.eatBites) * 0.14;
      if (p < 0.2) {
        const k = 1 - Math.pow(1 - p / 0.2, 2);
        y = restY + (mouthY - restY) * k;
        x = a.x + side * (6 + 10 * k);
      } else if (p < 0.82) {
        // Three bites: the snack dips toward the mouth and back out.
        const q = (p - 0.2) / 0.62;
        const bite = 0.5 - 0.5 * Math.cos(q * Math.PI * 6);
        y = mouthY + (1 - bite) * 14;
        x = a.x + side * (16 - 4 * bite);
        heldScale *= 1 - bite * 0.06;
      } else {
        const k = Math.min(1, (p - 0.82) / 0.18);
        y = mouthY + 10 + k * 22;
        x = a.x + side * 10;
        alpha = 1 - k;
      }
      if (reduceMotion()) heldScale *= 0.9;
      this.eatHeld.setPosition(x, y).setAlpha(alpha).setScale(heldScale);
    }

    this.tag.setPosition(a.x, a.y - (a.swimming ? 104 : 128) + hopY - this.bounce - alt);
    if (this.tagHidden) this.tag.setAlpha(0);
    else if (!a.self) {
      // Everyone else's tag fades out with distance (tighter than before:
      // at phone zooms 360 world px still covered most of the screen).
      const away = Math.hypot(a.x - this.focusX, a.y - this.focusY);
      const alpha = away < 150 ? 1 : away > 260 ? 0 : 1 - (away - 150) / 110;
      this.tag.setAlpha(alpha);
    } else {
      this.tag.setAlpha(1);
    }

    if (this.bubble) {
      if (time > this.bubbleUntil) {
        if (this.fadingBubble) {
          this.clearBubble(this.fadingBubble.img, this.fadingBubble.key);
          this.fadingBubble = undefined;
        }
        const b = this.bubble;
        const key = this.bubbleKey;
        const fading = { img: b, key };
        this.fadingBubble = fading;
        this.bubble = undefined;
        this.bubbleKey = undefined;
        this.scene.tweens.killTweensOf(b);
        this.scene.tweens.add({
          targets: b,
          alpha: 0,
          y: b.y - 10,
          duration: 220,
          onComplete: () => {
            this.clearBubble(fading.img, fading.key);
            if (this.fadingBubble === fading) this.fadingBubble = undefined;
          },
        });
      } else {
        // Follow the speaker, nudged inside the camera view when they're near
        // an edge. But if the nudge would tear the bubble far from its owner
        // (or the owner is off-screen), hide it instead: a bubble surfing the
        // screen edge as the camera moves looks like it's following the
        // player, not speaking. The chat log still records the line.
        const view = this.scene.cameras.main.worldView;
        const halfW = this.bubble.displayWidth / 2;
        const baseY = a.y - this.bubbleLift + hopY - alt;
        const left = view.x + halfW + 12;
        const right = view.right - halfW - 12;
        const x = left <= right ? Math.min(right, Math.max(left, a.x)) : a.x;
        const y = Math.max(baseY, view.y + this.bubble.displayHeight + 12);
        const onScreen = a.x > view.x - 30 && a.x < view.right + 30 && a.y > view.y - 30 && a.y < view.bottom + 30;
        const displaced = Math.abs(x - a.x) > 70 || Math.abs(y - baseY) > 60;
        const nearOnPhone = !isCompactViewport() || a.self || a.id === 'guide' || Math.hypot(a.x - this.focusX, a.y - this.focusY) < 340;
        this.bubble.setVisible(onScreen && !displaced && nearOnPhone);
        this.bubble.setPosition(x, y);
      }
    }
    if (this.emoteIcon) this.emoteIcon.setX(a.x);
  }

  destroy(): void {
    this.finishEat();
    this.clearBubble(this.bubble, this.bubbleKey);
    this.bubble = undefined;
    this.bubbleKey = undefined;
    if (this.fadingBubble) {
      this.clearBubble(this.fadingBubble.img, this.fadingBubble.key);
      this.fadingBubble = undefined;
    }
    if (this.emoteIcon) {
      this.scene.tweens?.killTweensOf(this.emoteIcon);
      if (this.emoteIcon.active) this.emoteIcon.destroy();
      this.emoteIcon = undefined;
    }
    this.sprite.destroy();
    this.shadow.destroy();
    this.tag.destroy();
    if (this.tagKey && this.scene.textures?.exists(this.tagKey)) this.scene.textures.remove(this.tagKey);
  }
}
