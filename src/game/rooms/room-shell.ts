import Phaser from 'phaser';
import { CharacterView, type Actor } from '../character-view';
import { PIXEL_RATIO } from '../pixel-ratio';
import type { Dir } from '../../shared/protocol';
import type { GameHudState } from '../park';
import type { GameId } from '../games/booths';
import { t } from '../../i18n';
import {
  RoomGame,
  type RoomBlock,
  type RoomLaunchData,
  type RoomResult,
  type RoomShellView,
} from './room-base';
import { FlagDashRoom } from './flagdash';
import { HideSeekRoom } from './hideseek';
import { MilkRoom } from './milk';
import { SplashRoom } from './splash';
import { StarCatchRoom } from './starcatch';
import { FootballRoom } from './football';

/**
 * One Phaser scene hosts every game room. The park launches it with a room id;
 * the shell paints that room's world, walks the visitor around inside it and
 * hands the result back to the park when the room closes.
 */
export class RoomScene extends Phaser.Scene implements RoomShellView {
  get gameScene(): Phaser.Scene {
    return this;
  }

  private launch!: RoomLaunchData;
  private room!: RoomGame;
  private view!: CharacterView;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: Record<'up' | 'down' | 'left' | 'right', Phaser.Input.Keyboard.Key>;
  private runKey!: Phaser.Input.Keyboard.Key;
  private stick = { x: 0, y: 0 };
  private startedAt = 0;
  private camW = 0;
  private camH = 0;
  private finished = false;
  private leaveAt = 0;
  private closing = false;

  constructor() {
    super({ key: 'game-room' });
  }

  init(data: RoomLaunchData): void {
    this.launch = data;
    this.finished = false;
    this.closing = false;
    this.stick = { x: 0, y: 0 };
  }

  create(): void {
    // A stopped scene's Clock freezes at its boot_time value: Phaser only
    // syncs Clock.now in boot() and in update() while the scene runs. Rooms
    // that read scene.time.now in create() (Star Catch, Hide & Seek, the
    // countdown rooms) would start their clocks minutes in the past and
    // expire on the first frame. Re-sync to the always-live game loop clock
    // before anything reads scene.time.now.
    this.time.now = this.game.loop.time;
    this.startedAt = this.time.now;
    this.room = this.buildRoom(this.launch.id, this.launch.variant);
    this.cameras.main.setBackgroundColor(this.room.bgColor);
    this.room.attach(this);
    this.room.create();

    const actor: Actor = {
      id: 'room-player',
      name: this.launch.name,
      // Rides stay parked outside — game rooms are walked on foot.
      look: { ...this.launch.look, vehicle: 'none' },
      npc: false,
      self: true,
      x: this.room.start.x,
      y: this.room.start.y,
      dir: 'down',
      moving: false,
      speed: 258,
      waitUntil: 0,
      view: null as unknown as CharacterView,
    };
    this.player = actor;
    this.view = new CharacterView(this, actor);
    actor.view = this.view;
    this.view.setTagVisible(false);

    const cam = this.cameras.main;
    if (this.room.fitCamera) {
      // Framing-only camera: no bounds (they would clamp the scroll to a
      // corner instead of centring) and no follow target left over from a
      // previous follow-camera room in this reused scene.
      cam.stopFollow();
      cam.setBounds(-100000, -100000, 200000, 200000);
      this.frameRoomCamera();
    } else {
      cam.setBounds(0, 0, this.room.width, this.room.height);
      cam.setZoom(PIXEL_RATIO);
      cam.startFollow(actor, true, 0.14, 0.14);
    }
    cam.fadeIn(260, 20, 16, 32);

    const kb = this.input.keyboard;
    if (kb) {
      this.cursors = kb.createCursorKeys();
      this.wasd = {
        up: kb.addKey('W'),
        down: kb.addKey('S'),
        left: kb.addKey('A'),
        right: kb.addKey('D'),
      };
      this.runKey = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);
      // Same capture trap as the park scene: captured keys get
      // preventDefault()ed by Phaser's manager and can no longer be
      // typed into the chat box (WASD, Space, arrows…). Clear globally.
      kb.clearCaptures();
    }

    this.room.hudState();
    this.hud(this.room.hudState());
  }

  player!: Actor;

  get width(): number {
    return this.room.width;
  }

  get height(): number {
    return this.room.height;
  }

  get elapsed(): number {
    return (this.time.now - this.startedAt) / 1000;
  }

  setStick(x: number, y: number): void {
    this.stick = { x, y };
  }

  press(): void {
    this.pressRoom();
  }

  quit(): void {
    this.leaveRoom();
  }

  leaveToPark(): void {
    if (this.finished) return;
    this.leaveRoom();
  }

  private pressRoom(): void {
    if (this.finished) return;
    this.room.press();
  }

  private leaveRoom(): void {
    if (this.closing) return;
    this.room.leave();
    this.close({
      coins: 0,
      message: t('You step back out into the park.'),
    });
  }

  hud(state: GameHudState): void {
    this.launch.hud(state);
  }

  toast(text: string): void {
    this.launch.toast(text);
  }

  setPlayerScale(x: number, y: number): void {
    this.view.object.setScale(x, y);
  }

  finish(result: RoomResult, head: string, sub: string): void {
    if (this.finished) return;
    this.finished = true;
    this.leaveAt = this.time.now + 2600;
    this.hud({
      title: this.room.title,
      big: head,
      sub,
      pct: 1,
      canStop: false,
    });
    this.pendingResult = result;
  }

  private pendingResult: RoomResult | null = null;

  private close(result: RoomResult): void {
    if (this.closing) return;
    this.closing = true;
    const done = this.launch.done;
    this.launch.hud(null);
    this.cameras.main.fadeOut(240, 20, 16, 32);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.stop();
      done(result);
    });
  }

  private buildRoom(id: GameId, variant?: string): RoomGame {
    switch (id) {
      case 'game-flag-dash':
        return new FlagDashRoom();
      case 'game-hide-seek':
        return new HideSeekRoom();
      case 'game-cow':
        return new MilkRoom();
      case 'game-splash':
        return new SplashRoom();
      case 'game-football':
        return new FootballRoom(variant);
      default:
        return new StarCatchRoom();
    }
  }

  /**
   * Fullscreen stage framing for fit-camera rooms. Wide screens fill the
   * width and crop a little headroom/floor (biased up so the floor crops
   * more); squarish screens fill the height and crop the far sides; very
   * narrow screens letterbox the whole stage rather than cropping half
   * of it away. Re-runs only when the canvas actually resizes.
   * cam.width/height are device pixels; the ratios cancel PIXEL_RATIO.
   */
  private frameRoomCamera(): void {
    const cam = this.cameras.main;
    if (cam.width === this.camW && cam.height === this.camH) return;
    this.camW = cam.width;
    this.camH = cam.height;
    const W = this.room.width;
    const H = this.room.height;
    const screenAspect = cam.width / cam.height;
    const roomAspect = W / H;
    let zoom: number;
    let cy = H / 2;
    if (screenAspect >= roomAspect) {
      zoom = cam.width / W;
      const visibleH = cam.height / zoom;
      cy = H / 2 - (H - visibleH) * 0.18;
    } else if (screenAspect < roomAspect * 0.62) {
      zoom = Math.min(cam.width / W, cam.height / H);
    } else {
      zoom = cam.height / H;
    }
    cam.setZoom(zoom);
    cam.centerOn(W / 2, cy);
  }

  update(_time: number, delta: number): void {
    if (this.room.fitCamera) this.frameRoomCamera();
    const dt = Math.min(0.05, delta / 1000);
    if (this.pendingResult && this.time.now >= this.leaveAt && !this.closing) {
      const r = this.pendingResult;
      this.pendingResult = null;
      this.close(r);
      return;
    }
    this.room.update(dt, this.time.now);
    this.movePlayer(dt);
    this.view.update(this.time.now, delta);
  }

  private movePlayer(dt: number): void {
    const a = this.player;
    if (!a || this.finished) {
      a.moving = false;
      return;
    }
    if (this.room.movementLocked()) {
      a.moving = false;
      return;
    }
    const left = this.cursors?.left.isDown || this.wasd?.left.isDown;
    const right = this.cursors?.right.isDown || this.wasd?.right.isDown;
    const up = this.cursors?.up.isDown || this.wasd?.up.isDown;
    const down = this.cursors?.down.isDown || this.wasd?.down.isDown;
    let vx = (right ? 1 : 0) - (left ? 1 : 0) + this.stick.x;
    let vy = (down ? 1 : 0) - (up ? 1 : 0) + this.stick.y;
    const len = Math.hypot(vx, vy);
    if (len < 0.08) {
      a.moving = false;
      return;
    }
    if (len > 1) {
      vx /= len;
      vy /= len;
    }
    const sprint = this.runKey?.isDown ? 1.32 : 1;
    const speed = this.room.speed() * sprint * Math.min(1, len);
    const nextX = a.x + vx * speed * dt;
    const nextY = a.y + vy * speed * dt;
    const blocks = this.room.blockers();
    const okX = !this.blocked(blocks, nextX, a.y);
    const okY = !this.blocked(blocks, a.x, nextY);
    if (okX) a.x = Phaser.Math.Clamp(nextX, 60, this.width - 60);
    if (okY) a.y = Phaser.Math.Clamp(nextY, 90, this.height - 40);
    a.moving = okX || okY;
    a.swimming = this.room.swimming();
    const dir: Dir = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 'left' : 'right') : vy < 0 ? 'up' : 'down';
    this.view.setDir(dir);
  }

  private blocked(blocks: RoomBlock[], x: number, y: number): boolean {
    const r = 14;
    for (const b of blocks) {
      if (b.kind === 'rect') {
        const nx = Math.max(b.x - b.w / 2, Math.min(x, b.x + b.w / 2));
        const ny = Math.max(b.y - b.h / 2, Math.min(y, b.y + b.h / 2));
        if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) return true;
      } else {
        const dx = x - b.x;
        const dy = y - b.y;
        if (dx * dx + dy * dy < (b.r + r) ** 2) return true;
      }
    }
    return false;
  }
}
