/**
 * The park, as a Cloudflare Durable Object.
 *
 * One instance of this class is the whole multiplayer park: every visitor
 * WebSocket terminates here, so movement, chat, NPC wanderers and the
 * shared tally live in one place — the same logic (and the same messages)
 * as the Node server in `server/index.ts`, minus the HTTP/static plumbing
 * that Workers static assets handle for us.
 *
 * State is intentionally in memory only, exactly like the Node server:
 * when the last visitor leaves the tick loops stop and the DO may be
 * evicted, so the next visit re-seeds the ten NPCs from `STAFF` and
 * re-claims visitor names from the passes clients present. A restart of
 * the Node server behaves the same way.
 */
import { DurableObject } from 'cloudflare:workers';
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
import { normalizeLook, vehicleWanderSpeed } from '../src/data/customization';
import { NPC_WAYPOINTS, SPAWN, WORLD, isWalkable, moveWithCollision } from '../src/game/world';

const TICK_MS = 160;

/** The Durable Object needs no bindings of its own — state is in memory. */
interface ParkEnv { /* no bindings */ }
const FISH = ['kipper', 'goldie', 'blueboy', 'stripey', 'boot'];

interface Guest {
  id: string;
  name: string;
  look: Look;
  x: number;
  y: number;
  dir: Dir;
  moving: boolean;
  mounted: boolean;
  npc: boolean;
  socket?: WebSocket;
  joinedAt: number;
  lastChatAt: number;
  lastActionAt: number;
  dirty: boolean;
  target?: { x: number; y: number };
  waitUntil: number;
  speed: number;
  alive: boolean;
}

interface SocketState {
  guest: Guest | null;
  joined: boolean;
  tokens: number;
  lastRefill: number;
  joinTimer?: ReturnType<typeof setTimeout>;
}

export class Park extends DurableObject<ParkEnv> {
  private readonly guests = new Map<string, Guest>();
  private readonly sockets = new Map<WebSocket, SocketState>();
  private readonly startedAt = Date.now();
  private joinSeq = 0;

  /** The park keeps a shared tally of what everyone has been up to today. */
  private readonly tally: Record<ActionKind, number> = {
    sit: 0, stand: 0, fish: 0, pick: 0, feed: 0, balloon: 0, play: 0, swim: 0, buy: 0,
  };

  private static readonly SNACKS = ['icecream', 'popcorn', 'lemonade'];

  /**
   * Names claimed by each visitor pass this session. A pass keeps the name it
   * first stepped in with — later joins presenting a different name are
   * quietly heard under the claimed one, so nobody can swap identities
   * mid-park. (Claims live in memory; the client always sends its locked
   * name anyway, so a restart simply re-claims the same name.)
   */
  private readonly claimedNames = new Map<string, string>();

  private moveTimer?: ReturnType<typeof setInterval>;
  private npcTimer?: ReturnType<typeof setInterval>;
  private countTimer?: ReturnType<typeof setInterval>;

  constructor(ctx: DurableObjectState, env: ParkEnv) {
    super(ctx, env);
    this.makeNpcs();
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/status' || url.pathname === '/api/health') {
      return Response.json(
        {
          ok: true,
          park: 'Togetherland',
          players: this.realPlayers(),
          visitors: this.guests.size,
          uptime: Math.round((Date.now() - this.startedAt) / 1000),
        },
        { headers: { 'cache-control': 'no-store' } },
      );
    }

    if (url.pathname === '/ws') {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return new Response('This gate only speaks WebSocket.', { status: 426 });
      }
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair) as WebSocket[];
      server.accept();
      this.handleConnect(server);
      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response('Not here. The park is at /', { status: 404 });
  }

  // -- connection lifecycle -------------------------------------------------

  private handleConnect(socket: WebSocket): void {
    const state: SocketState = {
      guest: null,
      joined: false,
      tokens: 40,
      lastRefill: Date.now(),
    };
    this.sockets.set(socket, state);

    // No ping/pong heartbeat here: the Workers runtime owns the connection
    // to the browser and surfaces closes to us reliably.
    state.joinTimer = setTimeout(() => {
      if (!state.joined) socket.close(4001, 'No visitor pass');
    }, 12000);

    socket.addEventListener('message', (event) => this.handleMessage(socket, state, event));
    socket.addEventListener('close', () => this.handleClose(socket, state));
    socket.addEventListener('error', () => undefined);
  }

  private handleClose(socket: WebSocket, state: SocketState): void {
    if (state.joinTimer) clearTimeout(state.joinTimer);
    this.sockets.delete(socket);
    if (state.guest) this.leavePark(state.guest);
    state.guest = null;
    state.joined = false;
  }

  private handleMessage(socket: WebSocket, state: SocketState, event: MessageEvent): void {
    const now = Date.now();
    if (now - state.lastRefill > 1000) {
      state.tokens = 40;
      state.lastRefill = now;
    }
    state.tokens -= 1;
    if (state.tokens < 0) return;

    let message: ClientMessage;
    try {
      message = JSON.parse(String(event.data)) as ClientMessage;
    } catch {
      return;
    }
    if (!message || typeof message.t !== 'string') return;

    if (!state.joined) {
      if (message.t !== 'join') return;
      const created = this.joinPark(socket, message);
      if (!created) {
        socket.close(4002, 'Invalid visitor');
        return;
      }
      state.guest = created;
      state.joined = true;
      if (state.joinTimer) clearTimeout(state.joinTimer);
      return;
    }
    if (!state.guest) return;

    if (message.t === 'move') this.handleMove(state.guest, message);
    else if (message.t === 'chat') this.handleChat(state.guest, message);
    else if (message.t === 'emote') this.handleEmote(state.guest, message);
    else if (message.t === 'action') this.handleAction(state.guest, message);
  }

  // -- the park itself (mirrors server/index.ts) ----------------------------

  private personOf(g: Guest): Person {
    return { id: g.id, name: g.name, look: g.look, x: g.x, y: g.y, dir: g.dir, moving: g.moving, mounted: g.mounted, npc: g.npc };
  }

  private realPlayers(): number {
    let n = 0;
    for (const g of this.guests.values()) if (!g.npc) n += 1;
    return n;
  }

  private send(socket: WebSocket | undefined, message: ServerMessage): void {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify(message));
  }

  private broadcast(message: ServerMessage, exceptId?: string): void {
    const payload = JSON.stringify(message);
    for (const g of this.guests.values()) {
      if (!g.socket || g.id === exceptId || g.socket.readyState !== WebSocket.OPEN) continue;
      g.socket.send(payload);
    }
  }

  private broadcastCount(): void {
    this.broadcast({ t: 'count', people: this.realPlayers() });
  }

  private spawnPoint(): { x: number; y: number } {
    for (let i = 0; i < 24; i += 1) {
      const x = SPAWN.x + (Math.random() * 160 - 80);
      const y = SPAWN.y + (Math.random() * 120 - 60);
      if (isWalkable(x, y)) return { x, y };
    }
    return { x: SPAWN.x, y: SPAWN.y };
  }

  private makeNpcs(): void {
    STAFF.forEach((member, i) => {
      const id = 'npc-' + i;
      this.guests.set(id, {
        id,
        name: member.name,
        look: member.look,
        x: member.spot[0],
        y: member.spot[1],
        dir: 'down',
        moving: false,
        mounted: true,
        npc: true,
        joinedAt: this.startedAt,
        lastChatAt: 0,
        lastActionAt: 0,
        dirty: false,
        waitUntil: Date.now() + 1500 + Math.random() * 5000,
        speed: vehicleWanderSpeed(member.look.vehicle) || 62 + Math.random() * 30,
        alive: true,
      });
    });
  }

  private stepNpcs(): void {
    const now = Date.now();
    for (const g of this.guests.values()) {
      if (!g.npc) continue;
      if (!g.target) {
        if (now < g.waitUntil) {
          if (g.moving) {
            g.moving = false;
            this.broadcast({ t: 'move', id: g.id, x: g.x, y: g.y, dir: g.dir, moving: false });
          }
          continue;
        }
        const pick = NPC_WAYPOINTS[Math.floor(Math.random() * NPC_WAYPOINTS.length)];
        g.target = { x: pick[0] + (Math.random() * 60 - 30), y: pick[1] + (Math.random() * 30 - 15) };
      }
      const dx = g.target.x - g.x;
      const dy = g.target.y - g.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 8) {
        g.target = undefined;
        g.waitUntil = now + 800 + Math.random() * 3400;
        g.moving = false;
        this.broadcast({ t: 'move', id: g.id, x: g.x, y: g.y, dir: g.dir, moving: false });
        continue;
      }
      const step = g.speed * (TICK_MS / 1000);
      const moved = moveWithCollision(g.x, g.y, (dx / dist) * step, (dy / dist) * step, 13);
      const gained = Math.hypot(moved.x - g.x, moved.y - g.y);
      if (gained < 0.2) {
        g.target = undefined;
        g.waitUntil = now + 500 + Math.random() * 700;
        g.moving = false;
        this.broadcast({ t: 'move', id: g.id, x: g.x, y: g.y, dir: g.dir, moving: false });
        continue;
      }
      g.x = moved.x;
      g.y = moved.y;
      g.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      g.moving = true;
      this.broadcast({ t: 'move', id: g.id, x: g.x, y: g.y, dir: g.dir, moving: true });
    }
  }

  private clampCoord(value: unknown, max: number): number | null {
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    return Math.max(0, Math.min(max, value));
  }

  /** Actions are shared: everyone sees who sat down, who's fishing and who is
   * shaking a tree, and the park keeps a running tally for the day. */
  private handleAction(g: Guest, msg: Extract<ClientMessage, { t: 'action' }>): void {
    const now = Date.now();
    if (g.lastActionAt && now - g.lastActionAt < 800) return;
    const allowed: ActionKind[] = ['sit', 'stand', 'fish', 'pick', 'feed', 'balloon', 'play', 'swim', 'buy'];
    if (!allowed.includes(msg.action)) return;
    if (typeof msg.target !== 'string' || msg.target.length > 24) return;
    g.lastActionAt = now;
    let item: Item | undefined;
    if (msg.action === 'fish') {
      item = { id: 'fish-' + now, kind: 'fish', variant: FISH[Math.floor(Math.random() * FISH.length)] };
      this.tally.fish += 1;
    } else if (msg.action === 'feed' || msg.action === 'balloon') {
      this.tally[msg.action] += 1;
    } else if (msg.action === 'play') {
      this.tally.play += 1;
    } else if (msg.action === 'swim') {
      this.tally.swim += 1;
    } else if (msg.action === 'buy') {
      const kind = msg.item?.kind;
      if (kind && Park.SNACKS.includes(kind)) {
        item = { id: 'item-' + now, kind, variant: 'classic' };
        this.tally.buy += 1;
      }
    } else if (msg.action === 'pick') {
      // The spot decides the crop (the seasonal tree follows the calendar);
      // sometimes it just drops a leaf on you.
      const spot = spotById(msg.target);
      if (spot && Math.random() > 0.18) {
        const kind = spotCrop(spot);
        const variants = HARVEST[kind].variants;
        item = { id: 'item-' + now, kind, variant: variants[Math.floor(Math.random() * variants.length)] };
        this.tally.pick += 1;
      }
    }
    this.broadcast({ t: 'action', id: g.id, action: msg.action, target: msg.target, item });
    if (item || msg.action === 'feed' || msg.action === 'balloon' || msg.action === 'play' || msg.action === 'swim') {
      this.broadcast({ t: 'state', tally: this.tally });
    }
  }

  private handleMove(g: Guest, msg: Extract<ClientMessage, { t: 'move' }>): void {
    const x = this.clampCoord(msg.x, WORLD.w);
    const y = this.clampCoord(msg.y, WORLD.h);
    if (x === null || y === null) return;
    if (Math.hypot(x - g.x, y - g.y) > 260) return;
    g.x = x;
    g.y = y;
    g.dir = msg.dir === 'up' || msg.dir === 'left' || msg.dir === 'right' ? msg.dir : 'down';
    g.moving = Boolean(msg.moving);
    if (typeof msg.mounted === 'boolean') g.mounted = msg.mounted;
    g.dirty = true;
  }

  private handleChat(g: Guest, msg: Extract<ClientMessage, { t: 'chat' }>): void {
    const now = Date.now();
    if (now - g.lastChatAt < 650) return;
    g.lastChatAt = now;
    const text = sanitizeChat(msg.text);
    if (!text) return;
    this.broadcast({ t: 'chat', id: g.id, name: g.name, text, at: now });
  }

  private handleEmote(g: Guest, msg: Extract<ClientMessage, { t: 'emote' }>): void {
    if (!EMOTES.includes(msg.emote as EmoteKind)) return;
    this.broadcast({ t: 'emote', id: g.id, emote: msg.emote });
  }

  private joinPark(socket: WebSocket, raw: Extract<ClientMessage, { t: 'join' }>): Guest | null {
    const visitor = raw.visitor as Visitor | undefined;
    if (!visitor || typeof visitor !== 'object') return null;
    let name = sanitizeName(visitor.name);
    const pass = sanitizePass(visitor.pass);
    if (pass) {
      const claimed = this.claimedNames.get(pass);
      if (claimed) {
        name = claimed;
      } else {
        this.claimedNames.set(pass, name);
      }
    }
    const look = normalizeLook(visitor.look);
    const id = 'visitor-' + (++this.joinSeq) + '-' + crypto.randomUUID().slice(0, 6);
    const spot = this.spawnPoint();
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
      alive: true,
    };
    this.guests.set(id, guest);

    const people: Person[] = [];
    for (const g of this.guests.values()) people.push(this.personOf(g));
    this.send(socket, { t: 'hello', selfId: id, people });
    this.send(socket, { t: 'state', tally: this.tally });
    this.broadcast({ t: 'join', person: this.personOf(guest) }, id);
    this.broadcastCount();
    this.ensureLoops();
    console.log('[' + new Date().toISOString() + '] ' + name + ' joined (' + this.realPlayers() + ' playing)');
    return guest;
  }

  private leavePark(g: Guest): void {
    this.guests.delete(g.id);
    if (!g.npc) {
      this.broadcast({ t: 'leave', id: g.id, name: g.name });
      this.broadcastCount();
      console.log('[' + new Date().toISOString() + '] ' + g.name + ' left (' + this.realPlayers() + ' playing)');
      if (this.realPlayers() === 0) this.stopLoops();
    }
  }

  // -- tick loops (only run while real visitors are in the park) ------------

  private ensureLoops(): void {
    if (this.moveTimer) return;
    this.moveTimer = setInterval(() => {
      for (const g of this.guests.values()) {
        if (g.npc || !g.dirty) continue;
        g.dirty = false;
        this.broadcast({ t: 'move', id: g.id, x: g.x, y: g.y, dir: g.dir, moving: g.moving, mounted: g.mounted }, g.id);
      }
    }, 110);
    this.npcTimer = setInterval(() => this.stepNpcs(), TICK_MS);
    this.countTimer = setInterval(() => this.broadcastCount(), 8000);
  }

  private stopLoops(): void {
    if (this.moveTimer) clearInterval(this.moveTimer);
    if (this.npcTimer) clearInterval(this.npcTimer);
    if (this.countTimer) clearInterval(this.countTimer);
    this.moveTimer = undefined;
    this.npcTimer = undefined;
    this.countTimer = undefined;
  }
}
