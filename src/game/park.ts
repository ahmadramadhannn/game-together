import Phaser from 'phaser';
import { canvasOf, ellipse, fillAt, rgba, rr, strokeAt } from './art';
import { CharacterView, type Actor } from './character-view';
import { Wildlife } from './animals';
import { parkAudio } from './audio';
import { GROUND_COLORS, paintGroundTile } from './ground';
import { ParkNet, type NetStatus } from './net';
import { buildFenceTexture, buildPropTexture, softDot, tinyStar } from './props';
import { Carousel, Coaster, FerrisWheel, Fountain } from './rides';
import { MiniGames, type MiniGameHost } from './minigames';
import { PIXEL_RATIO } from './pixel-ratio';
import { GAME_BOOTHS, SCARF_STAND, type GameId } from './games/booths';
import { t } from '../i18n';
import { RoomScene } from './rooms/room-shell';
import type { RoomResult } from './rooms/room-base';
import {
  BALLOON_SPOT,
  CAST_SPOT,
  DOCK,
  FEED_SPOTS,
  balloonTexture,
  benchEyesTexture,
  crumbTexture,
  dockDistance,
  fishShadowTexture,
  fishTexture,
  harvestItemTexture,
  harvestSpotTexture,
  jettyTexture,
  boatTexture,
  makeItem,
  nearest,
  splashRingTexture,
  BENCH_SPOTS,
  SIT_SPOTS,
  type Spot,
} from './actions';
import {
  HARVEST,
  HARVEST_SPOTS,
  harvestReach,
  seasonAt,
  seasonalCropAt,
  spotCrop,
  type HarvestKind,
  type HarvestSpot,
} from '../shared/harvest';
import {
  FOOD_TRUCKS,
  POND,
  PROPS,
  type PropDef,
  SPAWN,
  WORLD,
  isWalkable,
  moveWithCollision,
  ZONE_NAMES,
  zoneAt,
  type Zone,
} from './world';
import {
  ITEM_ICONS,
  ITEM_NAMES,
  sanitizeChat,
  type ActionKind,
  type Dir,
  type EmoteKind,
  type Item,
  type ItemKind,
  type Look,
  type ParkState,
  type Person,
  type Visitor,
} from '../shared/protocol';
import { initLife, stepLife, type LifeFx, type LifeNpc, type LifeStep } from '../shared/life';
import { SNACK_INFO, SNACK_KINDS, isSnackKind, kioskById, kioskByLabel, type SnackKind } from '../shared/kiosks';
import { loadProfile, saveWallet } from '../data/profile';
import {
  DEFAULT_LOOK,
  FLY_CRUISE_ALT,
  HATS,
  FLY_HOVER_ALT,
  FLY_MAX_ALT,
  FLY_SAFE_ALT,
  vehicleDef,
  vehicleFlies,
  vehicleSpeed,
  vehicleWanderSpeed,
} from '../data/customization';
import { paintParkedVehicle, SPRITE_H, SPRITE_W } from './painter';
import {
  COIN_REWARDS,
  STARTING_WALLET,
  TICKET_PACKS,
  applyWelcomeGift,
  buyPack,
  earnCoins as addCoins,
  normalizeWallet,
  recordWin,
  spendCoins,
  spendTicket,
  type Wallet,
} from '../shared/wallet';
import { closeModal, openModal } from '../ui/modal';

export interface ParkHooks {
  onReady: () => void;
  onNet: (state: 'connecting' | 'online' | 'solo') => void;
  onPeople: (total: number, online: number) => void;
  onChat: (name: string, text: string, self: boolean) => void;
  onZone: (zone: Zone) => void;
  onToast: (text: string) => void;
  onPrompt: (prompt: ActionPrompt | null) => void;
  onAct: (action: ActionKind, detail: string) => void;
  onState: (state: ParkState) => void;
  onGame: (state: GameHudState | null) => void;
  onVehicle?: (state: ParkVehicleState) => void;
  /** "Next event" badge under the minimap (null hides it). */
  onEventBadge?: (text: string | null) => void;
  /** Favors guide the visitor too: mirror the park beacon in the HUD. */
  onQuestGuide?: (guide: { x: number; y: number; name: string } | null) => void;
  /** Seated-and-still people-watching: fade the HUD back (feedback 6.4). */
  onHudIdle?: (idle: boolean) => void;
  /** People-watching bingo card while seated (null hides it). */
  onBingo?: (card: { id: string; emoji: string; label: string; found: boolean }[] | null) => void;
}

/** Live scoreboard the HUD shows while a park game is running. */
export interface GameHudState {
  title: string;
  big: string;
  sub: string;
  /** 0..1 progress through the game for the bar. */
  pct: number;
  /** The timing bar shown while a ride game is running. */
  meter?: { marker: number; start: number; width: number };
  /** True while the visitor can press Stop to end the round. */
  canStop: boolean;
  /** Label for the Stop button (e.g. 'Squeeze!' while milking). */
  stopLabel?: string;
}

/**
 * Matchday pitch geometry, matched to the painted footballpitch prop
 * (canvas 920×520 centred on 5250,1100 in props.ts): the chalked boundary
 * sits 38px in from the canvas edge and the goal frames span the centre
 * ±74px. Ball, players and goal detection all use these exact lines so
 * what counts as a goal is what the visitor sees painted on the grass.
 */
const PITCH_CX = 5250;
const PITCH_CY = 1100;
const PITCH_LEFT = PITCH_CX - 422;
const PITCH_RIGHT = PITCH_CX + 422;
const PITCH_TOP = PITCH_CY - 222;
const PITCH_BOTTOM = PITCH_CY + 222;
const PITCH_MOUTH = 74;
const PITCH_BALL_R = 14;
const PITCH_MATCH_SECONDS = 75;
/** The park-lawn trampoline and its little timing game. */
const TRAMP = { x: 2450, y: 2250 } as const;
const TRAMP_SECONDS = 15;
const TRAMP_PERIOD = 900;
const PITCH_TARGET_SCORE = 5;

type PitchMode = '1v1' | '2v2';
type PitchTeam = 'you' | 'them';

interface PitchAcePrev {
  x: number;
  y: number;
  dir: Dir;
  mounted?: boolean;
  seated?: boolean;
  swimming?: boolean;
  riding?: boolean;
  flyAlt?: number;
  flyTarget?: number;
  activity?: string;
  partnerId?: string;
  solo: boolean;
}

interface PitchAce {
  actor: Actor;
  name: string;
  team: PitchTeam;
  role: 'field' | 'keeper' | 'support';
  home: { x: number; y: number };
  kickAt: number;
  /** A real park resident borrowed for the match (restored afterwards);
   *  false for a locally spawned stand-in. */
  borrowed: boolean;
  prev?: PitchAcePrev;
}

/** An on-pitch challenge against the park residents, played right where
 *  the visitor is standing instead of in a separate room. */
interface PitchMatch {
  mode: PitchMode;
  aces: PitchAce[];
  ballImg: Phaser.GameObjects.Image;
  glowL: Phaser.GameObjects.Image;
  glowR: Phaser.GameObjects.Image;
  ball: { x: number; y: number; vx: number; vy: number };
  spin: number;
  you: number;
  them: number;
  remain: number;
  phase: 'ready' | 'play' | 'finished';
  readyUntil: number;
  playStartedAt: number;
  opened: boolean;
  lastHud: number;
  lastKick: number;
  lastMissToast: number;
  finishedAt: number;
  finishNote: string;
  centrePending: boolean;
  flashSide: '' | 'left' | 'right';
  flashUntil: number;
  start: { x: number; y: number };
}

interface TrampGame {
  ring: Phaser.GameObjects.Ellipse;
  startedAt: number;
  lastHud: number;
  phase: 'play' | 'finished';
  finishedAt: number;
  finishNote: string;
  perfects: number;
  combo: number;
  score: number;
  lastLanding: number;
  flashUntil: number;
  flashGood: boolean;
}

/** Pippa the guide's opening lines (feedback 9), built per spawn so
 *  the language is current. */
function guideLines(): string[] {
  return [
    t("Hi! I'm Pippa, your guide 👋"),
    t('Welcome to Togetherland! 🎟️'),
    t('The ticket booth by the gates tops up your tickets — follow me!'),
  ];
}

/** A playable ride: a timing game with a paid prize ride and a free ride. */
export type RideId = 'ferris' | 'coaster';

interface RideDef {
  id: string;
  name: string;
  icon: string;
  /** Where the visitor boards. */
  x: number;
  y: number;
  blurb: string;
}


/** A wandering vendor looping a route, pushing their cart ahead of them. */
interface VendorDef {
  id: string;
  name: string;
  look: Look;
  cart: SnackKind;
  menu: SnackKind[];
  route: { x: number; y: number; waitMs: number }[];
}

const VENDOR_DEFS: VendorDef[] = [
  {
    id: 'vendor-mira',
    name: 'Mira',
    look: { ...DEFAULT_LOOK, skin: 2, hairStyle: 'buns', hairColor: 3, hat: 'cap', hatColor: 6, outfit: 'uniform', outfitColor: 8, shoes: 'sneakers', shoeColor: 1, accessory: 'none', vehicle: 'none' },
    cart: 'icecream',
    menu: ['icecream', 'popcorn'],
    route: [
      { x: 950, y: 1470, waitMs: 5000 },
      { x: 1700, y: 1470, waitMs: 7000 },
      { x: 2350, y: 1470, waitMs: 5000 },
      { x: 2350, y: 1080, waitMs: 4000 },
      { x: 1650, y: 1020, waitMs: 6000 },
      { x: 950, y: 1080, waitMs: 4000 },
    ],
  },
  {
    id: 'vendor-theo',
    name: 'Theo',
    look: { ...DEFAULT_LOOK, skin: 5, hairStyle: 'spiky', hairColor: 1, hat: 'sunhat', hatColor: 4, outfit: 'tshirt', outfitColor: 2, shoes: 'sandals', shoeColor: 3, accessory: 'none', vehicle: 'none' },
    cart: 'lemonade',
    menu: ['lemonade', 'popcorn'],
    route: [
      { x: 2700, y: 1470, waitMs: 6000 },
      { x: 3600, y: 1470, waitMs: 7000 },
      { x: 4350, y: 1470, waitMs: 5000 },
      { x: 4350, y: 1180, waitMs: 4000 },
      { x: 3600, y: 1130, waitMs: 6000 },
      { x: 2700, y: 1180, waitMs: 4000 },
    ],
  },
  {
    id: 'vendor-pim',
    name: 'Pim',
    look: { ...DEFAULT_LOOK, skin: 4, hairStyle: 'ponytail', hairColor: 8, hat: 'beanie', hatColor: 6, outfit: 'hoodie', outfitColor: 9, shoes: 'boots', shoeColor: 2, accessory: 'none', vehicle: 'none' },
    cart: 'popcorn',
    menu: ['popcorn', 'icecream'],
    route: [
      { x: 950, y: 1520, waitMs: 6000 },
      { x: 1550, y: 1520, waitMs: 5000 },
      { x: 1550, y: 2050, waitMs: 7000 },
      { x: 950, y: 2050, waitMs: 5000 },
    ],
  },
];

interface Vendor {
  def: VendorDef;
  actor: Actor;
  cart: Phaser.GameObjects.Image;
  stage: number;
  waitUntil: number;
  /** Parked, serving a nearby visitor until this time (refreshed while close). */
  serveUntil: number;
}

const RIDES: Record<RideId, RideDef> = {
  ferris: {
    id: 'ride-ferris',
    name: 'Sky Wheel',
    icon: '🎡',
    x: 620,
    y: 1115,
    blurb: 'Climb into a gondola and time the wheel as the park drifts below you.',
  },
  coaster: {
    id: 'ride-coaster',
    name: 'Skyline Run',
    icon: '🎢',
    x: 1900,
    y: 700,
    blurb: 'Climb the station stairs through the fence gate, jump into the front car and time the hills of the Skyline Run.',
  },
};

const RIDE_ROUNDS = 3;
const RIDE_COST = 1;

/** Mount state shown on the HUD ride button. */
export interface ParkVehicleState {
  vehicle: string;
  mounted: boolean;
}

/** What the visitor could do right now, shown by the HUD action button. */
export interface ActionPrompt {
  kind: ActionKind | 'mount' | 'stand';
  label: string;
  /** Target id the action needs (bench id, tree id, or 'dock'). */
  target: string;
  /** Emoji for the HUD pill; harvest prompts show the crop you're about to pick. */
  icon?: string;
}

export interface ParkSnapshot {
  x: number;
  y: number;
  dir: Dir;
  self: boolean;
  npc: boolean;
  seated?: boolean;
}

export interface ParkHandle {
  say: (text: string) => void;
  emote: (kind: EmoteKind) => void;
  act: (kind: ActionKind | 'mount') => void;
  setStick: (x: number, y: number) => void;
  /** Touch climb/descend buttons for the copter (held = true). */
  setFlyClimb: (held: boolean) => void;
  setFlyDescend: (held: boolean) => void;
  setChatting: (open: boolean) => void;
  quitGame: () => void;
  /** Space/E/button press during a game: stop a ride marker, squeeze, … */
  pressGameAction: () => void;
  /** The live game canvas, for photo-mode PNG export. */
  photoCanvas: () => HTMLCanvasElement | null;
  /** Buys a ticket pack (see TICKET_PACKS); false when coins run short. */
  buyTickets: (packIndex: number) => boolean;
  /** Claims the broke-visitor gift of tickets, when eligible. */
  claimWelcomeGift: () => boolean;
  getWallet: () => Wallet;
  /** Park or hop back on the visitor's ride, if the spot allows it. */
  toggleVehicle: () => ParkVehicleState;
  vehicleState: () => ParkVehicleState;
  snapshot: () => ParkSnapshot[];
  /** Shows (or clears with null) the destination guide beacon. */
  setGuide: (guide: { x: number; y: number; name: string } | null) => void;
  /** Caps the loop at 30 fps and drops particle/glow effects. */
  setBatterySaver: (on: boolean) => void;
  /** Sleep/wake the render loop (phone turned back to portrait mid-visit). */
  setLoopSleep: (sleep: boolean) => void;
  leave: () => void;
}

import { STAFF } from '../shared/staff';
import {
  chatExchange,
  emoteExchange,
  friendLevel,
  friendRecord,
  grantFriendPoints,
  greetReady,
  lastWinFact,
  markGreeted,
  recordLastWin,
  registerMeet,
} from './friendship';
import { addStamp, stampDef } from './passport';
import { GAME_LABELS, recordResult } from './bests';
import { keyFor, reduceMotion, type RemapAction } from './settings';
import { unlockItem } from './unlocks';

// Touch-first devices (phones/tablets) get lighter rendering settings.
const TOUCH = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

/** `?time=<hour>` (0–24) pins the park clock to preview scheduled events and routines. */
const DAY_OVERRIDE: number | null = ((): number | null => {
  if (typeof window === 'undefined') return null;
  const raw = Number(new URLSearchParams(window.location.search).get('time'));
  return Number.isFinite(raw) && raw >= 0 && raw < 24 ? raw : null;
})();

/** Light weather over the park (?weather=rain|wind|snow|clear to preview). */
type Weather = 'clear' | 'rain' | 'wind' | 'snow';
const WEATHER_OVERRIDE: Weather | null = ((): Weather | null => {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('weather');
  return raw === 'rain' || raw === 'wind' || raw === 'snow' || raw === 'clear' ? raw : null;
})();

function rollWeather(): Weather {
  const r = Math.random();
  if (seasonAt() === 'winter' && r > 0.9) return 'snow';
  if (r < 0.55) return 'clear';
  if (r < 0.78) return 'rain';
  return 'wind';
}

/** Battery saver preference: ?battery=1/0 wins, else the saved toggle. */
export function batterySaverInitial(): boolean {
  if (typeof window === 'undefined') return false;
  const param = new URLSearchParams(window.location.search).get('battery');
  if (param === '1') return true;
  if (param === '0') return false;
  try {
    return window.localStorage.getItem('togetherland-battery') === '1';
  } catch {
    return false;
  }
}

/**
 * The GPU's largest texture (probe context is surrendered immediately).
 * Phone chipsets commonly cap at 4096 — assuming 8192 (as desktop GPUs
 * allow) sized the old single ground texture beyond what those GPUs can
 * upload, leaving a black canvas.
 */
function maxTextureSize(): number {
  try {
    const probe = document.createElement('canvas');
    const gl = (probe.getContext('webgl2') || probe.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return 2048;
    const value = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return typeof value === 'number' && value > 0 ? value : 2048;
  } catch {
    return 2048;
  }
}

/** A little boarding board that marks where a ride game starts. */
function rideGateTexture(name: string, icon: string): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(240, 96);
  const base = 92;
  fillAt(ctx, 'rgba(52, 38, 63, 0.14)', () => ellipse(ctx, 120, base, 84, 10));
  fillAt(ctx, '#8a6748', () => {
    ctx.fillRect(40, base - 46, 10, 44);
    ctx.fillRect(190, base - 46, 10, 44);
  });
  fillAt(ctx, '#fff6e6', () => {
    ctx.beginPath();
    ctx.roundRect(14, 6, 212, 54, 14);
    ctx.fill();
  });
  strokeAt(ctx, 'rgba(52, 38, 63, 0.22)', 3, () => {
    ctx.beginPath();
    ctx.roundRect(14, 6, 212, 54, 14);
    ctx.stroke();
  });
  fillAt(ctx, '#ffc857', () => ctx.fillRect(14, 40, 212, 9));
  ctx.fillStyle = '#34263f';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 19px "Baloo 2", system-ui, sans-serif';
  ctx.fillText(icon + ' ' + name.toUpperCase(), 120, 25);
  ctx.font = '800 12px "Nunito", system-ui, sans-serif';
  ctx.fillStyle = '#6c5b7b';
  ctx.fillText(t('E · 🎟️ OR FREE'), 120, 58);
  return canvas;
}

/** A vendor's push cart, painted for the snack it leads with. */
function vendorCartTexture(kind: SnackKind): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(120, 96);
  const base = 88;
  const schemes: Partial<Record<SnackKind, { a: string; b: string; sign: string }>> = {
    icecream: { a: '#ff8fb3', b: '#fff0f5', sign: 'ICE CREAM' },
    popcorn: { a: '#ff6b6b', b: '#fff6e6', sign: 'POPCORN' },
    lemonade: { a: '#ffc857', b: '#fff3cf', sign: 'LEMONADE' },
  };
  const s = schemes[kind] ?? schemes.popcorn!;
  fillAt(ctx, 'rgba(52,38,63,0.18)', () => ellipse(ctx, 60, base, 46, 8));
  for (const wx of [28, 92]) {
    fillAt(ctx, '#3c3346', () => ellipse(ctx, wx, base - 4, 9, 9));
    fillAt(ctx, '#d9cdb4', () => ellipse(ctx, wx, base - 4, 4, 4));
  }
  fillAt(ctx, '#8a7f9e', () => rr(ctx, 14, base - 26, 92, 18, 4));
  fillAt(ctx, s.b, () => rr(ctx, 18, base - 46, 84, 24, 5));
  fillAt(ctx, 'rgba(52,38,63,0.08)', () => rr(ctx, 18, base - 30, 84, 6, 3));
  // Treats on the counter.
  if (kind === 'icecream') {
    for (let i = 0; i < 3; i += 1) {
      const x = 34 + i * 26;
      fillAt(ctx, '#d9a066', () => {
        ctx.beginPath();
        ctx.moveTo(x - 5, base - 50);
        ctx.lineTo(x + 5, base - 50);
        ctx.lineTo(x, base - 40);
        ctx.closePath();
        ctx.fill();
      });
      fillAt(ctx, ['#ffb3c1', '#a8e6cf', '#ffe29a'][i], () => ellipse(ctx, x, base - 53, 6, 6));
    }
  } else if (kind === 'popcorn') {
    for (let i = 0; i < 3; i += 1) {
      const x = 32 + i * 26;
      fillAt(ctx, i % 2 ? '#fff6e6' : '#ff6b6b', () => {
        ctx.beginPath();
        ctx.moveTo(x - 8, base - 38);
        ctx.lineTo(x + 8, base - 38);
        ctx.lineTo(x + 5, base - 52);
        ctx.lineTo(x - 5, base - 52);
        ctx.closePath();
        ctx.fill();
      });
      fillAt(ctx, '#fff0b8', () => ellipse(ctx, x, base - 53, 6, 4));
    }
  } else {
    for (let i = 0; i < 3; i += 1) {
      const x = 34 + i * 26;
      fillAt(ctx, 'rgba(255,255,255,0.75)', () => rr(ctx, x - 6, base - 56, 12, 16, 3));
      fillAt(ctx, '#ffd94a', () => ellipse(ctx, x, base - 46, 5, 4));
      strokeAt(ctx, '#ff6b6b', 1.6, () => {
        ctx.beginPath();
        ctx.moveTo(x + 2, base - 55);
        ctx.lineTo(x + 6, base - 64);
        ctx.stroke();
      });
    }
  }
  // Striped canopy on two poles.
  fillAt(ctx, '#8a6748', () => rr(ctx, 16, base - 74, 4, 30, 2));
  fillAt(ctx, '#8a6748', () => rr(ctx, 100, base - 74, 4, 30, 2));
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(6, base - 72);
  ctx.lineTo(114, base - 72);
  ctx.lineTo(104, base - 86);
  ctx.lineTo(16, base - 86);
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? s.a : s.b;
    ctx.fillRect(6 + i * 13.5, base - 88, 14, 18);
  }
  ctx.restore();
  fillAt(ctx, '#3b2e44', () => rr(ctx, 60 - 34, base - 34, 68, 15, 6));
  fillAt(ctx, '#fff6e6', () => rr(ctx, 60 - 32, base - 32.5, 64, 12, 5));
  ctx.fillStyle = '#34263f';
  ctx.font = '800 9px "Baloo 2", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(s.sign, 60, base - 26);
  return canvas;
}

/** Emoji badge texture for a bought snack (also used for distant buyers). */
function snackTexture(kind: ItemKind): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(48, 48);
  ctx.font = '36px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ITEM_ICONS[kind], 24, 26);
  return canvas;
}

/** A shuttlecock: white feather skirt over a cork tip. */
function shuttlecockTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(36, 36);
  fillAt(ctx, '#fff6e6', () => ellipse(ctx, 18, 13, 11, 9, -0.5));
  strokeAt(ctx, 'rgba(52,38,63,0.45)', 1.4, () => {
    ctx.moveTo(18, 20); ctx.lineTo(10, 29);
    ctx.moveTo(20, 21); ctx.lineTo(17, 31);
    ctx.moveTo(23, 19); ctx.lineTo(25, 29);
  });
  fillAt(ctx, '#ffd6a1', () => ellipse(ctx, 18, 20, 4.6, 4));
  return canvas;
}

/** A little match ball for the residents' kickabouts. */
function lifeFootballTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(40, 40);
  fillAt(ctx, 'rgba(52, 38, 63, 0.22)', () => ellipse(ctx, 20, 35, 11, 3));
  fillAt(ctx, '#fffaf0', () => ellipse(ctx, 20, 19, 15, 15));
  strokeAt(ctx, '#3a3040', 1.8, () => ellipse(ctx, 20, 19, 15, 15));
  fillAt(ctx, '#34263f', () => ellipse(ctx, 20, 19, 5, 5));
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    fillAt(ctx, '#34263f', () => ellipse(ctx, 20 + Math.cos(a) * 10.5, 19 + Math.sin(a) * 10.5, 3.1, 3.1));
  }
  fillAt(ctx, 'rgba(255,255,255,0.6)', () => ellipse(ctx, 14, 12, 4.4, 3.4, -0.4));
  return canvas;
}

/** A frisbee disc, striped and ready to spin. */
function frisbeeTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(44, 26);
  fillAt(ctx, '#ff8fa3', () => ellipse(ctx, 22, 13, 20, 10));
  fillAt(ctx, '#ffc2d1', () => ellipse(ctx, 22, 11, 15, 7, -0.15));
  fillAt(ctx, '#fff6e6', () => ellipse(ctx, 22, 12, 7, 3.4));
  return canvas;
}

/** A badminton racket, drawn pointing along +x from its grip. */
function racketTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(64, 40);
  strokeAt(ctx, '#8a6748', 4, () => { ctx.moveTo(4, 26); ctx.lineTo(26, 20); });
  strokeAt(ctx, '#d9cdb4', 2.6, () => ellipse(ctx, 44, 16, 17, 12, -0.18));
  strokeAt(ctx, 'rgba(255,250,240,0.85)', 1, () => {
    for (let i = -2; i <= 2; i += 1) {
      ctx.moveTo(44 + i * 6, 6); ctx.lineTo(44 + i * 5, 26);
      ctx.moveTo(29, 16 + i * 4); ctx.lineTo(59, 16 + i * 4);
    }
  });
  return canvas;
}

/** A diamond kite with a fluttering tail. */
function kiteTexture(color: string): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(64, 84);
  fillAt(ctx, color, () => {
    ctx.moveTo(32, 4); ctx.lineTo(58, 34); ctx.lineTo(32, 70); ctx.lineTo(6, 34); ctx.closePath();
  });
  fillAt(ctx, 'rgba(255,255,255,0.5)', () => {
    ctx.moveTo(32, 4); ctx.lineTo(58, 34); ctx.lineTo(32, 34); ctx.closePath();
  });
  strokeAt(ctx, 'rgba(52,38,63,0.5)', 1.6, () => {
    ctx.moveTo(32, 4); ctx.lineTo(32, 70);
    ctx.moveTo(6, 34); ctx.lineTo(58, 34);
    ctx.moveTo(32, 70);
    ctx.quadraticCurveTo(24, 76, 30, 82);
  });
  fillAt(ctx, '#ff6b6b', () => ellipse(ctx, 26, 76, 3.4, 2.6));
  fillAt(ctx, '#ffc857', () => ellipse(ctx, 38, 80, 3.4, 2.6));
  return canvas;
}

/** A crumpled wrapper, mid-toss toward the bin. */
function trashBallTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(30, 30);
  fillAt(ctx, '#f2ead8', () => {
    ctx.beginPath();
    ctx.moveTo(6, 18); ctx.lineTo(10, 8); ctx.lineTo(18, 5); ctx.lineTo(25, 10);
    ctx.lineTo(26, 19); ctx.lineTo(20, 25); ctx.lineTo(11, 25); ctx.closePath();
  });
  strokeAt(ctx, 'rgba(140,110,80,0.7)', 1.4, () => {
    ctx.moveTo(10, 12); ctx.lineTo(18, 16); ctx.lineTo(14, 23);
    ctx.moveTo(20, 9); ctx.lineTo(17, 18);
  });
  return canvas;
}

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

/** A small favour a resident asks for (feedback 4.6): fetch a snack
 *  or a ripe crop, walk to a favourite spot, or find their cat. */
interface BubbleDrop {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  age: number;
  life: number;
  phase: number;
  r: number;
}

interface FavorQuest {
  giverId: string;
  giverName: string;
  kind: 'food' | 'harvest' | 'visit' | 'cat';
  item?: string;
  placeName?: string;
  x?: number;
  y?: number;
  expiresAt: number;
}

const FAVOR_SPOTS: { name: string; x: number; y: number }[] = [
  { name: 'the duck pond', x: 760, y: 1560 },
  { name: 'the bandstand', x: 2150, y: 2560 },
  { name: 'the fountain plaza', x: 1300, y: 1180 },
  { name: 'the Sky Wheel lawn', x: 620, y: 1000 },
  { name: 'the far bandstand', x: 7600, y: 2200 },
  { name: 'the far lake', x: 6750, y: 3680 },
];

class ParkScene extends Phaser.Scene {
  private readonly visitor: Visitor;
  private readonly mode: 'online' | 'solo';
  private readonly hooks: ParkHooks;
  private readonly actors = new Map<string, Actor>();
  private readonly soloNpcs = new Set<string>();
  private self!: Actor;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<'up' | 'left' | 'down' | 'right' | 'run' | 'descend', Phaser.Input.Keyboard.Key>;
  private chatting = false;
  private stickX = 0;
  private stickY = 0;
  private net?: ParkNet;
  private netStatus: 'idle' | NetStatus = 'idle';
  private ferris!: FerrisWheel;
  private carousel!: Carousel;
  private coaster!: Coaster;
  private fountain!: Fountain;
  private ducks: { img: Phaser.GameObjects.Image; angle: number; cx: number; cy: number }[] = [];
  private crumbsAt = 0;
  private balloon: Phaser.GameObjects.Image | null = null;
  private remoteBalloons = new Map<string, Phaser.GameObjects.Image>();
  /** Wandering snack vendors (locally simulated, like the ducks). */
  private vendors: Vendor[] = [];
  private vendorByActor = new Map<string, Vendor>();
  /** Coach Rafa, the local host at the matchday pitch kiosk. */
  private pitchHost?: Actor;
  private hostTalkAt = 0;
  /** Where the visitor's body rests while sitting; null when on their feet. */
  private seat: { spotId: string; facing: Dir; offX: number } | null = null;
  /** Snack emoji laid out on the picnic blanket while seated (feedback 6.5). */
  private picnicFood: Phaser.GameObjects.Text[] = [];
  private facing: Dir = 'up';
  private prompt: ActionPrompt | null = null;
  private tally: Record<ActionKind, number> = { sit: 0, stand: 0, fish: 0, pick: 0, feed: 0, balloon: 0, play: 0, swim: 0, buy: 0, toss: 0, quest: 0 };
  /** Props for lawn activities (shuttlecocks, frisbees, kites, rackets). */
  private lifeFx = new Map<string, {
    proj?: Phaser.GameObjects.Image;
    kite?: Phaser.GameObjects.Image;
    line?: Phaser.GameObjects.Graphics;
    rackets: Map<string, Phaser.GameObjects.Image>;
    cycle?: number;
    /** A locally drawn kickabout ball for the residents on the pitch. */
    ball?: { x: number; y: number; vx: number; vy: number; owner: string | null; nextShotAt: number; lastAt: number; lastGoalAt: number };
  }>();
  /** The on-pitch football challenge, while one is running. */
  private pitchMatch: PitchMatch | null = null;
  private pitchAceIds = new Set<string>();
  /** The trampoline bounce session, while one is running. */
  private trampGame: TrampGame | null = null;
  /** Tickets & coins on the visitor pass; persisted on every change. */
  private wallet: Wallet;
  private walletIsFresh: boolean;
  private myItems: Item[] = [];
  private fishUntil = 0;
  private fishTimer?: Phaser.Time.TimerEvent;
  private fishLine?: Phaser.GameObjects.Graphics;
  private bobber?: Phaser.GameObjects.Image;
  private harvest = new Map<string, { spot: HarvestSpot; kind: HarvestKind; variant: string; img: Phaser.GameObjects.Image; left: number; max: number; regrowMs: number; spent: string; full: string }>();
  private fishShadow?: Phaser.GameObjects.Image;
  private itemSeq = 0;
  private petals: { img: Phaser.GameObjects.Image; phase: number; speed: number; drift: number }[] = [];
  /** Full-screen rain tint (scrollFactor 0, under name tags). */
  private rainTint?: Phaser.GameObjects.Rectangle;
  private lastTintCheck = 0;
  /** Local hour cached for scheduled events and routines (`?time=` overrides it). */
  parkHour = 12;
  /** Scheduled-event state (concert on the hour, parade 19:00, fireworks 20:00). */
  private concertActive = false;
  private concertKey = '';
  private batterySaver = false;
  private quest: FavorQuest | null = null;
  private questOffer: FavorQuest | null = null;
  private questTimer = 0;
  private questBeaconQuest: FavorQuest | null = null;
  private questGuideTick = 0;
  private guideTarget: { x: number; y: number; name: string } | null = null;
  private stillTime = 0;
  private idleLookAt = 0;
  private wasSelfMoving = false;
  private dustAt = 0;
  private baseZoom = 1;
  private seatedZoomK = 1;
  private hudIdleDim = false;
  private pigeons: {
    img: Phaser.GameObjects.Image;
    x: number;
    y: number;
    hx: number;
    hy: number;
    tx: number;
    ty: number;
    sx: number;
    sy: number;
    t: number;
    dur: number;
    fly: boolean;
    moving: boolean;
    ph: number;
  }[] = [];
  private weather: Weather = WEATHER_OVERRIDE ?? 'clear';
  private weatherTimer = 0;
  private weatherDrops: Phaser.GameObjects.Image[] = [];
  private bubbles: BubbleDrop[] = [];
  private frameCount = 0;
  private cullTimer = 0;
  private guidePin: Phaser.GameObjects.Text | null = null;
  private enteredAtMs = 0;
  private sitChatIcon: Phaser.GameObjects.Text | null = null;
  private guideRing: Phaser.GameObjects.Image | null = null;
  private paradeKey = '';
  private fireworksKey = '';
  private paradeFloats: Phaser.GameObjects.Image[] = [];
  private paradeRiders: string[] = [];
  private paradeDist = 0;
  private nextFireworkAt = 0;
  private lastBadgeAt = 0;
  private lastBadgeText: string | null = null;
  private lastFriendAt = 0;
  private appearAt = new Map<string, number>();
  private sitBuddyAt = new Map<string, number>();
  private wildlife!: Wildlife;
  /** The mini-game booths layer (swimming, races, cow, hide & seek…). */
  private games!: MiniGames;
  /** This frame's movement input, shared with the mini-game layer. */
  private frameInput = { vx: 0, vy: 0, len: 0, sprint: false };
  private lastSend = 0;
  private lastX = 0;
  private lastY = 0;
  private lastDir: Dir = 'up';
  private lastMoving = false;
  private lastMounted: boolean | undefined = undefined;
  private lastAlt = -999;
  /** True while the visitor is riding their chosen vehicle (vs parked + on foot). */
  private selfMounted = true;
  /** Copter engine on: hold a hover when no climb/descend input is given
   *  instead of settling back to the grass. Set on mount/takeoff, cleared
   *  once a landing actually touches down. */
  private heliAirborne = false;
  /** Dismount was asked for mid-air: land first, then park the copter. */
  private landingToPark = false;
  /** Touch climb/descend buttons (HUD), held states. */
  private touchClimb = false;
  private touchDescend = false;
  /** Where the dismounted ride stands until it is mounted again. */
  private parkedSpot: { x: number; y: number; dir: Dir } | null = null;
  /** Where the ride was left while the visitor sits/swims/rides a park ride. */
  private transientSpot: { x: number; y: number; dir: Dir } | null = null;
  private prevBare = false;
  private parkedVehicleImg: Phaser.GameObjects.Image | null = null;
  private remoteParked = new Map<string, Phaser.GameObjects.Image>();
  private remoteParkedTransient = new Set<string>();
  private lastZone: Zone | 'none' = 'none';
  private zoneTimer = 0;
  /** Pippa, the first-visit guide NPC (feedback 9). */
  private guide?: { view: CharacterView; actor: Actor; phase: 'approach' | 'talk' | 'lead' | 'bye' | 'leave'; timer: number; lineIdx: number; saidHalf: boolean };
  private guideWait = 0; // ms of park time before Pippa appears
  private guideDone = false;
  /** People-watching bingo (feedback 6.4): today's spotted categories. */
  /** Gamepad state (feedback 12): last frame's axes + button edges. */
  private padAx = 0;
  private padAy = 0;
  private padClimb = false;
  private padDescend = false;
  private padSeen = false;
  private readonly padPrev = new Array<boolean>(16).fill(false);
  private bingoFound = new Set<string>();
  private bingoLoaded = false;
  private bingoTimer = 0;
  private bingoShown = false;
  private offlineToast = false;
  private booted = false;
  /** Post-ready build queue: ambience/game paintwork runs a slice per frame
   *  after the gates open instead of blocking the loading screen. */
  private deferredJobs: Array<() => void> = [];
  /** The ride timing game that is running right now, if any. */
  private rideGame: {
    ride: RideId;
    mode: 'paid' | 'free';
    round: number;
    hits: number;
    /** Pulse-ring timing: 0..1 phase of the current beat + beat length (s). */
    ringPhase: number;
    ringInterval: number;
    locked: boolean;
    /**
     * boarding  – vehicle is coming to a stop at the loading point
     * seating   – visitor is walking into the gondola / front car
     * play      – rounds are being played while the ride travels
     * returning – rounds done; vehicle is bringing the visitor back
     * leaving   – visitor is stepping back out onto the ground
     */
    phase: 'boarding' | 'seating' | 'play' | 'returning' | 'leaving';
    /** Sky Wheel gondola carrying the visitor (-1 on the coaster). */
    gondola: number;
    result: string;
  } | null = null;
  /** In-world pulse ring drawn around the rider during the timing rounds. */
  private rideRing: Phaser.GameObjects.Graphics | null = null;
  /** True while a boarding/leaving walk tween is carrying the visitor. */
  private rideWalk = false;

  constructor(visitor: Visitor, mode: 'online' | 'solo', hooks: ParkHooks) {
    super('park');
    this.visitor = visitor;
    this.mode = mode;
    this.hooks = hooks;
    const savedWallet = loadProfile()?.wallet;
    this.walletIsFresh = !savedWallet;
    this.wallet = savedWallet ? normalizeWallet(savedWallet) : { ...STARTING_WALLET };
  }

  create(): void {
    this.enteredAtMs = this.time.now;
    // Boot-phase timings (console) — the loading screen's cost split, so
    // slow-device work stays visible instead of anecdotal.
    const bootT0 = performance.now();
    let bootLast = bootT0;
    const bootMark = (label: string) => {
      const n = performance.now();
      console.info(`[boot] ${label}: ${Math.round(n - bootLast)}ms (total ${Math.round(n - bootT0)}ms)`);
      bootLast = n;
    };
    this.physics?.world?.setBounds?.(0, 0, WORLD.w, WORLD.h);
    this.buildGround();
    bootMark('ground');
    this.buildProps();
    bootMark('props');
    this.buildFence();
    this.buildArch();
    this.buildStringLights();
    this.buildRainTint();
    if (batterySaverInitial()) this.setBatterySaver(true);
    if (!WEATHER_OVERRIDE) this.weather = rollWeather();
    this.buildWeatherDrops();
    this.buildBubbles();
    bootMark('fence/arch/lights');

    this.ferris = new FerrisWheel(this);
    this.carousel = new Carousel(this);
    this.coaster = new Coaster(this);
    this.fountain = new Fountain(this);
    bootMark('rides');

    // Everything below is ambience or far-from-spawn paintwork: queue it for
    // after the gates open (see update()). On slow phones this synchronous
    // tail was most of the "forever" loading screen.
    this.deferredJobs.push(
      () => this.buildDucks(),
      () => this.buildBoats(),
      () => this.buildPlaySpots(),
      () => this.buildHarvestSpots(),
      () => this.buildAmbient(),
      () => {
        this.wildlife = new Wildlife(this);
      },
      () => this.buildPigeons(),
      () => {
        this.games = new MiniGames(this.gameHost());
        this.games.build();
      },
    );
    bootMark('deferred queued');
    parkAudio.startMusic();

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
    this.selfMounted = this.visitor.look.vehicle !== 'none';
    this.self.mounted = this.selfMounted;
    // Arriving on a copter means arriving airborne-in-a-moment: spool up
    // to a hover right away instead of taxiing like a bicycle.
    this.heliAirborne = this.selfMounted && vehicleFlies(this.visitor.look.vehicle);
    this.hooks.onVehicle?.(this.vehicleState());
    this.spawnVendors();
    bootMark('actors');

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
    this.publishState();
    if (this.walletIsFresh) {
      saveWallet(this.wallet);
      this.time.delayedCall(1200, () =>
        this.hooks.onToast(t('Welcome to Togetherland! 🎟️ {tickets} tickets and ⭐ {coins} coins to start — the ticket booth by the gates tops you up.', { tickets: this.wallet.tickets, coins: this.wallet.coins })),
      );
    }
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
    // Remove tiles from any previous build in this game instance.
    let stale = 0;
    while (this.textures.exists('park-ground-' + stale)) this.textures.remove('park-ground-' + stale++);
    if (this.textures.exists('park-ground')) this.textures.remove('park-ground');
    // Cap the ground's pixel budget and the probed GPU texture limit so the
    // doubled 9200x6000 park does not paint a 55Mpx canvas. The painted
    // canvas is then sliced into <=1024px tiles — a single multi-thousand-px
    // texture fails to upload on phones capped at 4096 (black screen), while
    // tiles upload everywhere.
    //
    // The ground dominates texture memory (measured: ~70% of all texture
    // bytes), so budgets stay lean: phone-class devices get ~3Mpx (~12MB
    // of tiles, ~16MB with mipmaps) instead of letting a misdetected
    // 'desktop' path allocate 128MB+ of ground on a phone. Several signals
    // classify phone-class: coarse pointer, small short screen side,
    // <=4096 texture limit, or a low deviceMemory report.
    const maxTex = maxTextureSize();
    const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    const smallScreen = Math.min(window.screen.width, window.screen.height) < 500;
    const phoneLike = TOUCH || smallScreen || maxTex <= 4096 || (deviceMemory !== undefined && deviceMemory <= 4);
    const pixelBudget = phoneLike ? 3_000_000 : 14_000_000;
    const groundScale = Math.min(1, Math.sqrt(pixelBudget / (WORLD.w * WORLD.h)), maxTex / WORLD.w, maxTex / WORLD.h);
    const fullW = Math.ceil(WORLD.w * groundScale);
    const fullH = Math.ceil(WORLD.h * groundScale);
    console.info(`[boot] ground tiles at scale=${groundScale.toFixed(2)} (${fullW}x${fullH})`);
    const TILE = 1024;
    const cols = Math.ceil(fullW / TILE);
    const rows = Math.ceil(fullH / TILE);
    // Tiles overlap by a few source pixels: drawn exactly edge-to-edge, the
    // fractional world positions/sizes leave 1px seams (clear colour poking
    // through, plus mipmap edge bleed) at every boundary.
    const MARGIN = 4;
    const tiles: Array<{ sx: number; sy: number; sw: number; sh: number }> = [];
    for (let gy = 0; gy < rows; gy += 1) {
      for (let gx = 0; gx < cols; gx += 1) {
        const sx = Math.max(0, gx * TILE - MARGIN);
        const sy = Math.max(0, gy * TILE - MARGIN);
        const sw = Math.min(fullW, gx * TILE + TILE + MARGIN) - sx;
        const sh = Math.min(fullH, gy * TILE + TILE + MARGIN) - sy;
        tiles.push({ sx, sy, sw, sh });
      }
    }
    // Uploading every tile (texture upload + mipmaps) is seconds of blocked
    // time on phones. Nearest tiles go up now; the rest stream in through
    // the deferred queue while the player is already inside.
    const byDistance = [...tiles].sort((a, b) => {
      const da = Math.hypot((a.sx + a.sw / 2) / groundScale - SPAWN.x, (a.sy + a.sh / 2) / groundScale - SPAWN.y);
      const db = Math.hypot((b.sx + b.sw / 2) / groundScale - SPAWN.x, (b.sy + b.sh / 2) / groundScale - SPAWN.y);
      return da - db;
    });
    let idx = 0;
    const addTile = (t: { sx: number; sy: number; sw: number; sh: number }) => {
      // Painted straight into the tile canvas (see paintGroundTile) — no
      // whole-park transient canvas held alive while tiles stream in.
      const tile = paintGroundTile(groundScale, t.sx, t.sy, t.sw, t.sh);
      const key = 'park-ground-' + idx++;
      this.textures.addCanvas(key, tile);
      this.add.image(t.sx / groundScale, t.sy / groundScale, key).setOrigin(0, 0).setDisplaySize(t.sw / groundScale, t.sh / groundScale).setDepth(-2000);
    };
    // Phones sync only the spawn tile before the gates open (it covers the
    // whole first view); every extra synchronous tile upload+mipmap pair
    // is seconds of blocked time on a slow GPU.
    const syncTiles = TOUCH ? 1 : 2;
    for (const t of byDistance.slice(0, syncTiles)) addTile(t);
    for (const t of byDistance.slice(syncTiles)) this.deferredJobs.push(() => addTile(t));
  }

  private buildProps(): void {
    const built = new Set<string>();
    const place = (p: PropDef): void => {
      const variant = p.variant ?? 0;
      // Texture keys are kind+variant only, so once a key is built every
      // later prop of that kind reuses it — skip repainting a canvas that
      // would only be thrown away (519 props, ~150 unique textures).
      // Signposts and here-boards carry per-placement text (feedback
      // 10.4), so they get unique keys baked from their label/distance.
      let key = 'prop-' + p.kind + '-' + variant;
      let label = p.label;
      if (p.kind === 'signpost') {
        const fmt = (d: number): string => (d >= 1000 ? `${(d / 1000).toFixed(1)}km` : `${Math.round(d / 10) * 10}m`);
        label = `${fmt(Math.hypot(p.x - 620, p.y - 1000))}|${fmt(Math.hypot(p.x - 2100, p.y - 1950))}`;
        key = `prop-signpost-${p.x}-${p.y}`;
      } else if (p.kind === 'hereboard') {
        key = 'prop-hereboard-' + (p.label || 'park').replace(/\s+/g, '');
      } else if (p.kind === 'stall') {
        // Each venue paints its own sign and counter treats, so two stalls
        // that share a variant must not share a texture.
        key = 'prop-stall-' + (p.label || String(variant)).toLowerCase().replace(/\s+/g, '-');
      }
      if (!built.has(key) && !this.textures.exists(key)) {
        const texture = buildPropTexture(p.kind, variant, label).texture;
        this.textures.addCanvas(key, texture.canvas);
      }
      built.add(key);
      const img = this.add.image(p.x, p.y + 8, key);
      if (p.kind === 'footballpitch' || p.kind === 'trampoline' || p.kind === 'badmintoncourt') {
        // Ground decals: above the streaming ground tiles, below people's feet.
        if (p.kind === 'badmintoncourt') {
          // Same painted spot as the old upright prop (bottom at p.y + 8),
          // just layered under the players so the net never covers them.
          img.setPosition(p.x, p.y - 87).setOrigin(0.5, 0.5).setDepth(-1988);
        } else {
          img.setPosition(p.x, p.y).setOrigin(0.5, 0.5).setDepth(p.kind === 'footballpitch' ? -1990 : -1985);
        }
      } else {
        img.setOrigin(0.5, 1).setDepth(p.y);
      }
      if (p.flip) img.setFlipX(true);
      // Tree sway is pure garnish: on touch devices ~150 infinite tweens
      // cost more (battery, tween-manager time) than they charm.
      if (!TOUCH && p.kind === 'tree' && variant !== 1) {
        this.tweens.add({
          targets: img,
          angle: (p.flip ? -1 : 1) * (0.45 + Math.random() * 0.5),
          duration: 2400 + Math.random() * 1600,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.inOut',
        });
      }
    };
    // Props near spawn paint now (the first view must be dressed); the far
    // park streams in through the deferred queue in small chunks, exactly
    // like the ground tiles, instead of ~150 synchronous texture paints
    // holding the loading screen hostage on a slow phone.
    const NEAR_SPAWN = TOUCH ? 900 : Number.POSITIVE_INFINITY;
    const far: PropDef[] = [];
    for (const p of PROPS) {
      if (Math.hypot(p.x - SPAWN.x, p.y - SPAWN.y) <= NEAR_SPAWN) place(p);
      else far.push(p);
    }
    for (let i = 0; i < far.length; i += 24) {
      const chunk = far.slice(i, i + 24);
      this.deferredJobs.push(() => {
        for (const p of chunk) place(p);
      });
    }
  }

  private buildFence(): void {
    if (!this.textures.exists('prop-fence-0')) {
      const fence = buildFenceTexture();
      this.textures.addCanvas(fence.key, fence.canvas);
    }
    for (let x = 70; x < WORLD.w; x += 140) {
      // A gate gap in the north fence where the Skyline Run stairs pass through.
      if (x > 1830 && x < 1980) continue;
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
      this.ducks.push({ img, angle: (i / 4) * Math.PI * 2, cx: POND.x, cy: POND.y });
    }
  }

  private buildBoats(): void {
    if (!this.textures.exists('pond-jetty')) this.textures.addCanvas('pond-jetty', jettyTexture());
    this.add.image(DOCK.x, DOCK.y - 26, 'pond-jetty').setOrigin(0.5, 0.5).setDepth(DOCK.y + 40);
    if (!this.textures.exists('pond-ring')) this.textures.addCanvas('pond-ring', splashRingTexture());
    if (!this.textures.exists('pond-shadow')) this.textures.addCanvas('pond-shadow', fishShadowTexture());
    for (const variant of ['kipper', 'goldie', 'blueboy', 'stripey', 'boot']) {
      const key = 'fish-' + variant;
      if (!this.textures.exists(key)) this.textures.addCanvas(key, fishTexture(variant));
    }

  }

  private buildPlaySpots(): void {
    if (!this.textures.exists('bench-eyes')) this.textures.addCanvas('bench-eyes', benchEyesTexture());
    for (const ride of Object.values(RIDES)) {
      const key = 'ride-gate-' + ride.id;
      if (!this.textures.exists(key)) this.textures.addCanvas(key, rideGateTexture(t(ride.name), ride.icon));
      this.add.image(ride.x, ride.y + 22, key).setOrigin(0.5, 1).setDepth(ride.y - 2).setAlpha(0.96);
    }
    // Benches double as seats; a pair of eyes peeks over the backrest so the
    // furniture tells you it can be used.
    for (const spot of BENCH_SPOTS) {
      const eyes = this.add.image(spot.x, spot.y + 2, 'bench-eyes').setOrigin(0.5, 0.72).setDepth(spot.y + 2);
      if (spot.flip) eyes.setFlipX(true);
      eyes.setAlpha(0.55);
      if (!TOUCH) {
        this.tweens.add({
          targets: eyes,
          alpha: { from: 0.45, to: 0.9 },
          duration: 2200 + Math.random() * 900,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.inOut',
        });
      }
    }
  }

  /** Variant rotation across spots, in HARVEST_SPOTS order. */
  private harvestKindSeen = new Map<HarvestKind, number>();

  private buildHarvestSpots(): void {
    // One deferred job per spot: the whole harvest layer (well over a
    // hundred texture paints + images) must not land as a single
    // indivisible lump inside the per-frame deferred slice.
    for (const spot of HARVEST_SPOTS) {
      this.deferredJobs.push(() => this.buildHarvestSpot(spot));
    }
  }

  private buildHarvestSpot(spot: HarvestSpot): void {
    {
      const kind = spotCrop(spot);
      const variants = HARVEST[kind].variants;
      const seen = this.harvestKindSeen.get(kind) ?? 0;
      this.harvestKindSeen.set(kind, seen + 1);
      const variant = variants[seen % variants.length];
      const full = 'harvest-' + spot.shape + '-' + kind + '-' + variant;
      const spent = full + '-picked';
      if (!this.textures.exists(full)) this.textures.addCanvas(full, harvestSpotTexture(spot.shape, kind, variant, false));
      if (!this.textures.exists(spent)) this.textures.addCanvas(spent, harvestSpotTexture(spot.shape, kind, variant, true));
      const itemKey = 'harvest-item-' + kind + '-' + variant;
      if (!this.textures.exists(itemKey)) this.textures.addCanvas(itemKey, harvestItemTexture(kind, variant));
      const yOff = spot.shape === 'tree' ? 6 : spot.shape === 'bush' ? 10 : 14;
      const img = this.add.image(spot.x, spot.y + yOff, full).setOrigin(0.5, 1).setDepth(spot.y);
      if (spot.shape === 'tree') {
        img.setScale(0.94);
        if (spot.lean > 0) img.setFlipX(true);
        if (!TOUCH) this.tweens.add({ targets: img, angle: spot.lean * 0.7, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      } else if (spot.shape === 'bush' && !TOUCH) {
        this.tweens.add({ targets: img, angle: 0.5, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      }
      const max = spot.shape === 'tree' ? 6 : spot.shape === 'bush' ? 5 : 4;
      const regrowMs = spot.shape === 'tree' ? 18000 : spot.shape === 'bush' ? 12000 : 9000;
      this.harvest.set(spot.id, { spot, kind, variant, img, left: max, max, regrowMs, spent, full });
    }
  }

  /** The rain tint sits above the world but below name tags/bubbles
   *  (depth 90000+), so faces stay readable. */
  private buildRainTint(): void {
    const cam = this.cameras.main;
    this.rainTint = this.add
      .rectangle(0, 0, cam.width, cam.height, 0x93a7bd, 0)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(85000);
    this.refreshParkHour();
  }

  private refreshParkHour(): void {
    const now = new Date();
    this.parkHour = DAY_OVERRIDE ?? now.getHours() + now.getMinutes() / 60;
  }

  /** Sizes the tint to cover the screen exactly. A scrollFactor-0 shape
   *  is still scaled by the camera zoom around the viewport centre, so
   *  at zoom 0.8 a viewport-sized rectangle would leave a bright frame
   *  around the picture; invert that transform instead. */
  private layoutRainTint(): void {
    if (!this.rainTint) return;
    const cam = this.cameras.main;
    const z = cam.zoom || 1;
    this.rainTint
      .setSize(cam.width / z, cam.height / z)
      .setPosition((cam.width * (1 - 1 / z)) / 2, (cam.height * (1 - 1 / z)) / 2);
  }

  /** (Re)builds the screen-space weather particles for the current
   *  weather: rain streaks, drifting snow, or wind-blown leaves. */
  private buildWeatherDrops(): void {
    for (const d of this.weatherDrops) d.destroy();
    this.weatherDrops = [];
    if (this.weather === 'clear' || this.batterySaver || reduceMotion()) return;
    const cam = this.cameras.main;
    if (this.weather === 'rain') {
      if (!this.textures.exists('weather-streak')) {
        const c = document.createElement('canvas');
        c.width = 6;
        c.height = 24;
        const g = c.getContext('2d')!;
        const grad = g.createLinearGradient(0, 0, 0, 24);
        grad.addColorStop(0, 'rgba(210,230,250,0)');
        grad.addColorStop(0.5, 'rgba(210,230,250,0.8)');
        grad.addColorStop(1, 'rgba(210,230,250,0)');
        g.fillStyle = grad;
        g.fillRect(2, 0, 2, 24);
        this.textures.addCanvas('weather-streak', c);
      }
      for (let i = 0; i < 110; i += 1) {
        const drop = this.add
          .image(Math.random() * (cam.width + 120), Math.random() * cam.height, 'weather-streak')
          .setScrollFactor(0)
          .setDepth(84000)
          .setAlpha(0.35 + Math.random() * 0.4)
          .setRotation(0.14);
        drop.setData('vx', -110);
        drop.setData('vy', 800 + Math.random() * 250);
        this.weatherDrops.push(drop);
      }
    } else if (this.weather === 'snow') {
      if (!this.textures.exists('ambient-dot')) this.textures.addCanvas('ambient-dot', softDot('rgba(255,246,230,0.85)', 18));
      for (let i = 0; i < 90; i += 1) {
        const flake = this.add
          .image(Math.random() * cam.width, Math.random() * cam.height, 'ambient-dot')
          .setScrollFactor(0)
          .setDepth(84000)
          .setScale(0.2 + Math.random() * 0.35)
          .setAlpha(0.5 + Math.random() * 0.45);
        flake.setData('vy', 50 + Math.random() * 45);
        flake.setData('ph', Math.random() * Math.PI * 2);
        this.weatherDrops.push(flake);
      }
    } else {
      if (!this.textures.exists('weather-leaf')) {
        const c = document.createElement('canvas');
        c.width = 16;
        c.height = 12;
        const g = c.getContext('2d')!;
        g.fillStyle = '#7fae5a';
        g.beginPath();
        g.ellipse(8, 6, 7, 4.5, -0.5, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(52, 84, 44, 0.7)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(2, 9);
        g.lineTo(14, 3);
        g.stroke();
        this.textures.addCanvas('weather-leaf', c);
      }
      const season = seasonAt();
      const tint = season === 'autumn' ? 0xe08a3c : season === 'winter' ? 0xd8c9a8 : 0xffffff;
      for (let i = 0; i < 26; i += 1) {
        const leaf = this.add
          .image(Math.random() * cam.width, Math.random() * cam.height, 'weather-leaf')
          .setScrollFactor(0)
          .setDepth(84000)
          .setScale(0.8 + Math.random() * 0.7)
          .setTint(tint)
          .setAlpha(0.75 + Math.random() * 0.25);
        leaf.setData('vx', 240 + Math.random() * 200);
        leaf.setData('vy', -30 + Math.random() * 60);
        leaf.setData('ph', Math.random() * Math.PI * 2);
        leaf.setData('spin', -3 + Math.random() * 6);
        this.weatherDrops.push(leaf);
      }
    }
  }

  /** Weather rolls over every few minutes (unless ?weather= pins it)
   *  and the particle layer drifts across the screen. Light and never
   *  punishing: no movement or mood penalties, just atmosphere. */
  /** The fountain bubble machine (feedback 6.5): bubbles drift up from
   *  the fountain trays; tap one to pop it. */
  private buildBubbles(): void {
    if (!this.textures.exists('bubble')) {
      const c = document.createElement('canvas');
      c.width = c.height = 48;
      const ctx = c.getContext('2d')!;
      ctx.beginPath(); ctx.arc(24, 24, 20, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(175,220,255,0.13)'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(17, 16, 6, 4, -0.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
      this.textures.addCanvas('bubble', c);
    }
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      for (const b of [...this.bubbles]) {
        if (Math.hypot(b.img.x - p.worldX, b.img.y - p.worldY) < b.r + 14) {
          this.popBubble(b);
          break;
        }
      }
    });
  }

  private spawnBubble(): void {
    const a = Math.random() * Math.PI * 2;
    const rr = 30 + Math.random() * 85;
    const x = 1300 + Math.cos(a) * rr;
    const y = 1160 + Math.sin(a) * rr * 0.55;
    const img = this.add.image(x, y, 'bubble').setDepth(6000).setScale(0.45 + Math.random() * 0.55).setAlpha(0);
    this.bubbles.push({ img, vx: 8 + Math.random() * 14, vy: -(26 + Math.random() * 30), age: 0, life: 3.5 + Math.random() * 3.5, phase: Math.random() * Math.PI * 2, r: 22 * img.scaleX });
  }

  private popBubble(b: BubbleDrop, sound = true): void {
    const idx = this.bubbles.indexOf(b);
    if (idx >= 0) this.bubbles.splice(idx, 1);
    if (sound) parkAudio.sfx('pop');
    const img = b.img;
    this.tweens.add({ targets: img, scale: img.scaleX * 1.8, alpha: 0, duration: sound ? 160 : 220, ease: 'Quad.out', onComplete: () => img.destroy() });
  }

  /**
   * Pippa the guide (feedback 9): on a first-ever visit she walks up,
   * says hello, leads you to the ticket booth by the gates, waves
   * goodbye and strolls off. View-only and local — she never touches
   * the shared simulation. Shown once (persisted flag).
   */
  private updateGuide(time: number, dt: number): void {
    if (!this.self || (this.guideDone && !this.guide)) return;
    const met = localStorage.getItem('togetherland-met-guide-v1') === '1';
    if (met && !this.guide) {
      this.guideDone = true;
      return;
    }
    if (!this.guide) {
      this.guideWait += dt;
      if (this.guideWait < 1400) return;
      const actor: Actor = {
        id: 'pippa-guide',
        name: t('Pippa · Guide'),
        look: { ...DEFAULT_LOOK, skin: 1, hairStyle: 'buns', hairColor: 2, hat: 'cap', hatColor: 0, outfit: 'uniform', outfitColor: 5, shoes: 'sneakers', shoeColor: 4, accessory: 'none', vehicle: 'none' },
        npc: true,
        self: false,
        x: this.self.x + 260,
        y: this.self.y + 60,
        dir: 'left',
        moving: true,
        speed: 165,
        waitUntil: 0,
        view: null as unknown as CharacterView,
      };
      const view = new CharacterView(this, actor);
      actor.view = view;
      this.guide = { view, actor, phase: 'approach', timer: 0, lineIdx: 0, saidHalf: false };
      return;
    }
    const g = this.guide;
    const a = g.actor;
    const BOOTH = { x: 1300, y: 2020 };
    const walkTo = (tx: number, ty: number): boolean => {
      const dx = tx - a.x;
      const dy = ty - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 14) {
        a.moving = false;
        return true;
      }
      const step = Math.min(dist, (165 * dt) / 1000);
      a.x += (dx / dist) * step;
      a.y += (dy / dist) * step;
      a.moving = true;
      g.view.setDir(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
      return false;
    };
    const faceSelf = (): void => {
      const dx = this.self!.x - a.x;
      const dy = this.self!.y - a.y;
      a.moving = false;
      g.view.setDir(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
    };
    g.timer += dt;
    if (g.phase === 'approach') {
      // Come to a spot beside the visitor, wherever they are now.
      const near = Math.hypot(this.self.x - a.x, this.self.y - a.y) < 95;
      if (near || walkTo(this.self.x - 70, this.self.y + 10)) {
        g.phase = 'talk';
        g.timer = 0;
        g.lineIdx = 0;
        faceSelf();
        g.view.say(guideLines()[0], 3400);
      }
    } else if (g.phase === 'talk') {
      faceSelf();
      if (g.timer > 3600) {
        g.lineIdx += 1;
        g.timer = 0;
        if (g.lineIdx >= guideLines().length) {
          g.phase = 'lead';
          g.view.emote('wave');
        } else {
          g.view.say(guideLines()[g.lineIdx], 3400);
        }
      }
    } else if (g.phase === 'lead') {
      if (!g.saidHalf && Math.hypot(a.x - BOOTH.x, a.y - BOOTH.y) < 420) {
        g.saidHalf = true;
        g.view.say(t('Almost there — see the 🎟️ booth?'), 3200);
      }
      const arrived = walkTo(BOOTH.x, BOOTH.y);
      const playerNear = Math.hypot(this.self.x - BOOTH.x, this.self.y - BOOTH.y) < 260;
      if ((arrived && playerNear) || g.timer > 60000) {
        g.phase = 'bye';
        g.timer = 0;
        faceSelf();
        g.view.emote('wave');
        g.view.say(t('That\'s the ticket booth! Have the best day 👋'), 3800);
        localStorage.setItem('togetherland-met-guide-v1', '1');
        this.guideDone = true;
      }
    } else if (g.phase === 'bye') {
      faceSelf();
      if (g.timer > 4200) {
        g.phase = 'leave';
        g.timer = 0;
      }
    } else if (g.phase === 'leave') {
      if (walkTo(1300, 2420) || g.timer > 9000) {
        g.view.destroy();
        this.guide = undefined;
        return; // view is gone — no final update this frame
      }
    }
    g.view.update(time, dt);
  }

  /**
   * People-watching bingo (feedback 6.4): while you sit on a bench,
   * spot passers-by in six gentle categories. Today's card persists;
   * completing it pays 40⭐ once. All detection is local/ cosmetic.
   */
  private bingoCats(): { id: string; emoji: string; label: string; test: (a: Actor) => boolean }[] {
    return [
      { id: 'cyclist', emoji: '🚲', label: t('a cyclist'), test: (a) => Boolean(a.riding) && (a.look.vehicle === 'bicycle' || a.look.vehicle === 'longbike') },
      { id: 'fancyhat', emoji: '🎩', label: t('a fancy hat'), test: (a) => ['tophat', 'crown', 'sunhat', 'cowboy', 'party'].includes(a.look.hat) },
      { id: 'scarf', emoji: '🧣', label: t('a scarf'), test: (a) => a.look.accessory === 'scarf' },
      { id: 'balloon', emoji: '🎈', label: t('a balloon'), test: (a) => a.look.accessory === 'balloon' || a.look.accessory === 'balloonBlue' },
      { id: 'sitter', emoji: '🪑', label: t('a fellow sitter'), test: (a) => Boolean(a.seated) },
      { id: 'swimmer', emoji: '🏊', label: t('a swimmer'), test: (a) => Boolean(a.swimming) },
    ];
  }

  private updateBingo(dt: number): void {
    if (!this.bingoLoaded) {
      this.bingoLoaded = true;
      try {
        const raw = localStorage.getItem('togetherland-bingo-v1');
        if (raw) {
          const saved = JSON.parse(raw) as { date: string; found: string[] };
          if (saved.date === new Date().toDateString()) this.bingoFound = new Set(saved.found);
        }
      } catch { /* fresh card */ }
    }
    if (!this.self?.seated) {
      if (this.bingoShown) {
        this.bingoShown = false;
        this.hooks.onBingo?.(null);
      }
      return;
    }
    this.bingoTimer += dt;
    if (this.bingoTimer < 1.1) return;
    this.bingoTimer = 0;
    const cats = this.bingoCats();
    for (const a of this.actors.values()) {
      if (a.self || Math.hypot(a.x - this.self.x, a.y - this.self.y) > 340) continue;
      for (const c of cats) {
        if (!this.bingoFound.has(c.id) && c.test(a)) {
          this.bingoFound.add(c.id);
          localStorage.setItem('togetherland-bingo-v1', JSON.stringify({ date: new Date().toDateString(), found: [...this.bingoFound] }));
          if (this.bingoFound.size >= cats.length) {
            this.setWallet(addCoins(this.wallet, 40));
            this.self.view.hop();
            parkAudio.blip(1.5);
            this.hooks.onToast(t('🪑 Bingo complete! People-watching champion 🪑 +40 ⭐'));
          } else {
            this.hooks.onToast(t('🪑 Bingo: {what} — {n}/{total}!', { what: c.label, n: this.bingoFound.size, total: cats.length }));
          }
        }
      }
    }
    this.bingoShown = true;
    this.hooks.onBingo?.(cats.map((c) => ({ id: c.id, emoji: c.emoji, label: c.label, found: this.bingoFound.has(c.id) })));
  }

  private updateBubbles(dt: number): void {
    if (this.batterySaver || reduceMotion()) return;
    if (this.bubbles.length < 22 && Math.random() < 0.5) this.spawnBubble();
    for (let i = this.bubbles.length - 1; i >= 0; i -= 1) {
      const b = this.bubbles[i];
      b.age += dt;
      if (b.age >= b.life) { this.popBubble(b, false); continue; }
      b.phase += dt * 2.2;
      b.img.x += (b.vx + Math.sin(b.phase) * 9) * dt;
      b.img.y += b.vy * dt;
      const fadeIn = Math.min(1, b.age / 0.5);
      const fadeOut = Math.min(1, (b.life - b.age) / 0.8);
      b.img.setAlpha(0.9 * Math.min(fadeIn, fadeOut));
    }
  }

  private updateWeather(dt: number, time: number): void {
    if (!WEATHER_OVERRIDE) {
      this.weatherTimer += dt;
      if (this.weatherTimer > 240) {
        this.weatherTimer = 0;
        const next = rollWeather();
        if (next !== this.weather) {
          this.weather = next;
          this.buildWeatherDrops();
          const line: Record<Weather, string> = {
            rain: '🌧️ Light rain over the park.',
            wind: '🍃 A breezy spell is blowing through the park.',
            snow: '❄️ Snow is falling softly.',
            clear: '🌤️ The clouds have cleared.',
          };
          this.hooks.onToast(line[next]);
        }
      }
    }
    if (this.batterySaver || this.weatherDrops.length === 0) return;
    const cam = this.cameras.main;
    for (const d of this.weatherDrops) {
      if (this.weather === 'rain') {
        d.x += (d.getData('vx') as number) * dt;
        d.y += (d.getData('vy') as number) * dt;
        if (d.y > cam.height + 24) {
          d.y = -24;
          d.x = Math.random() * (cam.width + 120);
        }
        if (d.x < -30) d.x += cam.width + 60;
      } else if (this.weather === 'snow') {
        const ph = d.getData('ph') as number;
        d.y += (d.getData('vy') as number) * dt;
        d.x += Math.sin(time * 0.002 + ph) * 14 * dt;
        if (d.y > cam.height + 12) {
          d.y = -12;
          d.x = Math.random() * cam.width;
        }
      } else if (this.weather === 'wind') {
        const ph = d.getData('ph') as number;
        d.x += (d.getData('vx') as number) * dt;
        d.y += ((d.getData('vy') as number) + Math.sin(time * 0.003 + ph) * 16) * dt;
        d.rotation += (d.getData('spin') as number) * dt;
        if (d.x > cam.width + 30) {
          d.x = -30;
          d.y = Math.random() * cam.height;
        }
        if (d.y < -30) d.y = cam.height + 30;
        else if (d.y > cam.height + 30) d.y = -30;
      }
    }
  }

  private updateRainTint(time: number, dt: number): void {
    if (time - this.lastTintCheck >= 1000) {
      this.lastTintCheck = time;
      this.refreshParkHour();
      this.layoutRainTint();
    }
    if (!this.rainTint) return;
    const k = 1 - Math.exp(-dt * 1.5);
    const target = this.weather === 'rain' ? 0.17 : 0;
    const alpha = this.rainTint.fillAlpha + (target - this.rainTint.fillAlpha) * k;
    this.rainTint.setFillStyle(0x93a7bd, alpha);
  }

  /**
   * Scheduled park events, driven by the visitor's local hour (`?time=`
   * overrides it for previews): a bandstand concert on the hour, the
   * evening parade at 19:00 and fireworks at 20:00. Solo residents walk
   * to the concert and ride the parade floats; online-mode residents are
   * server-simulated, so there the badge, toasts and fireworks carry it.
   */
  private friendLevelToast(actor: Actor): void {
    const level = friendLevel(friendRecord(actor.id).points);
    const name = actor.name;
    if (level === 1) this.hooks.onToast(t('💛 {name} remembers you now!', { name }));
    else if (level === 2) {
      this.hooks.onToast(t('💛 {name} is now your friend!', { name }));
      this.grantStamp('friend-' + actor.id, name);
    }
    else if (level >= 3) this.hooks.onToast(t('💛⭐ {name} is your best friend now!', { name }));
    actor.view.hop();
  }

  /** Resident memory: proximity meets, remembered greetings, and the
   *  occasional "you're back!" from someone who knows you (checked ~1/s). */
  /** A comment on the visitor's outfit, ride or prize (feedback 4.5),
   *  peeked without consuming its per-topic cooldown until spoken. */
  private appearanceLine(actor: Actor, now: number): { text: string; topic: string } | null {
    void actor;
    const ready = (topic: string): boolean => now - (this.appearAt.get(`${actor.id}|${topic}`) ?? 0) > 150000;
    const look = this.self.look;
    if (this.selfMounted && look.vehicle !== 'none' && ready('vehicle')) {
      if (look.vehicle === 'helicopter') return { topic: 'vehicle', text: t('Is that a mini copter?!') };
      const def = vehicleDef(look.vehicle);
      return { topic: 'vehicle', text: t('Nice wheels! Love the {name}.', { name: t(def.label) }) };
    }
    const prize = this.myItems.find((i) => i.kind === 'plush' || i.kind === 'kite' || i.kind === 'medal' || i.kind === 'trophy');
    if (prize && ready('prize')) {
      return { topic: 'prize', text: t('A {item}! Where did you win that?', { item: t(ITEM_NAMES[prize.kind]) }) };
    }
    if (look.hat !== 'none' && ready('hat')) {
      const hat = HATS.find((h) => h.id === look.hat);
      if (hat) return { topic: 'hat', text: t('Love the {hat}!', { hat: t(hat.label).toLowerCase() }) };
    }
    if (look.accessory === 'scarf' && ready('scarf')) {
      return { topic: 'scarf', text: t('That scarf really suits you!') };
    }
    return null;
  }

  private friendTick(time: number): void {
    if (!this.self || time - this.lastFriendAt < 1000) return;
    this.lastFriendAt = time;
    this.stampHeldItems();
    // Sitting still a long while? A nearby resident may come sit with you.
    const cast = this.soloCast;
    if (cast && cast.length > 0 && this.stillTime > 20 && !this.concertActive) {
      const now0 = Date.now();
      const spot = this.seat ? SIT_SPOTS.find((s) => s.id === this.seat!.spotId) : nearest(SIT_SPOTS, this.self.x, this.self.y, (s) => ({ x: s.sitX, y: s.sitY }), 320);
      if (spot) {
        let best: Actor | undefined;
        let bestD = 700;
        for (const npc of cast) {
          if (npc.seated) continue;
          if (now0 - (this.sitBuddyAt.get(npc.id) ?? 0) < 120000) continue;
          const dd = Math.hypot(npc.x - this.self.x, npc.y - this.self.y);
          if (dd < bestD) { bestD = dd; best = npc; }
        }
        if (best) {
          this.sitBuddyAt.set(best.id, now0);
          best.plan = [
            { k: 'go', x: spot.sitX, y: spot.sitY + 8, timeoutMs: 60000 },
            { k: 'sit', spotId: spot.id },
            { k: 'wait', ms: 90000, lines: ['Good bench, right?', 'Mind if I sit? …Lovely here.', 'Best seat in the park, honestly.'], chatEveryMs: 12000 },
          ];
          best.stepIdx = 0;
          best.stepKey = undefined;
          best.planSeq = (best.planSeq ?? 0) + 1;
          best.sceneId = undefined;
          best.activity = undefined;
          best.partnerId = undefined;
          best.mode = 'plan';
          best.moving = false;
          best.seated = false;
          this.hooks.onToast(t('💛 {name} is coming to sit with you.', { name: best.name }));
        }
      }
    }
    const now = Date.now();
    for (const actor of this.actors.values()) {
      if (!actor.npc || actor.self) continue;
      const d = Math.hypot(actor.x - this.self.x, actor.y - this.self.y);
      // Seated people-watchers get a cheery wave as residents pass (6.4).
      if (this.self.seated && d < 170 && !actor.seated) {
        if (now - (this.appearAt.get(`${actor.id}|wave`) ?? 0) > 60000) {
          this.appearAt.set(`${actor.id}|wave`, now);
          actor.view.emote('wave');
        }
      }
      if (d >= 115) continue;
      let firstEver = false;
      if (d < 70) {
        const meet = registerMeet(actor.id);
        firstEver = meet.firstEver;
        if (meet.leveledUp) this.friendLevelToast(actor);
      }
      const greeting = (): string | null => {
        const level = friendLevel(friendRecord(actor.id).points);
        const fact = level >= 2 && Math.random() < 0.4 ? lastWinFact() : null;
        if (fact) return fact;
        if (level >= 3) return t('{name}! Come and sit with me a while.', { name: this.visitor.name });
        if (level === 2) return t('{name}! My favourite park person.', { name: this.visitor.name });
        if (level === 1) return t("You're back! Good to see you, {name}.", { name: this.visitor.name });
        return null;
      };
      let line: string | null = null;
      if (firstEver) line = t("Oh! Hi — I'm {name}.", { name: actor.name });
      else {
        // Residents also notice what you're wearing/riding/carrying (4.5).
        const app = this.appearanceLine(actor, now);
        if (app && (!greetReady(actor.id, now) || Math.random() < 0.45)) {
          line = app.text;
          this.appearAt.set(`${actor.id}|${app.topic}`, now);
        } else if (greetReady(actor.id, now)) {
          line = greeting();
        }
      }
      if (line) {
        actor.view.say(line);
        this.blipFor(actor.id);
        markGreeted(actor.id, now);
      }
    }
  }

  private updateEvents(time: number, dt: number): void {
    this.friendTick(time);
    this.updateRoutines();
    const minutes = (this.parkHour % 1) * 60;
    const hour = Math.floor(this.parkHour) % 24;
    const now = new Date();
    const dayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;

    // Bandstand concert: on the hour, for the first 8 minutes.
    this.concertActive = minutes < 8;
    if (this.concertActive) {
      const key = `${dayKey}-${hour}`;
      if (this.concertKey !== key) {
        this.concertKey = key;
        this.hooks.onToast(t('🎶 The bandstand concert is starting — the South Gardens bandstand. Join in and dance!'));
      }
    }

    // Evening parade: 19:00 for ten minutes.
    const paradeActive = hour === 19 && minutes < 10;
    if (paradeActive) {
      if (this.paradeKey !== `${dayKey}-parade`) {
        this.paradeKey = `${dayKey}-parade`;
        this.hooks.onToast(t('🎺 The evening parade is rolling around the fountain plaza!'));
        this.startParade();
      }
      this.updateParade(dt);
    } else if (this.paradeFloats.length) {
      this.endParade();
    }

    // Fireworks: 20:00 for twelve minutes.
    const fireworksActive = hour === 20 && minutes < 12;
    if (fireworksActive) {
      if (this.fireworksKey !== `${dayKey}-fireworks`) {
        this.fireworksKey = `${dayKey}-fireworks`;
        this.hooks.onToast(t('🎆 Fireworks over the park — look up!'));
      }
      if (time >= this.nextFireworkAt) {
        this.nextFireworkAt = time + 1100 + Math.random() * 1600;
        this.spawnFirework();
      }
    }

    if (time - this.lastBadgeAt >= 5000) {
      this.lastBadgeAt = time;
      const text = this.nextEventBadge(hour, minutes, paradeActive, fireworksActive);
      if (text !== this.lastBadgeText) {
        this.lastBadgeText = text;
        this.hooks.onEventBadge?.(text);
      }
    }
  }

  private nextEventBadge(hour: number, minutes: number, paradeActive: boolean, fireworksActive: boolean): string {
    if (this.concertActive) return t('🎶 Bandstand concert · now');
    if (paradeActive) return t('🎺 Evening parade · now');
    if (fireworksActive) return t('🎆 Fireworks · now');
    const nowMin = hour * 60 + minutes;
    const fmt = (mins: number): string => `${String(Math.floor(mins / 60) % 24).padStart(2, '0')}:${String(Math.floor(mins % 60)).padStart(2, '0')}`;
    const until = (at: number): number => (at > nowMin ? at - nowMin : at + 1440 - nowMin);
    const candidates: [number, string][] = [
      [until((hour + 1) * 60), t('📅 Next: Bandstand concert at {time}', { time: fmt((hour + 1) * 60) })],
      [until(19 * 60), t('📅 Next: Evening parade at {time}', { time: fmt(19 * 60) })],
      [until(20 * 60), t('📅 Next: Fireworks at {time}', { time: fmt(20 * 60) })],
    ];
    candidates.sort((a, b) => a[0] - b[0]);
    return candidates[0][1];
  }

  /** Daily routines (feedback 4.4): named residents keep park hours —
   *  joggers in the morning, rivals rallying at the pitch in the
   *  afternoon, Finn fishing at dusk, a couple taking the evening
   *  stroll. Solo cast only (the server runs its own residents online);
   *  each routine is assigned once per day-window. */
  private updateRoutines(): void {
    if (!this.soloCast || this.soloCast.length === 0) return;
    const hour = ((Math.floor(this.parkHour) % 24) + 24) % 24;
    const day = Math.floor(this.parkHour / 24);
    const byName = (name: string): Actor | undefined => this.soloCast?.find((a) => a.name === name);
    const steer = (npc: Actor | undefined, key: string, plan: LifeStep[], speed?: number): void => {
      if (!npc) return;
      const rec = npc as Actor & { routineKey?: string };
      if (rec.routineKey === key) return;
      rec.routineKey = key;
      npc.plan = plan;
      npc.stepIdx = 0;
      npc.stepKey = undefined;
      npc.planSeq = (npc.planSeq ?? 0) + 1;
      npc.sceneId = undefined;
      npc.activity = undefined;
      npc.partnerId = undefined;
      npc.mode = 'plan';
      npc.moving = false;
      npc.seated = false;
      if (speed) {
        const rec2 = npc as Actor & { baseSpeed?: number };
        if (rec2.baseSpeed === undefined) rec2.baseSpeed = npc.speed;
        npc.speed = speed;
      }
    };
    // Routine speeds (jogging, strolling) are restored off-hours.
    const unboost = (name: string, active: boolean): void => {
      if (active) return;
      const npc = byName(name);
      const rec = npc as (Actor & { baseSpeed?: number }) | undefined;
      if (npc && rec?.baseSpeed !== undefined) npc.speed = rec.baseSpeed;
    };
    unboost('Tomas', hour >= 6 && hour < 10);
    unboost('Kenji', hour >= 6 && hour < 10);
    unboost('Alba', hour >= 18 && hour < 21);
    unboost('Milo', hour >= 18 && hour < 21);
    const go = (x: number, y: number): LifeStep => ({ k: 'go', x, y, timeoutMs: 120000 });
    // Morning joggers: Tomas & Kenji loop the south lawns, 6–10h. The loop
    // stays off the fountain and the Star Catch booth, which stalled them.
    if (hour >= 6 && hour < 10) {
      const loop: LifeStep[] = [
        go(1050, 1480), go(1950, 1480), go(1950, 1800), go(1050, 1800), go(1050, 1480),
        { k: 'wait', ms: 3 * 3600 * 1000, lines: ['Morning laps! Best way to start the day.'] },
      ];
      steer(byName('Tomas'), `jog-t-${day}`, loop, 185);
      steer(byName('Kenji'), `jog-k-${day}`, loop, 185);
    }
    // Rivals at the pitch lawn: Clover vs Suki, 14–18h, with Rafa watching.
    if (hour >= 14 && hour < 18) {
      const rally: LifeStep[] = [
        go(5450, 1250),
        { k: 'face', dir: 'right' },
        { k: 'wait', ms: 3.5 * 3600 * 1000, lines: ['Nice rally last time. This time I win.', 'I have been practising my backhand!', 'Loser buys lemonade after this!', 'Rematch? Best of three. Loser admits it!'], chatEveryMs: 9000, emote: 'laugh', emoteEveryMs: 7000 },
      ];
      steer(byName('Clover'), `rally-c-${day}`, rally);
      const rally2: LifeStep[] = [
        go(5600, 1250),
        { k: 'face', dir: 'left' },
        { k: 'wait', ms: 3.5 * 3600 * 1000, lines: ['Bring it on. I have water AND snacks.', 'My serve today is unstoppable.', 'Loser buys lemonade after this!', 'That was luck last time. Pure luck!'], chatEveryMs: 9000, emote: 'laugh', emoteEveryMs: 7000 },
      ];
      steer(byName('Suki'), `rally-s-${day}`, rally2);
    }
    // Finn fishes at dusk, 17–20h, from the pond's east shore.
    if (hour >= 17 && hour < 20) {
      steer(byName('Finn'), `fish-${day}`, [
        go(830, 1560),
        { k: 'face', dir: 'left' },
        { k: 'wait', ms: 2.5 * 3600 * 1000, lines: ['Dusk bite is the best bite.', 'Quiet… the big ones come at dusk.', 'One more cast. Then snacks.', 'Patience, Finn. Patience.'], chatEveryMs: 14000 },
      ]);
    }
    // Alba & Milo take the evening stroll together, 18–21h.
    if (hour >= 18 && hour < 21) {
      // Loop along the high street and south path; the bandstand stalled them.
      const stroll = (dx: number, dy: number): LifeStep[] => [
        go(1300 + dx, 1500 + dy), go(2000 + dx, 1500 + dy), go(2000 + dx, 1750 + dy), go(1100 + dx, 1750 + dy), go(900 + dx, 1500 + dy),
        { k: 'wait', ms: 3600 * 1000, lines: ['Evening walks are the best walks.', 'Same time tomorrow?', 'The park looks lovely at this hour.'] },
      ];
      steer(byName('Alba'), `stroll-a-${day}`, stroll(0, 0), 92);
      steer(byName('Milo'), `stroll-m-${day}`, stroll(34, 18), 92);
    }
  }

  /** Where the concert audience stands: two staggered rows facing the south
   *  bandstand, wide enough apart that dancers never share a spot. */
  private static CONCERT_SPOTS: [number, number][] = (() => {
    const cx = 2150;
    const spots: [number, number][] = [];
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        const x = cx + (col - 2) * 84 + (row % 2) * 42;
        const y = 2680 + row * 92;
        if (isWalkable(x, y, 13)) spots.push([x, y]);
      }
    }
    return spots;
  })();

  /** A handful of nearby residents drift over to dance at the bandstand on
   *  the hour. Earlier every solo resident (all 22, from every far lawn)
   *  marched to the same stage each hour — a slow tide of walkers converging
   *  on one spot that read as a bug. Now only idle neighbours join, the
   *  crowd is capped, and residents already busy with a picnic or a
   *  kickabout finish what they were doing. */
  private steerConcertCrowd(now: number): void {
    if (!this.concertActive || !this.concertKey) return;
    const cast = this.soloCast ?? [];
    if (!cast.length) return;
    type ConcertActor = Actor & { concertKey?: string; concertSpot?: number };
    const assigned = cast.filter((npc) => (npc as ConcertActor).concertKey === this.concertKey);
    const taken = new Set(assigned.map((npc) => (npc as ConcertActor).concertSpot));
    if (taken.size >= ParkScene.CONCERT_SPOTS.length) return;
    const lines = [
      'One, two — the bandstand is ours.',
      'I call this move the happy lamppost.',
      'You dance like nobody is watching.',
      '{name}, the ducks are judging our footwork.',
      'Encore! From nobody, for everybody.',
    ];
    const remainMs = Math.max(15000, (8 - ((this.parkHour % 1) * 60)) * 60000);
    const join = cast
      .filter((npc) => !(npc as ConcertActor).concertKey || (npc as ConcertActor).concertKey !== this.concertKey)
      .filter((npc) => !npc.plan && !npc.riding && !npc.seated)
      .map((npc) => ({ npc, d: Math.hypot(npc.x - 2150, npc.y - 2560) }))
      .filter(({ d }) => d < 1500)
      .sort((a, b) => a.d - b.d)
      .slice(0, ParkScene.CONCERT_SPOTS.length - taken.size);
    void now;
    for (const { npc } of join) {
      const spotIndex = ParkScene.CONCERT_SPOTS.findIndex((_, i) => !taken.has(i));
      if (spotIndex < 0) break;
      const [x, y] = ParkScene.CONCERT_SPOTS[spotIndex];
      taken.add(spotIndex);
      const actor = npc as ConcertActor;
      // Remember the spot so latecomers take the remaining places instead of
      // piling onto one dancer.
      actor.concertKey = this.concertKey;
      actor.concertSpot = spotIndex;
      const plan: LifeStep[] = [
        { k: 'go', x, y, timeoutMs: 60000 },
        { k: 'face', dir: 'up' },
        { k: 'wait', ms: remainMs, lines, chatEveryMs: 9000, emote: 'dance', emoteEveryMs: 2600 },
      ];
      npc.plan = plan;
      npc.stepIdx = 0;
      npc.stepKey = undefined;
      npc.planSeq = (npc.planSeq ?? 0) + 1;
      npc.sceneId = undefined;
      npc.activity = 'concert';
      npc.partnerId = undefined;
      npc.role = spotIndex % 2;
      npc.mode = 'plan';
      npc.moving = false;
      npc.seated = false;
    }
  }

  /** The parade loop around the fountain plaza. */
  private static PARADE_LOOP: [number, number][] = [
    [950, 800],
    [2400, 800],
    [2400, 1850],
    [950, 1850],
  ];

  private paradePoint(dist: number): { x: number; y: number; dx: number; dy: number } {
    const loop = ParkScene.PARADE_LOOP;
    let total = 0;
    const segs: number[] = [];
    for (let i = 0; i < loop.length; i += 1) {
      const [x0, y0] = loop[i];
      const [x1, y1] = loop[(i + 1) % loop.length];
      const len = Math.hypot(x1 - x0, y1 - y0);
      segs.push(len);
      total += len;
    }
    let d = ((dist % total) + total) % total;
    for (let i = 0; i < loop.length; i += 1) {
      if (d <= segs[i]) {
        const [x0, y0] = loop[i];
        const [x1, y1] = loop[(i + 1) % loop.length];
        const t = segs[i] > 0 ? d / segs[i] : 0;
        return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, dx: (x1 - x0) / (segs[i] || 1), dy: (y1 - y0) / (segs[i] || 1) };
      }
      d -= segs[i];
    }
    return { x: loop[0][0], y: loop[0][1], dx: 1, dy: 0 };
  }

  private ensurePropTexture(kind: string): string {
    const key = 'prop-' + kind + '-0';
    if (!this.textures.exists(key)) {
      this.textures.addCanvas(key, buildPropTexture(kind, 0).texture.canvas);
    }
    return key;
  }

  private startParade(): void {
    if (!this.paradeFloats.length) {
      const kinds = ['foodtruck', 'ballooncart', 'foodtruck'];
      const tints = [0xffffff, 0xffe9a8, 0xffd3e0];
      this.paradeFloats = kinds.map((kind, i) =>
        this.add.image(0, 0, this.ensurePropTexture(kind)).setOrigin(0.5, 1).setScale(0.55).setTint(tints[i]).setVisible(false),
      );
    }
    this.paradeDist = 0;
    // Three solo residents ride the floats; they rejoin the crowd after.
    this.paradeRiders = [...this.soloNpcs].slice(0, 3);
    for (const id of this.paradeRiders) {
      const npc = this.actors.get(id);
      if (!npc) continue;
      npc.plan = [{ k: 'wait', ms: 630000 }];
      npc.stepIdx = 0;
      npc.stepKey = undefined;
      npc.planSeq = (npc.planSeq ?? 0) + 1;
      npc.sceneId = undefined;
      npc.activity = undefined;
      npc.partnerId = undefined;
      npc.seated = false;
    }
  }

  private updateParade(dt: number): void {
    this.paradeDist += dt * 55;
    this.paradeFloats.forEach((img, i) => {
      const p = this.paradePoint(this.paradeDist - i * 280);
      img.setPosition(p.x, p.y + 10).setDepth(p.y + 10).setVisible(true);
      const rider = this.actors.get(this.paradeRiders[i] ?? '');
      if (rider) {
        rider.x = p.x;
        rider.y = p.y - 38;
        rider.moving = false;
        rider.dir = Math.abs(p.dx) >= Math.abs(p.dy) ? (p.dx >= 0 ? 'right' : 'left') : p.dy >= 0 ? 'down' : 'up';
        rider.view.setDir(rider.dir);
      }
    });
  }

  private endParade(): void {
    for (const img of this.paradeFloats) img.setVisible(false);
    for (const id of this.paradeRiders) {
      const npc = this.actors.get(id);
      if (!npc) continue;
      npc.plan = undefined;
      npc.stepIdx = 0;
      npc.stepKey = undefined;
      npc.freeAt = this.time.now;
    }
    this.paradeRiders = [];
  }

  private spawnFirework(): void {
    if (this.batterySaver) return;
    if (!this.textures.exists('ambient-dot')) return;
    const view = this.cameras.main.worldView;
    const x = view.x + view.width * (0.15 + Math.random() * 0.7);
    const y = view.y + 70 + Math.random() * 160;
    const colors = [0xff6b81, 0xffd93d, 0x6bcbef, 0x95e06c, 0xc39bff, 0xffa26b];
    const color = colors[Math.floor(Math.random() * colors.length)];
    const rocket = this.add.image(x, y + 320, 'ambient-dot').setTint(0xfff2cf).setScale(0.5).setDepth(87000);
    this.tweens.add({
      targets: rocket,
      y: y,
      duration: 620,
      ease: 'Sine.Out',
      onComplete: () => {
        rocket.destroy();
        for (let i = 0; i < 22; i += 1) {
          const dot = this.add.image(x, y, 'ambient-dot').setTint(color).setScale(0.6 + Math.random() * 0.55).setDepth(87000);
          const a = Math.random() * Math.PI * 2;
          const dist = 50 + Math.random() * 130;
          this.tweens.add({
            targets: dot,
            x: x + Math.cos(a) * dist,
            y: y + Math.sin(a) * dist + 70,
            alpha: 0,
            duration: 900 + Math.random() * 600,
            ease: 'Sine.Out',
            onComplete: () => dot.destroy(),
          });
        }
      },
    });
  }

  private buildAmbient(): void {
    const colors = ['#ffd6df', '#fff0b8', '#d8f3e4', '#ffe4c4'];
    colors.forEach((c, i) => {
      const key = 'ambient-' + i;
      if (!this.textures.exists(key)) this.textures.addCanvas(key, tinyStar(c, 18));
    });
    if (!this.textures.exists('ambient-dot')) this.textures.addCanvas('ambient-dot', softDot('rgba(255,246,230,0.85)', 18));
    for (let i = 0; i < (TOUCH ? 14 : 30); i += 1) {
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
    // Grass-green backdrop while far ground tiles stream in.
    cam.setBackgroundColor(GROUND_COLORS.grass);
    cam.setBounds(0, 0, WORLD.w, WORLD.h);
    // Reduce-motion visitors get a tighter follow (less camera drift).
    const followLerp = reduceMotion() ? 0.45 : 0.09;
    cam.startFollow(this.self.view.object, true, followLerp, followLerp);
    cam.setDeadzone(120, 80);
    cam.setFollowOffset(0, 24);
    this.handleResize();
  }

  private handleResize(): void {
    if (!this.cameras?.main) return;
    // Logical width is in device pixels when PIXEL_RATIO > 1 (see
    // pixel-ratio.ts); the zoom tiers are authored in CSS pixels.
    const w = this.scale.width / PIXEL_RATIO;
    // Zoom out on small screens: at the old 0.78–0.88 a character plus
    // name tag filled much of a phone's width and only a sliver of the
    // park was visible. ~0.68–0.8 shows roughly 4–5 characters across.
    const zoom = w < 620 ? 0.68 : w < 980 ? 0.8 : w < 1500 ? 1 : 1.05;
    this.baseZoom = zoom;
    this.cameras.main.setZoom(zoom * PIXEL_RATIO * this.seatedZoomK);
    // Rain tint covers the (device-pixel) viewport.
    this.layoutRainTint();
  }

  private setupInput(): void {
    const kb = this.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    const code = (action: RemapAction, fallback: string): string => keyFor(action) || fallback;
    this.keys = kb.addKeys({
      up: code('up', 'W'),
      left: code('left', 'A'),
      down: code('down', 'S'),
      right: code('right', 'D'),
      run: code('sprint', 'SHIFT'),
      // Copter descend/land. Space (hold) climbs; Shift stays hurry.
      descend: code('descend', 'C'),
    } as never) as Record<'up' | 'left' | 'down' | 'right' | 'run' | 'descend', Phaser.Input.Keyboard.Key>;
    // Phaser's addKey/addKeys/createCursorKeys CAPTURE every key they
    // create by default: the game-level manager then preventDefault()s
    // those keydowns — even while this plugin is disabled for chat — so
    // W/A/S/D, Space, C, Shift and the arrows could never be TYPED into
    // the chat box. We never need the capture (the app shell is a fixed,
    // overflow-hidden viewport), so clear them all.
    kb.clearCaptures();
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
    mounted?: boolean;
    activity?: string;
    partnerId?: string;
    vendor?: string;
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
      vehicle: opts.look.vehicle ?? 'none',
      activity: opts.activity,
      partnerId: opts.partnerId,
      vendor: opts.vendor,
      moving: false,
      // Riders roll at a cheerful clip; everyone else strolls.
      speed: vehicleWanderSpeed(opts.look.vehicle) || 62 + Math.random() * 34,
      waitUntil: 0,
      mounted: opts.mounted,
      view: null as unknown as CharacterView,
    };
    actor.view = new CharacterView(this, actor);
    this.actors.set(actor.id, actor);
    return actor;
  }

  private removeActor(id: string): void {
    const actor = this.actors.get(id);
    if (!actor || actor.self) return;
    this.removeRemoteParked(id);
    actor.view.destroy();
    this.actors.delete(id);
    this.soloNpcs.delete(id);
    this.reportPeople();
  }

  /** The wandering vendors: always out in the park, online or solo. Each
   *  client simulates its own, like the ducks and the wildlife. */
  private spawnVendors(): void {
    if (this.vendors.length > 0) return;
    for (const def of VENDOR_DEFS) {
      const cartKey = 'vendor-cart-' + def.cart;
      if (!this.textures.exists(cartKey)) this.textures.addCanvas(cartKey, vendorCartTexture(def.cart));
      const start = def.route[0];
      const actor = this.addActor({
        id: def.id,
        name: def.name,
        look: def.look,
        npc: true,
        self: false,
        x: start.x,
        y: start.y,
        dir: 'down',
        mounted: true,
      });
      actor.speed = 74;
      const cart = this.add.image(start.x, start.y + 32, cartKey).setOrigin(0.5, 0.8).setDepth(start.y + 34);
      const vendor: Vendor = { def, actor, cart, stage: 0, waitUntil: this.time.now + 2500, serveUntil: 0 };
      this.vendors.push(vendor);
      this.vendorByActor.set(actor.id, vendor);
    }
    // Coach Rafa waits by the touchline kiosk, rain or shine, ready to
    // whistle up a 1v1 or a 2v2. Locally simulated like the vendors, so the
    // pitch always has someone to challenge you.
    if (!this.actors.has('pitch-host')) {
      this.pitchHost = this.addActor({
        id: 'pitch-host',
        name: 'Coach Rafa',
        look: { ...DEFAULT_LOOK, skin: 4, hairStyle: 'wavy', hairColor: 1, hat: 'cap', hatColor: 2, outfit: 'jacket', outfitColor: 4, shoes: 'sneakers', shoeColor: 7, accessory: 'glasses', vehicle: 'none' },
        npc: true,
        self: false,
        x: 5920,
        y: 1350,
        dir: 'left',
      });
      this.pitchHost.speed = 0;
    }
  }

  /** Rafa turns to greet visitors and offers the next challenge. */
  private updatePitchHost(actor: Actor, time: number): void {
    actor.moving = false;
    const dx = this.self.x - actor.x;
    const dy = this.self.y - actor.y;
    if (Math.hypot(dx, dy) > 320) return;
    const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    if (actor.dir !== dir) {
      actor.dir = dir;
      actor.view.setDir(dir);
    }
    if (time < this.hostTalkAt) return;
    this.hostTalkAt = time + 16000;
    const lines = [
      'Poppy fancies a 1v1. You in?',
      'Finn needs a partner for a 2v2. Whistle’s waiting.',
      'First to five on the matchday pitch — the crowd loves a comeback.',
      'Scarves are on the kiosk. Goals are on the grass.',
    ];
    actor.view.say(t(lines[Math.floor(Math.random() * lines.length)]));
  }

  private updateVendorActor(actor: Actor, dt: number, time: number): void {
    const vendor = this.vendorByActor.get(actor.id);
    if (!vendor) return;
    // A visitor close by wants to buy: stop and serve them (the pause lasts
    // a few seconds past their arrival, refreshed while they stay near) —
    // vendors never walk away from a customer mid-order.
    const dxS = this.self.x - actor.x;
    const dyS = this.self.y - actor.y;
    const dSelf = Math.hypot(dxS, dyS);
    if (dSelf < 155) vendor.serveUntil = time + 6000;
    if (time < vendor.waitUntil || time < vendor.serveUntil) {
      // Parked at a stop (or serving): face the visitor when one is near,
      // otherwise face the promenade.
      actor.moving = false;
      const face: Dir =
        dSelf < 230
          ? Math.abs(dxS) > Math.abs(dyS)
            ? dxS < 0
              ? 'left'
              : 'right'
            : dyS < 0
              ? 'up'
              : 'down'
          : 'down';
      if (actor.dir !== face) {
        actor.dir = face;
        actor.view.setDir(face);
      }
    } else {
      const wp = vendor.def.route[vendor.stage];
      const dx = wp.x - actor.x;
      const dy = wp.y - actor.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) {
        vendor.waitUntil = time + wp.waitMs;
        vendor.stage = (vendor.stage + 1) % vendor.def.route.length;
        actor.moving = false;
      } else {
        const step = actor.speed * dt;
        const moved = moveWithCollision(actor.x, actor.y, (dx / dist) * step, (dy / dist) * step, 13);
        if (Math.hypot(moved.x - actor.x, moved.y - actor.y) < 0.15) {
          vendor.stage = (vendor.stage + 1) % vendor.def.route.length;
          vendor.waitUntil = time + 900;
          actor.moving = false;
        } else {
          actor.x = moved.x;
          actor.y = moved.y;
          actor.moving = true;
          const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
          actor.dir = dir;
          actor.view.setDir(dir);
        }
      }
    }
    const off =
      actor.dir === 'up'
        ? { x: 0, y: -36 }
        : actor.dir === 'left'
          ? { x: -46, y: 8 }
          : actor.dir === 'right'
            ? { x: 46, y: 8 }
            : { x: 0, y: 32 };
    vendor.cart.setPosition(actor.x + off.x, actor.y + off.y).setDepth(actor.y + off.y + 2);
  }

  private spawnSoloNpcs(): void {
    if (this.soloNpcs.size > 0) return;
    STAFF.forEach((s, i) => {
      const id = 'npc-' + i;
      if (this.actors.has(id)) return;
      this.soloNpcs.add(id);
      const actor = this.addActor({
        id,
        name: s.name,
        look: s.look,
        npc: true,
        self: false,
        x: s.spot[0],
        y: s.spot[1],
        dir: 'down',
        vendor: s.vendor,
      });
      initLife(actor, this.time.now);
    });
    this.reportPeople();
  }

  private clearServerPeople(): void {
    for (const [id, actor] of [...this.actors]) {
      if (actor.self || this.soloNpcs.has(id) || this.vendorByActor.has(id) || id === 'pitch-host') continue;
      this.removeRemoteParked(actor.id);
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
      onJoin: (p) => {
        this.upsertPerson(p);
        parkAudio.sfx('join');
        // Announce real arrivals (not the roster already here at login).
        if (!p.npc && this.time.now - this.enteredAtMs > 8000) {
          this.hooks.onToast(t('🎉 {name} just walked through the gates!', { name: p.name }));
        }
      },
      onLeave: (id) => this.removeActor(id),
      onMove: (id, x, y, dir, moving, mounted, activity, partnerId, alt) => {
        const actor = this.actors.get(id);
        if (!actor || actor.self) return;
        actor.netTarget = { x, y };
        actor.dir = dir;
        actor.moving = moving;
        actor.activity = activity;
        actor.partnerId = partnerId;
        if (mounted !== undefined && mounted !== actor.mounted) {
          actor.mounted = mounted;
          if (!mounted && actor.look.vehicle !== 'none') this.spawnRemoteParked(actor, actor.x, actor.y, dir);
          if (mounted) this.removeRemoteParked(id);
        }
        // Explicit altitude when the sender reports one (real climb/land
        // inputs); otherwise fly by derivation — moving copters cruise,
        // stopped ones hold a hover.
        actor.flyTarget =
          alt !== undefined && Number.isFinite(alt)
            ? Math.max(0, Math.min(FLY_MAX_ALT + 30, alt))
            : this.derivedFlyTarget(actor);
      },
      onChat: (id, name, text, _at, partner) => {
        if (id === this.net?.selfId) return;
        const actor = this.actors.get(id);
        // NPC planner lines arrive as English templates ({name} + partner);
        // render them in this visitor's language. Player-typed chat has no
        // dictionary entry and passes through unchanged.
        const shown = partner ? t(text, { name: partner }) : t(text);
        // Bubbles are canvas textures: only paint them for neighbours you can
        // actually see (the chat log still records everything park-wide).
        if (actor && this.nearSelf(actor.x, actor.y)) {
          actor.view.say(shown);
          this.blipFor(actor.id);
        }
        this.hooks.onChat(name, shown, false);
      },
      onCount: () => this.reportPeople(),
      onState: (tally) => {
        this.hooks.onState({ tally: { ...tally }, items: [...this.myItems], wallet: { ...this.wallet } });
      },
      onAction: (id, action, target, item) => this.onRemoteAction(id, action, target, item),
      onEmote: (id, emote) => {
        if (id === this.net?.selfId) return;
        const actor = this.actors.get(id);
        if (actor && this.nearSelf(actor.x, actor.y)) {
          actor.view.emote(emote);
          parkAudio.sfx('emote');
          // Two-person moves mirror to the companion beside the sender on
          // every screen, so a high-five or shared dance lands together.
          if (emote === 'highfive' || emote === 'hug' || emote === 'dance') {
            const range = emote === 'hug' ? 105 : emote === 'dance' ? 170 : 140;
            const partner = this.nearestActorTo(actor.x, actor.y, actor.id, range);
            if (partner) partner.view.emote(emote);
          }
        }
      },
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
      this.hooks.onToast(t('The park server is napping — exploring solo while we reconnect.'));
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
      existing.activity = p.activity;
      existing.partnerId = p.partnerId;
      if (p.alt !== undefined && Number.isFinite(p.alt)) existing.flyTarget = Math.max(0, Math.min(FLY_MAX_ALT + 30, p.alt));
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
      mounted: p.mounted,
      activity: p.activity,
      partnerId: p.partnerId,
    });
    if (p.mounted === false && p.look.vehicle !== 'none') this.spawnRemoteParked(actor, p.x, p.y, p.dir ?? 'down');
    if (p.alt !== undefined && Number.isFinite(p.alt)) {
      actor.flyAlt = Math.max(0, Math.min(FLY_MAX_ALT + 30, p.alt));
      actor.flyTarget = actor.flyAlt;
    }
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
    if (this.deferredJobs.length) {
      // Phones get a smaller slice: 24ms of streaming on top of a 16ms
      // frame budget is how the first seconds inside the park stutter.
      const sliceBudget = TOUCH ? 8 : 24;
      const sliceT0 = performance.now();
      while (this.deferredJobs.length && performance.now() - sliceT0 < sliceBudget) {
        (this.deferredJobs.shift() as () => void)();
      }
    }
    const dt = Math.min(delta, 50) / 1000;

    this.updateRainTint(time, dt);
    this.updateWeather(dt, time);
    this.updateBubbles(dt);
    this.updateGuide(time, dt * 1000); // guide logic works in milliseconds
    this.updateBingo(dt);
    this.updateGuideBeacon(time);
    // Sitting together suggests a chat (feedback 8): a bobbing 💬 over
    // the visitor whenever a neighbour shares the bench.
    if (this.self.seated && [...this.actors.values()].some((a) => !a.self && a.seated && Math.hypot(a.x - this.self.x, a.y - this.self.y) < 150)) {
      if (!this.sitChatIcon) {
        this.sitChatIcon = this.add.text(this.self.x, this.self.y - 140, '💬', { fontSize: '26px' }).setOrigin(0.5, 1).setDepth(90002);
      }
      this.sitChatIcon.setPosition(this.self.x, this.self.y - 140 + Math.sin(time * 0.004) * 4).setVisible(true);
    } else {
      this.sitChatIcon?.setVisible(false);
    }
    this.updateQuests(dt, time);
    this.updateEvents(time, dt);
    this.updateSelf(dt, time);
    this.updateRideGame(delta);
    this.updateRideVehicle();
    this.games?.update(dt, time);
    this.syncSelfParked();
    this.updateTramp(time);
    this.self.view.update(time, delta);
    this.stepSoloLife(delta, time);
    this.updatePitchMatch(dt, time);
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
      } else if (this.soloNpcs.has(actor.id)) {
        // Moved by stepSoloLife above; the view below does the rest.
      } else if (this.vendorByActor.has(actor.id)) {
        this.updateVendorActor(actor, dt, time);
      } else if (actor.id === 'pitch-host') {
        this.updatePitchHost(actor, time);
      } else if (this.pitchAceIds.has(actor.id)) {
        // Driven by updatePitchMatch above; leave position and walk pose.
      } else {
        actor.moving = false;
      }
      this.easeFly(actor, dt);
      actor.view.setFocus(this.self.x, this.self.y);
      // Far-away actors animate at quarter rate: nobody can see the
      // walk cycle from three screens away (feedback 2.3).
      const farAway = Math.abs(actor.x - this.self.x) > 1500 || Math.abs(actor.y - this.self.y) > 1100;
      if (!farAway || (this.frameCount & 3) === 0) actor.view.update(time, delta);
    }

    this.ferris.update(delta, time);
    this.carousel.update(delta, time);
    this.coaster.update(delta);
    this.fountain.update(delta);
    this.updateDucks(dt);
    this.updatePigeons(dt, time);
    this.wildlife?.update(dt, time / 1000);
    this.updateBalloon(time);
    this.updateLifeFx(time);
    this.updateAmbient(time, dt);
    this.sendMove(time);

    // Stillness from input intent, not position: server-echo
    // corrections jitter the visitor's coordinates while idle, but
    // no-input is unambiguous (cats and ducks notice patience!).
    const noInput = !this.rideGame && (!this.frameInput || this.frameInput.len < 0.05);
    const rawDt2 = Math.max(delta / 1000, 0.001);
    this.stillTime = noInput ? this.stillTime + rawDt2 : Math.max(0, this.stillTime - rawDt2 * 2);
    this.wildlife?.setPlayer(this.self.x, this.self.y, this.stillTime);
    // Standing still a while (feedback 5): glance around now and then.
    if (this.stillTime > 5 && time > this.idleLookAt) {
      this.idleLookAt = time + 4500;
      this.self.view.lookAround();
    }
    // Dust puffs when setting off (and trailing while sprinting) (feedback 5).
    const dustGrounded = !this.self.swimming && !this.self.seated && (this.self.flyAlt ?? 0) < 3;
    if (dustGrounded && this.self.moving && !this.wasSelfMoving) this.spawnDust(3);
    else if (dustGrounded && this.self.moving && this.frameInput.sprint && time > this.dustAt) {
      this.dustAt = time + 160;
      this.spawnDust(2);
    }
    this.wasSelfMoving = this.self.moving;
    // Settled in to people-watch (feedback 6.4): the camera eases out a
    // little and the HUD fades away after a few still seconds.
    const seatedTarget = this.self.seated && this.stillTime > 2 ? 0.82 : 1;
    if (Math.abs(seatedTarget - this.seatedZoomK) > 0.002) {
      this.seatedZoomK += (seatedTarget - this.seatedZoomK) * Math.min(1, rawDt2 * 0.9);
      this.cameras.main.setZoom(this.baseZoom * PIXEL_RATIO * this.seatedZoomK);
    }
    const idleDim = Boolean(this.self.seated) && this.stillTime > 4;
    if (idleDim !== this.hudIdleDim) {
      this.hudIdleDim = idleDim;
      this.hooks.onHudIdle?.(idleDim);
    }
    this.frameCount += 1;
    this.cullTimer += delta;
    if (this.cullTimer > 500) {
      this.cullTimer = 0;
      this.cullOffscreen();
    }
    this.zoneTimer += delta;
    if (this.zoneTimer > 400) {
      this.zoneTimer = 0;
      const zone = zoneAt(this.self.x, this.self.y);
      if (zone !== this.lastZone) {
        this.lastZone = zone;
        this.hooks.onZone(zone);
        // The music follows you around the park (feedback 11).
        parkAudio.setZoneMood(
          zone === 'pond' || zone === 'gardens' || zone === 'bandstand' || zone === 'south' || zone === 'deepsouth'
            ? 'calm'
            : zone === 'fareast'
              ? 'lively'
              : 'bright',
        );
      }
    }
  }

  /**
   * Helicopter flight for the visitor: ease `flyAlt` toward this frame's
   * target height. Mounting spools up to a hover; rolling forward climbs
   * to cruise; holding Space (or the touch ⬆) climbs to the ceiling;
   * holding C (or touch ⬇) lands — but never onto ground you could not
   * stand on (a pond, a stall, a tree trunk): over an obstacle the copter
   * holds a safe height until you fly clear.
   */
  private updateFlight(dt: number): void {
    const a = this.self;
    a.flyAlt ??= 0;
    const ridden = this.selfMounted && vehicleFlies(a.look.vehicle) && !this.rideGame && !this.seat && !a.swimming;
    if (!ridden) {
      // On foot, parked, seated, swimming or aboard a park ride the copter
      // is on the grass (its parked sprite shows it there) — no easing, snap.
      if (a.flyAlt !== 0) a.flyAlt = 0;
      a.flyTarget = 0;
      this.heliAirborne = false;
      this.landingToPark = false;
      return;
    }
    const vx = (this.keys.right.isDown ? 1 : 0) - (this.keys.left.isDown ? 1 : 0) + this.stickX + this.padAx;
    const vy = (this.keys.down.isDown ? 1 : 0) - (this.keys.up.isDown ? 1 : 0) + this.stickY + this.padAy;
    const wantMove = Math.hypot(vx, vy) > 0.08 && !this.chatting && !this.games?.isMovementLocked();
    const climb = !this.chatting && (this.cursors.space.isDown || this.touchClimb || this.padClimb);
    const descend = !this.chatting && (this.keys.descend.isDown || this.touchDescend || this.padDescend);
    let target: number;
    if (this.landingToPark) {
      target = 0;
    } else if (descend) {
      target = 0;
    } else if (climb) {
      target = FLY_MAX_ALT;
      this.heliAirborne = true;
    } else if (wantMove) {
      target = FLY_CRUISE_ALT;
      this.heliAirborne = true;
    } else {
      target = this.heliAirborne ? FLY_HOVER_ALT : 0;
    }
    // A landing needs ground that can hold the skids.
    if (target < FLY_SAFE_ALT && !isWalkable(a.x, a.y, 13)) target = FLY_SAFE_ALT + 10;
    a.flyTarget = target;
    const rate = target > a.flyAlt ? 120 : 150;
    const d = target - a.flyAlt;
    a.flyAlt += Math.sign(d) * Math.min(Math.abs(d), rate * dt);
    if (a.flyAlt <= 0.5 && target === 0) {
      a.flyAlt = 0;
      this.heliAirborne = false;
      if (this.landingToPark) this.parkSelfVehicle();
    }
  }

  /** Eases another rider's altitude toward its target (copter only). */
  private easeFly(actor: Actor, dt: number): void {
    actor.flyAlt ??= 0;
    const bare = Boolean(actor.mounted === false || actor.seated || actor.swimming || actor.riding);
    if (bare || !vehicleFlies(actor.look.vehicle)) {
      actor.flyAlt = 0;
      actor.flyTarget = 0;
      return;
    }
    const target = Math.max(0, Math.min(FLY_MAX_ALT + 30, actor.flyTarget ?? 0));
    const rate = target > actor.flyAlt ? 120 : 150;
    const d = target - actor.flyAlt;
    actor.flyAlt += Math.sign(d) * Math.min(Math.abs(d), rate * dt);
  }

  /** The height a copter rider settles at without an explicit altitude report. */
  private derivedFlyTarget(actor: Actor): number {
    if (!vehicleFlies(actor.look.vehicle) || actor.mounted === false || actor.seated || actor.swimming || actor.riding) return 0;
    if (actor.moving) return FLY_CRUISE_ALT;
    return (actor.flyAlt ?? 0) > 4 ? FLY_HOVER_ALT : 0;
  }

  private updateSelf(dt: number, time: number): void {
    // Self-heal: gameplay keys must never stay disabled outside chat.
    // (A missed re-enable used to leave WASD/Space/Shift dead until reload.)
    if (!this.chatting && this.input.keyboard && !this.input.keyboard.enabled) {
      this.input.keyboard.enabled = true;
      this.input.keyboard.resetKeys();
    }
    this.refreshPrompt();
    this.updateFlight(dt);
    if (this.rideGame) {
      // The visitor is parked (or being walked by a boarding tween) —
      // `rideWalk` keeps the walk animation alive during those tweens.
      this.self.moving = this.rideWalk;
      return;
    }
    if (this.trampGame) {
      this.self.moving = false;
      return;
    }
    this.frameInput = { vx: 0, vy: 0, len: 0, sprint: false };
    if (this.chatting) {
      this.self.moving = false;
      return;
    }
    const left = this.cursors.left.isDown || this.keys.left.isDown;
    const right = this.cursors.right.isDown || this.keys.right.isDown;
    const up = this.cursors.up.isDown || this.keys.up.isDown;
    const down = this.cursors.down.isDown || this.keys.down.isDown;
    let vx = (right ? 1 : 0) - (left ? 1 : 0) + this.stickX;
    let vy = (down ? 1 : 0) - (up ? 1 : 0) + this.stickY;
    // Gamepad (feedback 12): stick + d-pad steer, triggers sprint,
    // bumpers climb/descend the copter, A interact, X hop, Y ride, B back.
    let padSprint = false;
    this.padAx = 0;
    this.padAy = 0;
    this.padClimb = false;
    this.padDescend = false;
    const gp = navigator.getGamepads?.().find(Boolean);
    if (gp) {
      if (!this.padSeen) {
        this.padSeen = true;
        this.hooks.onToast(t('🎮 Gamepad connected — left stick to stroll, A to interact.'));
      }
      const dz = (v: number): number => (Math.abs(v) < 0.18 ? 0 : v);
      this.padAx = dz(gp.axes[0] ?? 0);
      this.padAy = dz(gp.axes[1] ?? 0);
      const btn = (i: number): boolean => gp.buttons[i]?.pressed ?? false;
      if (btn(14)) this.padAx -= 1;
      if (btn(15)) this.padAx += 1;
      if (btn(12)) this.padAy -= 1;
      if (btn(13)) this.padAy += 1;
      vx += this.padAx;
      vy += this.padAy;
      padSprint = btn(7) || btn(6);
      this.padClimb = btn(5);
      this.padDescend = btn(4);
      const edge = (i: number): boolean => {
        const now = btn(i);
        const was = this.padPrev[i];
        this.padPrev[i] = now;
        return now && !was;
      };
      if (edge(0)) {
        if (this.rideGame || this.pitchMatch) this.pressGameAction();
        else if (this.prompt) this.act(this.prompt.kind as ActionKind | 'mount');
      }
      if (edge(2) && !(this.selfMounted && vehicleFlies(this.self.look.vehicle))) this.playerEmote('jump');
      if (edge(3)) this.toggleVehicle();
      if (edge(1) && (this.rideGame || this.pitchMatch)) this.quitGame();
    } else {
      this.padPrev.fill(false);
    }
    const len = Math.hypot(vx, vy);
    this.frameInput = { vx, vy, len, sprint: this.keys.run.isDown || padSprint };

    // The mini-game layer may lock the visitor's legs (milking) or own the
    // movement outright (swimming, the Flag Dash). Either way it wins —
    // unless the copter is airborne, when ground games cannot reach you.
    const flyAltNow = this.self.flyAlt ?? 0;
    const airborne = flyAltNow >= FLY_SAFE_ALT;
    if (this.games?.isMovementLocked()) {
      this.self.moving = false;
      return;
    }
    if (!airborne && this.games?.handleMovement()) return;

    if (len > 0.08 && this.seat) this.toggleSeat({ x: vx, y: vy });
    // Safety net: never try to walk from inside a collider (a seat sits
    // inside the bench's collider by design) — step out to walkable ground
    // first, in the direction the visitor is pushing, then move normally.
    // In the air there is no collider to be inside.
    if (len > 0.08 && !airborne && !isWalkable(this.self.x, this.self.y, 13)) {
      const out = this.nearestWalkable(this.self.x, this.self.y, vx, vy);
      this.self.x = out.x;
      this.self.y = out.y;
      this.self.netTarget = { x: out.x, y: out.y };
    }
    if (len > 0.08) {
      if (len > 1) {
        vx /= len;
        vy /= len;
      }
      const intensity = Math.min(1, len);
      // The chosen ride sets the pace (on foot: stroll 185, hurry 285;
      // every ride cruises faster than feet can hurry). Holding Shift — or
      // pushing the touch stick to its edge — hurries on any vehicle.
      // Standing up from a seat keeps its little hop-off speed.
      const stickFull = Math.hypot(this.stickX, this.stickY) >= 0.99;
      const hurry = this.keys.run.isDown || stickFull;
      const speed =
        (this.seat ? (hurry ? 215 : 175) : vehicleSpeed(this.selfMounted ? this.self.look.vehicle : 'none', hurry)) * intensity;
      // Airborne, the copter flies over the park: no ground colliders,
      // just the park bounds (with a little sky to spare at the north).
      const moved = airborne
        ? {
            x: Math.max(46, Math.min(WORLD.w - 46, this.self.x + vx * speed * dt)),
            y: Math.max(500, Math.min(WORLD.h - 40, this.self.y + vy * speed * dt)),
          }
        : moveWithCollision(this.self.x, this.self.y, vx * speed * dt, vy * speed * dt, 13);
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

    // Space is climb on a ridden copter, a hop everywhere else.
    if (Phaser.Input.Keyboard.JustDown(this.cursors.space) && !(this.selfMounted && vehicleFlies(this.self.look.vehicle)))
      this.playerEmote('jump');
    if (Phaser.Input.Keyboard.JustDown(this.cursors.shift) && this.seat) this.act('sit');
  }

  // ------------------------------------------------------- interactions ---

  private refreshPrompt(): void {
    const next = this.promptFor();
    const same =
      (next === null && this.prompt === null) ||
      (next !== null && this.prompt !== null && next.kind === this.prompt.kind && next.target === this.prompt.target);
    if (same) return;
    this.prompt = next;
    this.hooks.onPrompt(next);
  }

  private promptFor(): ActionPrompt | null {
    const x = this.self.x;
    const y = this.self.y;
    if (this.rideGame) return null;
    if (this.pitchMatch) return null;
    if (this.trampGame) return null;
    // Airborne, benches and snack carts are scenery below — no prompts
    // from up here. (Low hover under ~26px still counts as ground level.)
    if ((this.self.flyAlt ?? 0) > 26) return null;
    if (this.seat) return { kind: 'stand', label: t('Stand up'), target: this.seat.spotId };
    if (this.fishUntil !== 0) return null;
    // Mini-game prompts: priority ones (climbing out of the water) win at
    // once; during a scored session everything else steps aside.
    const mini = this.games?.promptFor(x, y) ?? null;
    if (mini?.priority) return mini.prompt;
    if (this.games?.isGameActive()) return null;

    // Everything nearby competes; the closest thing wins so a bench can't
    // steal the prompt from the fruit tree you're standing under.
    const options: { d: number; prompt: ActionPrompt }[] = [];
    const dock = dockDistance(x, y);
    if (dock < 122) options.push({ d: dock - 30, prompt: { kind: 'fish', label: t('Cast a line'), target: 'dock' } });
    for (const spot of SIT_SPOTS) {
      const d = Math.hypot(spot.sitX - x, spot.sitY - y);
      if (d < 100) {
        options.push({
          d,
          prompt: { kind: 'sit', label: spot.kind === 'bench' ? t('Take a seat') : t('Sit on the blanket'), target: spot.id },
        });
      }
    }
    for (const entry of this.harvest.values()) {
      const reach = harvestReach(entry.spot);
      const d = Math.hypot(reach.x - x, reach.y - y);
      if (d < reach.r) {
        options.push({
          d: d - (entry.spot.shape === 'tree' ? 8 : 0),
          prompt: { kind: 'pick', label: t(HARVEST[entry.kind].prompt), target: entry.spot.id, icon: ITEM_ICONS[entry.kind] },
        });
      }
    }
    for (const spot of FEED_SPOTS) {
      const d = Math.hypot(spot.x - x, spot.y - y);
      if (d < 96) options.push({ d, prompt: { kind: 'feed', label: t('Feed the ducks'), target: spot.id } });
    }
    {
      const d = Math.hypot(BALLOON_SPOT.x - x, BALLOON_SPOT.y - y);
      if (d < 104 && !this.balloon) {
        options.push({ d, prompt: { kind: 'balloon', label: t('Take a balloon'), target: BALLOON_SPOT.id } });
      }
    }
    {
      const d = Math.hypot(TRAMP.x - x, TRAMP.y - y);
      if (d < 135) {
        options.push({ d, prompt: { kind: 'play', label: t('Bounce on the trampoline'), target: 'trampoline', icon: '🤸' } });
      }
    }
    for (const vendor of this.vendors) {
      const d = Math.hypot(vendor.actor.x - x, vendor.actor.y - y);
      if (d < 140)
        options.push({
          d: d - 40,
          prompt: { kind: 'buy', label: t('Buy a snack from {name}', { name: vendor.def.name }), target: vendor.def.id, icon: '🛒' },
        });
    }
    for (const truck of FOOD_TRUCKS) {
      const d = Math.hypot(truck.x - x, truck.y - 16 - y);
      if (d < 180)
        options.push({
          d: d - 70,
          prompt: { kind: 'buy', label: t('Order at the food truck'), target: truck.id, icon: '🚚' },
        });
    }
    for (const prop of PROPS) {
      if (prop.kind !== 'stall') continue;
      const kiosk = kioskByLabel(prop.label);
      if (!kiosk) continue;
      const d = Math.hypot(prop.x - x, prop.y + 52 - y);
      if (d < 128) {
        options.push({
          d: d - 62,
          prompt: {
            kind: 'buy',
            label: t('Order at the {name}', { name: t(kiosk.venue) }),
            target: kiosk.id,
            icon: kiosk.icon,
          },
        });
      }
    }
    for (const ride of Object.values(RIDES)) {
      const d = Math.hypot(ride.x - x, ride.y - y);
      if (d < 130) {
        options.push({ d, prompt: { kind: 'play', label: t('Ride the {name}', { name: t(ride.name) }), target: ride.id, icon: ride.icon } });
      }
    }
    if (!this.selfMounted && this.parkedSpot && this.self.look.vehicle !== 'none') {
      const d = Math.hypot(this.parkedSpot.x - x, this.parkedSpot.y - y);
      if (d < 95) {
        const def = vehicleDef(this.self.look.vehicle);
        options.push({
          d: d - 24,
          prompt: { kind: 'mount', label: t('Hop on the {name}', { name: t(def.label) }), target: 'vehicle', icon: def.icon },
        });
      }
    }
    // Favors: accept a resident's request, or hand over what they asked for.
    if (this.quest && (this.quest.kind === 'food' || this.quest.kind === 'harvest') && this.quest.item) {
      const giver = this.actors.get(this.quest.giverId);
      if (giver && this.myItems.some((i) => i.kind === this.quest?.item)) {
        const d = Math.hypot(giver.x - x, giver.y - y);
        if (d < 140) {
          options.push({
            d: d - 50,
            prompt: {
              kind: 'quest',
              label: t('Give {item} to {name}', { item: ITEM_ICONS[this.quest.item as ItemKind], name: this.quest.giverName }),
              target: this.quest.giverId,
              icon: '🤝',
            },
          });
        }
      }
    } else if (this.questOffer) {
      const giver = this.actors.get(this.questOffer.giverId);
      if (giver) {
        const d = Math.hypot(giver.x - x, giver.y - y);
        if (d < 130) {
          options.push({
            d: d - 40,
            prompt: { kind: 'quest', label: t('💬 {name} has a favor…', { name: this.questOffer.giverName }), target: this.questOffer.giverId, icon: '💬' },
          });
        }
      }
    }
    if (mini) options.push({ d: mini.d, prompt: mini.prompt });
    if (!options.length) return null;
    options.sort((a, b) => a.d - b.d);
    return options[0].prompt;
  }

  act(kind: ActionKind | 'mount'): void {
    if (kind === 'mount') this.toggleVehicle();
    else if (kind === 'sit') this.toggleSeat();
    else if (kind === 'fish') this.startFishing();
    else if (kind === 'pick') this.pickHarvest();
    else if (kind === 'feed') this.feedDucks();
    else if (kind === 'balloon') this.takeBalloon();
    else if (kind === 'buy') this.openSnackMenu(this.prompt?.target ?? '');
    else if (kind === 'quest') this.useQuestPrompt();
    else if (kind === 'swim') {
      if (this.prompt?.kind === 'swim') this.games?.handlePlayTarget(this.prompt.target);
    } else if (kind === 'play') {
      if (this.prompt?.target === 'trampoline') {
        this.startTramp();
        return;
      }
      // Mini-game boards eat the press first; rides fall through.
      if (this.prompt && this.games?.handlePlayTarget(this.prompt.target)) return;
      const ride = this.nearestRide();
      if (ride) this.openRide(ride);
    }
  }

  // ------------------------------------------------------------ snacks ---

  private openSnackMenu(target: string): void {
    const vendor = this.vendors.find((v) => v.def.id === target);
    const truck = FOOD_TRUCKS.find((t) => t.id === target);
    const kiosk = kioskById(target);
    if (!vendor && !truck && !kiosk) return;
    const menu: SnackKind[] = kiosk ? kiosk.menu : vendor ? vendor.def.menu : ['icecream', 'popcorn', 'lemonade'];
    const coins = this.wallet.coins;
    const blurb = kiosk
      ? t(kiosk.blurb)
      : vendor
        ? t('{name} pushes their cart all over the park. What will it be?', { name: vendor.def.name })
        : t('Hot drinks, cold drinks and everything in between — straight off the grill.');
    openModal({
      title: kiosk
        ? t(kiosk.title)
        : vendor
          ? t('Snacks with {name}', { name: vendor.def.name })
          : t('The food truck'),
      eyebrow: kiosk ? t(kiosk.eyebrow) : vendor ? t('WANDERING SNACK CART') : t('FOOD TRUCK'),
      body:
        '<div class="snack-menu-head">' +
        '<span class="snack-menu-badge" aria-hidden="true">' + (kiosk ? kiosk.icon : vendor ? '🛒' : '🚚') + '</span>' +
        '<div class="snack-menu-copy"><p class="snack-menu-blurb">' + blurb + '</p>' +
        '<span class="snack-menu-wallet">⭐ <strong>' + coins + '</strong> ' + t('coins') + '</span></div>' +
        '</div>',
      layout: 'menu',
      actions: [
        ...menu.map((kind) => ({
          label: t(SNACK_INFO[kind].label),
          icon: ITEM_ICONS[kind],
          note: t(SNACK_INFO[kind].note),
          price: SNACK_INFO[kind].price + ' ⭐',
          short: SNACK_INFO[kind].price > coins,
          onClick: () => this.buySnack(target, kind),
        })),
        { label: t('Maybe later'), secondary: true },
      ],
    });
  }

  /** A souvenir scarf from the matchday kiosk, for the visitors too. */
  private buyScarf(): boolean {
    const price = SCARF_STAND.price;
    const next = spendCoins(this.wallet, price);
    if (!next) {
      parkAudio.sfx('oops');
      this.hooks.onToast(t('Not enough coins — win a match or harvest a few more ⭐.'));
      return false;
    }
    this.setWallet(next);
    const item: Item = { id: 'item-' + ++this.itemSeq + '-' + Math.random().toString(36).slice(2, 6), kind: 'scarf', variant: 'classic' };
    this.myItems.push(item);
    this.bumpTally('buy', 1);
    parkAudio.sfx('coin');
    this.hooks.onAct('buy', t('🧣 A team scarf for {price}⭐ — very matchday.', { price }));
    this.net?.sendAction('buy', SCARF_STAND.targetId, item);
    const key = 'harvest-item-scarf-classic';
    if (!this.textures.exists(key)) this.textures.addCanvas(key, snackTexture('scarf'));
    const badge = this.add.image(this.self.x, this.self.y - 96, key).setDepth(91000).setScale(0.55);
    this.tweens.add({ targets: badge, y: this.self.y - 132, alpha: { from: 1, to: 0 }, duration: 1300, onComplete: () => badge.destroy() });
    return true;
  }

  private buySnack(target: string, kind: SnackKind): void {
    const price = SNACK_INFO[kind].price;
    const next = spendCoins(this.wallet, price);
    if (!next) {
      parkAudio.sfx('oops');
      this.hooks.onToast(t('Not enough coins — harvest, fish or visit a booth and earn a few more ⭐.' ));
      return;
    }
    this.setWallet(next);
    const item = makeItem(kind, ++this.itemSeq);
    this.myItems.push(item);
    this.bumpTally('buy', 1);
    parkAudio.sfx('coin');
    this.hooks.onAct('buy', t('Yum! {name} for {price}⭐', { name: t(ITEM_NAMES[kind]), price }));
    this.net?.sendAction('buy', target, item);
    this.self.view.eat(kind);
    this.vendorServe(target, this.self.x, this.self.y);
  }

  /** The keeper of the stall a sale happened at waves the customer off. */
  private vendorServe(target: string, buyerX: number, buyerY: number): void {
    const kiosk = kioskById(target);
    if (!kiosk) return;
    let stall: { x: number; y: number } | null = null;
    let bd = Infinity;
    for (const p of PROPS) {
      if (p.kind !== 'stall' || p.label !== kiosk.label) continue;
      const d = Math.hypot(p.x - buyerX, p.y - buyerY);
      if (d < bd) {
        bd = d;
        stall = p;
      }
    }
    if (!stall || bd > 300) return;
    for (const a of this.actors.values()) {
      if (a.self || !a.npc) continue;
      if (Math.hypot(a.x - stall.x, a.y - (stall.y - 44)) < 46) {
        if (this.nearSelf(a.x, a.y)) {
          a.view.emote('wave');
          if (Math.random() < 0.7) a.view.say(t('Enjoy!'));
        }
        return;
      }
    }
  }

  // -------------------------------------------------------- ride games ---

  private nearestRide(): RideId | null {
    let best: RideId | null = null;
    let bestD = 130;
    for (const id of Object.keys(RIDES) as RideId[]) {
      const ride = RIDES[id];
      const d = Math.hypot(ride.x - this.self.x, ride.y - this.self.y);
      if (d < bestD) {
        bestD = d;
        best = id;
      }
    }
    return best;
  }

  /** Offers the ticket ride and the free ride, then starts the timing game. */
  private openRide(id: RideId): void {
    if (this.rideGame) return;
    const ride = RIDES[id];
    const tickets = this.wallet.tickets;
    const canPay = tickets >= RIDE_COST;
    this.setStick(0, 0);
    this.self.moving = false;
    openModal({
      title: ride.icon + ' ' + t(ride.name),
      body:
        '<p>' + t(ride.blurb) + '</p>' +
        '<p>' + t('Hit Stop the moment the gold ring closes around you. Three rounds, and a good stop counts each time.') + '</p>' +
        '<p><strong>' + t('Ticket ride · {cost} 🎟️', { cost: RIDE_COST }) + '</strong> — ' + t('win a prize and coins with two or more good stops.') + '<br>' +
        '<strong>' + t('Free ride') + '</strong> — ' + t('no ticket, no prize, just the view.') + '</p>' +
        '<p>' + t('You have 🎟️ {tickets}. The ticket booth by the gates trades ⭐ coins for more tickets.', { tickets }) + '</p>',
      actions: [
        {
          label: canPay ? t('🎟️ Ride with {cost} ticket', { cost: RIDE_COST }) : t('🎟️ Need a ticket for the prize ride'),
          primary: true,
          onClick: () => {
            if (canPay) this.beginRide(id, 'paid');
            else this.hooks.onToast(t('No tickets left — the ticket booth by the gates trades coins for them.'));
          },
        },
        { label: t('🆓 Ride for free'), onClick: () => this.beginRide(id, 'free') },
      ],
    });
  }

  private beginRide(ride: RideId, mode: 'paid' | 'free'): void {
    if (this.rideGame) return;
    if (mode === 'paid') {
      const next = spendTicket(this.wallet, RIDE_COST);
      if (!next) {
        this.hooks.onToast(t('No tickets left — the ticket booth by the gates trades coins for them.'));
        return;
      }
      this.setWallet(next);
    }
    closeModal();
    this.setStick(0, 0);
    this.self.moving = false;
    const game: NonNullable<ParkScene['rideGame']> = {
      ride,
      mode,
      round: 1,
      hits: 0,
      ringPhase: 0,
      ringInterval: 1.5,
      locked: false,
      phase: 'boarding',
      gondola: -1,
      result: '',
    };
    this.rideGame = game;
    // Bring the vehicle to a stop at the loading point first — the rounds
    // only start once the visitor is actually sitting in it.
    if (ride === 'ferris') game.gondola = this.ferris.requestAlign();
    else this.coaster.requestStopAtStation('idle');
    this.publishGame();
    this.hooks.onToast(
      ride === 'ferris'
        ? t('The Sky Wheel is rolling a gondola up to the deck for you…')
        : t('The Skyline Run train is rolling into the station for you…'),
    );
  }

  private newRideRound(): void {
    const g = this.rideGame;
    if (!g) return;
    g.phase = 'play';
    g.locked = false;
    g.ringPhase = Math.random();
    g.ringInterval = 1.55 - (g.round - 1) * 0.2;
    this.publishGame();
  }

  /** Called from the Stop button, the Space bar or the E key. */
  stopRideRound(): void {
    const g = this.rideGame;
    if (!g || g.locked || g.phase !== 'play') return;
    g.locked = true;
    const frac = g.ringPhase % 1;
    const offset = Math.min(frac, 1 - frac) * g.ringInterval;
    const perfect = offset <= 0.09;
    const good = offset <= 0.21;
    if (good) g.hits += 1;
    parkAudio.sfx(perfect ? 'win' : good ? 'coin' : 'oops');
    this.hooks.onAct('play', perfect ? t('Perfect stop!') : good ? t('A good stop!') : t('Not quite…'));
    this.time.delayedCall(perfect ? 620 : 760, () => {
      const game = this.rideGame;
      if (!game || game.phase !== 'play') return;
      if (game.round >= RIDE_ROUNDS) {
        this.finishRide();
        return;
      }
      game.round += 1;
      this.newRideRound();
    });
  }

  private finishRide(): void {
    const g = this.rideGame;
    if (!g) return;
    g.locked = true;
    this.grantStamp('ride-' + g.ride);
    const won = g.hits >= 2;
    let result: string;
    if (g.mode === 'paid' && won) {
      const prizeKinds = ['plush', 'trophy', 'medal', 'kite'] as const;
      const kind = prizeKinds[Math.floor(Math.random() * prizeKinds.length)];
      const item: Item = { id: 'item-' + ++this.itemSeq + '-' + Math.random().toString(36).slice(2, 6), kind, variant: 'prize' };
      this.myItems.push(item);
      this.setWallet(recordWin(this.wallet));
      this.earnCoins(10);
      this.bumpTally('play', 1);
      parkAudio.sfx('win');
      this.celebrateWin();
      result = t('You won {item} and 10 coins!', { item: t(ITEM_NAMES[kind]) });
    } else if (g.mode === 'paid') {
      parkAudio.sfx('oops');
      result = t('{hits} of {rounds} good stops — a prize needs 2. Try again!', { hits: g.hits, rounds: RIDE_ROUNDS });
    } else {
      parkAudio.sfx(won ? 'win' : 'pop');
      result = won ? t('A smooth free ride — the view was the prize.') : t('A bumpy free ride — try again!');
    }
    g.result = result;
    if (won) recordLastWin(result);
    this.hooks.onToast(result);
    // The ride is not over until the vehicle brings the visitor back to
    // the loading point and lets them step out again.
    g.phase = 'returning';
    this.requestVehicleReturn(g);
    this.publishGame();
  }

  private publishGame(): void {
    const g = this.rideGame;
    if (!g) return;
    const ride = RIDES[g.ride];
    if (g.phase === 'boarding' || g.phase === 'seating') {
      this.hooks.onGame({
        title: t(ride.name),
        big: t('Boarding…'),
        sub: g.ride === 'ferris' ? t('Rolling a gondola up to the deck for you.') : t('Rolling the train into the station for you.'),
        pct: 0,
        canStop: false,
      });
      return;
    }
    if (g.phase === 'returning') {
      this.hooks.onGame({
        title: t(ride.name),
        big: g.hits >= 2 ? t('🏆 Great ride!') : t('Ride complete'),
        sub: g.result,
        pct: 1,
        canStop: false,
      });
      return;
    }
    if (g.phase === 'leaving') {
      this.hooks.onGame({ title: t(ride.name), big: t('Thanks for riding!'), sub: t('Mind the step as you hop out.'), pct: 1, canStop: false });
      return;
    }
    this.hooks.onGame({
      title: t(ride.name),
      big: t('Round {round} / {rounds}', { round: g.round, rounds: RIDE_ROUNDS }),
      sub: t('Stop as the ring closes · {hits} good so far', { hits: g.hits }),
      pct: (g.round - 1) / RIDE_ROUNDS,
      canStop: !g.locked,
    });
  }

  // ------------------------------------------------- boarding the vehicle --

  private vehicleStoppedAtLoad(g: NonNullable<ParkScene['rideGame']>): boolean {
    return g.ride === 'ferris' ? this.ferris.isStoppedAtDeck() : this.coaster.isStoppedAtStation();
  }

  private resumeVehicle(g: NonNullable<ParkScene['rideGame']>): void {
    if (g.ride === 'ferris') this.ferris.resumeIdle();
    else this.coaster.resumeLoop();
  }

  private requestVehicleReturn(g: NonNullable<ParkScene['rideGame']>): void {
    if (g.ride === 'ferris') this.ferris.requestReturn(g.gondola);
    else this.coaster.requestStopAtStation('cruise');
  }

  /** Where the visitor's feet rest while sitting in the vehicle. */
  private seatPos(g: NonNullable<ParkScene['rideGame']>): { x: number; y: number } {
    if (g.ride === 'ferris') {
      const gp = this.ferris.gondolaPos(g.gondola);
      // Cabin floor: a gondola-frame down from its hanger point.
      return { x: gp.x, y: gp.y + 60 };
    }
    const cp = this.coaster.frontCartPos();
    return { x: cp.x, y: cp.y + 4 };
  }

  /** Pin the visitor into their seat and let the vehicle carry them. */
  private updateRiderPosition(g: NonNullable<ParkScene['rideGame']>): void {
    if (g.ride === 'ferris') {
      const gp = this.ferris.gondolaPos(g.gondola);
      const sway = this.ferris.gondolaSway(g.gondola);
      const off = 60;
      this.self.x = gp.x - Math.sin(sway) * off;
      this.self.y = gp.y + Math.cos(sway) * off;
      // Just above the gondola, just below its front panel.
      this.self.rideDepth = gp.depth + 0.12;
      this.self.rideAngle = sway;
    } else {
      const cp = this.coaster.frontCartPos();
      this.self.x = cp.x;
      this.self.y = cp.y + 4;
      // Behind the cars (365) so the car body covers the rider's legs,
      // above the track (360) so the rider stays readable on the hills.
      this.self.rideDepth = 364;
      this.self.rideAngle = 0;
    }
    this.self.moving = false;
    this.self.netTarget = { x: this.self.x, y: this.self.y };
  }

  /**
   * Walk the visitor's feet along a straight path (used both into the
   * vehicle over the deck/station stairs and back out to the ride gate),
   * keeping the walk animation and facing direction in sync.
   */
  private walkSelfTo(to: { x: number; y: number }, duration: number, onDone: () => void): void {
    this.rideWalk = true;
    this.self.moving = true;
    const faceTravel = (): void => {
      const dx = to.x - this.self.x;
      const dy = to.y - this.self.y;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      this.self.view.setDir(dir);
      this.self.dir = dir;
    };
    faceTravel();
    this.tweens.add({
      targets: this.self,
      x: to.x,
      y: to.y,
      duration,
      ease: 'Quad.inOut',
      onUpdate: faceTravel,
      onComplete: () => {
        this.rideWalk = false;
        this.self.moving = false;
        this.self.netTarget = { x: to.x, y: to.y };
        this.sendMoveNow();
        onDone();
      },
    });
  }

  private startSeating(g: NonNullable<ParkScene['rideGame']>): void {
    g.phase = 'seating';
    this.publishGame();
    this.walkSelfTo(this.seatPos(g), 820, () => {
      if (this.rideGame === g) this.seatRider(g);
    });
  }

  private seatRider(g: NonNullable<ParkScene['rideGame']>): void {
    this.setSeated(this.self, true, 'down');
    this.self.riding = true;
    this.self.rideScale = 1;
    this.self.rideAngle = 0;
    this.self.rideDepth = g.ride === 'ferris' ? this.ferris.gondolaPos(g.gondola).depth + 0.12 : 364;
    this.updateRiderPosition(g);
    if (g.ride === 'ferris') this.ferris.setPlayerGondola(g.gondola);
    // Shrink into the seat, then let the vehicle roll away with us in it.
    this.tweens.add({ targets: this.self, rideScale: 0.55, duration: 300, ease: 'Quad.out' });
    if (g.ride === 'ferris') this.ferris.depart();
    else this.coaster.depart();
    parkAudio.sfx('go');
    // Other visitors see the climb-in (and the seated pose that goes with it).
    this.net?.sendAction('play', RIDES[g.ride].id);
    this.sendMoveNow();
    g.phase = 'play';
    this.newRideRound();
    this.hooks.onToast(
      g.mode === 'paid' ? t('Ticket in hand — stop the marker in the gold band!') : t('Free ride — stop the marker in the gold band!'),
    );
  }

  /** Drop the rider pose and hand the vehicle back to its idle loop. */
  private leaveVehiclePose(g: NonNullable<ParkScene['rideGame']>): void {
    this.resumeVehicle(g);
    this.self.riding = false;
    this.self.rideDepth = undefined;
    this.self.rideAngle = undefined;
    this.setSeated(this.self, false);
    this.net?.sendAction('stand', RIDES[g.ride].id);
  }

  private startLeaving(g: NonNullable<ParkScene['rideGame']>): void {
    g.phase = 'leaving';
    this.publishGame();
    this.tweens.add({
      targets: this.self,
      rideScale: 1,
      duration: 280,
      ease: 'Quad.out',
      onComplete: () => {
        if (this.rideGame !== g) return;
        this.leaveVehiclePose(g);
        const gate = RIDES[g.ride];
        this.walkSelfTo({ x: gate.x, y: gate.y }, 820, () => this.endGame(true));
      },
    });
  }

  /** Per-frame ride choreography: board, carry, bring back, let out. */
  private updateRideVehicle(): void {
    const g = this.rideGame;
    if (!g) return;
    if (g.phase === 'boarding') {
      if (this.vehicleStoppedAtLoad(g)) this.startSeating(g);
    } else if (g.phase === 'play' || g.phase === 'returning') {
      this.updateRiderPosition(g);
      if (g.phase === 'returning' && this.vehicleStoppedAtLoad(g)) this.startLeaving(g);
    }
  }

  private updateRideGame(delta: number): void {
    const g = this.rideGame;
    if (!this.rideRing) this.rideRing = this.add.graphics().setDepth(8900);
    if (!g || g.phase !== 'play') {
      this.rideRing.clear();
      return;
    }
    if (!g.locked) {
      const dt = Math.min(delta, 50) / 1000;
      g.ringPhase = (g.ringPhase + dt / g.ringInterval) % 1;
    }
    // In-world timing ring around the rider: it shrinks onto the target
    // circle — press Stop when the two rings meet. Frozen while locked so
    // the rider can see where their stop landed.
    const frac = g.ringPhase % 1;
    const onBeat = Math.min(frac, 1 - frac) * g.ringInterval <= 0.09;
    const col = onBeat ? 0xffd166 : 0xffffff;
    const cx = this.self.x;
    const cy = this.self.y - 44;
    this.rideRing.clear();
    this.rideRing.lineStyle(4, col, 0.3 + frac * 0.55);
    this.rideRing.strokeCircle(cx, cy, 78 - frac * 48);
    this.rideRing.lineStyle(3, col, 0.9);
    this.rideRing.strokeCircle(cx, cy, 30);
  }

  /** Marks an actor as sitting so the character view folds them onto the bench. */
  private setSeated(actor: Actor, seated: boolean, facing?: Dir): void {
    if (facing) {
      actor.dir = facing;
      actor.view.setDir(facing);
    }
    actor.seated = seated;
    actor.moving = false;
  }

  /**
   * Nearest walkable point to (x, y), searching outward ring by ring and
   * preferring the given direction. Standing up happens inside the bench /
   * picnic collider, so without this escape every step is rejected as
   * unwalkable and the visitor appears stuck after sitting.
   */
  private nearestWalkable(x: number, y: number, prefX = 0, prefY = 1): { x: number; y: number } {
    if (isWalkable(x, y, 13)) return { x, y };
    const base = Math.atan2(prefY, prefX);
    // First try walking straight out in the direction being pushed / faced,
    // even if that exit is a little farther than the nearest one behind -
    // standing up while holding ↑ should leave you heading north, not pop
    // you south of the bench. Fall back to the nearest ring exit.
    for (let d = 4; d <= 140; d += 2) {
      const cx = x + Math.cos(base) * d;
      const cy = y + Math.sin(base) * d;
      if (isWalkable(cx, cy, 13)) return { x: cx, y: cy };
    }
    const offsets = [0, 45, -45, 90, -90, 135, -135, 180];
    for (let d = 6; d <= 130; d += 3) {
      for (const deg of offsets) {
        const a = base + (deg * Math.PI) / 180;
        const cx = x + Math.cos(a) * d;
        const cy = y + Math.sin(a) * d;
        if (isWalkable(cx, cy, 13)) return { x: cx, y: cy };
      }
    }
    return { x, y };
  }

  private toggleSeat(dir?: { x: number; y: number }): void {
    if (this.seat) {
      const wasFishing = this.fishUntil !== 0;
      // Step off the seat onto walkable ground (see nearestWalkable): the
      // sitting spot itself is inside the bench collider. Default to the
      // way the seat faces when the visitor stands up with the action key.
      const facingVec = { down: { x: 0, y: 1 }, up: { x: 0, y: -1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } }[this.seat.facing];
      const pref = dir && (dir.x !== 0 || dir.y !== 0) ? dir : facingVec;
      const out = this.nearestWalkable(this.self.x, this.self.y, pref.x, pref.y);
      this.self.x = out.x;
      this.self.y = out.y;
      this.self.netTarget = { x: out.x, y: out.y };
      const spotId = this.seat.spotId;
      this.seat = null;
      this.clearPicnicFood();
      this.setSeated(this.self, false);
      this.sendMoveNow();
      this.refreshPrompt();
      parkAudio.sfx('hop');
      this.hooks.onAct('sit', t('Standing back up'));
      this.net?.sendAction('stand', spotId);
      if (wasFishing) this.stopFishing();
      return;
    }
    const spot = nearest(SIT_SPOTS, this.self.x, this.self.y, (s) => ({ x: s.sitX, y: s.sitY }), 104);
    if (!spot) return;
    const facing = this.facingFor(spot);
    // Several visitors can share one bench/blanket (feedback 6.5): take the
    // first free slot along it instead of stacking on the centre.
    const offX = this.seatSlotOffset(spot, this.self.id);
    this.seat = { spotId: spot.id, facing, offX };
    this.self.x = spot.sitX + offX;
    this.self.y = spot.sitY;
    this.self.netTarget = { x: spot.sitX + offX, y: spot.sitY };
    this.setSeated(this.self, true, this.seat.facing);
    this.sendMoveNow();
    this.refreshPrompt();
    this.bumpTally('sit', 1);
    parkAudio.sfx('sit');
    this.net?.sendAction('sit', spot.id);
    const snackNote = spot.kind === 'picnic' ? this.spreadPicnicFood(spot) : '';
    this.hooks.onAct('sit', snackNote || (spot.kind === 'picnic' ? t('Picnic blanket') : t('Park bench')));
  }

  /** First free seat slot along a bench/blanket, so companions sit beside each other. */
  private seatSlotOffset(spot: Spot, excludeId: string): number {
    const step = spot.kind === 'picnic' ? 34 : 22;
    const offsets = [0, -step, step, -2 * step, 2 * step];
    const taken = new Set<number>();
    for (const a of this.actors.values()) {
      if (!a.seated || a.id === excludeId) continue;
      if (Math.abs(a.y - spot.sitY) > 30 || Math.abs(a.x - spot.sitX) > 2.6 * step) continue;
      const rel = a.x - spot.sitX;
      let bestOff = 0;
      let bestD = Infinity;
      for (const o of offsets) {
        const d = Math.abs(o - rel);
        if (d < bestD) { bestD = d; bestOff = o; }
      }
      if (bestD < step * 0.6) taken.add(bestOff);
    }
    return offsets.find((o) => !taken.has(o)) ?? 0;
  }

  /** Lay the visitor's carried snacks out on the blanket while they sit (feedback 6.5). */
  private spreadPicnicFood(spot: Spot): string {
    this.clearPicnicFood();
    const foodKinds: ItemKind[] = [...SNACK_KINDS, 'apple', 'orange', 'pear', 'cherry', 'lemon', 'peach', 'persimmon', 'strawberry', 'blueberry'];
    const carried = foodKinds.filter((k) => this.myItems.some((i) => i.kind === k));
    const shown = carried.slice(0, 4);
    const spread = [-48, -16, 16, 48];
    shown.forEach((kind, i) => {
      const icon = this.add
        .text(spot.x + spread[i], spot.y + 14, ITEM_ICONS[kind], { fontSize: '26px' })
        .setOrigin(0.5, 0.5)
        .setDepth(spot.y + 60);
      this.picnicFood.push(icon);
    });
    return shown.length ? t('Picnic blanket — snacks out! 🧺') : '';
  }

  private clearPicnicFood(): void {
    for (const icon of this.picnicFood) icon.destroy();
    this.picnicFood = [];
  }

  private facingFor(spot: Spot): Dir {
    if (spot.kind === 'picnic') {
      const dx = this.self.x - spot.x;
      const dy = this.self.y - spot.y;
      return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    }
    // Benches face the viewer (they are drawn in the down-facing direction).
    return 'down';
  }

  private bumpTally(kind: ActionKind, delta: number): void {
    this.tally[kind] = Math.max(0, this.tally[kind] + delta);
    this.publishState();
  }

  private publishState(): void {
    this.hooks.onState({ tally: { ...this.tally }, items: [...this.myItems], wallet: { ...this.wallet } });
  }

  private setWallet(next: Wallet): void {
    this.wallet = normalizeWallet(next);
    saveWallet(this.wallet);
    this.publishState();
  }

  private earnCoins(coins: number): void {
    if (coins <= 0) return;
    this.setWallet(addCoins(this.wallet, coins));
  }

  buyTickets(packIndex: number): boolean {
    const pack = TICKET_PACKS[packIndex];
    if (!pack) return false;
    const next = buyPack(this.wallet, pack);
    if (!next) return false;
    this.setWallet(next);
    parkAudio.sfx('coin');
    return true;
  }

  claimWelcomeGift(): boolean {
    const next = applyWelcomeGift(this.wallet);
    if (next.tickets === this.wallet.tickets) return false;
    this.setWallet(next);
    parkAudio.sfx('coin');
    return true;
  }

  getWallet(): Wallet {
    return { ...this.wallet };
  }

  /**
   * The mini-game layer's view of the visitor: position, input, wallet and
   * the wire. Every method guards on `this.self` so the layer can be built
   * before the visitor steps in.
   */
  private gameHost(): MiniGameHost {
    const scene = this;
    return {
      scene,
      toast: (text) => scene.hooks.onToast(text),
      setGame: (state) => scene.hooks.onGame(state),
      enterRoom: (id, variant) => scene.enterRoom(id, variant),
      startPitchMatch: (mode) => scene.startPitchMatch(mode),
      quitRoom: () => scene.quitRoom(),
      buyScarf: () => scene.buyScarf(),
      refreshPrompt: () => scene.refreshPrompt(),
    };
  }

  /** Opens one of the games in its own room and pauses the park behind it. */
  private enterRoom(id: GameId, variant?: string): void {
    if (this.roomScene || this.rideGame) return;
    const def = GAME_BOOTHS[id];
    this.returnSpot = { x: def.standX, y: def.standY };
    this.hooks.onPrompt(null);
    this.hooks.onGame(null);
    if (this.self) {
      this.self.moving = false;
      this.self.swimming = false;
    }
    const room = this.scene.get('game-room') as RoomScene;
    this.roomScene = room;
    this.scene.launch('game-room', {
      id,
      variant,
      name: this.visitor.name,
      look: this.visitor.look,
      hud: (state: GameHudState | null) => this.hooks.onGame(state),
      done: (result: RoomResult) => this.endRoom(result, id),
      toast: (text: string) => this.hooks.onToast(text),
    });
    this.scene.pause();
  }

  private quitRoom(): void {
    this.roomScene?.quit();
  }

  /** Award a passport stamp the first time something is done. */
  private grantStamp(id: string, displayName?: string): void {
    const def = stampDef(id);
    const name = displayName ?? (def ? t(def.name) : id);
    if (addStamp(id, displayName)) {
      this.hooks.onToast(t('🎫 Passport stamp: {name}!', { name }));
    }
  }

  /** Snacks, picked crops, fish and the scarf stamp themselves when the
   *  item lands in the visitor's bag (checked with the friend tick). */
  private stampHeldItems(): void {
    for (const item of this.myItems) {
      if (isSnackKind(item.kind)) this.grantStamp('food-' + item.kind);
      else if (item.kind === 'fish') this.grantStamp('fish');
      else if (item.kind === 'scarf') this.grantStamp('scarf');
      else if (item.kind in HARVEST) this.grantStamp('fruit-' + item.kind);
    }
  }

  private endRoom(result: RoomResult, gameId?: string): void {
    this.roomScene = undefined;
    this.scene.resume();
    this.hooks.onGame(null);
    if (this.returnSpot && this.self) {
      this.self.x = this.returnSpot.x;
      this.self.y = this.returnSpot.y;
      this.self.netTarget = { x: this.returnSpot.x, y: this.returnSpot.y };
    }
    this.grantGameResult(result, gameId);
  }

  /** Pays out a finished game: prize item, coins, stamp and personal bests. */
  private grantGameResult(result: RoomResult, gameId?: string): void {
    if (result.prize) {
      const item: Item = { id: 'item-' + ++this.itemSeq + '-' + Math.random().toString(36).slice(2, 6), kind: result.prize, variant: 'prize' };
      this.myItems.push(item);
      // Carryable prizes (feedback 5): winning it unlocks the wearable.
      if (result.prize === 'plush') this.unlockWardrobe('plushcow', t('Plush cow'));
      if (result.prize === 'kite') this.unlockWardrobe('kite', t('Kite'));
      this.setWallet(recordWin(this.wallet));
      this.earnCoins(result.coins);
      parkAudio.sfx('win');
      this.celebrateWin();
    } else if (result.coins > 0) {
      this.earnCoins(result.coins);
    }
    this.bumpTally('play', 1);
    if (gameId && (result.prize || result.coins > 0)) this.grantStamp('game-' + gameId);
    // Personal bests, medals and resident records (feedback 6.3).
    if (gameId) {
      const res = recordResult(gameId, result.score, result.timeMs, result.prize !== undefined);
      if (res.newBest) this.hooks.onToast(t('🏆 New personal best!'));
      if (gameId === 'game-starcatch' && res.streak >= 3) this.unlockWardrobe('starclip', t('Star clip'));
      if (res.medal) {
        if (res.medal === 'gold' && gameId === 'game-flag-dash') this.unlockWardrobe('medalpin', t('Medal pin'));
        this.grantStamp(`medal-${gameId}-${res.medal}`);
        const emoji = res.medal === 'gold' ? '🥇' : res.medal === 'silver' ? '🥈' : '🥉';
        const tierName = res.medal === 'gold' ? 'Gold' : res.medal === 'silver' ? 'Silver' : 'Bronze';
        this.hooks.onToast(t('{emoji} {tier} medal in {game}!', { emoji, tier: t(tierName), game: t(GAME_LABELS[gameId] ?? gameId) }));
      }
      if (res.beatNpc) this.hooks.onToast(t('🏆 You beat {name}’s record!', { name: res.beatNpc }));
    }
    if (result.prize) recordLastWin(result.message);
    this.hooks.onToast(result.message);
    this.refreshPrompt();
  }

  // ------------------------------------------------------ trampoline ---

  /** Step onto the park-lawn trampoline for a 15-second bounce-along:
   *  press Space/E just as you land for higher jumps and a combo. */
  private startTramp(): void {
    if (!this.self || this.trampGame || this.pitchMatch || this.roomScene || this.rideGame) return;
    const self = this.self;
    if (this.seat) this.toggleSeat();
    if (this.selfMounted) this.parkSelfVehicle();
    self.flyAlt = 0;
    self.flyTarget = 0;
    self.swimming = false;
    self.x = TRAMP.x;
    self.y = TRAMP.y;
    self.dir = 'down';
    self.view.setDir('down');
    self.moving = false;
    self.netTarget = { ...TRAMP };
    const ring = this.add
      .ellipse(TRAMP.x, TRAMP.y, 128, 66)
      .setStrokeStyle(4, 0xfff6e6, 0.85)
      .setDepth(TRAMP.y - 1);
    this.trampGame = {
      ring,
      startedAt: this.time.now,
      lastHud: 0,
      phase: 'play',
      finishedAt: 0,
      finishNote: '',
      perfects: 0,
      combo: 0,
      score: 0,
      lastLanding: -1,
      flashUntil: 0,
      flashGood: true,
    };
    this.hooks.onPrompt(null);
    this.hooks.onGame(this.trampHudState());
    this.hooks.onToast(t('Bounce on the trampoline! Tap Space or E right as you land.'));
    parkAudio.sfx('go');
    this.sendMoveNow();
  }

  private updateTramp(time: number): void {
    const g = this.trampGame;
    if (!g || !this.self) return;
    const self = this.self;
    if (g.phase === 'finished') {
      self.view.setBounce(0);
      if (time >= g.finishedAt + 1600) this.finalizeTramp();
      return;
    }
    const elapsed = Math.max(0, time - g.startedAt);
    const remain = Math.max(0, TRAMP_SECONDS - elapsed / 1000);
    const frac = (elapsed % TRAMP_PERIOD) / TRAMP_PERIOD;
    const peak = Math.min(210, 128 + g.combo * 10);
    self.view.setBounce(peak * Math.abs(Math.sin(Math.PI * frac)));
    // Ring shrinks toward the mat each bounce: press when it lands.
    const k = 1.75 - 0.95 * frac;
    const flash = time < g.flashUntil;
    g.ring.setScale(k, k);
    g.ring.setStrokeStyle(4, flash ? (g.flashGood ? 0xffd166 : 0xff8f8a) : 0xfff6e6, flash ? 1 : 0.55 + 0.35 * frac);
    if (time - g.lastHud > 120) {
      g.lastHud = time;
      this.hooks.onGame(this.trampHudState());
    }
    if (remain <= 0) {
      g.phase = 'finished';
      g.finishedAt = time;
      g.finishNote = t('Time! Catching your breath…');
      g.ring.setVisible(false);
      self.view.setBounce(0);
      self.view.hop();
      this.hooks.onGame(this.trampHudState());
    }
  }

  private trampPress(): void {
    const g = this.trampGame;
    if (!g || g.phase !== 'play' || !this.self) return;
    const time = this.time.now;
    const elapsed = Math.max(0, time - g.startedAt);
    const landing = Math.round(elapsed / TRAMP_PERIOD);
    const off = Math.abs(elapsed - landing * TRAMP_PERIOD);
    if (off <= 150) {
      if (landing === g.lastLanding) return;
      g.lastLanding = landing;
      g.combo += 1;
      g.perfects += 1;
      g.score += g.combo;
      g.flashUntil = time + 160;
      g.flashGood = true;
      parkAudio.sfx('coin');
      const float = this.add
        .text(TRAMP.x, TRAMP.y - 150, `+${g.combo}`, {
          fontFamily: '"Baloo 2", Nunito, system-ui, sans-serif',
          fontSize: '24px',
          fontStyle: '800',
          color: '#ffd166',
          stroke: '#3a2a46',
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setDepth(92000);
      this.tweens.add({ targets: float, y: float.y - 46, alpha: 0, duration: 650, ease: 'Quad.Out', onComplete: () => float.destroy() });
      this.hooks.onGame(this.trampHudState());
    } else {
      g.combo = 0;
      g.flashUntil = time + 140;
      g.flashGood = false;
      parkAudio.blip(0.9);
      this.hooks.onGame(this.trampHudState());
    }
  }

  private trampHudState(): GameHudState {
    const g = this.trampGame as TrampGame;
    const elapsed = Math.max(0, this.time.now - g.startedAt);
    const remain = Math.max(0, TRAMP_SECONDS - elapsed / 1000);
    const title = '🤸 ' + t('Trampoline');
    if (g.phase === 'finished') {
      return { title, big: t('{n} perfect', { n: g.perfects }), sub: g.finishNote, pct: 1, canStop: false };
    }
    return {
      title,
      big: t('{score} pts', { score: g.score }),
      sub: t('{time}s · Space or E right on the bounce for perfect jumps', { time: Math.ceil(remain) }),
      pct: 1 - remain / TRAMP_SECONDS,
      canStop: true,
      stopLabel: t('Bounce!'),
    };
  }

  private finalizeTramp(): void {
    const g = this.trampGame;
    if (!g) return;
    const coins = Math.min(30, 2 + g.perfects * 2);
    g.ring.destroy();
    this.trampGame = null;
    this.self?.view.setBounce(0);
    this.hooks.onGame(null);
    this.bumpTally('play', 1);
    this.earnCoins(coins);
    parkAudio.sfx('win');
    if (g.perfects >= 3) this.celebrateWin();
    this.hooks.onToast(t('🤸 {n} perfect bounces — {coins} coins!', { n: g.perfects, coins }));
    this.refreshPrompt();
  }

  /** Escape mid-session: spring off the mat, no prize. */
  private leaveTramp(): void {
    const g = this.trampGame;
    if (!g) return;
    g.ring.destroy();
    this.trampGame = null;
    this.self?.view.setBounce(0);
    this.hooks.onGame(null);
    this.hooks.onToast(t('You hop off the trampoline, springing to a stop.'));
    this.refreshPrompt();
  }

  // ------------------------------------------------- football on the pitch ---

  /** Coach Rafa's challenge, played on the matchday pitch itself: the
   *  visitor plus Poppy (1v1) or Finn against Milo & Juniper (2v2), with
   *  the real park residents borrowed for the match and handed back to
   *  their routines afterwards. */
  private startPitchMatch(mode: PitchMode): void {
    if (!this.self || this.pitchMatch || this.roomScene || this.rideGame) return;
    const self = this.self;
    if (this.seat) this.toggleSeat();
    if (this.selfMounted) this.parkSelfVehicle();
    self.flyAlt = 0;
    self.flyTarget = 0;
    self.swimming = false;
    const start = mode === '1v1' ? { x: PITCH_CX - 190, y: PITCH_CY } : { x: PITCH_CX - 270, y: PITCH_CY + 70 };
    self.x = start.x;
    self.y = start.y;
    self.dir = 'right';
    self.view.setDir('right');
    self.moving = false;
    self.netTarget = { ...start };

    const specs: { name: string; team: PitchTeam; role: PitchAce['role']; home: { x: number; y: number } }[] =
      mode === '1v1'
        ? [{ name: 'Poppy', team: 'them', role: 'field', home: { x: PITCH_CX + 230, y: PITCH_CY } }]
        : [
            { name: 'Finn', team: 'you', role: 'support', home: { x: PITCH_CX - 200, y: PITCH_CY - 120 } },
            { name: 'Milo', team: 'them', role: 'keeper', home: { x: PITCH_RIGHT - 94, y: PITCH_CY } },
            { name: 'Juniper', team: 'them', role: 'field', home: { x: PITCH_CX + 230, y: PITCH_CY - 120 } },
          ];
    const aces: PitchAce[] = specs.map((spec) => {
      const real = [...this.actors.values()].find((a) => !a.self && a.npc && a.name === spec.name && !this.pitchAceIds.has(a.id));
      let actor: Actor;
      let borrowed = false;
      let prev: PitchAcePrev | undefined;
      if (real) {
        borrowed = true;
        actor = real;
        prev = {
          x: real.x,
          y: real.y,
          dir: real.dir,
          mounted: real.mounted,
          seated: real.seated,
          swimming: real.swimming,
          riding: real.riding,
          flyAlt: real.flyAlt,
          flyTarget: real.flyTarget,
          activity: real.activity,
          partnerId: real.partnerId,
          solo: this.soloNpcs.has(real.id),
        };
        // Pause their normal routine while they play: leaving soloNpcs
        // stops the life planner from walking them off mid-match.
        if (prev.solo) this.soloNpcs.delete(real.id);
      } else {
        const member = STAFF.find((s) => s.name === spec.name);
        const look: Look = member ? { ...member.look, vehicle: 'none' } : { ...DEFAULT_LOOK, vehicle: 'none' };
        if (this.actors.has('pitch-ace-' + spec.name)) this.removeActor('pitch-ace-' + spec.name);
        actor = this.addActor({
          id: 'pitch-ace-' + spec.name,
          name: spec.name,
          look,
          npc: true,
          self: false,
          x: spec.home.x,
          y: spec.home.y,
          dir: spec.team === 'you' ? 'right' : 'left',
          mounted: false,
        });
      }
      actor.x = spec.home.x;
      actor.y = spec.home.y;
      actor.dir = spec.team === 'you' ? 'right' : 'left';
      actor.view.setDir(actor.dir);
      actor.moving = false;
      actor.netTarget = undefined;
      actor.mounted = false;
      actor.seated = false;
      actor.swimming = false;
      actor.riding = false;
      actor.flyAlt = 0;
      actor.flyTarget = 0;
      actor.activity = undefined;
      actor.partnerId = undefined;
      this.pitchAceIds.add(actor.id);
      return { ...spec, actor, kickAt: 0, borrowed, prev };
    });

    if (!this.textures.exists('life-football')) this.textures.addCanvas('life-football', lifeFootballTexture());
    const ballImg = this.add.image(PITCH_CX, PITCH_CY, 'life-football').setScale(0.82).setDepth(PITCH_CY + 6);
    if (!this.textures.exists('pitch-goal-glow')) this.textures.addCanvas('pitch-goal-glow', softDot('rgba(255,255,255,0.95)', 64));
    // Glowing goal mouths so both nets are unmistakable: gold on the goal
    // the visitor attacks (right), rose on the one they defend (left).
    const glowL = this.add.image(PITCH_LEFT + 21, PITCH_CY, 'pitch-goal-glow').setDisplaySize(64, 196).setTint(0xff8f8a).setDepth(PITCH_CY - 170).setAlpha(0.3);
    const glowR = this.add.image(PITCH_RIGHT - 21, PITCH_CY, 'pitch-goal-glow').setDisplaySize(64, 196).setTint(0xffd166).setDepth(PITCH_CY - 170).setAlpha(0.42);

    this.pitchMatch = {
      mode,
      aces,
      ballImg,
      glowL,
      glowR,
      ball: { x: PITCH_CX, y: PITCH_CY, vx: 0, vy: 0 },
      spin: 0,
      you: 0,
      them: 0,
      remain: PITCH_MATCH_SECONDS,
      phase: 'ready',
      readyUntil: this.time.now + 2200,
      playStartedAt: 0,
      opened: false,
      lastHud: 0,
      lastKick: 0,
      lastMissToast: 0,
      finishedAt: 0,
      finishNote: '',
      centrePending: false,
      flashSide: '',
      flashUntil: 0,
      start,
    };
    this.hooks.onPrompt(null);
    this.hooks.onGame(this.pitchHudState());
    this.hooks.onToast(
      mode === '1v1'
        ? t('Poppy challenges you to 1v1 on the pitch! First to {n} or best score in {s}s.', { n: PITCH_TARGET_SCORE, s: PITCH_MATCH_SECONDS })
        : t('Milo and Juniper vs you and Finn — 2v2 on the pitch! First to {n} or best score in {s}s.', { n: PITCH_TARGET_SCORE, s: PITCH_MATCH_SECONDS }),
    );
    this.sendMoveNow();
  }

  private updatePitchMatch(dt: number, time: number): void {
    const m = this.pitchMatch;
    if (!m || !this.self) return;
    const self = this.self;
    // Borrowed residents are ours alone for the match: clear any routine
    // or network driver every frame so nothing walks them away.
    for (const ace of m.aces) {
      const a = ace.actor;
      a.netTarget = undefined;
      a.mounted = false;
      a.seated = false;
      a.swimming = false;
      a.riding = false;
      a.flyAlt = 0;
      a.flyTarget = 0;
      a.activity = undefined;
      a.partnerId = undefined;
    }
    // Keep the visitor on the pitch itself; the park bounds are wider.
    const clampedX = Phaser.Math.Clamp(self.x, PITCH_LEFT + 24, PITCH_RIGHT - 24);
    const clampedY = Phaser.Math.Clamp(self.y, PITCH_TOP + 30, PITCH_BOTTOM - 16);
    if (clampedX !== self.x || clampedY !== self.y) {
      self.x = clampedX;
      self.y = clampedY;
      self.netTarget = { x: clampedX, y: clampedY };
    }
    this.updatePitchGlows(time);
    if (m.phase === 'finished') {
      this.updatePitchBallView(dt);
      if (time >= m.finishedAt + 2600) this.finalizePitchMatch();
      return;
    }
    if (m.phase === 'ready' && time >= m.readyUntil) {
      m.phase = 'play';
      if (m.centrePending) {
        m.ball = { x: PITCH_CX, y: PITCH_CY, vx: 0, vy: 0 };
        m.centrePending = false;
      }
      if (!m.opened) {
        m.opened = true;
        m.playStartedAt = time;
        m.remain = PITCH_MATCH_SECONDS;
      }
      parkAudio.sfx('go');
      this.hooks.onToast(t('Kick-off! You attack the right-hand goal — Space or E kicks.'));
      m.lastHud = time;
      this.hooks.onGame(this.pitchHudState());
    }
    if (m.phase === 'play') {
      m.remain = Math.max(0, PITCH_MATCH_SECONDS - (time - m.playStartedAt) / 1000);
      this.updatePitchAces(dt, time);
      this.stepPitchBall(dt, time);
      if (m.phase === 'play' && m.remain <= 0) this.finishPitchMatch(time, t('The final whistle blows.'));
    }
    this.updatePitchBallView(dt);
    if (time - m.lastHud > 140) {
      m.lastHud = time;
      this.hooks.onGame(this.pitchHudState());
    }
  }

  private updatePitchBallView(dt: number): void {
    const m = this.pitchMatch;
    if (!m) return;
    m.ballImg.setPosition(m.ball.x, m.ball.y).setDepth(m.ball.y + 6);
    m.spin += Math.hypot(m.ball.vx, m.ball.vy) * dt * 0.012;
    m.ballImg.setRotation(m.spin);
  }

  private updatePitchGlows(time: number): void {
    const m = this.pitchMatch;
    if (!m) return;
    const pulse = 0.38 + 0.14 * Math.sin(time * 0.005);
    m.glowL.setAlpha(time < m.flashUntil && m.flashSide === 'left' ? 0.95 : pulse * 0.85);
    m.glowR.setAlpha(time < m.flashUntil && m.flashSide === 'right' ? 1 : pulse + 0.18);
  }

  private updatePitchAces(dt: number, time: number): void {
    const m = this.pitchMatch;
    if (!m) return;
    const b = m.ball;
    for (const ace of m.aces) {
      const a = ace.actor;
      let tx = b.x + 8;
      let ty = b.y;
      if (ace.role === 'keeper') {
        tx = PITCH_RIGHT - 94;
        ty = Phaser.Math.Clamp(b.y, PITCH_CY - PITCH_MOUTH + 16, PITCH_CY + PITCH_MOUTH - 16);
      } else if (ace.team === 'you' && ace.role === 'support') {
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        if (b.x < PITCH_CX + 80 || d < 240) {
          tx = b.x - 12;
          ty = b.y - 10;
        } else {
          tx = PITCH_CX - 210;
          ty = Phaser.Math.Clamp(b.y - 130, PITCH_TOP + 70, PITCH_BOTTOM - 70);
        }
      }
      const dx = tx - a.x;
      const dy = ty - a.y;
      const d = Math.hypot(dx, dy);
      const nearBall = Math.hypot(b.x - a.x, b.y - a.y) < 44;
      if (d > 12 && !nearBall) {
        const speed = ace.role === 'keeper' ? 178 : 206;
        const step = Math.min(d, speed * dt);
        a.x = Phaser.Math.Clamp(a.x + (dx / d) * step, PITCH_LEFT + 40, PITCH_RIGHT - 40);
        a.y = Phaser.Math.Clamp(a.y + (dy / d) * step, PITCH_TOP + 44, PITCH_BOTTOM - 30);
        const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
        a.dir = dir;
        a.view.setDir(dir);
        a.moving = true;
      } else {
        a.moving = false;
      }
      if (time >= ace.kickAt && Math.hypot(b.x - a.x, b.y - a.y) < 48) {
        ace.kickAt = time + 950 + Math.random() * 550;
        const goalX = ace.team === 'them' ? PITCH_LEFT + 80 : PITCH_RIGHT - 80;
        const goalY = PITCH_CY + (Math.random() * 150 - 75);
        let kx = goalX - b.x;
        let ky = goalY - b.y;
        const len = Math.hypot(kx, ky) || 1;
        kx /= len;
        ky /= len;
        m.ball.vx = kx * (540 + Math.random() * 130);
        m.ball.vy = ky * (540 + Math.random() * 130);
        a.view.hop();
        parkAudio.sfx('pop');
      }
    }
  }

  private stepPitchBall(dt: number, time: number): void {
    const m = this.pitchMatch;
    if (!m) return;
    const b = m.ball;
    const prevX = b.x;
    const prevY = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const damp = Math.exp(-0.9 * dt);
    b.vx *= damp;
    b.vy *= damp;

    // Goal! Test the crossing of the painted goal line BEFORE any wall
    // clamp can pin the ball to the line, and credit the side that was
    // attacking it: the right-hand net is the visitor's target, the
    // left-hand net belongs to the opponents. The ball is left sitting
    // in the net for the restart pause so the goal reads clearly.
    const mouthY = PITCH_MOUTH - PITCH_BALL_R * 0.4;
    const crossY = (line: number): number => prevY + ((b.y - prevY) * (line - prevX)) / (b.x - prevX || 1);
    if (prevX > PITCH_LEFT && b.x <= PITCH_LEFT && Math.abs(crossY(PITCH_LEFT) - PITCH_CY) < mouthY) {
      b.x = PITCH_LEFT - 12;
      b.y = crossY(PITCH_LEFT);
      this.scorePitchGoal('them', time);
      return;
    }
    if (prevX < PITCH_RIGHT && b.x >= PITCH_RIGHT && Math.abs(crossY(PITCH_RIGHT) - PITCH_CY) < mouthY) {
      b.x = PITCH_RIGHT + 12;
      b.y = crossY(PITCH_RIGHT);
      this.scorePitchGoal('you', time);
      return;
    }

    if (b.x < PITCH_LEFT + PITCH_BALL_R) {
      b.x = PITCH_LEFT + PITCH_BALL_R;
      b.vx = Math.abs(b.vx) * 0.66;
    } else if (b.x > PITCH_RIGHT - PITCH_BALL_R) {
      b.x = PITCH_RIGHT - PITCH_BALL_R;
      b.vx = -Math.abs(b.vx) * 0.66;
    }
    if (b.y < PITCH_TOP + PITCH_BALL_R) {
      b.y = PITCH_TOP + PITCH_BALL_R;
      b.vy = Math.abs(b.vy) * 0.66;
    } else if (b.y > PITCH_BOTTOM - PITCH_BALL_R) {
      b.y = PITCH_BOTTOM - PITCH_BALL_R;
      b.vy = -Math.abs(b.vy) * 0.66;
    }

    const collide = (actor: Actor) => {
      const dx = b.x - actor.x;
      const dy = b.y - actor.y;
      const d = Math.hypot(dx, dy);
      if (d < 34 && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        b.x = actor.x + nx * 34;
        b.y = actor.y + ny * 34;
        b.vx += nx * 120;
        b.vy += ny * 120;
      }
    };
    if (this.self) collide(this.self);
    for (const ace of m.aces) collide(ace.actor);

    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 940) {
      b.vx = (b.vx / speed) * 940;
      b.vy = (b.vy / speed) * 940;
    } else if (speed < 4) {
      b.vx = 0;
      b.vy = 0;
    }
  }

  private scorePitchGoal(team: PitchTeam, time: number): void {
    const m = this.pitchMatch;
    if (!m || m.phase !== 'play' || !this.self) return;
    if (team === 'you') m.you += 1;
    else m.them += 1;
    const opponents = m.mode === '1v1' ? ['Poppy'] : ['Milo', 'Juniper'];
    const scorer = team === 'you' ? 'You' : opponents.length > 1 ? 'Them' : opponents[0];
    const score = m.you + ' – ' + m.them;
    this.hooks.onToast(
      team === 'you'
        ? t('GOAL! {score} — into the right net, lovely finish.', { score })
        : t('{name} scores in the left net. {score}', { name: scorer, score }),
    );
    this.self.view.emote(team === 'you' ? 'jump' : 'laugh');
    for (const ace of m.aces) if (ace.team === team) ace.actor.view.hop();
    m.flashSide = team === 'you' ? 'right' : 'left';
    m.flashUntil = time + 900;
    parkAudio.sfx(team === 'you' ? 'catch' : 'pop');
    if (m.you >= PITCH_TARGET_SCORE || m.them >= PITCH_TARGET_SCORE) {
      this.finishPitchMatch(
        time,
        m.you > m.them
          ? t('First to {n}! What a match.', { n: PITCH_TARGET_SCORE })
          : t('{name} reaches {n} first. Run it back?', { name: opponents.join(' & '), n: PITCH_TARGET_SCORE }),
      );
      return;
    }
    // Back to kick-off spots for the restart; the ball stays in the net
    // until play resumes so everyone can see where it went in.
    m.ball.vx = 0;
    m.ball.vy = 0;
    const p = this.self;
    p.x = m.start.x;
    p.y = m.start.y;
    p.dir = 'right';
    p.view.setDir('right');
    p.moving = false;
    p.netTarget = { ...m.start };
    for (const ace of m.aces) {
      ace.actor.x = ace.home.x;
      ace.actor.y = ace.home.y;
      ace.actor.moving = false;
      const dir: Dir = ace.team === 'you' ? 'right' : 'left';
      ace.actor.dir = dir;
      ace.actor.view.setDir(dir);
    }
    m.phase = 'ready';
    m.readyUntil = time + 1400;
    m.centrePending = true;
    m.playStartedAt = m.readyUntil - (PITCH_MATCH_SECONDS - m.remain) * 1000;
    this.hooks.onGame(this.pitchHudState());
  }

  private finishPitchMatch(time: number, extra: string): void {
    const m = this.pitchMatch;
    if (!m || m.phase === 'finished' || !this.self) return;
    m.phase = 'finished';
    m.finishedAt = time;
    m.finishNote = extra;
    const won = m.you > m.them;
    this.self.view.emote(won ? 'jump' : 'heart');
    for (const ace of m.aces) if ((ace.team === 'you') === won) ace.actor.view.hop();
    this.hooks.onGame(this.pitchHudState());
  }

  private finalizePitchMatch(): void {
    const m = this.pitchMatch;
    if (!m) return;
    const score = m.you + ' – ' + m.them;
    const won = m.you > m.them;
    const coins = won ? 24 + m.you * 3 : 6 + m.you * 2;
    const prize: ItemKind | undefined = won ? (m.mode === '1v1' ? 'medal' : 'trophy') : undefined;
    const result: RoomResult = {
      coins,
      score: m.you,
      prize,
      message: won
        ? t('⚽ {score} — you win! {coins} coins and a keepsake for the shelf.', { score, coins })
        : t('⚽ {score} — a good match. {coins} coins for the effort.', { score, coins }),
    };
    this.cleanupPitchMatch();
    this.grantGameResult(result, 'game-football');
  }

  /** Hands borrowed residents back to their routines (stand-ins leave)
   *  and clears the match ball and goal glows. */
  private cleanupPitchMatch(): void {
    const m = this.pitchMatch;
    if (!m) return;
    m.ballImg.destroy();
    m.glowL.destroy();
    m.glowR.destroy();
    for (const ace of m.aces) {
      const actor = ace.actor;
      if (ace.borrowed && ace.prev && this.actors.get(actor.id) === actor) {
        const prev = ace.prev;
        actor.x = prev.x;
        actor.y = prev.y;
        actor.dir = prev.dir;
        actor.mounted = prev.mounted;
        actor.swimming = prev.swimming;
        actor.riding = prev.riding;
        actor.flyAlt = prev.flyAlt;
        actor.flyTarget = prev.flyTarget;
        actor.activity = prev.activity;
        actor.partnerId = prev.partnerId;
        actor.netTarget = undefined;
        actor.moving = false;
        if (prev.seated) this.setSeated(actor, true, prev.dir);
        else actor.seated = false;
        actor.view.setDir(prev.dir);
        if (prev.solo) this.soloNpcs.add(actor.id);
      } else if (!ace.borrowed) {
        this.removeActor(actor.id);
      }
    }
    this.pitchAceIds.clear();
    this.pitchMatch = null;
    this.hooks.onGame(null);
    this.refreshPrompt();
  }

  /** Escape mid-match: jog off to the touchline, no prize. */
  private forfeitPitchMatch(): void {
    const m = this.pitchMatch;
    if (!m || m.phase === 'finished') return;
    this.cleanupPitchMatch();
    this.hooks.onToast(t('You jog off the pitch to the touchline.'));
  }

  /** Space / E / HUD button: boot the ball toward the right-hand goal. */
  private pitchKick(): void {
    const m = this.pitchMatch;
    if (!m || m.phase !== 'play' || !this.self) return;
    const time = this.time.now;
    if (time - m.lastKick < 280) return;
    const p = this.self;
    const dx = m.ball.x - p.x;
    const dy = m.ball.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 112) {
      if (time - m.lastMissToast > 1400) {
        m.lastMissToast = time;
        this.hooks.onToast(t('Get closer to the ball to kick it.'));
      }
      return;
    }
    m.lastKick = time;
    // Kick the way the visitor is leaning at the ball, with a gentle pull
    // toward the right-hand goal so a decent approach is rewarded.
    let kx = dx / (d || 1);
    let ky = dy / (d || 1);
    let gx = PITCH_RIGHT - 60 - m.ball.x;
    let gy = PITCH_CY - m.ball.y;
    const glen = Math.hypot(gx, gy) || 1;
    gx /= glen;
    gy /= glen;
    kx = kx * 0.68 + gx * 0.32;
    ky = ky * 0.68 + gy * 0.32;
    const len = Math.hypot(kx, ky) || 1;
    m.ball.vx = (kx / len) * 770;
    m.ball.vy = (ky / len) * 770;
    p.view.hop();
    parkAudio.sfx('pop');
    this.cameras.main.shake(60, 0.0012);
  }

  private pitchHudState(): GameHudState {
    const m = this.pitchMatch as PitchMatch;
    const title = '⚽ ' + t('Matchday Pitch') + ' · ' + m.mode;
    const score = m.you + ' – ' + m.them;
    if (m.phase === 'finished') {
      return { title, big: score, sub: m.finishNote || t('Final whistle — back to the touchline…'), pct: 1, canStop: false };
    }
    if (m.phase === 'ready') {
      return {
        title,
        big: score,
        sub: m.you === 0 && m.them === 0 ? t('Coach Rafa’s whistle is about to go…') : t('Kick-off!'),
        pct: 0,
        canStop: false,
      };
    }
    return {
      title,
      big: score,
      sub: t('{time}s · first to {n} · Space or E to kick', { time: Math.ceil(m.remain), n: PITCH_TARGET_SCORE }),
      pct: m.remain / PITCH_MATCH_SECONDS,
      canStop: true,
      stopLabel: t('Kick'),
    };
  }

  /** Little dust puffs kicked up at the visitor's feet (feedback 5). */
  private spawnDust(n: number): void {
    if (this.batterySaver || reduceMotion()) return;
    const l = Math.max(0.25, this.frameInput.len);
    const bx = (-this.frameInput.vx / l) * 16;
    const by = (-this.frameInput.vy / l) * 12;
    for (let i = 0; i < n; i += 1) {
      const img = this.add.image(this.self.x + (Math.random() * 16 - 8), this.self.y + 2, 'ambient-dot')
        .setDepth(Math.round(this.self.y) - 2)
        .setTint(0xdcc9a0)
        .setAlpha(0.5)
        .setScale(0.5 + Math.random() * 0.4);
      this.tweens.add({
        targets: img,
        x: img.x + bx + (Math.random() * 10 - 5),
        y: img.y + by - 4 - Math.random() * 8,
        alpha: 0,
        scale: 1.5 + Math.random() * 0.8,
        duration: 420 + Math.random() * 200,
        ease: 'Quad.out',
        onComplete: () => img.destroy(),
      });
    }
  }

  /** Wardrobe unlock toast (feedback 5), once per item per device. */
  private unlockWardrobe(id: string, name: string): void {
    if (!unlockItem(id)) return;
    parkAudio.blip(1.6);
    this.hooks.onToast(t('🎁 Wardrobe unlock: {name}! Equip it in the dressing room.', { name }));
  }

  /** Win juice: a hop and a burst of confetti over the visitor. */
  private celebrateWin(): void {
    if (!this.self) return;
    this.self.view.hop();
    if (this.batterySaver || reduceMotion()) return;
    if (!this.textures.exists('ambient-dot')) return;
    const colors = [0xff6b81, 0xffd93d, 0x6bcbef, 0x95e06c, 0xc39bff, 0xffa26b];
    const cx = this.self.x;
    const cy = this.self.y - 70;
    for (let i = 0; i < 26; i += 1) {
      const img = this.add
        .image(cx, cy, 'ambient-dot')
        .setTint(colors[i % colors.length])
        .setScale(0.35 + Math.random() * 0.4)
        .setDepth(88000);
      const angle = Math.random() * Math.PI * 2;
      const dist = 40 + Math.random() * 90;
      this.tweens.add({
        targets: img,
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist * 0.7 + 60,
        angle: Math.random() * 360 - 180,
        alpha: 0,
        duration: 700 + Math.random() * 500,
        ease: 'Sine.Out',
        onComplete: () => img.destroy(),
      });
    }
  }

  private roomScene?: RoomScene;
  private returnSpot: { x: number; y: number } | null = null;

  /** The west pond's ducks paddle away from a splashing swimmer. */
  private scatterDucks(x: number, y: number): void {
    for (const duck of this.ducks) {
      const dx = duck.img.x - x;
      const dy = duck.img.y - y;
      const d = Math.hypot(dx, dy);
      if (d < 130 && d > 0.01) {
        duck.cx = Math.max(POND.x - POND.rx + 70, Math.min(POND.x + POND.rx - 70, duck.img.x + (dx / d) * 110));
        duck.cy = Math.max(POND.y - POND.ry + 48, Math.min(POND.y + POND.ry - 48, duck.img.y + (dy / d) * 60));
      }
    }
  }

  /** Space/E/button during a game: stop the ride marker or squeeze the cow. */
  pressGameAction(): void {
    if (this.trampGame) {
      this.trampPress();
      return;
    }
    if (this.pitchMatch) {
      this.pitchKick();
      return;
    }
    if (this.roomScene) {
      this.roomScene.press();
      return;
    }
    if (this.rideGame) this.stopRideRound();
    else this.games?.pressAction();
  }

  private startFishing(): void {
    if (this.fishUntil !== 0) return;
    this.fishUntil = -1;
    this.refreshPrompt();
    this.self.view.setDir('up');
    this.self.dir = 'up';

    // A shadow under the float hints at what is circling below.
    this.fishShadow = this.add.image(CAST_SPOT.x, CAST_SPOT.y, 'pond-shadow').setDepth(CAST_SPOT.y - 2).setScale(0.62);
    this.tweens.add({
      targets: this.fishShadow,
      x: CAST_SPOT.x + 26,
      duration: 2600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    });

    if (!this.bobber) this.bobber = this.add.image(CAST_SPOT.x, CAST_SPOT.y, 'pond-ring').setScale(0.2);
    this.bobber.setVisible(true).setPosition(CAST_SPOT.x, CAST_SPOT.y).setDepth(CAST_SPOT.y + 1).setAlpha(1).setScale(0.24);
    this.tweens.add({
      targets: this.bobber,
      y: CAST_SPOT.y + 5,
      scale: 0.18,
      duration: 780,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    });

    if (!this.fishLine) this.fishLine = this.add.graphics().setDepth(CAST_SPOT.y + 2);
    this.drawFishLine();
    parkAudio.sfx('cast');
    this.hooks.onAct('fish', t('Line in the water'));

    const wait = 2200 + Math.random() * 2600;
    this.fishTimer = this.time.delayedCall(wait, () => this.landFish());
  }

  /** A taut rod line from the visitor's hands to the float. */
  private drawFishLine(): void {
    if (!this.fishLine) return;
    const handX = this.self.x + 10;
    const handY = this.self.y - 46;
    this.fishLine.clear();
    this.fishLine.lineStyle(1.6, 0xfdf7ea, 0.85);
    this.fishLine.beginPath();
    this.fishLine.moveTo(handX, handY);
    this.fishLine.lineTo((handX + CAST_SPOT.x) / 2 + 8, (handY + CAST_SPOT.y) / 2 - 26);
    this.fishLine.lineTo(CAST_SPOT.x, CAST_SPOT.y);
    this.fishLine.strokePath();
  }

  private landFish(): void {
    const item = makeItem('fish', ++this.itemSeq);
    const key = 'fish-' + item.variant;
    const fish = this.add.image(CAST_SPOT.x, CAST_SPOT.y, key).setDepth(CAST_SPOT.y + 3).setScale(0.1);
    const isBoot = item.variant === 'boot';
    this.tweens.add({ targets: fish, scale: 1.5, angle: isBoot ? -20 : 12, duration: 320, ease: 'Back.out' });
    this.tweens.add({
      targets: fish,
      y: fish.y - 26,
      angle: isBoot ? -20 : 12,
      duration: isBoot ? 300 : 260,
      yoyo: true,
      repeat: 3,
      onComplete: () => {
        this.tweens.add({ targets: fish, alpha: 0, y: fish.y + 12, scale: 0.3, duration: 620, onComplete: () => fish.destroy() });
      },
    });
    parkAudio.sfx(isBoot ? 'oops' : 'catch');
    this.earnCoins(isBoot ? COIN_REWARDS.boot : COIN_REWARDS.fish);
    this.myItems.push(item);
    this.bumpTally('fish', 1);
    this.hooks.onAct('fish', isBoot ? t('An old boot…') : t('A fish on the line!'));
    this.net?.sendAction('fish', 'dock');
    this.stopFishing(1400);
  }

  private stopFishing(delay = 0): void {
    this.fishTimer?.remove(false);
    this.fishTimer = undefined;
    const clear = (): void => {
      this.fishUntil = 0;
      if (this.bobber) {
        this.tweens.killTweensOf(this.bobber);
        this.bobber.setVisible(false);
      }
      this.fishLine?.clear();
      this.fishShadow?.destroy();
      this.fishShadow = undefined;
      this.refreshPrompt();
    };
    if (delay > 0) this.time.delayedCall(delay, clear);
    else clear();
  }

  private feedDucks(): void {
    const spot = nearest(FEED_SPOTS, this.self.x, this.self.y, (s) => ({ x: s.x, y: s.y }), 96);
    if (!spot) return;
    if (!this.textures.exists('pond-crumb')) this.textures.addCanvas('pond-crumb', crumbTexture());
    this.self.view.setDir('up');
    this.crumbsAt = this.time.now;

    // Toss a handful of crumbs out over the water.
    for (let i = 0; i < 7; i += 1) {
      const crumb = this.add
        .image(this.self.x, this.self.y - 40, 'pond-crumb')
        .setDepth(spot.wy + 6)
        .setScale(0.7 + Math.random() * 0.5);
      this.tweens.add({
        targets: crumb,
        x: spot.wx + (Math.random() * 70 - 35),
        y: spot.wy + (Math.random() * 40 - 20),
        duration: 420 + i * 40,
        ease: 'Quad.out',
      });
      this.tweens.add({
        targets: crumb,
        alpha: 0,
        scale: 0.3,
        delay: 2600 + i * 200,
        duration: 900,
        onComplete: () => crumb.destroy(),
      });
    }

    // The ducks paddle over, then wander back to the middle later.
    this.ducks.forEach((duck, i) => {
      this.time.delayedCall(i * 120, () => {
        duck.cx = spot.wx - 40;
        duck.cy = spot.wy;
      });
    });
    this.time.delayedCall(6500, () => {
      this.ducks.forEach((duck) => {
        duck.cx = POND.x;
        duck.cy = POND.y;
      });
    });

    const ring = this.add.image(spot.wx, spot.wy, 'pond-ring').setDepth(spot.wy + 4).setScale(0.2);
    this.tweens.add({ targets: ring, scale: 1.1, alpha: 0, duration: 900, onComplete: () => ring.destroy() });
    parkAudio.sfx('splash');
    this.earnCoins(COIN_REWARDS.feed);
    this.hooks.onAct('feed', t('The ducks are on their way'));
    this.bumpTally('feed', 1);
    this.net?.sendAction('feed', spot.id);
  }

  private takeBalloon(): void {
    if (this.balloon) return;
    if (Math.hypot(BALLOON_SPOT.x - this.self.x, BALLOON_SPOT.y - this.self.y) > 104) return;
    const colours = ['#ff8fa3', '#7ec8e3', '#ffd166', '#b6a7f0', '#8fd694'];
    const colour = colours[Math.floor(Math.random() * colours.length)];
    const key = 'balloon-' + colour.replace('#', '');
    if (!this.textures.exists(key)) this.textures.addCanvas(key, balloonTexture(colour));
    this.balloon = this.add.image(this.self.x + 34, this.self.y - 52, key).setOrigin(0.5, 1).setDepth(this.self.y + 3).setScale(0.2);
    this.tweens.add({ targets: this.balloon, scale: 1.3, duration: 340, ease: 'Back.out' });
    parkAudio.sfx('pluck');
    this.bumpTally('balloon', 1);
    this.earnCoins(COIN_REWARDS.balloon);
    this.hooks.onAct('balloon', t('Hold on tight!'));
    this.net?.sendAction('balloon', BALLOON_SPOT.id);
    this.time.delayedCall(45000, () => {
      if (!this.balloon) return;
      const b = this.balloon;
      this.balloon = null;
      this.tweens.add({ targets: b, y: b.y - 260, alpha: 0, duration: 2200, onComplete: () => b.destroy() });
    });
  }

  /** Keeps every balloon bobbing along behind its visitor. */
  private updateBalloon(time: number): void {
    const sway = Math.sin(time / 520) * 6;
    if (this.balloon) {
      this.balloon.setPosition(this.self.x + 34 + sway, this.self.y - 52 + Math.sin(time / 780) * 5);
      this.balloon.setDepth(this.self.y + 3);
    }
    for (const [id, img] of this.remoteBalloons) {
      const actor = this.actors.get(id);
      if (!actor) {
        img.destroy();
        this.remoteBalloons.delete(id);
        continue;
      }
      img.setPosition(actor.x + 34 + sway, actor.y - 52 + Math.sin(time / 700) * 5);
      img.setDepth(actor.y + 3);
    }
  }

  private pickHarvest(): void {
    const found = nearest(
      [...this.harvest.values()],
      this.self.x,
      this.self.y,
      (t) => { const r = harvestReach(t.spot); return { x: r.x, y: r.y }; },
      120,
    );
    if (!found) return;
    // Confirm with each spot's own reach radius (trees reach farther).
    const reach = harvestReach(found.spot);
    if (Math.hypot(reach.x - this.self.x, reach.y - this.self.y) > reach.r) return;
    const { spot, img, kind, variant } = found;
    // Shake the foliage, then bounce it back upright.
    this.tweens.add({ targets: img, angle: { from: -5, to: 5 }, duration: 60, yoyo: true, repeat: 3 });
    const startY = spot.shape === 'tree' ? spot.y - 120 : spot.shape === 'bush' ? spot.y - 48 : spot.y - 34;
    const drop = this.add
      .image(spot.x + (Math.random() * 46 - 23), startY, 'harvest-item-' + kind + '-' + variant)
      .setDepth(spot.y + 2)
      .setScale(spot.shape === 'patch' ? 0.8 : 0.9);
    this.tweens.add({
      targets: drop,
      y: spot.y + 10,
      x: this.self.x + (this.self.x < spot.x ? 26 : -26),
      duration: spot.shape === 'tree' ? 620 : 380,
      ease: 'Quad.in',
      onComplete: () => {
        this.tweens.add({ targets: drop, y: drop.y - 18, duration: 220, ease: 'Quad.out' });
        this.tweens.add({ targets: drop, alpha: 0, scale: 0.4, delay: 380, duration: 420, onComplete: () => drop.destroy() });
      },
    });
    parkAudio.sfx('pluck');
    this.earnCoins(COIN_REWARDS.pick);
    const item: Item = { id: 'item-' + ++this.itemSeq + '-' + Math.random().toString(36).slice(2, 6), kind, variant };
    this.myItems.push(item);
    this.bumpTally('pick', 1);
    this.hooks.onAct('pick', t(HARVEST[kind].lines[variant] ?? HARVEST[kind].prompt));
    this.net?.sendAction('pick', spot.id);
    // Spots run out of crop for a while, then quietly grow it back.
    found.left -= 1;
    if (found.left <= 0) {
      found.left = found.max;
      img.setTexture(found.spent);
      this.time.delayedCall(found.regrowMs, () => {
        if (img.active) {
          img.setTexture(found.full);
          img.setAlpha(0);
          this.tweens.add({ targets: img, alpha: 1, duration: 900 });
        }
      });
    }
  }

  /** Solo mode runs the same shared life planner the park server runs. */
  /** Cached solo cast list — rebuilt only when the cast size changes, so
   *  the per-frame planner step stays allocation-light. */
  private soloCast: Actor[] | null = null;

  private nearSelf(x: number, y: number, dist = 1150): boolean {
    if (!this.self) return true;
    const dx = x - this.self.x;
    const dy = y - this.self.y;
    return dx * dx + dy * dy < dist * dist;
  }

  private stepSoloLife(delta: number, time: number): void {
    if (this.soloNpcs.size === 0) return;
    if (!this.soloCast || this.soloCast.length !== this.soloNpcs.size) {
      this.soloCast = [...this.soloNpcs]
        .map((id) => this.actors.get(id))
        .filter((a): a is Actor => Boolean(a));
    }
    const npcs = this.soloCast;
    this.steerConcertCrowd(time);
    stepLife(
      {
        npcs,
        emit: (npc, fx) => this.emitSoloFx(npc as Actor, fx),
        avoid: (npc) => this.soloAvoid(npc as Actor),
      },
      Math.min(delta, 50),
      time,
    );
    for (const npc of npcs) {
      npc.view.setDir(npc.dir);
      npc.flyTarget = this.derivedFlyTarget(npc);
    }
  }

  private soloAvoid(actor: Actor): { x: number; y: number } {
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
    return { x: pushX, y: pushY };
  }

  /** Gibberish murmur pitched per resident, so each voice sounds distinct. */
  private blipFor(id: string): void {
    let h = 0;
    for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    parkAudio.blip(0.75 + (h % 50) / 55);
  }

  private emitSoloFx(actor: Actor, fx: LifeFx): void {
    if (!this.actors.has(actor.id)) return;
    if (fx.t === 'chat') {
      const shown = fx.partner ? t(fx.text, { name: fx.partner }) : t(fx.text);
      if (this.nearSelf(actor.x, actor.y)) { actor.view.say(shown); this.blipFor(actor.id); }
      this.hooks.onChat(actor.name, shown, false);
    } else if (fx.t === 'emote') {
      if (this.nearSelf(actor.x, actor.y)) actor.view.emote(fx.emote);
    } else {
      this.onRemoteAction(actor.id, fx.action, fx.target, fx.item);
    }
  }

  /** Lawn-activity props: shuttlecock & frisbee rallies, rackets, kites. */
  private updateLifeFx(time: number): void {
    const desired = new Set<string>();
    const hash = (s: string) => {
      let h = 0;
      for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0;
      return h;
    };
    const entry = (key: string) => {
      let e = this.lifeFx.get(key);
      if (!e) {
        e = { rackets: new Map() };
        this.lifeFx.set(key, e);
      }
      return e;
    };
    for (const actor of this.actors.values()) {
      if (actor.self || !actor.activity) continue;
      if (actor.activity === 'kite') {
        const key = 'kite:' + actor.id;
        desired.add(key);
        const e = entry(key);
        if (!e.kite) {
          const cols = ['#ff8fa3', '#7ec8e3', '#ffd166'];
          const k = 'life-kite-' + (hash(actor.id) % 3);
          if (!this.textures.exists(k)) this.textures.addCanvas(k, kiteTexture(cols[hash(actor.id) % 3]));
          e.kite = this.add.image(actor.x, actor.y - 240, k).setDepth(8800).setScale(1.15);
          e.line = this.add.graphics().setDepth(8790);
        }
        const seed = hash(actor.id);
        const kx = actor.x + 70 + Math.sin(time * 0.0007 + seed) * 130;
        const ky = actor.y - 245 + Math.sin(time * 0.0011 + seed * 1.7) * 26;
        e.kite.setPosition(kx, ky);
        e.kite.setRotation(Math.sin(time * 0.0013 + seed) * 0.18);
        e.line?.clear().lineStyle(1.5, 0x34263f, 0.45);
        e.line?.beginPath();
        e.line?.moveTo(actor.x + 14, actor.y - 42);
        e.line?.lineTo(kx, ky + 30);
        e.line?.strokePath();
        continue;
      }
      if (actor.activity === 'football') {
        // The visitor's own match owns the pitch (and its ball) while it runs.
        if (this.pitchMatch) continue;
        // One kickabout at a time on the matchday pitch. The ball is drawn
        // locally from the residents' real (server-driven) positions: the
        // nearest player dribbles it, and a player near a goal shoots. Goals
        // reset the ball to the centre spot, so play keeps flowing.
        const key = 'football';
        if (desired.has(key)) continue;
        // Same painted lines as the match: boundary and goal mouth
        // (|y − CY| < 74) exactly as painted on the grass.
        const CX = PITCH_CX;
        const CY = PITCH_CY;
        const HALF_W = PITCH_RIGHT - PITCH_CX;
        const HALF_H = PITCH_BOTTOM - PITCH_CY;
        const MOUTH = PITCH_MOUTH;
        // Only residents who have actually arrived at the pitch join the
        // kickabout; players still walking over must not drag the ball across
        // the park with them.
        const group = [...this.actors.values()].filter(
          (a) => !a.self && a.activity === 'football' && Math.hypot(a.x - CX, a.y - CY) < 640,
        );
        if (group.length < 2) continue;
        desired.add(key);
        const e = entry(key);
        if (!e.proj) {
          if (!this.textures.exists('life-football')) this.textures.addCanvas('life-football', lifeFootballTexture());
          e.proj = this.add.image(CX, CY, 'life-football').setDepth(CY + 20).setScale(0.68);
        }
        if (!e.ball) {
          const starter = group.slice().sort((a, b) => Math.hypot(a.x - CX, a.y - CY) - Math.hypot(b.x - CX, b.y - CY))[0];
          e.ball = { x: CX, y: CY, vx: 0, vy: 0, owner: starter.id, nextShotAt: time + 2200, lastAt: time, lastGoalAt: 0 };
        }
        const ball = e.ball;
        const dt = Math.min(0.05, Math.max(0, (time - ball.lastAt) / 1000));
        ball.lastAt = time;

        if (ball.owner) {
          const owner = group.find((a) => a.id === ball.owner);
          if (!owner) ball.owner = null;
          else {
            // Dribble at the owner's toes, nudged forward in their facing direction.
            const fwdX = owner.dir === 'left' ? -24 : owner.dir === 'right' ? 24 : 0;
            const fwdY = owner.dir === 'up' ? -16 : owner.dir === 'down' ? 10 : -4;
            const follow = Math.min(1, dt * 10);
            ball.x += (owner.x + fwdX - ball.x) * follow;
            ball.y += (owner.y + fwdY - ball.y) * follow;
            const goalX = owner.x > CX ? CX + HALF_W : CX - HALF_W;
            if (time > ball.nextShotAt && Math.abs(goalX - owner.x) < 235 && Math.abs(CY - owner.y) < 200) {
              // Shoot at the middle of the net.
              ball.owner = null;
              ball.vx = (owner.x > CX ? 1 : -1) * 900;
              ball.vy = (CY - owner.y) * 1.3;
              ball.nextShotAt = time + 1800;
              owner.view.hop();
            }
          }
        }

        if (!ball.owner) {
          const prevX = ball.x;
          const prevY = ball.y;
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          const damp = Math.exp(-1.3 * dt);
          ball.vx *= damp;
          ball.vy *= damp;
          // A goal is the ball crossing the painted goal line inside the
          // mouth — tested on the crossing itself, before the touchline
          // clamp below can bounce it back uncounted.
          const crossY = (line: number): number => prevY + ((ball.y - prevY) * (line - prevX)) / (ball.x - prevX || 1);
          const scored =
            (prevX > CX - HALF_W && ball.x <= CX - HALF_W && Math.abs(crossY(CX - HALF_W) - CY) < MOUTH) ||
            (prevX < CX + HALF_W && ball.x >= CX + HALF_W && Math.abs(crossY(CX + HALF_W) - CY) < MOUTH);
          if (scored) {
            if (time - ball.lastGoalAt > 5000) {
              ball.lastGoalAt = time;
              if (this.nearSelf(CX, CY, 1700)) this.hooks.onToast(t('⚽ Goal! The park regulars are loving this kickabout.'));
            }
            for (const a of group) if (Math.hypot(a.x - CX, a.y - CY) < 700) a.view.emote('jump');
            ball.x = CX;
            ball.y = CY;
            ball.vx = 0;
            ball.vy = 0;
            ball.nextShotAt = time + 2200;
          } else {
            // Keep the ball on the pitch: touchlines and painted goals bounce.
            if (ball.x < CX - HALF_W) {
              ball.x = CX - HALF_W;
              ball.vx = Math.abs(ball.vx) * 0.62;
            } else if (ball.x > CX + HALF_W) {
              ball.x = CX + HALF_W;
              ball.vx = -Math.abs(ball.vx) * 0.62;
            }
            if (ball.y < CY - HALF_H) {
              ball.y = CY - HALF_H;
              ball.vy = Math.abs(ball.vy) * 0.62;
            } else if (ball.y > CY + HALF_H) {
              ball.y = CY + HALF_H;
              ball.vy = -Math.abs(ball.vy) * 0.62;
            }
          }
        }

        if (!ball.owner && Math.hypot(ball.vx, ball.vy) < 90) {
          ball.vx = 0;
          ball.vy = 0;
          // Settled ball: the nearest resident takes it. After a goal the
          // centre spot is claimed from a little further out so play restarts.
          const atCentre = Math.hypot(ball.x - CX, ball.y - CY) < 8;
          let owner: Actor | null = null;
          let bestD = atCentre ? 280 : 46;
          for (const a of group) {
            const d = Math.hypot(a.x - ball.x, a.y - ball.y);
            if (d < bestD) {
              bestD = d;
              owner = a;
            }
          }
          if (owner) ball.owner = owner.id;
        }

        if (ball.owner) {
          ball.vx = 0;
          ball.vy = 0;
        }
        e.proj.setPosition(ball.x, ball.y).setDepth(ball.y + 20);
        continue;
      }
      if (actor.activity !== 'badminton' && actor.activity !== 'frisbee') continue;
      const partner = actor.partnerId ? this.actors.get(actor.partnerId) : undefined;
      if (!partner || partner.activity !== actor.activity || partner.partnerId !== actor.id) continue;
      if (actor.moving || partner.moving) continue;
      if (Math.hypot(partner.x - actor.x, partner.y - actor.y) > 430) continue;
      const pair = [actor, partner].sort((a, b) => (a.id < b.id ? -1 : 1));
      const key = 'pair:' + pair[0].id + '+' + pair[1].id;
      desired.add(key);
      const e = entry(key);
      const badminton = actor.activity === 'badminton';
      const projKey = badminton ? 'life-shuttle' : 'life-frisbee';
      if (!e.proj) {
        if (!this.textures.exists(projKey)) {
          this.textures.addCanvas(projKey, badminton ? shuttlecockTexture() : frisbeeTexture());
        }
        e.proj = this.add.image(actor.x, actor.y - 60, projKey).setDepth(actor.y + 4);
      }
      const [a, b] = pair;
      const dur = badminton ? 1450 : 2300;
      const offset = (hash(key) % 1000) / 1000;
      const cycles = time / dur + offset;
      const cycleIdx = Math.floor(cycles);
      const t01 = cycles - cycleIdx;
      const from = cycleIdx % 2 === 0 ? a : b;
      const to = cycleIdx % 2 === 0 ? b : a;
      if (e.cycle !== cycleIdx) {
        e.cycle = cycleIdx;
        to.view.hop();
      }
      const arc = Math.sin(t01 * Math.PI) * (badminton ? 88 : 30);
      e.proj.setPosition(from.x + (to.x - from.x) * t01, from.y + (to.y - from.y) * t01 - 62 - arc);
      e.proj.setDepth(Math.max(a.y, b.y) + 4);
      if (badminton) {
        if (!this.textures.exists('life-racket')) this.textures.addCanvas('life-racket', racketTexture());
        for (const p of pair) {
          let racket = e.rackets.get(p.id);
          if (!racket) {
            racket = this.add.image(p.x, p.y - 50, 'life-racket').setDepth(p.y + 5).setScale(1.05);
            e.rackets.set(p.id, racket);
          }
          const other = p === a ? b : a;
          const sgn = other.x >= p.x ? 1 : -1;
          const swing = Math.sin(time * 0.004 + hash(p.id)) * 0.4;
          racket.setPosition(p.x + sgn * 30, p.y - 52);
          racket.setDepth(p.y + 5);
          racket.setFlipX(sgn < 0);
          racket.setRotation((sgn > 0 ? -0.35 : 0.35) + swing * sgn);
        }
      }
    }
    for (const [key, e] of [...this.lifeFx]) {
      if (desired.has(key)) continue;
      e.proj?.destroy();
      e.kite?.destroy();
      e.line?.destroy();
      for (const r of e.rackets.values()) r.destroy();
      this.lifeFx.delete(key);
    }
  }

  /** A wrapper arcs from the visitor's hand to (or past) the park bin. */
  private throwTrash(actor: Actor, target: string): void {
    const bins = PROPS.filter((p) => p.kind === 'bin');
    const idx = Number.parseInt(target.replace('bin-', ''), 10);
    const bin = bins[idx];
    if (!bin) return;
    if (!this.textures.exists('life-trash')) this.textures.addCanvas('life-trash', trashBallTexture());
    const miss = Math.random() < 0.32;
    const tx = miss ? bin.x + 38 : bin.x;
    const ty = miss ? bin.y + 10 : bin.y - 34;
    const fromX = actor.x + 16;
    const fromY = actor.y - 44;
    const ball = this.add.image(fromX, fromY, 'life-trash').setDepth(actor.y + 6).setScale(1.1);
    const proxy = { t: 0 };
    this.tweens.add({
      targets: proxy,
      t: 1,
      duration: 430,
      ease: 'Quad.out',
      onUpdate: () => {
        ball.setPosition(fromX + (tx - fromX) * proxy.t, fromY + (ty - fromY) * proxy.t - Math.sin(proxy.t * Math.PI) * 40);
        ball.setRotation(proxy.t * 5);
        ball.setDepth(ball.y);
      },
      onComplete: () => {
        if (miss) {
          this.tweens.add({ targets: ball, y: ball.y - 7, duration: 130, yoyo: true });
          this.time.delayedCall(3400, () => this.tweens.add({ targets: ball, alpha: 0, duration: 500, onComplete: () => ball.destroy() }));
        } else {
          this.tweens.add({ targets: ball, y: ball.y + 12, scale: 0.3, alpha: 0, duration: 200, onComplete: () => ball.destroy() });
        }
      },
    });
  }

  /** Pigeon flocks pecking around the plaza, gates and pond shore.
   *  Walk (or ride) through one and they burst away, land a little
   *  further on, and settle back to pecking (feedback 3.4). */
  private buildPigeons(): void {
    if (!this.textures.exists('pigeon')) {
      const c = document.createElement('canvas');
      c.width = 28;
      c.height = 24;
      const g = c.getContext('2d')!;
      g.fillStyle = '#9aa3ad';
      g.beginPath();
      g.ellipse(13, 14, 9, 6, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#7e8894';
      g.beginPath();
      g.ellipse(4, 12, 5, 3.4, 0.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#6d7784';
      g.beginPath();
      g.arc(20, 9, 4.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#e8a33d';
      g.beginPath();
      g.moveTo(23.5, 9);
      g.lineTo(26.5, 10.4);
      g.lineTo(23.5, 11.4);
      g.closePath();
      g.fill();
      g.fillStyle = '#2c2c34';
      g.beginPath();
      g.arc(21, 8.4, 1, 0, Math.PI * 2);
      g.fill();
      this.textures.addCanvas('pigeon', c);
    }
    const flockHomes: [number, number][] = [
      [1540, 1270],
      [1450, 1880],
      [770, 1400],
      [2380, 1460],
    ];
    for (const [hx, hy] of flockHomes) {
      for (let i = 0; i < 5; i += 1) {
        const x = hx + (Math.random() - 0.5) * 90;
        const y = hy + (Math.random() - 0.5) * 60;
        const img = this.add.image(x, y, 'pigeon').setOrigin(0.5, 0.85);
        this.pigeons.push({
          img, x, y, hx, hy, tx: x, ty: y, sx: x, sy: y,
          t: Math.random() * 2, dur: 1, fly: false, moving: false,
          ph: Math.random() * Math.PI * 2,
        });
      }
    }
  }

  private updatePigeons(dt: number, time: number): void {
    if (this.pigeons.length === 0) return;
    const grounded = (this.self.flyAlt ?? 0) <= 60;
    for (const p of this.pigeons) {
      if (p.fly) {
        p.t -= dt;
        const k = Math.max(0, Math.min(1, 1 - p.t / p.dur));
        const x = p.sx + (p.tx - p.sx) * k;
        const y = p.sy + (p.ty - p.sy) * k - Math.sin(Math.PI * k) * 74;
        p.x = x;
        p.img.setPosition(x, y);
        p.img.setScale(1, 0.82 + 0.25 * Math.abs(Math.sin(time * 0.045 + p.ph)));
        p.img.setDepth(y + 500);
        if (p.t <= 0) {
          p.fly = false;
          p.moving = false;
          p.hx = p.tx;
          p.hy = p.ty;
          p.x = p.tx;
          p.y = p.ty;
          p.t = 1 + Math.random() * 2;
          p.img.setPosition(p.x, p.y);
          p.img.setScale(1, 1);
        }
        continue;
      }
      p.moving = false;
      if (grounded && Math.hypot(this.self.x - p.x, this.self.y - p.y) < 85) {
        // Startled: burst away from the visitor and land further on.
        const ang = Math.atan2(p.y - this.self.y, p.x - this.self.x) + (Math.random() - 0.5) * 0.9;
        const dist = 260 + Math.random() * 220;
        p.sx = p.x;
        p.sy = p.y;
        p.tx = Math.max(140, Math.min(WORLD.w - 140, p.x + Math.cos(ang) * dist));
        p.ty = Math.max(140, Math.min(WORLD.h - 140, p.y + Math.sin(ang) * dist * 0.7));
        p.dur = 0.8 + Math.random() * 0.5;
        p.t = p.dur;
        p.fly = true;
        p.img.setFlipX(p.tx < p.sx);
        continue;
      }
      p.t -= dt;
      if (p.t <= 0) {
        p.t = 1.2 + Math.random() * 2.4;
        p.tx = p.hx + (Math.random() - 0.5) * 92;
        p.ty = p.hy + (Math.random() - 0.5) * 62;
      }
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 4) {
        const step = (26 * dt) / d;
        p.x += dx * step;
        p.y += dy * step;
        p.moving = true;
        if (Math.abs(dx) > 3) p.img.setFlipX(dx < 0);
      }
      const bob = p.moving ? Math.abs(Math.sin(time * 0.02 + p.ph)) * 1.4 : 0;
      p.img.setPosition(p.x, p.y - bob);
      p.img.setDepth(p.y + 2);
    }
  }

  private updateDucks(dt: number): void {
    this.ducks.forEach((duck, i) => {
      duck.angle += dt * (0.1 + i * 0.012);
      // Ducks drift back to the middle of the pond after a snack —
      // unless someone is standing still at the shore (fishing!),
      // in which case they crowd hopefully toward the visitor.
      const shoreCrowd =
        this.self &&
        this.stillTime > 2 &&
        Math.hypot(this.self.x - POND.x, this.self.y - POND.y) < 560;
      const wantX = shoreCrowd ? POND.x + (this.self.x - POND.x) * 0.45 : POND.x;
      const wantY = shoreCrowd ? POND.y + (this.self.y - POND.y) * 0.45 : POND.y;
      duck.cx += (wantX - duck.cx) * Math.min(1, dt * 0.5);
      duck.cy += (wantY - duck.cy) * Math.min(1, dt * 0.5);
      const x = duck.cx + Math.cos(duck.angle) * (120 + i * 18);
      const y = duck.cy + Math.sin(duck.angle) * (52 + i * 6);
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

  private onRemoteAction(id: string, action: ActionKind, target: string, item?: Item): void {
    if (id === this.net?.selfId) return;
    const actor = this.actors.get(id);
    // Distant happenings stay silent — a fish splash across the park is not a sound.
    if (!actor || Math.hypot(actor.x - this.self.x, actor.y - this.self.y) < 1300) {
      parkAudio.sfx(
        action === 'sit' || action === 'stand' ? 'sit'
        : action === 'fish' ? 'catch'
        : action === 'toss' ? 'pop'
        : 'pluck',
      );
    }
    if (action === 'swim') {
      if (actor) {
        actor.swimming = true;
        this.setSeated(actor, false);
      }
      return;
    }
    if (action === 'sit' || action === 'stand') {
      if (action === 'stand') {
        // A stand-up must unseat the remote visitor (previously the early
        // return left them folded onto the bench forever). A stand sent by
        // a rider stepping off also clears their aboard pose.
        if (actor) {
          actor.riding = false;
          actor.swimming = false;
          actor.rideDepth = undefined;
          actor.rideAngle = undefined;
          actor.rideScale = 1;
          this.setSeated(actor, false);
          if (this.remoteParkedTransient.has(id)) this.removeRemoteParked(id);
        }
        return;
      }
      const seatSpot = SIT_SPOTS.find((s) => s.id === target);
      if (actor && seatSpot) {
        // Companions spread along the bench/blanket (feedback 6.5): first
        // free slot wins, matching the slot their own client picked.
        const offX = this.seatSlotOffset(seatSpot, actor.id);
        actor.x = seatSpot.sitX + offX;
        actor.y = seatSpot.sitY;
        actor.netTarget = { x: seatSpot.sitX + offX, y: seatSpot.sitY };
        this.setSeated(actor, true, seatSpot.kind === 'bench' ? 'down' : actor.dir);
        if (actor.look.vehicle !== 'none' && actor.mounted !== false)
          this.spawnRemoteParked(actor, actor.x, seatSpot.sitY, actor.dir, true);
      }
      return;
    }
    if (action === 'play' && actor) {
      // A remote visitor has climbed into a ride vehicle: tuck them into
      // the seat (shrunk, legs covered by the vehicle) while their
      // position broadcasts carry them around the ride.
      actor.riding = true;
      actor.rideScale = actor.rideScale ?? 1;
      actor.rideDepth = target === RIDES.ferris.id ? 1010.65 : 364;
      actor.rideAngle = 0;
      this.setSeated(actor, true, 'down');
      if (actor.look.vehicle !== 'none' && actor.mounted !== false)
        this.spawnRemoteParked(actor, actor.x, actor.y, 'down', true);
      this.tweens.add({ targets: actor, rideScale: 0.55, duration: 280, ease: 'Quad.out' });
      return;
    }
    // Buying a snack is the one action that does not stand a sitter up:
    // residents snack on benches and blankets.
    if (actor?.seated && action !== 'buy') this.setSeated(actor, false);
    if (action === 'balloon') {
      const actor = this.actors.get(id);
      if (actor && !this.remoteBalloons.has(id)) {
        const colours = ['#ff8fa3', '#7ec8e3', '#ffd166', '#b6a7f0', '#8fd694'];
        const colour = colours[Math.floor(Math.random() * colours.length)];
        const key = 'balloon-' + colour.replace('#', '');
        if (!this.textures.exists(key)) this.textures.addCanvas(key, balloonTexture(colour));
        this.remoteBalloons.set(id, this.add.image(actor.x + 34, actor.y - 52, key).setOrigin(0.5, 1).setDepth(actor.y + 3).setScale(1.3));
      }
    }
    if (action === 'feed') {
      const spot = FEED_SPOTS.find((s) => s.id === target);
      if (spot) {
        const ring = this.add.image(spot.wx, spot.wy, 'pond-ring').setDepth(spot.wy + 4).setScale(0.2);
        this.tweens.add({ targets: ring, scale: 1.1, alpha: 0, duration: 900, onComplete: () => ring.destroy() });
        this.ducks.forEach((duck, i) => {
          this.time.delayedCall(i * 120, () => {
            duck.cx = spot.wx - 40;
            duck.cy = spot.wy;
          });
        });
        this.time.delayedCall(6500, () => {
          this.ducks.forEach((duck) => {
            duck.cx = POND.x;
            duck.cy = POND.y;
          });
        });
      }
    }
    if (action === 'pick') {
      const found = this.harvest.get(target);
      if (found) this.tweens.add({ targets: found.img, angle: { from: -5, to: 5 }, duration: 60, yoyo: true, repeat: 3 });
    }
    if (action === 'fish') {
      if (!this.textures.exists('pond-ring')) this.textures.addCanvas('pond-ring', splashRingTexture());
      const ring = this.add.image(CAST_SPOT.x, CAST_SPOT.y, 'pond-ring').setDepth(CAST_SPOT.y + 4).setScale(0.3);
      this.tweens.add({ targets: ring, scale: 1.1, alpha: 0, duration: 700, onComplete: () => ring.destroy() });
    }
    if (action === 'toss' && actor) {
      this.throwTrash(actor, target);
    }
    if (item) {
      if (actor && isSnackKind(item.kind)) {
        actor.view.eat(item.kind);
        this.vendorServe(target, actor.x, actor.y);
      } else {
        const key = item.kind === 'fish' ? 'fish-' + item.variant : 'harvest-item-' + item.kind + '-' + item.variant;
        if (item.kind !== 'fish' && !this.textures.exists(key)) {
          if ((item.kind as string) in HARVEST) {
            this.textures.addCanvas(key, harvestItemTexture(item.kind as HarvestKind, item.variant));
          } else if (item.kind === 'scarf') {
            this.textures.addCanvas(key, snackTexture(item.kind));
          }
        }
        const x = actor?.x ?? DOCK.x;
        const y = actor?.y ?? DOCK.y;
        if (this.textures.exists(key)) {
          const badge = this.add.image(x, y - 96, key).setDepth(91000).setScale(0.5);
          this.tweens.add({ targets: badge, y: y - 132, alpha: 0, duration: 1200, onComplete: () => badge.destroy() });
        }
      }
    }
    void target;
  }

  private sendMoveNow(): void {
    this.lastSend = 0;
    this.lastX = Number.NaN;
    this.lastY = Number.NaN;
    this.lastDir = this.self.dir;
    this.lastMoving = false;
    this.lastMounted = undefined;
    this.lastAlt = -999;
  }

  private sendMove(time: number): void {
    if (!this.net) return;
    if (time - this.lastSend < 90) return;
    const mounted = this.self.mounted !== false;
    const moved = Math.abs(this.self.x - this.lastX) > 1.2 || Math.abs(this.self.y - this.lastY) > 1.2;
    // Altitude changes report too, so a climb/landing while hovering
    // still reaches the other visitors (bucketed to ~5px to stay quiet).
    const alt = Math.round(this.self.flyAlt ?? 0);
    const altChanged = Math.abs(alt - this.lastAlt) > 5;
    if (!moved && !altChanged && this.self.moving === this.lastMoving && this.self.dir === this.lastDir && mounted === this.lastMounted) return;
    this.lastSend = time;
    this.lastX = this.self.x;
    this.lastY = this.self.y;
    this.lastDir = this.self.dir;
    this.lastMoving = this.self.moving;
    this.lastMounted = mounted;
    this.lastAlt = alt;
    this.net.sendMove(this.self.x, this.self.y, this.self.dir, this.self.moving, mounted, alt);
  }

  // --------------------------------------------------- mount / dismount --

  vehicleState(): ParkVehicleState {
    // The scene may not have spawned the visitor yet when this is asked.
    if (!this.self) return { vehicle: this.visitor.look.vehicle, mounted: true };
    return { vehicle: this.self.look.vehicle, mounted: this.selfMounted };
  }

  /**
   * Park the ride beside you and carry on on foot, or hop back on when you
   * are standing next to where you left it. The ride never teleports: it
   * stays visible, parked, exactly where you got off.
   */
  /** Touches the ride down parked beside the visitor (grounded dismount). */
  private parkSelfVehicle(): void {
    const def = vehicleDef(this.self.look.vehicle);
    this.landingToPark = false;
    this.heliAirborne = false;
    this.selfMounted = false;
    this.self.mounted = false;
    this.self.flyAlt = 0;
    this.self.flyTarget = 0;
    this.parkedSpot = { x: this.self.x, y: this.self.y, dir: this.self.dir };
    this.transientSpot = null;
    this.prevBare = false;
    this.showParked(this.parkedSpot);
    parkAudio.sfx('pop');
    this.hooks.onToast(t('Parked your {name} here — press V next to it to hop back on.', { name: t(def.label) }));
    this.sendMoveNow();
    this.hooks.onVehicle?.(this.vehicleState());
  }

  toggleVehicle(): ParkVehicleState {
    const def = vehicleDef(this.self.look.vehicle);
    if (def.id === 'none') return this.vehicleState();
    if (this.trampGame) return this.vehicleState();
    if (this.pitchMatch) {
      this.hooks.onToast(t('Boots on for the match — hop off your {name} after full time.', { name: t(def.label) }));
      return this.vehicleState();
    }
    if (this.rideGame || this.seat || this.self.swimming || this.games?.isMovementLocked()) {
      this.hooks.onToast(t('Hop off first, then you can park your {name}.', { name: t(def.label) }));
      return this.vehicleState();
    }
    if (this.selfMounted) {
      // Mid-air in the copter: come in to land first (still steerable, so
      // you can pick clear ground), then the parked sprite appears.
      if ((this.self.flyAlt ?? 0) > 2) {
        this.landingToPark = true;
        this.hooks.onToast(t('Coming in to land…'));
        return this.vehicleState();
      }
      this.parkSelfVehicle();
      return this.vehicleState();
    } else {
      const d = this.parkedSpot ? Math.hypot(this.parkedSpot.x - this.self.x, this.parkedSpot.y - this.self.y) : Infinity;
      if (!this.parkedSpot || d > 95) {
        const zone = this.parkedSpot ? zoneAt(this.parkedSpot.x, this.parkedSpot.y) : null;
        this.hooks.onToast(
          zone
            ? t('Your {name} is parked over in the {zone} — wander back to it.', { name: t(def.label), zone: t(ZONE_NAMES[zone]) })
            : t('Your {name} is parked somewhere nearby.', { name: t(def.label) }),
        );
        return this.vehicleState();
      }
      this.selfMounted = true;
      this.self.mounted = true;
      this.hideParked();
      this.parkedSpot = null;
      parkAudio.sfx('go');
      if (vehicleFlies(def.id)) {
        // Spool straight up to a hover — flying is the whole point.
        this.heliAirborne = true;
        this.hooks.onToast(t('Rotor spinning — up you go! Hold Space to climb, C to land, Shift to hurry.'));
      } else {
        this.hooks.onToast(t('On your {name}! Hold Shift to hurry.', { name: t(def.label) }));
      }
    }
    this.sendMoveNow();
    this.hooks.onVehicle?.(this.vehicleState());
    return this.vehicleState();
  }

  private parkedOffset(dir: Dir): { x: number; y: number } {
    if (dir === 'up') return { x: -22, y: -6 };
    if (dir === 'left') return { x: -24, y: 4 };
    if (dir === 'right') return { x: 24, y: 4 };
    return { x: 22, y: 10 };
  }

  private parkedTextureKey(vehicle: string, dir: Dir): string {
    const key = 'parked-' + vehicle + '-' + dir;
    if (!this.textures.exists(key)) {
      const { canvas, ctx } = canvasOf(SPRITE_W * 2, SPRITE_H * 2);
      ctx.scale(2, 2);
      paintParkedVehicle(ctx, vehicle, dir);
      this.textures.addCanvas(key, canvas);
    }
    return key;
  }

  private showParked(spot: { x: number; y: number; dir: Dir }): void {
    this.hideParked();
    const vehicle = this.self.look.vehicle;
    if (vehicle === 'none') return;
    const off = this.parkedOffset(spot.dir);
    this.parkedVehicleImg = this.add
      .image(spot.x + off.x, spot.y + off.y, this.parkedTextureKey(vehicle, spot.dir))
      .setOrigin(0.5, 60.5 / SPRITE_H)
      .setDepth(spot.y + off.y + 2);
  }

  private hideParked(): void {
    this.parkedVehicleImg?.destroy();
    this.parkedVehicleImg = null;
  }

  /**
   * While dismounted, the ride stands where you left it. While mounted but
   * bare (seated, swimming, aboard a park ride) it waits at the spot where
   * that began — the bench, the water's edge, the ride gate.
   */
  private syncSelfParked(): void {
    if (this.self.look.vehicle === 'none') return;
    if (!this.selfMounted) {
      if (!this.parkedVehicleImg && this.parkedSpot) this.showParked(this.parkedSpot);
      return;
    }
    const bareNow = Boolean(this.self.seated || this.self.swimming || this.self.riding);
    if (bareNow && !this.prevBare) {
      this.transientSpot = { x: this.self.x, y: this.self.y, dir: this.self.dir };
      this.showParked(this.transientSpot);
    } else if (!bareNow && this.prevBare) {
      this.hideParked();
      this.transientSpot = null;
    }
    this.prevBare = bareNow;
  }

  private spawnRemoteParked(actor: Actor, x: number, y: number, dir: Dir, transient = false): void {
    this.removeRemoteParked(actor.id);
    const off = this.parkedOffset(dir);
    const img = this.add
      .image(x + off.x, y + off.y, this.parkedTextureKey(actor.look.vehicle, dir))
      .setOrigin(0.5, 60.5 / SPRITE_H)
      .setDepth(y + off.y + 2);
    this.remoteParked.set(actor.id, img);
    if (transient) this.remoteParkedTransient.add(actor.id);
    else this.remoteParkedTransient.delete(actor.id);
  }

  private removeRemoteParked(id: string): void {
    this.remoteParked.get(id)?.destroy();
    this.remoteParked.delete(id);
    this.remoteParkedTransient.delete(id);
  }

  playerSay(text: string): void {
    const clean = sanitizeChat(text);
    if (!clean) return;
    this.self.view.say(clean);
    parkAudio.sfx('chat');
    this.hooks.onChat(this.self.name, clean, true);
    this.net?.sendChat(clean);
    // Chatting beside a resident quietly builds the friendship.
    const near = this.nearestNpc(130);
    if (near && chatExchange(near.id, Date.now()).leveledUp) this.friendLevelToast(near);
  }

  /** Nearest other actor (resident or visitor) to a point, for two-person emotes. */
  private nearestActorTo(x: number, y: number, excludeId: string, maxDist: number): Actor | null {
    let best: Actor | null = null;
    let bestD = maxDist;
    for (const actor of this.actors.values()) {
      if (actor.id === excludeId) continue;
      const d = Math.hypot(actor.x - x, actor.y - y);
      if (d < bestD) {
        bestD = d;
        best = actor;
      }
    }
    return best;
  }

  private nearestNpc(maxDist: number): Actor | null {
    if (!this.self) return null;
    let best: Actor | null = null;
    let bestD = maxDist;
    for (const actor of this.actors.values()) {
      if (!actor.npc || actor.self) continue;
      const d = Math.hypot(actor.x - this.self.x, actor.y - this.self.y);
      if (d < bestD) {
        bestD = d;
        best = actor;
      }
    }
    return best;
  }

  playerEmote(kind: EmoteKind): void {
    this.self.view.emote(kind);
    // Space on a board or bike is a trick, not just a hop (feedback 5).
    if (kind === 'jump' && this.selfMounted && !this.self.riding && !this.self.seated && !this.self.swimming && (this.self.flyAlt ?? 0) < 3) {
      const v = this.self.look.vehicle;
      if (v === 'skateboard' || v === 'scooter' || v === 'unicycle' || v === 'hoverboard') this.self.view.trick('spin');
      else if (v === 'bicycle' || v === 'longbike') this.self.view.trick('wheelie');
    }
    parkAudio.sfx(kind === 'jump' ? 'hop' : 'emote');
    this.net?.sendEmote(kind);
    // Residents copy your emote — a little friendliness goes a long way.
    // Dance invites the whole nearby group to join in.
    const now = Date.now();
    if (kind === 'dance') {
      // Shared dance (feedback 8): nearby companions — residents and
      // fellow visitors alike — start dancing on the same beat.
      let joined = 0;
      for (const actor of this.actors.values()) {
        if (joined >= 4 || actor.self) continue;
        if (Math.hypot(actor.x - this.self.x, actor.y - this.self.y) > 170) continue;
        if (actor.npc) {
          const r = emoteExchange(actor.id, now);
          if (!r.ok) continue;
          if (r.leveledUp) this.friendLevelToast(actor);
        }
        actor.view.emote('dance');
        joined += 1;
      }
    } else if (kind === 'highfive' || kind === 'hug') {
      // Two-person emotes (feedback 5): your nearest companion within arm's
      // reach joins in — on every screen, via the remote mirror below.
      const partner = this.nearestActorTo(this.self.x, this.self.y, this.self.id, kind === 'hug' ? 105 : 140);
      if (partner) {
        partner.view.emote(kind);
        if (partner.npc) {
          const r = emoteExchange(partner.id, now);
          if (r.ok && r.leveledUp) this.friendLevelToast(partner);
        }
      }
    } else {
      const near = this.nearestNpc(120);
      if (near) {
        const r = emoteExchange(near.id, now);
        if (r.ok) {
          near.view.emote(kind);
          if (r.leveledUp) this.friendLevelToast(near);
        }
      }
    }
  }

  setStick(x: number, y: number): void {
    this.stickX = Math.max(-1, Math.min(1, x));
    this.stickY = Math.max(-1, Math.min(1, y));
    this.roomScene?.setStick(this.stickX, this.stickY);
  }

  /** Touch altitude buttons (also cleared when chat opens). */
  setFlyClimb(held: boolean): void {
    this.touchClimb = held;
  }

  setFlyDescend(held: boolean): void {
    this.touchDescend = held;
  }

  setChatting(open: boolean): void {
    this.chatting = open;
    if (open) {
      this.setStick(0, 0);
      this.touchClimb = false;
      this.touchDescend = false;
    }
    const kb = this.input.keyboard;
    if (kb) {
      kb.enabled = !open;
      // Phaser keeps queueing DOM key events while the plugin is disabled,
      // then replays the whole backlog on re-enable: every letter typed
      // into the chat (WASD, Space, …) would fire as game input after
      // sending. Drop the backlog on both transitions, and reset held
      // keys on close so no key can be left stuck down or dead.
      if (kb.manager) (kb.manager as unknown as { queue: unknown[] }).queue.length = 0;
      if (!open) kb.resetKeys();
    }
    if (open) this.self.moving = false;
  }

  /** Leaves any running park game and hands control back. */
  quitGame(): void {
    if (this.trampGame) {
      this.leaveTramp();
      return;
    }
    if (this.pitchMatch) {
      this.forfeitPitchMatch();
      return;
    }
    if (this.games?.quitGame()) return;
    const g = this.rideGame;
    if (!g) return;
    if (g.phase === 'leaving') return; // already hopping out — let it land
    if (g.phase === 'boarding') {
      // Not aboard yet: the vehicle can go back to minding its own loop.
      this.resumeVehicle(g);
      this.endGame(false);
      return;
    }
    if (g.phase === 'seating') {
      // Caught mid-step into the vehicle: hop back out to the gate.
      this.tweens.killTweensOf(this.self);
      this.leaveVehiclePose(g);
      g.phase = 'leaving';
      this.publishGame();
      const gate = RIDES[g.ride];
      this.walkSelfTo({ x: gate.x, y: gate.y }, 700, () => this.endGame(false));
      return;
    }
    // Seated (playing or already heading back): forfeit and ride back to
    // the station like a finished ride — never strand the visitor in
    // the gondola or the front car.
    if (g.phase === 'play') {
      g.phase = 'returning';
      g.locked = true;
      g.result = t('Ride ended — heading back to the station.');
      this.requestVehicleReturn(g);
      this.publishGame();
    }
  }

  private endGame(_finished: boolean): void {
    if (!this.rideGame) return;
    const g = this.rideGame;
    this.rideGame = null;
    // No rider pose or vehicle mode outlives the game.
    this.tweens.killTweensOf(this.self);
    this.rideWalk = false;
    this.self.riding = false;
    this.self.rideScale = undefined;
    this.self.rideDepth = undefined;
    this.self.rideAngle = undefined;
    this.setSeated(this.self, false);
    if (g.ride === 'ferris') this.ferris.clearPlayerGondola();
    this.resumeVehicle(g);
    this.hooks.onGame(null);
    this.self.moving = false;
    this.refreshPrompt();
  }

  /** Battery saver: 30 fps cap, no lamp glows / fireworks / confetti. */
  setBatterySaver(on: boolean): void {
    this.batterySaver = on;
    try {
      window.localStorage.setItem('togetherland-battery', on ? '1' : '0');
    } catch {
      // Private-mode storage failures just mean "don't remember".
    }
    this.game.loop.targetFps = on ? 30 : 60;
    if (on) {
      for (const d of this.weatherDrops) d.destroy();
      this.weatherDrops = [];
    } else {
      this.buildWeatherDrops();
    }
  }

  /** Hides static decor images outside the camera (+margin) so Phaser
   *  skips drawing most of the ~875 scene objects each frame. Only
   *  objects this pass hid are ever shown again, so game systems that
   *  toggle visibility themselves are never fought. */
  private cullOffscreen(): void {
    const view = this.cameras.main.worldView;
    const margin = 500;
    for (const obj of this.children.list) {
      if (!(obj instanceof Phaser.GameObjects.Image)) continue;
      if (obj.depth >= 80000) continue;
      const b = obj.getBounds();
      const inside =
        b.right > view.x - margin &&
        b.left < view.x + view.width + margin &&
        b.bottom > view.y - margin &&
        b.top < view.y + view.height + margin;
      if (!inside && obj.visible) {
        obj.setVisible(false);
        obj.setData('culled', true);
      } else if (inside && obj.getData('culled') === true) {
        obj.setVisible(true);
        obj.setData('culled', false);
      }
    }
  }

  /** Destination beacon from the park map: a bouncing pin + pulse ring. */
  setGuide(guide: { x: number; y: number; name: string } | null): void {
    this.guideTarget = guide;
    this.guidePin?.destroy();
    this.guideRing?.destroy();
    this.guidePin = null;
    this.guideRing = null;
    if (!guide) return;
    if (!this.textures.exists('guide-ring')) {
      const c = document.createElement('canvas');
      c.width = 96;
      c.height = 96;
      const g = c.getContext('2d')!;
      g.strokeStyle = 'rgba(124, 92, 255, 0.95)';
      g.lineWidth = 7;
      g.beginPath();
      g.arc(48, 48, 40, 0, Math.PI * 2);
      g.stroke();
      this.textures.addCanvas('guide-ring', c);
    }
    this.guideRing = this.add.image(guide.x, guide.y, 'guide-ring').setDepth(88000).setScale(1.6);
    this.guidePin = this.add
      .text(guide.x, guide.y - 140, '🎯', { fontSize: '40px' })
      .setOrigin(0.5, 1)
      .setDepth(88001);
  }

  /** What the resident is actually asking for, in one bubble line. */
  private questRequestLine(q: FavorQuest): string {
    if (q.kind === 'food' && q.item) return t('Psst — could you grab me {item}? I’ll pay you back! 🥤', { item: t(ITEM_NAMES[q.item as ItemKind]) });
    if (q.kind === 'harvest' && q.item) return t('Bring me {item} from the trees? Fresh-picked is best! 🍎', { item: t(ITEM_NAMES[q.item as ItemKind]) });
    if (q.kind === 'visit' && q.placeName) return t('Meet me by {place}? Follow the beacon! 📍', { place: t(q.placeName) });
    return t('My cat wandered off… please find her for me! 🐱');
  }

  private makeQuestOffer(time: number): void {
    const near = [...this.actors.values()]
      .filter((a) => !a.self && a.npc && !this.vendorByActor.has(a.id) && a.id !== 'pitch-host')
      .map((a) => ({ a, d: Math.hypot(a.x - this.self.x, a.y - this.self.y) }))
      .filter((e) => e.d < 1100)
      .sort((p, q) => p.d - q.d)
      .slice(0, 5);
    if (!near.length) {
      this.questTimer = 130; // retry soon
      return;
    }
    const giver = near[Math.floor(Math.random() * near.length)].a;
    const roll = Math.random();
    const base = { giverId: giver.id, giverName: giver.name, expiresAt: time + 120_000 };
    const quest: FavorQuest =
      roll < 0.3
        ? { ...base, kind: 'food', item: (['lemonade', 'popcorn', 'icecream'] as const)[Math.floor(Math.random() * 3)] }
        : roll < 0.6
          ? { ...base, kind: 'harvest', item: seasonalCropAt().kind }
          : roll < 0.85
            ? (() => {
                const spot = FAVOR_SPOTS[Math.floor(Math.random() * FAVOR_SPOTS.length)];
                return { ...base, kind: 'visit' as const, placeName: spot.name, x: spot.x, y: spot.y };
              })()
            : { ...base, kind: 'cat' };
    this.questOffer = quest;
    giver.view.say(this.questRequestLine(quest));
  }

  private useQuestPrompt(): void {
    const target = this.prompt?.target;
    if (this.quest && target === this.quest.giverId && this.quest.item && this.myItems.some((i) => i.kind === this.quest?.item)) {
      this.completeQuest();
      return;
    }
    if (this.questOffer && target === this.questOffer.giverId) this.acceptQuest();
  }

  private acceptQuest(): void {
    const offer = this.questOffer;
    if (!offer) return;
    this.questOffer = null;
    this.quest = { ...offer, expiresAt: this.time.now + 12 * 60_000 };
    const giver = this.actors.get(offer.giverId);
    giver?.view.say(t('Thank you! You’re a gem. 💛'));
    if (offer.kind === 'food' && offer.item) {
      this.hooks.onToast(t('🤝 {name} wants {item}. The food truck can help!', { name: offer.giverName, item: t(ITEM_NAMES[offer.item as ItemKind]) }));
    } else if (offer.kind === 'harvest' && offer.item) {
      this.hooks.onToast(t('🤝 {name} wants {item}. Pick one from a fruit tree!', { name: offer.giverName, item: t(ITEM_NAMES[offer.item as ItemKind]) }));
    } else if (offer.kind === 'visit' && offer.x !== undefined && offer.y !== undefined) {
      this.questBeaconQuest = this.quest;
      this.setGuide({ x: offer.x, y: offer.y, name: t(offer.placeName ?? 'your destination') });
      this.hooks.onQuestGuide?.({ x: offer.x, y: offer.y, name: t(offer.placeName ?? 'your destination') });
      this.hooks.onToast(t('🤝 Meet {name} by {place} — follow the beacon!', { name: offer.giverName, place: t(offer.placeName ?? '') }));
    } else {
      const cat = this.wildlife?.nearestCatPos(this.self.x, this.self.y);
      if (cat) {
        this.questBeaconQuest = this.quest;
        this.setGuide({ x: cat.x, y: cat.y, name: t('the lost cat') });
        this.hooks.onQuestGuide?.({ x: cat.x, y: cat.y, name: t('the lost cat') });
        this.questGuideTick = this.time.now;
      }
      this.hooks.onToast(t('🤝 Find {name}’s cat! Follow the beacon. 🐱', { name: offer.giverName }));
    }
  }

  private clearQuestBeacon(): void {
    if (this.questBeaconQuest && this.guideTarget && this.quest) {
      const q = this.questBeaconQuest;
      const nearSpot = q.kind === 'visit' && q.x !== undefined ? Math.hypot(this.guideTarget.x - q.x, this.guideTarget.y - (q.y ?? 0)) < 5 : true;
      if (nearSpot) {
        this.setGuide(null);
        this.hooks.onQuestGuide?.(null);
      }
    }
    this.questBeaconQuest = null;
  }

  private completeQuest(): void {
    const q = this.quest;
    if (!q) return;
    this.quest = null;
    if (q.item) {
      const idx = this.myItems.findIndex((i) => i.kind === q.item);
      if (idx >= 0) this.myItems.splice(idx, 1);
    }
    const reward = 12 + Math.floor(Math.random() * 9);
    this.bumpTally('quest', 1);
    this.setWallet(addCoins(this.wallet, reward));
    parkAudio.sfx('coin');
    const giver = this.actors.get(q.giverId);
    giver?.view.say(t('Thank you! You’re the best. ⭐'));
    if (giver && grantFriendPoints(q.giverId, 3).leveledUp) this.friendLevelToast(giver);
    this.hooks.onToast(t('⭐ +{n} — {name} is delighted!', { n: reward, name: q.giverName }));
    this.grantStamp('help');
    this.clearQuestBeacon();
    this.questTimer = 0;
  }

  private failQuest(): void {
    const q = this.quest;
    if (!q) return;
    this.quest = null;
    this.hooks.onToast(t('{name} found another way — no worries! 💛', { name: q.giverName }));
    this.clearQuestBeacon();
    this.questTimer = 60;
  }

  /** Favor lifecycle: offers appear every few minutes from a nearby
   *  resident; fetch quests complete at the prompt, visit/cat quests
   *  complete on arrival (the cat's beacon tracks her live). */
  private updateQuests(dt: number, time: number): void {
    if (!this.quest && !this.questOffer) {
      this.questTimer += dt;
      if (this.questTimer > 150 && !this.rideGame && !(this.games?.isGameActive() ?? false)) {
        this.questTimer = 0;
        this.makeQuestOffer(time);
      }
    }
    if (this.questOffer && time > this.questOffer.expiresAt) this.questOffer = null;
    const q = this.quest;
    if (!q) return;
    if (time > q.expiresAt) {
      this.failQuest();
      return;
    }
    if (q.kind === 'visit' && q.x !== undefined && q.y !== undefined) {
      if (Math.hypot(this.self.x - q.x, this.self.y - q.y) < 110) this.completeQuest();
    } else if (q.kind === 'cat') {
      const cat = this.wildlife?.nearestCatPos(this.self.x, this.self.y);
      if (!cat) return;
      if (this.questBeaconQuest === q) {
        this.guideTarget = { x: cat.x, y: cat.y, name: t('the lost cat') };
        this.guidePin?.setPosition(cat.x, this.guidePin.y);
        this.guideRing?.setPosition(cat.x, cat.y);
        if (time - this.questGuideTick > 2000) {
          this.questGuideTick = time;
          this.hooks.onQuestGuide?.({ x: cat.x, y: cat.y, name: t('the lost cat') });
        }
      }
      if (Math.hypot(this.self.x - cat.x, this.self.y - cat.y) < 90) this.completeQuest();
    }
  }

  private updateGuideBeacon(time: number): void {
    if (!this.guideTarget || !this.guidePin || !this.guideRing) return;
    const { x, y } = this.guideTarget;
    this.guidePin.setY(y - 140 + Math.sin(time * 0.006) * 10);
    const pulse = 1.5 + Math.sin(time * 0.006) * 0.45;
    this.guideRing.setScale(pulse);
    if (Math.hypot(this.self.x - x, this.self.y - y) < 90) this.setGuide(null);
  }

  snapshot(): ParkSnapshot[] {
    const out: ParkSnapshot[] = [];
    for (const a of this.actors.values()) out.push({ x: a.x, y: a.y, dir: a.dir, self: a.self, npc: a.npc, seated: Boolean(a.seated) });
    return out;
  }

  leave(): void {
    this.hooks.onHudIdle?.(false);
    this.net?.close();
  }
}

export function createPark(visitor: Visitor, mode: 'online' | 'solo', hooks: ParkHooks): ParkHandle {
  const scene = new ParkScene(visitor, mode, hooks);
  // On high-density screens the logical game size is in device pixels and
  // the canvas is displayed shrunk by 1/PIXEL_RATIO (Scale.NONE + zoom) —
  // Phaser 4 has no resolution option, and RESIZE mode would force the
  // logical size back to CSS pixels on every refresh. Camera zooms are
  // multiplied by PIXEL_RATIO to compensate (park handleResize, room
  // shell), so the framing on screen is exactly as before, only sharper.
  // At PIXEL_RATIO 1 (most desktops) nothing changes: plain RESIZE.
  const hires = PIXEL_RATIO > 1;
  const parentCssSize = (): { w: number; h: number } => {
    const el = document.getElementById('game-root');
    return {
      w: el?.clientWidth || window.innerWidth,
      h: el?.clientHeight || window.innerHeight,
    };
  };
  const initial = parentCssSize();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game-root',
    backgroundColor: '#8fcfa1',
    scale: hires
      ? {
          mode: Phaser.Scale.NONE,
          width: Math.round(initial.w * PIXEL_RATIO),
          height: Math.round(initial.h * PIXEL_RATIO),
          zoom: 1 / PIXEL_RATIO,
          autoCenter: Phaser.Scale.NO_CENTER,
        }
      : { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.NO_CENTER },
    // Phones: MSAA is expensive on mobile GPUs and the HUD already draws crisp edges;
    // 'high-performance' contexts die more easily under memory pressure there.
    // preserveDrawingBuffer lets photo mode export the canvas as a PNG
    // (feedback 5); the small retained-buffer cost is worth it.
    render: { antialias: !TOUCH, powerPreference: TOUCH ? 'default' : 'high-performance', preserveDrawingBuffer: true },
    banner: false,
    scene: [scene, new RoomScene()],
  });

  // Debug handle for texture/memory inspection in DevTools (harmless in prod).
  (window as unknown as { __togetherlandGame?: Phaser.Game }).__togetherlandGame = game;

  // Scale.NONE doesn't follow the window by itself: re-size the logical
  // (device-pixel) game on every window resize, then re-apply the display
  // zoom so the canvas style snaps back to CSS size.
  const onWindowResize = (): void => {
    const { w, h } = parentCssSize();
    game.scale.setGameSize(Math.round(w * PIXEL_RATIO), Math.round(h * PIXEL_RATIO));
    game.scale.setZoom(1 / PIXEL_RATIO);
  };
  if (hires) window.addEventListener('resize', onWindowResize);

  // Safety net for phones: if the WebGL context is lost and never restored
  // (GPU process gave up under texture memory), reload the page once instead
  // of staring at a black canvas. Phaser's own restore cancels the reload.
  game.events.once(Phaser.Core.Events.READY, () => {
    const canvas = game.canvas;
    if (!canvas) return;
    let reloadTimer = 0;
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      const key = 'togetherland-ctxlost';
      const last = Number(sessionStorage.getItem(key) ?? 0);
      if (Date.now() - last > 30_000) {
        sessionStorage.setItem(key, String(Date.now()));
        reloadTimer = window.setTimeout(() => window.location.reload(), 4000);
      }
    });
    canvas.addEventListener('webglcontextrestored', () => {
      if (reloadTimer) window.clearTimeout(reloadTimer);
      reloadTimer = 0;
    });
  });

  // Be a good guest: sleep the loop (and music) while the tab is hidden
  // so no battery/CPU is spent on a park nobody can see. Waking is
  // seamless (no giant delta jump).
  const onVisibility = (): void => {
    if (document.hidden) {
      game.loop.sleep();
      parkAudio.stopMusic();
    } else {
      game.loop.wake(true);
      parkAudio.startMusic();
    }
  };
  document.addEventListener('visibilitychange', onVisibility);

  // Hidden FPS meter for testing on real phones (?fps or F3).
  const fpsEl = document.createElement('div');
  fpsEl.className = 'fps-overlay';
  fpsEl.hidden = !new URLSearchParams(window.location.search).has('fps');
  document.body.appendChild(fpsEl);
  const onFpsKey = (e: KeyboardEvent): void => {
    if (e.key === 'F3') {
      e.preventDefault();
      fpsEl.hidden = !fpsEl.hidden;
    }
  };
  document.addEventListener('keydown', onFpsKey);
  const fpsTimer = window.setInterval(() => {
    if (!fpsEl.hidden) fpsEl.textContent = `${Math.round(game.loop.actualFps)} fps`;
  }, 500);

  return {
    say: (text) => scene.playerSay(text),
    emote: (kind) => scene.playerEmote(kind),
    act: (kind) => scene.act(kind),
    setStick: (x, y) => scene.setStick(x, y),
    setFlyClimb: (held) => scene.setFlyClimb(held),
    setFlyDescend: (held) => scene.setFlyDescend(held),
    setChatting: (open) => scene.setChatting(open),
    quitGame: () => scene.quitGame(),
    pressGameAction: () => scene.pressGameAction(),
    photoCanvas: () => (game.canvas as HTMLCanvasElement | null) ?? null,
    buyTickets: (i) => scene.buyTickets(i),
    claimWelcomeGift: () => scene.claimWelcomeGift(),
    getWallet: () => scene.getWallet(),
    toggleVehicle: () => scene.toggleVehicle(),
    vehicleState: () => scene.vehicleState(),
    snapshot: () => scene.snapshot(),
    setGuide: (guide) => scene.setGuide(guide),
    setBatterySaver: (on) => scene.setBatterySaver(on),
    setLoopSleep: (sleepOn) => {
      // Stops the rAF loop (and the music scheduler) while the rotate gate
      // covers the screen, so a portrait phone burns no battery on a park
      // nobody can see or touch. Wake is seamless: no giant delta jump.
      if (sleepOn) {
        game.loop.sleep();
        parkAudio.stopMusic();
      } else {
        game.loop.wake(true);
        parkAudio.startMusic();
      }
    },
    leave: () => {
      if (hires) window.removeEventListener('resize', onWindowResize);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('keydown', onFpsKey);
      window.clearInterval(fpsTimer);
      fpsEl.remove();
      scene.leave();
      game.destroy(true);
    },
  };
}
