import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  EMOTES,
  sanitizeChat,
  sanitizeName,
  sanitizePass,
  type ActionKind,
  type ClientMessage,
  type Dir,
  type EmoteKind,
  type Item,
  type Look,
  type Person,
  type ServerMessage,
  type Visitor,
} from '../src/shared/protocol';
import { STAFF } from '../src/shared/staff';
import { HARVEST, spotById, spotCrop } from '../src/shared/harvest';
import { FLY_CRUISE_ALT, FLY_HOVER_ALT, normalizeLook, vehicleFlies, vehicleWanderSpeed } from '../src/data/customization';
import { SPAWN, WORLD, isWalkable } from '../src/game/world';
import { initLife, stepLife, type LifeFx, type LifeNpc } from '../src/shared/life';
import { BUYABLE_KINDS } from '../src/shared/kiosks';

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';
const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const TICK_MS = 160;

interface Guest extends LifeNpc {
  look: Look;
  npc: boolean;
  socket?: WebSocket;
  joinedAt: number;
  lastChatAt: number;
  lastActionAt: number;
  dirty: boolean;
  alive: boolean;
}

const guests = new Map<string, Guest>();
const startedAt = Date.now();
let joinSeq = 0;

/** The park keeps a shared tally of what everyone has been up to today. */
const tally: Record<ActionKind, number> = { sit: 0, stand: 0, fish: 0, pick: 0, feed: 0, balloon: 0, play: 0, swim: 0, buy: 0, toss: 0, quest: 0, photo: 0 };



function personOf(g: Guest): Person {
  return { id: g.id, name: g.name, look: g.look, x: g.x, y: g.y, dir: g.dir, moving: g.moving, mounted: g.mounted, alt: g.alt, npc: g.npc, activity: g.activity, partnerId: g.partnerId };
}

/** Resident copter pilots fly at cruise while moving, hover when stopped. */
function npcAlt(g: Guest): number {
  if (!vehicleFlies(g.vehicle) || g.mounted === false) {
    g.alt = 0;
    return 0;
  }
  g.alt = g.moving ? FLY_CRUISE_ALT : (g.alt ?? 0) > 4 ? FLY_HOVER_ALT : 0;
  return g.alt;
}

function realPlayers(): number {
  let n = 0;
  for (const g of guests.values()) if (!g.npc) n += 1;
  return n;
}

function send(socket: WebSocket | undefined, message: ServerMessage): void {
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  socket.send(JSON.stringify(message));
}

function broadcast(message: ServerMessage, exceptId?: string): void {
  const payload = JSON.stringify(message);
  for (const g of guests.values()) {
    if (!g.socket || g.id === exceptId || g.socket.readyState !== WebSocket.OPEN) continue;
    g.socket.send(payload);
  }
}

function broadcastCount(): void {
  broadcast({ t: 'count', people: realPlayers() });
}

function spawnPoint(): { x: number; y: number } {
  for (let i = 0; i < 24; i += 1) {
    const x = SPAWN.x + (Math.random() * 160 - 80);
    const y = SPAWN.y + (Math.random() * 120 - 60);
    if (isWalkable(x, y)) return { x, y };
  }
  return { x: SPAWN.x, y: SPAWN.y };
}

function makeNpcs(): void {
  STAFF.forEach((member, i) => {
    const id = 'npc-' + i;
    guests.set(id, {
      id,
      name: member.name,
      look: member.look,
      x: member.spot[0],
      y: member.spot[1],
      dir: 'down',
      moving: false,
      mounted: true,
      npc: true,
      joinedAt: startedAt,
      lastChatAt: 0,
      lastActionAt: 0,
      dirty: false,
      waitUntil: Date.now() + 1500 + Math.random() * 5000,
      speed: vehicleWanderSpeed(member.look.vehicle) || 62 + Math.random() * 30,
      vehicle: member.look.vehicle,
      vendor: member.vendor,
      alive: true,
    });
    const guest = guests.get(id);
    if (guest) initLife(guest, Date.now());
  });
}

/** Last 'move' snapshot broadcast per resident, so idle NPCs stay quiet. */
const npcSent = new Map<string, string>();

function broadcastNpcMove(g: Guest): void {
  const alt = npcAlt(g);
  const key = [
    Math.round(g.x / 5), Math.round(g.y / 5), g.dir, g.moving ? 1 : 0,
    g.mounted ? 1 : 0, Math.round(alt / 10), g.activity ?? '', g.partnerId ?? '',
  ].join(':');
  if (npcSent.get(g.id) === key) return;
  npcSent.set(g.id, key);
  broadcast({
    t: 'move', id: g.id, x: g.x, y: g.y, dir: g.dir, moving: g.moving,
    mounted: g.mounted, alt, activity: g.activity, partnerId: g.partnerId,
  });
}

function emitLifeFx(npc: LifeNpc, fx: LifeFx): void {
  const g = npc as Guest;
  if (fx.t === 'chat')
    broadcast({ t: 'chat', id: g.id, name: g.name, text: fx.text, at: Date.now(), ...(fx.partner ? { partner: fx.partner } : {}) });
  else if (fx.t === 'emote') broadcast({ t: 'emote', id: g.id, emote: fx.emote });
  else broadcast({ t: 'action', id: g.id, action: fx.action, target: fx.target, item: fx.item });
}

function stepNpcs(): void {
  const npcs = [...guests.values()].filter((g) => g.npc);
  stepLife({ npcs, emit: emitLifeFx }, TICK_MS, Date.now());
  for (const g of npcs) broadcastNpcMove(g);
}

function clampCoord(value: unknown, max: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(max, value));
}

const FISH = ['kipper', 'goldie', 'blueboy', 'stripey', 'boot'];

/** Actions are shared: everyone sees who sat down, who's fishing and who is
 * shaking a tree, and the park keeps a running tally for the day. */
function handleAction(g: Guest, msg: Extract<ClientMessage, { t: 'action' }>): void {
  const now = Date.now();
  if (g.lastActionAt && now - g.lastActionAt < 800) return;
  const allowed: ActionKind[] = ['sit', 'stand', 'fish', 'pick', 'feed', 'balloon', 'play', 'swim', 'buy', 'toss', 'photo'];
  if (!allowed.includes(msg.action)) return;
  if (typeof msg.target !== 'string' || msg.target.length > 24) return;
  g.lastActionAt = now;
  let item: Item | undefined;
  if (msg.action === 'fish') {
    item = { id: 'fish-' + now, kind: 'fish', variant: FISH[Math.floor(Math.random() * FISH.length)] };
    tally.fish += 1;
  } else if (msg.action === 'feed' || msg.action === 'balloon' || msg.action === 'toss') {
    tally[msg.action] += 1;
  } else if (msg.action === 'photo') {
    item = { id: 'photo-' + now, kind: 'photo', variant: 'strip' };
    tally.photo += 1;
  } else if (msg.action === 'play') {
    tally.play += 1;
  } else if (msg.action === 'swim') {
    tally.swim += 1;
  } else if (msg.action === 'buy') {
    // The visitor's client says which snack it bought; only real snacks pass.
    const kind = msg.item?.kind;
    if (kind && BUYABLE_KINDS.includes(kind)) {
      item = { id: 'item-' + now, kind, variant: 'classic' };
      tally.buy += 1;
    }
  } else if (msg.action === 'pick') {
    // The spot decides the crop (the seasonal tree follows the calendar);
    // sometimes it just drops a leaf on you.
    const spot = spotById(msg.target);
    if (spot && Math.random() > 0.18) {
      const kind = spotCrop(spot);
      const variants = HARVEST[kind].variants;
      item = { id: 'item-' + now, kind, variant: variants[Math.floor(Math.random() * variants.length)] };
      tally.pick += 1;
    }
  }
  broadcast({ t: 'action', id: g.id, action: msg.action, target: msg.target, item });
  if (item || msg.action === 'feed' || msg.action === 'balloon' || msg.action === 'play' || msg.action === 'swim' || msg.action === 'toss') broadcast({ t: 'state', tally });
}

function handleMove(g: Guest, msg: Extract<ClientMessage, { t: 'move' }>): void {
  const x = clampCoord(msg.x, WORLD.w);
  const y = clampCoord(msg.y, WORLD.h);
  if (x === null || y === null) return;
  if (Math.hypot(x - g.x, y - g.y) > 260) return;
  g.x = x;
  g.y = y;
  g.dir = msg.dir === 'up' || msg.dir === 'left' || msg.dir === 'right' ? msg.dir : 'down';
  g.moving = Boolean(msg.moving);
  if (typeof msg.mounted === 'boolean') g.mounted = msg.mounted;
  g.alt =
    typeof msg.alt === 'number' && Number.isFinite(msg.alt) ? Math.round(Math.max(0, Math.min(220, msg.alt))) : 0;
  g.dirty = true;
}

function handleChat(g: Guest, msg: Extract<ClientMessage, { t: 'chat' }>): void {
  const now = Date.now();
  if (now - g.lastChatAt < 650) return;
  g.lastChatAt = now;
  const text = sanitizeChat(msg.text);
  if (!text) return;
  broadcast({ t: 'chat', id: g.id, name: g.name, text, at: now });
}

function handleEmote(g: Guest, msg: Extract<ClientMessage, { t: 'emote' }>): void {
  if (!EMOTES.includes(msg.emote as EmoteKind)) return;
  broadcast({ t: 'emote', id: g.id, emote: msg.emote });
}

/**
 * Names claimed by each visitor pass this session. A pass keeps the name it
 * first stepped in with — later joins presenting a different name are
 * quietly heard under the claimed one, so nobody can swap identities
 * mid-park. (Claims live in memory; the client always sends its locked
 * name anyway, so a restart simply re-claims the same name.)
 */
const claimedNames = new Map<string, string>();

function joinPark(socket: WebSocket, raw: Extract<ClientMessage, { t: 'join' }>): Guest | null {
  const visitor = raw.visitor as Visitor | undefined;
  if (!visitor || typeof visitor !== 'object') return null;
  let name = sanitizeName(visitor.name);
  const pass = sanitizePass(visitor.pass);
  if (pass) {
    const claimed = claimedNames.get(pass);
    if (claimed) {
      name = claimed;
    } else {
      claimedNames.set(pass, name);
    }
  }
  const look = normalizeLook(visitor.look);
  const id = 'visitor-' + (++joinSeq) + '-' + randomUUID().slice(0, 6);
  const spot = spawnPoint();
  const guest: Guest = {
    id,
    name,
    look,
    x: spot.x,
    y: spot.y,
    dir: 'up',
    moving: false,
    mounted: true,
    npc: false,
    socket,
    joinedAt: Date.now(),
    lastChatAt: 0,
    lastActionAt: 0,
    dirty: false,
    waitUntil: 0,
    speed: 0,
    vehicle: look.vehicle,
    alive: true,
  };
  guests.set(id, guest);

  const people: Person[] = [];
  for (const g of guests.values()) people.push(personOf(g));
  send(socket, { t: 'hello', selfId: id, people });
  send(socket, { t: 'state', tally });
  broadcast({ t: 'join', person: personOf(guest) }, id);
  broadcastCount();
  console.log('[' + new Date().toISOString() + '] ' + name + ' joined (' + realPlayers() + ' playing)');
  return guest;
}

function leavePark(g: Guest): void {
  guests.delete(g.id);
  if (!g.npc) {
    broadcast({ t: 'leave', id: g.id, name: g.name });
    broadcastCount();
    console.log('[' + new Date().toISOString() + '] ' + g.name + ' left (' + realPlayers() + ' playing)');
  }
}

makeNpcs();

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

async function serveStatic(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  const url = new URL(req.url ?? '/', 'http://localhost');
  let pathname: string;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return false;
  }
  if (pathname.startsWith('/api/')) return false;
  let file = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  file = normalize(file);
  if (file.startsWith('..')) return false;
  try {
    const body = await readFile(join(DIST, file));
    res.writeHead(200, {
      'content-type': MIME[extname(file)] ?? 'application/octet-stream',
      'cache-control': file === 'index.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
    return true;
  } catch {
    return false;
  }
}

type ViteDevServer = import('vite').ViteDevServer;
let viteServer: ViteDevServer | undefined;

const http = createServer((req, res) => {
  void (async () => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname === '/api/status' || url.pathname === '/api/health') {
      const body = JSON.stringify({
        ok: true,
        park: 'Togetherland',
        players: realPlayers(),
        visitors: guests.size,
        uptime: Math.round((Date.now() - startedAt) / 1000),
      });
      res.writeHead(200, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'access-control-allow-origin': '*',
      });
      res.end(body);
      return;
    }
    if (viteServer) {
      viteServer.middlewares(req, res, () => {
        if (!res.headersSent) {
          res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
          res.end('Not here. The park is at /');
        }
      });
      return;
    }
    if (await serveStatic(req, res)) return;
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not here. The park is at /');
  })();
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });

http.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (url.pathname !== '/ws') {
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
});

wss.on('error', (error) => console.warn('park socket error:', error.message));

wss.on('connection', (socket: WebSocket) => {
  socket.on('error', () => undefined);
  let guest: Guest | null = null;
  let joined = false;
  let tokens = 40;
  let lastRefill = Date.now();
  let alive = true;

  socket.on('pong', () => {
    alive = true;
  });

  const joinTimer = setTimeout(() => {
    if (!joined) socket.close(4001, 'No visitor pass');
  }, 12000);

  socket.on('message', (data) => {
    const now = Date.now();
    if (now - lastRefill > 1000) {
      tokens = 40;
      lastRefill = now;
    }
    tokens -= 1;
    if (tokens < 0) return;

    let message: ClientMessage;
    try {
      message = JSON.parse(String(data)) as ClientMessage;
    } catch {
      return;
    }
    if (!message || typeof message.t !== 'string') return;

    if (!joined) {
      if (message.t !== 'join') return;
      const created = joinPark(socket, message);
      if (!created) {
        socket.close(4002, 'Invalid visitor');
        return;
      }
      guest = created;
      joined = true;
      clearTimeout(joinTimer);
      return;
    }
    if (!guest) return;

    if (message.t === 'move') handleMove(guest, message);
    else if (message.t === 'chat') handleChat(guest, message);
    else if (message.t === 'emote') handleEmote(guest, message);
    else if (message.t === 'action') handleAction(guest, message);
  });

  socket.on('close', () => {
    clearTimeout(joinTimer);
    if (guest) leavePark(guest);
    guest = null;
    joined = false;
  });

  socket.on('error', () => {
    /* close follows */
  });

  const heartbeat = setInterval(() => {
    if (!alive) {
      socket.terminate();
      return;
    }
    alive = false;
    try {
      socket.ping();
    } catch {
      socket.terminate();
    }
  }, 30000);
  socket.on('close', () => clearInterval(heartbeat));
});

setInterval(() => {
  for (const g of guests.values()) {
    if (g.npc || !g.dirty) continue;
    g.dirty = false;
    broadcast({ t: 'move', id: g.id, x: g.x, y: g.y, dir: g.dir, moving: g.moving, mounted: g.mounted, alt: g.alt }, g.id);
  }
}, 110);

setInterval(stepNpcs, TICK_MS);
setInterval(broadcastCount, 8000);

function shutdown(): void {
  console.log('\nClosing the park gates…');
  for (const g of guests.values()) if (!g.npc) g.socket?.close(4000, 'Park closing');
  void viteServer?.close();
  http.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1200);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

async function start(): Promise<void> {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    viteServer = await createViteServer({
      root: ROOT,
      server: { middlewareMode: true, hmr: false, allowedHosts: true },
      appType: 'spa',
    });
  }
  http.listen(PORT, HOST, () => {
    console.log('🎡 Togetherland park server on http://localhost:' + PORT);
    console.log('   ' + STAFF.length + ' park wanderers are already out for a stroll.');
  });
}

void start().catch((error) => {
  console.error('Failed to start Togetherland server:', error);
  process.exit(1);
});
