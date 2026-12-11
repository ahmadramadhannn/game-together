import type {
  ActionKind,
  ClientMessage,
  Dir,
  EmoteKind,
  Item,
  Person,
  ServerMessage,
  Visitor,
} from '../shared/protocol';

export type NetStatus = 'connecting' | 'online' | 'offline';

export interface NetEvents {
  onStatus: (status: NetStatus) => void;
  onHello: (selfId: string, people: Person[]) => void;
  onJoin: (person: Person) => void;
  onLeave: (id: string, name: string) => void;
  onMove: (id: string, x: number, y: number, dir: Dir, moving: boolean, mounted?: boolean, activity?: string, partnerId?: string, alt?: number) => void;
  onChat: (id: string, name: string, text: string, at: number, partner?: string) => void;
  onEmote: (id: string, emote: EmoteKind) => void;
  onCount: (people: number) => void;
  onAction: (id: string, action: ActionKind, target: string, item?: Item) => void;
  onState: (tally: Record<ActionKind, number>) => void;
}

function socketUrl(): string {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return proto + '//' + location.host + '/ws';
}

export class ParkNet {
  private readonly visitor: Visitor;
  private readonly events: NetEvents;
  private readonly url: string;
  private ws?: WebSocket;
  private closed = false;
  private status: NetStatus = 'connecting';
  private attempt = 0;
  private retryTimer?: number;
  private helloTimer?: number;
  private readonly queue: ClientMessage[] = [];
  selfId = '';

  constructor(visitor: Visitor, events: NetEvents, url = socketUrl()) {
    this.visitor = visitor;
    this.events = events;
    this.url = url;
    this.connect();
  }

  private setStatus(next: NetStatus): void {
    if (this.status === next) return;
    this.status = next;
    this.events.onStatus(next);
  }

  private connect(): void {
    if (this.closed) return;
    this.setStatus('connecting');
    let ws: WebSocket;
    try {
      ws = new WebSocket(this.url);
    } catch {
      this.scheduleRetry();
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      this.attempt = 0;
      this.send({ t: 'join', visitor: this.visitor });
      this.helloTimer = window.setTimeout(() => {
        if (this.status !== 'online') ws.close();
      }, 6000);
    };

    ws.onmessage = (event) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(event.data)) as ServerMessage;
      } catch {
        return;
      }
      this.receive(msg);
    };

    ws.onerror = () => {
      // onclose handles the retry.
    };

    ws.onclose = () => {
      window.clearTimeout(this.helloTimer);
      if (this.closed) return;
      this.ws = undefined;
      this.setStatus('offline');
      this.scheduleRetry();
    };
  }

  private receive(msg: ServerMessage): void {
    switch (msg.t) {
      case 'hello': {
        this.selfId = msg.selfId;
        window.clearTimeout(this.helloTimer);
        this.setStatus('online');
        this.events.onHello(msg.selfId, Array.isArray(msg.people) ? msg.people : []);
        while (this.queue.length && this.ws?.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify(this.queue.shift()));
        }
        break;
      }
      case 'join':
        this.events.onJoin(msg.person);
        break;
      case 'leave':
        this.events.onLeave(msg.id, msg.name);
        break;
      case 'move':
        this.events.onMove(msg.id, msg.x, msg.y, msg.dir, msg.moving, msg.mounted, msg.activity, msg.partnerId, msg.alt);
        break;
      case 'chat':
        this.events.onChat(msg.id, msg.name, msg.text, msg.at, msg.partner);
        break;
      case 'emote':
        this.events.onEmote(msg.id, msg.emote);
        break;
      case 'count':
        this.events.onCount(msg.people);
        break;
      case 'action':
        this.events.onAction(msg.id, msg.action, msg.target, msg.item);
        break;
      case 'state':
        this.events.onState(msg.tally);
        break;
      default:
        break;
    }
  }

  private scheduleRetry(): void {
    if (this.closed || this.retryTimer) return;
    const delay = Math.min(12000, 1200 * 2 ** Math.min(this.attempt, 3));
    this.attempt += 1;
    this.retryTimer = window.setTimeout(() => {
      this.retryTimer = undefined;
      this.connect();
    }, delay);
  }

  private send(msg: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
      return;
    }
    if (msg.t !== 'move' && this.queue.length < 6) this.queue.push(msg);
  }

  sendMove(x: number, y: number, dir: Dir, moving: boolean, mounted?: boolean, alt?: number): void {
    if (this.status !== 'online') return;
    this.send({ t: 'move', x, y, dir, moving, mounted, alt });
  }

  sendChat(text: string): void {
    this.send({ t: 'chat', text });
  }

  sendEmote(emote: EmoteKind): void {
    this.send({ t: 'emote', emote });
  }

  sendAction(action: ActionKind, target: string, item?: Item): void {
    this.send({ t: 'action', action, target, item });
  }

  close(): void {
    this.closed = true;
    window.clearTimeout(this.retryTimer);
    window.clearTimeout(this.helloTimer);
    this.ws?.close();
    this.ws = undefined;
  }
}
