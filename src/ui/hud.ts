import { paintAvatar } from '../game/painter';
import { EAST_POND, LAKE, PATHS, POND, WORLD, ZONE_NAMES, type Zone } from '../game/world';
import type { ParkSnapshot } from '../game/park';
import { isModalOpen, openModal } from './modal';
import {
  FRIEND_STAMP_TOTAL,
  STAMP_DEFS,
  friendStamps,
  hasStamp,
  stampCount,
  stampTotal,
  type StampDef,
} from '../game/passport';
import { t } from '../i18n';
import { EMOTE_ICONS, ITEM_ICONS, type ActionKind, type EmoteKind, type Item, type Look, type ParkState } from '../shared/protocol';
import type { ActionPrompt, GameHudState, ParkVehicleState } from '../game/park';
import { vehicleDef, vehicleFlies } from '../data/customization';

export type { GameHudState };

export interface HudOptions {
  name: string;
  look: Look;
  mode: 'online' | 'solo';
  onChat: (text: string) => void;
  onEmote: (kind: EmoteKind) => void;
  onChatOpen: (open: boolean) => void;
  onStick: (x: number, y: number) => void;
  onLeave: () => void;
  onSound: () => boolean;
  onHelp: () => void;
  onAct: (kind: ActionKind | 'mount') => void;
  onVehicleToggle?: () => void;
  /** Copter altitude buttons, held states (touch + mouse). */
  onFlyClimb?: (held: boolean) => void;
  onFlyDescend?: (held: boolean) => void;
  onGameQuit: () => void;
  onGameStop: () => void;
  snapshot: () => ParkSnapshot[];
}

const ACTION_ICONS: Record<string, string> = {
  sit: '🪑',
  stand: '🧍',
  fish: '🎣',
  pick: '🧺',
  feed: '🦆',
  balloon: '🎈',
  play: '🎮',
  swim: '🏊',
  mount: '🚲',
  buy: '🛒',
};

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error('Missing element #' + id);
  return node as T;
}

const MAP_W = 180;
const MAP_H = 144;
const MAP_S = Math.min(MAP_W / WORLD.w, MAP_H / WORLD.h);
const MAP_OFF_Y = (MAP_H - WORLD.h * MAP_S) / 2;

function mapX(x: number): number {
  return x * MAP_S;
}

function mapY(y: number): number {
  return y * MAP_S + MAP_OFF_Y;
}

function buildMapBase(): HTMLCanvasElement {
  const dpr = 2;
  const canvas = document.createElement('canvas');
  canvas.width = MAP_W * dpr;
  canvas.height = MAP_H * dpr;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(dpr, dpr);
  ctx.fillStyle = '#cfe6b4';
  ctx.fillRect(0, 0, MAP_W, MAP_H);

  // Grass mottling.
  for (let i = 0; i < 90; i += 1) {
    ctx.fillStyle = i % 2 ? 'rgba(120, 175, 120, 0.22)' : 'rgba(255, 255, 230, 0.18)';
    ctx.beginPath();
    ctx.arc(Math.random() * MAP_W, Math.random() * MAP_H, 2 + Math.random() * 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Paths.
  for (const path of PATHS) {
    ctx.beginPath();
    path.points.forEach(([x, y], i) => {
      const px = mapX(x);
      const py = mapY(y);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#f0dfb6';
    ctx.lineWidth = path.width * MAP_S;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 250, 236, 0.65)';
    ctx.lineWidth = path.width * MAP_S * 0.55;
    ctx.stroke();
  }

  // Plaza + entrance.
  ctx.fillStyle = '#f5e6c6';
  ctx.beginPath();
  ctx.arc(mapX(1300), mapY(1000), 310 * MAP_S, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(216, 185, 138, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Water: every pond and lake in the park.
  for (const water of [POND, EAST_POND, LAKE]) {
    ctx.fillStyle = '#7ec7e8';
    ctx.beginPath();
    ctx.ellipse(mapX(water.x), mapY(water.y), water.rx * MAP_S, water.ry * MAP_S, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a9ddf0';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Ride footprints.
  ctx.fillStyle = 'rgba(255, 107, 107, 0.55)';
  ctx.beginPath();
  ctx.arc(mapX(620), mapY(830), 46 * MAP_S + 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(167, 139, 250, 0.55)';
  ctx.beginPath();
  ctx.arc(mapX(1960), mapY(1000), 150 * MAP_S, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb3a7';
  ctx.fillRect(mapX(1300) - 4, mapY(1930) - 10, 8, 12);

  // Little trees along the north fence, the full width of the park.
  ctx.fillStyle = 'rgba(71, 140, 96, 0.5)';
  for (let x = 180; x < WORLD.w - 180; x += 220) {
    ctx.beginPath();
    ctx.arc(mapX(x), mapY(620), 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Border vignette.
  ctx.strokeStyle = 'rgba(52, 38, 63, 0.18)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, MAP_W - 3, MAP_H - 3);
  return canvas;
}

export class ParkHud {
  private readonly opts: HudOptions;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly base: HTMLCanvasElement;
  private readonly log: HTMLElement;
  private readonly toasts: HTMLElement;
  private readonly form: HTMLFormElement;
  private readonly input: HTMLInputElement;
  private readonly openBtn: HTMLButtonElement;
  private readonly badge: HTMLElement;
  private readonly label: HTMLElement;
  private readonly modeLabel: HTMLElement;
  private readonly walletLabel: HTMLElement;
  private readonly people: HTMLElement;
  private readonly mapLabel: HTMLElement;
  private readonly soundBtns: HTMLButtonElement[];
  private readonly vehicleBtn: HTMLButtonElement;
  private readonly flyBox: HTMLElement;
  private flyClimbHeld = false;
  private flyDescendHeld = false;
  private readonly actionBtn: HTMLButtonElement;
  private readonly actionIcon: HTMLElement;
  private readonly actionLabel: HTMLElement;
  private readonly pack: HTMLElement;
  private readonly packItems: HTMLElement;
  private readonly packStats: HTMLElement;
  private readonly gamePanel: HTMLElement;
  private readonly gameTitle: HTMLElement;
  private readonly gameBig: HTMLElement;
  private readonly gameSub: HTMLElement;
  private readonly gameBar: HTMLElement;
  private readonly gameMeter: HTMLElement;
  private readonly gameZone: HTMLElement;
  private readonly gameMarker: HTMLElement;
  private readonly gameStop: HTMLButtonElement;
  private gameActive = false;
  private actionKind: (ActionKind | 'mount') | null = null;
  private open = false;
  private soundOn = true;
  private netState: 'connecting' | 'online' | 'solo' = 'solo';
  private total = 1;
  private online = 1;
  private mapTimer = 0;
  private lastZone: Zone | 'none' = 'none';
  private keyHandler: (e: KeyboardEvent) => void;
  private stickId = -1;
  private chatFocusTimer = 0;

  constructor(opts: HudOptions) {
    this.opts = opts;
    this.canvas = el<HTMLCanvasElement>('minimap');
    this.canvas.width = MAP_W * 2;
    this.canvas.height = MAP_H * 2;
    this.ctx = this.canvas.getContext('2d')!;
    this.base = buildMapBase();
    this.log = el('chat-log');
    this.toasts = el('toasts');
    this.form = el<HTMLFormElement>('chat-form');
    this.input = el<HTMLInputElement>('chat-input');
    this.openBtn = el<HTMLButtonElement>('chat-open');
    // Phones have no Enter key: the chat button must say so.
    if (window.matchMedia('(pointer: coarse)').matches) {
      this.openBtn.textContent = t('💬 Tap to chat');
    }
    this.badge = el('online-badge');
    this.label = el('online-label');
    this.modeLabel = el('hud-mode');
    this.walletLabel = el('hud-wallet');
    this.people = el('hud-people');
    this.mapLabel = document.querySelector('.minimap-label') as HTMLElement;
    this.soundBtns = [el<HTMLButtonElement>('hud-sound')];
    this.vehicleBtn = el<HTMLButtonElement>('hud-vehicle');
    this.vehicleBtn.addEventListener('click', () => this.opts.onVehicleToggle?.());
    this.flyBox = el<HTMLElement>('hud-fly');
    this.bindFlyButton('hud-climb', (held) => this.setFlyHeld('climb', held));
    this.bindFlyButton('hud-descend', (held) => this.setFlyHeld('descend', held));
    this.actionBtn = el<HTMLButtonElement>('hud-action');
    this.actionIcon = el('hud-action-icon');
    this.actionLabel = el('hud-action-label');
    this.pack = el('hud-pack');
    this.packItems = el('hud-pack-items');
    this.packStats = el('hud-pack-stats');
    this.gamePanel = el('game-panel');
    this.gameTitle = el('game-title');
    this.gameBig = el('game-big');
    this.gameSub = el('game-sub');
    this.gameBar = el('game-progress-bar');
    this.gameMeter = el('game-meter');
    this.gameZone = el('game-meter-zone');
    this.gameMarker = el('game-meter-marker');
    this.gameStop = el<HTMLButtonElement>('game-stop');
    this.gameStop.addEventListener('click', () => this.opts.onGameStop());
    el<HTMLButtonElement>('game-quit').addEventListener('click', () => this.opts.onGameQuit());
    this.actionBtn.addEventListener('click', () => {
      if (this.actionKind) this.opts.onAct(this.actionKind);
    });

    el('hud-name').textContent = opts.name;
    this.modeLabel.textContent = opts.mode === 'online' ? t('Connecting…') : t('Solo');
    const avatar = el<HTMLCanvasElement>('hud-avatar');
    avatar.width = 96;
    avatar.height = 96;
    paintAvatar(avatar, opts.look, 'down');

    this.openBtn.addEventListener('click', () => this.openChat());
    el('chat-close').addEventListener('click', () => this.closeChat());
    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = this.input.value.trim();
      this.input.value = '';
      // Always close — a throwing send must never strand the park keys
      // disabled with the chat still open.
      try {
        if (text) this.opts.onChat(text);
      } finally {
        this.closeChat();
      }
    });
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        this.closeChat();
      }
    });

    document.querySelectorAll<HTMLButtonElement>('#emotes [data-emote]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.emote as EmoteKind | undefined;
        if (kind) this.opts.onEmote(kind);
      });
    });
    el('hud-leave').addEventListener('click', () => this.opts.onLeave());
    el('hud-help').addEventListener('click', () => this.opts.onHelp());
    // Passport button, injected beside Help (the static HUD markup is
    // hand-maintained elsewhere; this keeps the book next to ?).
    const passportBtn = document.createElement('button');
    passportBtn.className = 'hud-btn';
    passportBtn.type = 'button';
    passportBtn.textContent = '🎫';
    passportBtn.title = t('Park passport');
    passportBtn.setAttribute('aria-label', t('Park passport'));
    passportBtn.addEventListener('click', () => this.showPassport());
    el('hud-help').parentElement?.appendChild(passportBtn);
    this.soundBtns.forEach((btn) => btn.addEventListener('click', () => this.toggleSound()));

    this.bindJoystick();
    this.keyHandler = (e) => this.onKey(e);
    document.addEventListener('keydown', this.keyHandler);

    this.drawMap();
    this.mapTimer = window.setInterval(() => this.drawMap(), 280);
  }

  /** Hold-to-climb/land buttons: pointer down presses, any release lets go. */
  private bindFlyButton(id: string, notify: (held: boolean) => void): void {
    const btn = el<HTMLButtonElement>(id);
    const off = (): void => {
      btn.classList.remove('is-held');
      notify(false);
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      btn.classList.add('is-held');
      notify(true);
    });
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointercancel', off);
    btn.addEventListener('lostpointercapture', off);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private setFlyHeld(which: 'climb' | 'descend', held: boolean): void {
    if (which === 'climb') {
      if (this.flyClimbHeld === held) return;
      this.flyClimbHeld = held;
      this.opts.onFlyClimb?.(held);
    } else {
      if (this.flyDescendHeld === held) return;
      this.flyDescendHeld = held;
      this.opts.onFlyDescend?.(held);
    }
  }

  /** Releases held altitude buttons (e.g. when the copter parks mid-hold). */
  private releaseFlyButtons(): void {
    this.setFlyHeld('climb', false);
    this.setFlyHeld('descend', false);
    document.getElementById('hud-climb')?.classList.remove('is-held');
    document.getElementById('hud-descend')?.classList.remove('is-held');
  }

  private bindJoystick(): void {
    const base = el<HTMLElement>('joystick');
    const knob = el<HTMLElement>('joystick-knob');
    const radius = 34;
    const move = (e: PointerEvent): void => {
      const rect = base.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      const len = Math.hypot(dx, dy);
      const scale = len > radius ? radius / len : 1;
      knob.style.transform = 'translate(' + dx * scale + 'px, ' + dy * scale + 'px)';
      const nx = dx / radius;
      const ny = dy / radius;
      const nlen = Math.hypot(nx, ny);
      this.opts.onStick(nlen > 1 ? nx / nlen : nx, nlen > 1 ? ny / nlen : ny);
    };
    const end = (): void => {
      if (this.stickId === -1) return;
      this.stickId = -1;
      knob.style.transform = 'translate(0px, 0px)';
      this.opts.onStick(0, 0);
    };
    base.addEventListener('pointerdown', (e) => {
      if (this.stickId !== -1) return;
      this.stickId = e.pointerId;
      base.setPointerCapture(e.pointerId);
      move(e);
      e.preventDefault();
    });
    base.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.stickId) move(e);
    });
    base.addEventListener('pointerup', (e) => {
      if (e.pointerId === this.stickId) end();
    });
    base.addEventListener('pointercancel', (e) => {
      if (e.pointerId === this.stickId) end();
    });
    base.addEventListener('lostpointercapture', end);
  }

  private onKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
    if (isModalOpen()) return;
    if (e.key === 'Enter' || e.key === '/') {
      e.preventDefault();
      this.openChat();
      return;
    }
    if (this.gameActive && (e.key === ' ' || e.key === 'e' || e.key === 'E')) {
      e.preventDefault();
      this.opts.onGameStop();
      return;
    }
    if (e.key === 'Escape' && this.gameActive) {
      e.preventDefault();
      this.opts.onGameQuit();
      return;
    }
    if (e.key === 'Escape' && this.open) {
      this.closeChat();
      return;
    }
    if (e.key === 'e' || e.key === 'E') {
      if (this.actionKind) {
        e.preventDefault();
        this.opts.onAct(this.actionKind);
      }
      return;
    }
    if (e.key === 'v' || e.key === 'V') {
      this.opts.onVehicleToggle?.();
      return;
    }
    if (!this.open && /^[1-5]$/.test(e.key)) {
      const kinds: EmoteKind[] = ['wave', 'heart', 'dance', 'laugh', 'jump'];
      const kind = kinds[Number(e.key) - 1];
      if (kind) this.opts.onEmote(kind);
    }
  }

  private openChat(): void {
    this.opts.onStick(0, 0);
    this.stickId = -1;
    const knob = document.getElementById('joystick-knob');
    if (knob) knob.style.transform = 'translate(0px, 0px)';
    if (this.open) {
      this.input.focus();
      return;
    }
    this.open = true;
    this.form.hidden = false;
    this.openBtn.hidden = true;
    this.opts.onChatOpen(true);
    // Tracked so an ultra-fast send (Enter within 30ms) can cancel it:
    // focusing the then-hidden input would trap every keydown in it,
    // leaving WASD/E/V/1-5 dead (the HUD key handler ignores INPUT targets).
    window.clearTimeout(this.chatFocusTimer);
    this.chatFocusTimer = window.setTimeout(() => this.input.focus(), 30);
  }

  private closeChat(): void {
    if (!this.open) return;
    this.open = false;
    window.clearTimeout(this.chatFocusTimer);
    this.form.hidden = true;
    this.openBtn.hidden = false;
    this.input.blur();
    // Belt and braces: never leave focus inside the now-hidden form
    // (or on a HUD button that would swallow Space/Enter next).
    (document.activeElement as HTMLElement | null)?.blur();
    this.opts.onChatOpen(false);
  }

  private toggleSound(): void {
    this.soundOn = this.opts.onSound();
    for (const btn of this.soundBtns) btn.textContent = this.soundOn ? '🔊' : '🔇';
    this.toast(this.soundOn ? t('Sound on') : t('Sound off'));
  }

  setSound(on: boolean): void {
    this.soundOn = on;
    for (const btn of this.soundBtns) btn.textContent = on ? '🔊' : '🔇';
  }

  setNet(state: 'connecting' | 'online' | 'solo'): void {
    this.netState = state;
    this.badge.classList.remove('is-solo', 'is-connecting');
    if (state === 'online') {
      this.label.textContent = t('Park online');
      this.modeLabel.textContent = t('Online');
    } else if (state === 'connecting') {
      this.label.textContent = t('Finding friends…');
      this.modeLabel.textContent = t('Connecting…');
      this.badge.classList.add('is-connecting');
    } else {
      this.label.textContent = t('Solo stroll');
      this.modeLabel.textContent = t('Solo');
      this.badge.classList.add('is-solo');
    }
    this.paintPeople();
  }

  setPeople(total: number, online: number): void {
    this.total = total;
    this.online = online;
    this.paintPeople();
  }

  private paintPeople(): void {
    const others = Math.max(0, this.total - 1);
    if (this.netState === 'online') {
      if (this.online > 1) {
        this.people.textContent = t('You and {count} friends in the park', { count: others });
      } else if (others > 0) {
        this.people.textContent = t('{count} park friends are out strolling', { count: others });
      } else {
        this.people.textContent = t('You are the first one here');
      }
      return;
    }
    if (this.netState === 'connecting') {
      this.people.textContent = t('Finding friends…');
      return;
    }
    this.people.textContent = others > 0 ? t('{count} park friends pottering about', { count: others }) : t('The park is all yours');
  }

  setPrompt(prompt: ActionPrompt | null): void {
    if (!prompt) {
      this.actionKind = null;
      this.actionBtn.hidden = true;
      return;
    }
    // Sitting and standing both go through the same toggle.
    this.actionKind = prompt.kind === 'stand' ? 'sit' : (prompt.kind as ActionKind);
    this.actionIcon.textContent = prompt.icon ?? ACTION_ICONS[prompt.kind] ?? '✨';
    this.actionLabel.textContent = prompt.label;
    this.actionBtn.dataset.kind = prompt.kind;
    if (this.actionBtn.hidden) {
      this.actionBtn.hidden = false;
      this.actionBtn.classList.add('is-popping');
      window.setTimeout(() => this.actionBtn.classList.remove('is-popping'), 220);
    }
  }

  /** Shows the ride button (hidden on foot) and whether the ride is parked. */
  setVehicle(state: ParkVehicleState): void {
    const def = vehicleDef(state.vehicle);
    this.vehicleBtn.hidden = def.id === 'none';
    // Altitude buttons only while actually riding the copter.
    const showFly = vehicleFlies(def.id) && state.mounted;
    this.flyBox.hidden = !showFly;
    if (!showFly) this.releaseFlyButtons();
    if (def.id === 'none') return;
    this.vehicleBtn.textContent = def.icon;
    this.vehicleBtn.classList.toggle('is-parked', !state.mounted);
    this.vehicleBtn.title = state.mounted
      ? t('Park your {name} (V)', { name: t(def.label) })
      : t('Hop back on your {name} (V)', { name: t(def.label) });
  }

  setState(state: ParkState): void {
    const counts = new Map<string, { kind: Item['kind']; variant: string; n: number }>();
    for (const item of state.items) {
      const key = item.kind + ':' + item.variant;
      const found = counts.get(key);
      if (found) found.n += 1;
      else counts.set(key, { kind: item.kind, variant: item.variant, n: 1 });
    }
    this.packItems.textContent = '';
    const ICONS = ITEM_ICONS;
    for (const entry of counts.values()) {
      const chip = document.createElement('span');
      chip.className = 'hud-pack-item hud-pack-' + entry.kind;
      chip.textContent = ICONS[entry.kind] + (entry.n > 1 ? ' ×' + entry.n : '');
      chip.title = entry.variant;
      this.packItems.appendChild(chip);
    }
    const fish = state.items.filter((i) => i.kind === 'fish').length;
    const picked = state.items.length - fish;
    const seats = state.tally.sit;
    this.walletLabel.textContent =
      state.wallet.tickets > 0 ? '🎟️ ' + state.wallet.tickets + ' · ⭐ ' + state.wallet.coins : '⭐ ' + state.wallet.coins;
    this.walletLabel.classList.remove('is-low');
    const bits: string[] = [];
    if (fish) bits.push(t('{count} fish', { count: fish }));
    if (picked) bits.push(t('{count} picked', { count: picked }));
    if (seats) bits.push(t('sat {count}×', { count: seats }));
    if (state.tally.feed) bits.push(t('fed {count}×', { count: state.tally.feed }));
    if (state.tally.balloon) bits.push(t('balloons {count}×', { count: state.tally.balloon }));
    if (state.wallet.plays) bits.push(t('games {count}×', { count: state.wallet.plays }));
    else if (state.tally.play) bits.push(t('games {count}×', { count: state.tally.play }));
    if (state.wallet.wins) bits.push(t('won {count}×', { count: state.wallet.wins }));
    if (state.tally.swim) bits.push(t('swam {count}×', { count: state.tally.swim }));
    if (state.tally.toss) bits.push(t('binned {count}×', { count: state.tally.toss }));
    this.packStats.textContent = bits.length ? bits.join(' · ') : t('Nothing yet — go play');
    const empty = state.items.length === 0 && !seats && !state.tally.feed && !state.tally.balloon && !state.tally.play;
    this.pack.hidden = empty;
    this.pack.classList.toggle('is-empty', empty);
  }

  setGame(state: GameHudState | null): void {
    this.gameActive = state !== null;
    this.gamePanel.hidden = state === null;
    if (!state) return;
    this.gameTitle.textContent = state.title;
    this.gameBig.textContent = state.big;
    this.gameSub.textContent = state.sub;
    this.gameBar.style.width = Math.max(0, Math.min(100, state.pct * 100)).toFixed(1) + '%';
    const meter = state.meter ?? null;
    this.gameMeter.hidden = meter === null;
    this.gameStop.hidden = !state.canStop;
    this.gameStop.textContent = state.stopLabel ?? t('Stop');
    if (meter) {
      this.gameZone.style.left = (meter.start * 100).toFixed(2) + '%';
      this.gameZone.style.width = (meter.width * 100).toFixed(2) + '%';
      this.gameMarker.style.left = (meter.marker * 100).toFixed(2) + '%';
    }
  }

  setZone(zone: Zone): void {
    this.lastZone = zone;
    this.mapLabel.textContent = t('MAP') + ' · ' + t(ZONE_NAMES[zone]).toUpperCase();
  }

  private eventBadge: HTMLElement | null = null;

  /** The "next park event" line under the minimap (null hides it). */
  setEventBadge(text: string | null): void {
    if (!text) {
      this.eventBadge?.remove();
      this.eventBadge = null;
      return;
    }
    if (!this.eventBadge) {
      const wrap = document.querySelector('.minimap-wrap');
      if (!wrap) return;
      this.eventBadge = document.createElement('span');
      this.eventBadge.className = 'minimap-event';
      wrap.appendChild(this.eventBadge);
    }
    this.eventBadge.textContent = text;
  }

  /** The park passport: every ride, game, snack, picking and friend. */
  private showPassport(): void {
    const groups = new Map<string, StampDef[]>();
    for (const def of STAMP_DEFS) {
      const list = groups.get(def.group) ?? [];
      list.push(def);
      groups.set(def.group, list);
    }
    const chip = (got: boolean, label: string): string =>
      got ? label : `<span style="opacity:0.45">⬜ ${label}</span>`;
    let body = `<p><strong>${t('🎫 {got} of {total} stamps collected!', { got: stampCount(), total: stampTotal() })}</strong> ${t('Rides, games, snacks, pickings and friends — the whole park in stickers.')}</p>`;
    for (const [group, defs] of groups) {
      body += `<p><strong>${t(group)}.</strong></p><p>${defs.map((d) => chip(hasStamp(d.id), `${d.icon} ${t(d.name)}`)).join(' · ')}</p>`;
    }
    const friends = friendStamps();
    const unknown = Array.from({ length: Math.max(0, FRIEND_STAMP_TOTAL - friends.length) }, () => '???');
    body += `<p><strong>${t('Friends')}.</strong> ${t('Befriend a resident (friend level) to earn their stamp.')}</p>`;
    body += `<p>${[...friends.map((f) => `💛 ${f.name}`), ...unknown.map((u) => chip(false, u))].join(' · ')}</p>`;
    openModal({
      title: t('🎫 Park passport'),
      body,
      actions: [{ label: t('Close'), primary: true }],
    });
  }

  addChat(name: string, text: string, self: boolean): void {
    const row = document.createElement('div');
    row.className = 'chat-entry';
    const who = document.createElement('strong');
    who.textContent = self ? t('{name} (you)', { name }) : name;
    row.append(who, document.createTextNode(' ' + text));
    this.log.appendChild(row);
    while (this.log.children.length > 26) this.log.removeChild(this.log.firstElementChild!);
    window.setTimeout(() => {
      row.classList.add('is-fading');
      window.setTimeout(() => row.remove(), 450);
    }, 26000);
  }

  toast(text: string): void {
    const node = document.createElement('div');
    node.className = 'toast';
    node.textContent = text;
    this.toasts.appendChild(node);
    while (this.toasts.children.length > 3) this.toasts.removeChild(this.toasts.firstElementChild!);
    window.setTimeout(() => {
      node.classList.add('is-leaving');
      window.setTimeout(() => node.remove(), 320);
    }, 4600);
  }

  private drawMap(): void {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.base, 0, 0);

    ctx.save();
    ctx.scale(2, 2);
    const people = this.opts.snapshot();
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.003);
    for (const p of people) {
      if (p.self) continue;
      ctx.fillStyle = p.npc ? '#5fd3ad' : '#80bfff';
      ctx.beginPath();
      ctx.arc(mapX(p.x), mapY(p.y), p.npc ? 2.4 : 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 250, 240, 0.85)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    for (const p of people) {
      if (!p.self) continue;
      ctx.fillStyle = 'rgba(255, 107, 107, 0.28)';
      ctx.beginPath();
      ctx.arc(mapX(p.x), mapY(p.y), 5 + pulse * 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff6b6b';
      ctx.beginPath();
      ctx.arc(mapX(p.x), mapY(p.y), 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fffaf0';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      break;
    }
    ctx.restore();
  }

  destroy(): void {
    this.releaseFlyButtons();
    document.removeEventListener('keydown', this.keyHandler);
    window.clearInterval(this.mapTimer);
    this.opts.onChatOpen(false);
  }
}
