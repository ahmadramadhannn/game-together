import Phaser from 'phaser';
import { canvasOf, ellipse, fillAt, rgba, strokeAt } from './art';
import { CharacterView, type Actor } from './character-view';
import { paintGround } from './ground';
import { ParkNet, type NetStatus } from './net';
import { buildFenceTexture, buildPropTexture, softDot, tinyStar } from './props';
import { Carousel, Coaster, FerrisWheel, Fountain } from './rides';
import {
  NPC_WAYPOINTS,
  POND,
  PROPS,
  SPAWN,
  WORLD,
  isWalkable,
  moveWithCollision,
  zoneAt,
  type Zone,
} from './world';
import { DEFAULT_LOOK } from '../data/customization';
import {
  sanitizeChat,
  type Dir,
  type EmoteKind,
  type Look,
  type Person,
  type Visitor,
} from '../shared/protocol';

export interface ParkHooks {
  onReady: () => void;
  onNet: (state: 'connecting' | 'online' | 'solo') => void;
  onPeople: (total: number, online: number) => void;
  onChat: (name: string, text: string, self: boolean) => void;
  onZone: (zone: Zone) => void;
  onToast: (text: string) => void;
}

export interface ParkSnapshot {
  x: number;
  y: number;
  dir: Dir;
  self: boolean;
  npc: boolean;
}

export interface ParkHandle {
  say: (text: string) => void;
  emote: (kind: EmoteKind) => void;
  setChatting: (open: boolean) => void;
  snapshot: () => ParkSnapshot[];
  leave: () => void;
}

const STAFF: { name: string; spot: [number, number]; look: Look }[] = [
  {
    name: 'Milo',
    spot: [1240, 1560],
    look: { ...DEFAULT_LOOK, skin: 3, hairStyle: 'curly', hairColor: 2, hat: 'beanie', hatColor: 4, outfit: 'overalls', outfitColor: 1, shoes: 'boots', shoeColor: 5, accessory: 'scarf' },
  },
  {
    name: 'Poppy',
    spot: [1390, 1540],
    look: { ...DEFAULT_LOOK, skin: 1, hairStyle: 'buns', hairColor: 7, hat: 'sunhat', hatColor: 6, outfit: 'dress', outfitColor: 3, shoes: 'sandals', shoeColor: 2, accessory: 'balloon' },
  },
  {
    name: 'Juniper',
    spot: [900, 1340],
    look: { ...DEFAULT_LOOK, skin: 6, hairStyle: 'bob', hairColor: 0, hat: 'none', hatColor: 0, outfit: 'tshirt', outfitColor: 5, shoes: 'sneakers', shoeColor: 8, accessory: 'glasses' },
  },
  {
    name: 'Finn',
    spot: [1580, 1480],
    look: { ...DEFAULT_LOOK, skin: 2, hairStyle: 'spiky', hairColor: 1, hat: 'cap', hatColor: 2, outfit: 'hoodie', outfitColor: 0, shoes: 'hightops', shoeColor: 6, accessory: 'backpack' },
  },
  {
    name: 'Clover',
    spot: [2100, 1470],
    look: { ...DEFAULT_LOOK, skin: 4, hairStyle: 'long', hairColor: 4, hat: 'flower', hatColor: 2, outfit: 'uniform', outfitColor: 7, shoes: 'maryjanes', shoeColor: 0, accessory: 'none' },
  },
  {
    name: 'Suki',
    spot: [760, 1500],
    look: { ...DEFAULT_LOOK, skin: 5, hairStyle: 'ponytail', hairColor: 9, hat: 'bow', hatColor: 5, outfit: 'sweater', outfitColor: 10, shoes: 'boots', shoeColor: 3, accessory: 'balloonBlue' },
  },
  {
    name: 'Bram',
    spot: [1300, 1210],
    look: { ...DEFAULT_LOOK, skin: 8, hairStyle: 'wavy', hairColor: 5, hat: 'cowboy', hatColor: 9, outfit: 'jacket', outfitColor: 2, shoes: 'boots', shoeColor: 1, accessory: 'none' },
  },
  {
    name: 'Wren',
    spot: [1740, 900],
    look: { ...DEFAULT_LOOK, skin: 0, hairStyle: 'short', hairColor: 10, hat: 'headphones', hatColor: 8, outfit: 'vest', outfitColor: 6, shoes: 'slippers', shoeColor: 4, accessory: 'shades' },
  },
];

function duckTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(54, 40);
  strokeAt(ctx, 'rgba(255,255,255,0.5)', 1.4, () => {
    ctx.moveTo(6, 26);
    ctx.quadraticCurveTo(14, 32, 22, 28);
    ctx.moveTo(2, 31);
    ctx.quadraticCurveTo(10, 36, 18, 33);
  });
  fillAt(ctx, '#ffd98a', () => {
    ellipse(ctx, 26, 28, 15, 9);
    ellipse(ctx, 38, 13, 8, 8);
  });
  fillAt(ctx, '#f0b95b', () => ellipse(ctx, 24, 31, 11, 5));
  fillAt(ctx, '#ffb347', () => {
    ctx.moveTo(45, 12);
    ctx.lineTo(53, 14);
    ctx.lineTo(45, 17);
    ctx.closePath();
  });
  fillAt(ctx, '#34263f', () => ellipse(ctx, 40, 11, 1.6, 1.8));
  fillAt(ctx, 'rgba(255,255,255,0.55)', () => ellipse(ctx, 30, 22, 6, 3, -0.4));
  return canvas;
}

class ParkScene extends Phaser.Scene {
  private readonly visitor: Visitor;
  private readonly mode: 'online' | 'solo';
  private readonly hooks: ParkHooks;
  private readonly actors = new Map<string, Actor>();
  private readonly soloNpcs = new Set<string>();
  private self!: Actor;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<'up' | 'left' | 'down' | 'right' | 'run', Phaser.Input.Keyboard.Key>;
  private chatting = false;
  private net?: ParkNet;
  private netStatus: 'idle' | NetStatus = 'idle';
  private ferris!: FerrisWheel;
  private carousel!: Carousel;
  private coaster!: Coaster;
  private fountain!: Fountain;
  private ducks: { img: Phaser.GameObjects.Image; angle: number }[] = [];
  private petals: { img: Phaser.GameObjects.Image; phase: number; speed: number; drift: number }[] = [];
  private lastSend = 0;
  private lastX = 0;
  private lastY = 0;
  private lastDir: Dir = 'up';
  private lastMoving = false;
  private lastZone: Zone | 'none' = 'none';
  private zoneTimer = 0;
  private offlineToast = false;
  private booted = false;

  constructor(visitor: Visitor, mode: 'online' | 'solo', hooks: ParkHooks) {
    super('park');
    this.visitor = visitor;
    this.mode = mode;
    this.hooks = hooks;
  }

  create(): void {
    this.physics?.world?.setBounds?.(0, 0, WORLD.w, WORLD.h);
    this.buildGround();
    this.buildProps();
    this.buildFence();
    this.buildArch();
    this.buildStringLights();

    this.ferris = new FerrisWheel(this);
    this.carousel = new Carousel(this);
    this.coaster = new Coaster(this);
    this.fountain = new Fountain(this);

    this.buildDucks();
    this.buildAmbient();

    const spawnX = SPAWN.x + (Math.random() * 50 - 25);
    const spawnY = SPAWN.y + (Math.random() * 30 - 15);
    this.self = this.addActor({
      id: 'self',
      name: this.visitor.name,
      look: this.visitor.look,
      npc: false,
      self: true,
      x: isWalkable(spawnX, spawnY) ? spawnX : SPAWN.x,
      y: isWalkable(spawnX, spawnY) ? spawnY : SPAWN.y,
      dir: 'up',
    });

    this.setupCamera();
    this.setupInput();

    if (this.mode === 'solo') {
      this.netStatus = 'idle';
      this.spawnSoloNpcs();
      this.hooks.onNet('solo');
    } else {
      this.connect();
      this.time.delayedCall(2800, () => {
        if (this.netStatus !== 'online') this.spawnSoloNpcs();
      });
    }

    this.reportPeople();
    this.lastZone = zoneAt(this.self.x, this.self.y);
    this.hooks.onZone(this.lastZone);

    this.cameras.main.fadeIn(550, 255, 246, 230);
    this.time.delayedCall(180, () => {
      if (this.booted) return;
      this.booted = true;
      this.hooks.onReady();
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.net?.close();
      this.scale.off('resize', this.handleResize, this);
    });
    this.scale.on('resize', this.handleResize, this);
  }

  private buildGround(): void {
    if (this.textures.exists('park-ground')) this.textures.remove('park-ground');
    this.textures.addCanvas('park-ground', paintGround());
    this.add.image(0, 0, 'park-ground').setOrigin(0, 0).setDepth(-2000);
  }

  private buildProps(): void {
    const built = new Set<string>();
    for (const p of PROPS) {
      const variant = p.variant ?? 0;
      const { key, texture } = buildPropTexture(p.kind, variant, p.label);
      if (!built.has(key) && !this.textures.exists(key)) {
        this.textures.addCanvas(key, texture.canvas);
        built.add(key);
      }
      const img = this.add.image(p.x, p.y + 8, key).setOrigin(0.5, 1).setDepth(p.y);
      if (p.flip) img.setFlipX(true);
      if (p.kind === 'tree' && variant !== 1) {
        this.tweens.add({
          targets: img,
          angle: (p.flip ? -1 : 1) * (0.45 + Math.random() * 0.5),
          duration: 2400 + Math.random() * 1600,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.inOut',
        });
      }
    }
  }

  private buildFence(): void {
    if (!this.textures.exists('prop-fence-0')) {
      const fence = buildFenceTexture();
      this.textures.addCanvas(fence.key, fence.canvas);
    }
    for (let x = 70; x < WORLD.w; x += 140) {
      this.add.image(x, 564, 'prop-fence-0').setOrigin(0.5, 1).setDepth(556);
    }
  }

  private buildArch(): void {
    const { key, texture } = buildPropTexture('arch', 0);
    if (!this.textures.exists(key)) this.textures.addCanvas(key, texture.canvas);
    this.add.image(1300, 1926, key).setOrigin(0.5, 248 / 260).setDepth(1926);
  }

  private buildStringLights(): void {
    const g = this.add.graphics().setDepth(7000);
    const string = (x1: number, y1: number, x2: number, y2: number, sag: number, bulbs: number) => {
      g.lineStyle(2, 0x6d5a4a, 0.55);
      g.beginPath();
      const pts: Phaser.Math.Vector2[] = [];
      for (let i = 0; i <= 40; i += 1) {
        const t = i / 40;
        const x = x1 + (x2 - x1) * t;
        const y = y1 + (y2 - y1) * t + Math.sin(Math.PI * t) * sag;
        pts.push(new Phaser.Math.Vector2(x, y));
      }
      g.strokePoints(pts, false);
      for (let i = 0; i <= bulbs; i += 1) {
        const t = i / bulbs;
        const x = x1 + (x2 - x1) * t;
        const y = y1 + (y2 - y1) * t + Math.sin(Math.PI * t) * sag;
        const cols = [0xffc857, 0xff9b8b, 0x9be3c5, 0xa9d0ff, 0xe3c6ff];
        g.fillStyle(cols[i % cols.length], 0.95);
        g.fillCircle(x, y + 5, 4);
        g.fillStyle(0xfff6d8, 0.25);
        g.fillCircle(x, y + 5, 9);
      }
    };
    string(1130, 1846, 1470, 1846, 46, 16);
    string(1590, 1296, 2350, 1296, 54, 34);
    string(900, 918, 1700, 918, 50, 32);
  }

  private buildDucks(): void {
    if (!this.textures.exists('pond-duck')) this.textures.addCanvas('pond-duck', duckTexture());
    for (let i = 0; i < 4; i += 1) {
      const img = this.add.image(POND.x, POND.y, 'pond-duck').setDepth(1560).setScale(0.9 + (i % 2) * 0.15);
      this.ducks.push({ img, angle: (i / 4) * Math.PI * 2 });
    }
  }

  private buildAmbient(): void {
    const colors = ['#ffd6df', '#fff0b8', '#d8f3e4', '#ffe4c4'];
    colors.forEach((c, i) => {
      const key = 'ambient-' + i;
      if (!this.textures.exists(key)) this.textures.addCanvas(key, tinyStar(c, 18));
    });
    if (!this.textures.exists('ambient-dot')) this.textures.addCanvas('ambient-dot', softDot('rgba(255,246,230,0.85)', 18));
    for (let i = 0; i < 30; i += 1) {
      const key = i % 5 === 0 ? 'ambient-dot' : 'ambient-' + (i % 4);
      const img = this.add
        .image(SPAWN.x + (Math.random() - 0.5) * 1100, SPAWN.y - 400 - Math.random() * 700, key)
        .setDepth(8000)
        .setAlpha(0.25 + Math.random() * 0.5)
        .setScale(0.35 + Math.random() * 0.65);
      this.petals.push({ img, phase: Math.random() * Math.PI * 2, speed: 6 + Math.random() * 14, drift: 20 + Math.random() * 40 });
    }
  }

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD.w, WORLD.h);
    cam.startFollow(this.self.view.object, true, 0.09, 0.09);
    cam.setDeadzone(120, 80);
    cam.setFollowOffset(0, 24);
    this.handleResize();
  }

  private handleResize(): void {
    if (!this.cameras?.main) return;
    const w = this.scale.width;
    const zoom = w < 620 ? 0.78 : w < 980 ? 0.88 : w < 1500 ? 1 : 1.05;
    this.cameras.main.setZoom(zoom);
  }

  private setupInput(): void {
    const kb = this.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.keys = kb.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.W,
      left: Phaser.Input.Keyboard.KeyCodes.A,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      right: Phaser.Input.Keyboard.KeyCodes.D,
      run: Phaser.Input.Keyboard.KeyCodes.SHIFT,
    }) as Record<'up' | 'left' | 'down' | 'right' | 'run', Phaser.Input.Keyboard.Key>;
  }

  private addActor(opts: {
    id: string;
    name: string;
    look: Look;
    npc: boolean;
    self: boolean;
    x: number;
    y: number;
    dir: Dir;
  }): Actor {
    const actor: Actor = {
      id: opts.id,
      name: opts.name,
      look: opts.look,
      npc: opts.npc,
      self: opts.self,
      x: opts.x,
      y: opts.y,
      dir: opts.dir,
      moving: false,
      speed: 62 + Math.random() * 34,
      waitUntil: 0,
      view: null as unknown as CharacterView,
    };
    actor.view = new CharacterView(this, actor);
    this.actors.set(actor.id, actor);
    return actor;
  }

  private removeActor(id: string): void {
    const actor = this.actors.get(id);
    if (!actor || actor.self) return;
    actor.view.destroy();
    this.actors.delete(id);
    this.soloNpcs.delete(id);
    this.reportPeople();
  }

  private spawnSoloNpcs(): void {
    if (this.soloNpcs.size > 0) return;
    STAFF.forEach((s, i) => {
      const id = 'npc-' + i;
      if (this.actors.has(id)) return;
      this.soloNpcs.add(id);
      this.addActor({
        id,
        name: s.name,
        look: s.look,
        npc: true,
        self: false,
        x: s.spot[0],
        y: s.spot[1],
        dir: 'down',
      });
    });
    this.reportPeople();
  }

  private clearServerPeople(): void {
    for (const [id, actor] of [...this.actors]) {
      if (actor.self || this.soloNpcs.has(id)) continue;
      actor.view.destroy();
      this.actors.delete(id);
    }
    this.reportPeople();
  }

  private connect(): void {
    this.netStatus = 'connecting';
    this.hooks.onNet('connecting');
    this.net = new ParkNet(this.visitor, {
      onStatus: (status) => this.onNetStatus(status),
      onHello: (selfId, people) => this.onHello(selfId, people),
      onJoin: (p) => this.upsertPerson(p),
      onLeave: (id) => this.removeActor(id),
      onMove: (id, x, y, dir, moving) => {
        const actor = this.actors.get(id);
        if (!actor || actor.self) return;
        actor.netTarget = { x, y };
        actor.dir = dir;
        actor.moving = moving;
      },
      onChat: (id, name, text) => {
        if (id === this.net?.selfId) return;
        const actor = this.actors.get(id);
        actor?.view.say(text);
        this.hooks.onChat(name, text, false);
      },
      onEmote: (id, emote) => {
        if (id === this.net?.selfId) return;
        this.actors.get(id)?.view.emote(emote);
      },
      onCount: () => this.reportPeople(),
    });
  }

  private onNetStatus(status: NetStatus): void {
    if (status === 'online') {
      this.netStatus = 'online';
      this.hooks.onNet('online');
      this.offlineToast = false;
      return;
    }
    if (status === 'connecting') {
      this.netStatus = 'connecting';
      this.hooks.onNet('connecting');
      return;
    }
    this.netStatus = 'offline';
    this.hooks.onNet('solo');
    if (!this.offlineToast) {
      this.offlineToast = true;
      this.hooks.onToast('The park server is napping — exploring solo while we reconnect.');
    }
    this.clearServerPeople();
    this.spawnSoloNpcs();
  }

  private onHello(selfId: string, people: Person[]): void {
    for (const id of [...this.soloNpcs]) this.removeActor(id);
    for (const p of people) {
      if (!p || typeof p.id !== 'string') continue;
      if (p.id === selfId) {
        if (isWalkable(p.x, p.y)) {
          this.self.x = p.x;
          this.self.y = p.y;
        }
        continue;
      }
      this.upsertPerson(p);
    }
    this.reportPeople();
  }

  private upsertPerson(p: Person): void {
    if (p.id === 'self') return;
    const existing = this.actors.get(p.id);
    if (existing) {
      existing.netTarget = { x: p.x, y: p.y };
      return;
    }
    if (!p.look) return;
    const actor = this.addActor({
      id: p.id,
      name: p.name,
      look: p.look,
      npc: Boolean(p.npc),
      self: false,
      x: p.x,
      y: p.y,
      dir: p.dir ?? 'down',
    });
    actor.netTarget = undefined;
    this.reportPeople();
  }

  private reportPeople(): void {
    let online = 0;
    for (const a of this.actors.values()) if (!a.npc) online += 1;
    this.hooks.onPeople(this.actors.size, online);
  }

  update(time: number, delta: number): void {
    if (!this.self) return;
    const dt = Math.min(delta, 50) / 1000;

    this.updateSelf(dt, time);
    this.self.view.update(time, delta);
    for (const actor of this.actors.values()) {
      if (actor.self) continue;
      if (actor.netTarget) {
        const k = 1 - Math.exp(-dt * 11);
        actor.x += (actor.netTarget.x - actor.x) * k;
        actor.y += (actor.netTarget.y - actor.y) * k;
        const remain = Math.hypot(actor.netTarget.x - actor.x, actor.netTarget.y - actor.y);
        actor.moving = remain > 2;
        if (remain < 2) {
          actor.x = actor.netTarget.x;
          actor.y = actor.netTarget.y;
          actor.netTarget = undefined;
          actor.moving = false;
        }
        actor.view.setDir(actor.dir);
      } else if (actor.npc && this.soloNpcs.has(actor.id)) {
        this.updateNpc(actor, time, dt);
      } else {
        actor.moving = false;
      }
      actor.view.update(time, delta);
    }

    this.ferris.update(delta);
    this.carousel.update(delta, time);
    this.coaster.update(delta);
    this.fountain.update(delta);
    this.updateDucks(dt);
    this.updateAmbient(time, dt);
    this.sendMove(time);

    this.zoneTimer += delta;
    if (this.zoneTimer > 400) {
      this.zoneTimer = 0;
      const zone = zoneAt(this.self.x, this.self.y);
      if (zone !== this.lastZone) {
        this.lastZone = zone;
        this.hooks.onZone(zone);
      }
    }
  }

  private updateSelf(dt: number, time: number): void {
    if (this.chatting) {
      this.self.moving = false;
      return;
    }
    const left = this.cursors.left.isDown || this.keys.left.isDown;
    const right = this.cursors.right.isDown || this.keys.right.isDown;
    const up = this.cursors.up.isDown || this.keys.up.isDown;
    const down = this.cursors.down.isDown || this.keys.down.isDown;
    let vx = (right ? 1 : 0) - (left ? 1 : 0);
    let vy = (down ? 1 : 0) - (up ? 1 : 0);

    if (vx !== 0 || vy !== 0) {
      const len = Math.hypot(vx, vy);
      vx /= len;
      vy /= len;
      const speed = this.keys.run.isDown ? 330 : 224;
      const moved = moveWithCollision(this.self.x, this.self.y, vx * speed * dt, vy * speed * dt, 13);
      const dist = Math.hypot(moved.x - this.self.x, moved.y - this.self.y);
      this.self.x = moved.x;
      this.self.y = moved.y;
      this.self.moving = dist > 0.05;
      const dir: Dir = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 'left' : 'right') : vy < 0 ? 'up' : 'down';
      this.self.view.setDir(dir);
      this.self.dir = dir;
    } else {
      this.self.moving = false;
    }

    if (Phaser.Input.Keyboard.JustDown(this.cursors.space)) this.playerEmote('jump');
  }

  private updateNpc(actor: Actor, time: number, dt: number): void {
    if (!actor.target) {
      if (time < actor.waitUntil) {
        actor.moving = false;
        return;
      }
      const pick = NPC_WAYPOINTS[Math.floor(Math.random() * NPC_WAYPOINTS.length)];
      actor.target = { x: pick[0] + (Math.random() * 60 - 30), y: pick[1] + (Math.random() * 40 - 20) };
    }
    const dx = actor.target.x - actor.x;
    const dy = actor.target.y - actor.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 8) {
      actor.target = undefined;
      actor.moving = false;
      actor.waitUntil = time + 600 + Math.random() * 2600;
      return;
    }
    let pushX = 0;
    let pushY = 0;
    for (const other of this.actors.values()) {
      if (other === actor) continue;
      const ox = actor.x - other.x;
      const oy = actor.y - other.y;
      const gap = Math.hypot(ox, oy);
      if (gap > 0.01 && gap < 48) {
        const force = (48 - gap) / 48;
        pushX += (ox / gap) * force;
        pushY += (oy / gap) * force;
      }
    }
    let moveX = dx / dist + pushX * 1.6;
    let moveY = dy / dist + pushY * 1.6;
    const moveLen = Math.hypot(moveX, moveY) || 1;
    moveX /= moveLen;
    moveY /= moveLen;
    const step = actor.speed * dt;
    const moved = moveWithCollision(actor.x, actor.y, moveX * step, moveY * step, 13);
    const gained = Math.hypot(moved.x - actor.x, moved.y - actor.y);
    if (gained < 0.15) {
      actor.target = undefined;
      actor.waitUntil = time + 300 + Math.random() * 500;
      actor.moving = false;
      return;
    }
    actor.x = moved.x;
    actor.y = moved.y;
    actor.moving = true;
    const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    actor.view.setDir(dir);
    actor.dir = dir;
  }

  private updateDucks(dt: number): void {
    this.ducks.forEach((duck, i) => {
      duck.angle += dt * (0.1 + i * 0.012);
      const x = POND.x + Math.cos(duck.angle) * (120 + i * 18);
      const y = POND.y + Math.sin(duck.angle) * (52 + i * 6);
      duck.img.setPosition(x, y + Math.sin(duck.angle * 3) * 2);
      duck.img.setFlipX(Math.sin(duck.angle) > 0);
      duck.img.setDepth(1556 + (i % 2) * 4);
    });
  }

  private updateAmbient(time: number, dt: number): void {
    const view = this.cameras.main.worldView;
    for (const p of this.petals) {
      p.img.y += p.speed * dt;
      p.img.x += Math.sin(time * 0.0005 + p.phase) * p.drift * dt;
      p.img.rotation += dt * 0.4;
      if (p.img.y > view.bottom + 40) p.img.y = view.top - 40;
      if (p.img.x < view.left - 60) p.img.x = view.right + 60;
      if (p.img.x > view.right + 60) p.img.x = view.left - 60;
    }
  }

  private sendMove(time: number): void {
    if (!this.net) return;
    if (time - this.lastSend < 90) return;
    const moved = Math.abs(this.self.x - this.lastX) > 1.2 || Math.abs(this.self.y - this.lastY) > 1.2;
    if (!moved && this.self.moving === this.lastMoving && this.self.dir === this.lastDir) return;
    this.lastSend = time;
    this.lastX = this.self.x;
    this.lastY = this.self.y;
    this.lastDir = this.self.dir;
    this.lastMoving = this.self.moving;
    this.net.sendMove(this.self.x, this.self.y, this.self.dir, this.self.moving);
  }

  playerSay(text: string): void {
    const clean = sanitizeChat(text);
    if (!clean) return;
    this.self.view.say(clean);
    this.hooks.onChat(this.self.name, clean, true);
    this.net?.sendChat(clean);
  }

  playerEmote(kind: EmoteKind): void {
    this.self.view.emote(kind);
    this.net?.sendEmote(kind);
  }

  setChatting(open: boolean): void {
    this.chatting = open;
    if (this.input.keyboard) this.input.keyboard.enabled = !open;
    if (open) this.self.moving = false;
  }

  snapshot(): ParkSnapshot[] {
    const out: ParkSnapshot[] = [];
    for (const a of this.actors.values()) out.push({ x: a.x, y: a.y, dir: a.dir, self: a.self, npc: a.npc });
    return out;
  }

  leave(): void {
    this.net?.close();
  }
}

export function createPark(visitor: Visitor, mode: 'online' | 'solo', hooks: ParkHooks): ParkHandle {
  const scene = new ParkScene(visitor, mode, hooks);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game-root',
    backgroundColor: '#8fcfa1',
    scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.NO_CENTER },
    render: { antialias: true, powerPreference: 'high-performance' },
    banner: false,
    scene,
  });

  return {
    say: (text) => scene.playerSay(text),
    emote: (kind) => scene.playerEmote(kind),
    setChatting: (open) => scene.setChatting(open),
    snapshot: () => scene.snapshot(),
    leave: () => {
      scene.leave();
      game.destroy(true);
    },
  };
}
