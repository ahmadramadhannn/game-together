import Phaser from 'phaser';
import { canvasOf, ellipse, fillAt, rr, strokeAt, type Ctx } from '../art';
import { CharacterView, type Actor } from '../character-view';
import type { GameHudState } from '../park';
import type { Dir, Look } from '../../shared/protocol';
import type { GameId } from '../games/booths';
import { STAFF } from '../../shared/staff';
import { DEFAULT_LOOK } from '../../data/customization';
import { t } from '../../i18n';
import { RoomGame, type RoomBlock } from './room-base';
import { addBackdrop, flowerPatch, grassBase, hedgeBorder, treeBlob, vignette } from './paint';

const W = 1600;
const H = 980;
const PITCH = { left: 110, right: 1490, top: 170, bottom: 880 };
const CY = (PITCH.top + PITCH.bottom) / 2;
const MOUTH = 118;
const BALL_R = 15;
const MATCH_SECONDS = 75;
const TARGET_SCORE = 5;

type Mode = '1v1' | '2v2';
type Team = 'you' | 'them';
type Role = 'field' | 'keeper' | 'support';

interface TeamAce {
  actor: Actor;
  view: CharacterView;
  name: string;
  team: Team;
  role: Role;
  home: { x: number; y: number };
  kickAt: number;
}

/** A white-and-charcoal football, painted flat for the pitch. */
export function footballTexture(): HTMLCanvasElement {
  const { canvas, ctx } = canvasOf(48, 48);
  const pentagon = (x: number, y: number, r: number, rot: number) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i += 1) {
      const a = rot + (i / 5) * Math.PI * 2 - Math.PI / 2;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };
  fillAt(ctx, 'rgba(52, 38, 63, 0.2)', () => ellipse(ctx, 24, 42, 14, 4));
  fillAt(ctx, '#fffaf0', () => ellipse(ctx, 24, 23, 18, 18));
  strokeAt(ctx, '#3a3040', 2, () => ellipse(ctx, 24, 23, 18, 18));
  fillAt(ctx, '#34263f', () => pentagon(24, 23, 7, 0.2));
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    fillAt(ctx, '#34263f', () => pentagon(24 + Math.cos(a) * 13, 23 + Math.sin(a) * 13, 4.2, a));
  }
  fillAt(ctx, 'rgba(255, 255, 255, 0.55)', () => ellipse(ctx, 17, 15, 5, 4, -0.4));
  return canvas;
}

export function paintPitch(ctx: Ctx): void {
  grassBase(ctx, W, H, 23, '#91ce86');
  const line = 'rgba(255, 252, 238, 0.94)';

  // Mown turf, clipped to the pitch.
  ctx.save();
  ctx.beginPath();
  rr(ctx, PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top, 26);
  ctx.clip();
  ctx.fillStyle = '#67b96f';
  ctx.fillRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  const stripes = 14;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 ? 'rgba(47, 135, 78, 0.2)' : 'rgba(206, 244, 184, 0.14)';
    ctx.fillRect(PITCH.left + (i / stripes) * (PITCH.right - PITCH.left), PITCH.top, (PITCH.right - PITCH.left) / stripes + 1, PITCH.bottom - PITCH.top);
  }
  fillAt(ctx, 'rgba(198, 168, 108, 0.16)', () => ellipse(ctx, W / 2, CY, 160, 92));
  ctx.restore();

  strokeAt(ctx, line, 5, () => rr(ctx, PITCH.left + 16, PITCH.top + 16, PITCH.right - PITCH.left - 32, PITCH.bottom - PITCH.top - 32, 18));
  strokeAt(ctx, line, 4, () => {
    ctx.moveTo(W / 2, PITCH.top + 16);
    ctx.lineTo(W / 2, PITCH.bottom - 16);
  });
  strokeAt(ctx, line, 4, () => ellipse(ctx, W / 2, CY, 108, 72));
  fillAt(ctx, line, () => ellipse(ctx, W / 2, CY, 6, 6));

  const boxW = 168;
  const boxH = MOUTH * 2 + 116;
  const sixW = 66;
  const sixH = MOUTH * 2;
  strokeAt(ctx, line, 4, () => {
    ctx.rect(PITCH.left + 16, CY - boxH / 2, boxW, boxH);
    ctx.rect(PITCH.right - 16 - boxW, CY - boxH / 2, boxW, boxH);
    ctx.rect(PITCH.left + 16, CY - sixH / 2, sixW, sixH);
    ctx.rect(PITCH.right - 16 - sixW, CY - sixH / 2, sixW, sixH);
  });
  fillAt(ctx, line, () => {
    ellipse(ctx, PITCH.left + 16 + boxW - 38, CY, 5, 5);
    ellipse(ctx, PITCH.right - 16 - boxW + 38, CY, 5, 5);
  });

  // Goal frames with nets.
  const goal = (x0: number, dir: 1 | -1) => {
    const x1 = x0 + 46 * dir;
    const gx = Math.min(x0, x1);
    const gw = Math.abs(x1 - x0);
    fillAt(ctx, 'rgba(255, 252, 238, 0.15)', () => ctx.rect(gx, CY - MOUTH, gw, MOUTH * 2));
    strokeAt(ctx, '#fff8ec', 5, () => ctx.rect(gx, CY - MOUTH, gw, MOUTH * 2));
    strokeAt(ctx, 'rgba(64, 84, 66, 0.5)', 1.5, () => {
      for (let i = 1; i < 8; i += 1) {
        const y = CY - MOUTH + (i / 8) * MOUTH * 2;
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + gw, y);
      }
      for (let i = 1; i < 6; i += 1) {
        const x = gx + (i / 6) * gw;
        ctx.moveTo(x, CY - MOUTH);
        ctx.lineTo(x, CY + MOUTH);
      }
    });
  };
  goal(PITCH.left + 16, 1);
  goal(PITCH.right - 16, -1);

  // Corner flags.
  for (const [x, y] of [
    [PITCH.left + 16, PITCH.top + 16],
    [PITCH.right - 16, PITCH.top + 16],
    [PITCH.left + 16, PITCH.bottom - 16],
    [PITCH.right - 16, PITCH.bottom - 16],
  ] as const) {
    fillAt(ctx, '#8a6748', () => rr(ctx, x - 2, y - 34, 4, 34, 2));
    fillAt(ctx, '#ff6b6b', () => {
      ctx.beginPath();
      ctx.moveTo(x + 2, y - 34);
      ctx.lineTo(x + 30, y - 27);
      ctx.lineTo(x + 2, y - 19);
      ctx.closePath();
      ctx.fill();
    });
  }

  // Touchline furniture: a little stand, bunting and a bench.
  fillAt(ctx, '#e9d7b4', () => rr(ctx, 560, 62, 480, 58, 12));
  fillAt(ctx, '#d2b98d', () => rr(ctx, 580, 108, 440, 12, 5));
  for (let i = 0; i < 6; i += 1) fillAt(ctx, ['#ff8f8a', '#ffc857', '#8dd5c7'][i % 3], () => ellipse(ctx, 610 + i * 78, 88, 12, 12));
  strokeAt(ctx, 'rgba(90, 70, 50, 0.5)', 2, () => {
    ctx.moveTo(240, 128);
    ctx.quadraticCurveTo(800, 172, 1360, 128);
  });
  for (let i = 0; i < 14; i += 1) {
    const t01 = i / 13;
    const x = 240 + (1360 - 240) * t01;
    const y = 128 + Math.sin(Math.PI * t01) * 46;
    fillAt(ctx, ['#ff7a6f', '#ffc857', '#58c7e8', '#a78bfa'][i % 4], () => {
      ctx.beginPath();
      ctx.moveTo(x - 8, y);
      ctx.lineTo(x + 8, y);
      ctx.lineTo(x, y + 20);
      ctx.closePath();
      ctx.fill();
    });
  }
  fillAt(ctx, '#b98a5c', () => rr(ctx, 220, 900, 130, 16, 6));
  fillAt(ctx, '#b98a5c', () => {
    rr(ctx, 232, 916, 10, 20, 3);
    rr(ctx, 328, 916, 10, 20, 3);
  });
  fillAt(ctx, '#b98a5c', () => rr(ctx, 1250, 900, 130, 16, 6));
  fillAt(ctx, '#b98a5c', () => {
    rr(ctx, 1262, 916, 10, 20, 3);
    rr(ctx, 1358, 916, 10, 20, 3);
  });

  hedgeBorder(ctx, W, H, 62, '#4c855a');
  treeBlob(ctx, 130, 210, 54, 4);
  treeBlob(ctx, 1470, 210, 52, 8);
  treeBlob(ctx, 170, 820, 58, 5);
  treeBlob(ctx, 1430, 820, 56, 9);
  flowerPatch(ctx, 290, 260, 80, 3);
  flowerPatch(ctx, 1320, 760, 84, 6);
  vignette(ctx, W, H, 0.22);
}

function lookOf(name: string): Look {
  const member = STAFF.find((s) => s.name === name);
  return member ? { ...member.look, vehicle: 'none' } : { ...DEFAULT_LOOK, vehicle: 'none' };
}

export class FootballRoom extends RoomGame {
  readonly id: GameId = 'game-football';
  readonly title = '⚽ Matchday Pitch';
  readonly width = W;
  readonly height = H;
  override readonly fitCamera = true;
  override readonly bgColor = '#241d36';
  override start: { x: number; y: number };

  private readonly mode: Mode;
  private readonly opponents: string[];
  private readonly mateName: string;
  private readonly aces: TeamAce[] = [];
  private ball!: Phaser.GameObjects.Image;
  private ballPos = { x: W / 2, y: CY };
  private ballVel = { x: 0, y: 0 };
  private ballSpin = 0;
  private you = 0;
  private them = 0;
  private remain = MATCH_SECONDS;
  private phase: 'ready' | 'play' | 'finished' = 'ready';
  private readyUntil = 0;
  private playStartedAt = 0;
  /** False until the opening kick-off has actually started the clock. */
  private opened = false;
  private lastHud = 0;
  private lastKick = 0;
  private finished = false;

  constructor(variant?: string) {
    super();
    this.mode = variant === '2v2' ? '2v2' : '1v1';
    this.opponents = this.mode === '1v1' ? ['Poppy'] : ['Milo', 'Juniper'];
    this.mateName = 'Finn';
    this.start = this.mode === '1v1' ? { x: 620, y: CY } : { x: 520, y: CY + 70 };
  }

  create(): void {
    const scene = this.shell.gameScene;
    addBackdrop(scene, 'football-' + this.mode, W, H, paintPitch);

    scene.add
      .text(W / 2, 40, t('MATCHDAY PITCH'), {
        fontFamily: '"Baloo 2", "Nunito", system-ui, sans-serif',
        fontSize: '34px',
        fontStyle: '800',
        color: '#fff7e2',
        stroke: '#3f5a3a',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(40);

    if (!scene.textures.exists('room-football')) scene.textures.addCanvas('room-football', footballTexture());
    this.ball = scene.add.image(this.ballPos.x, this.ballPos.y, 'room-football').setDepth(this.ballPos.y + 3).setScale(0.78);

    if (this.mode === '1v1') {
      this.addAce(this.opponents[0], 'them', 'field', 1060, CY);
    } else {
      this.addAce(this.mateName, 'you', 'support', 560, 410);
      this.addAce(this.opponents[0], 'them', 'keeper', PITCH.right - 92, CY);
      this.addAce(this.opponents[1], 'them', 'field', 1010, 410);
    }

    // Kick-off countdown armed on first update() — see Flag Dash.
    this.shell.hud(this.hudState());
    scene.cameras.main.fadeIn(280, 16, 26, 18);
    this.shell.toast(
      this.mode === '1v1'
        ? t('Poppy challenges you to 1v1! First to {n} or best score in {s}s.', { n: TARGET_SCORE, s: MATCH_SECONDS })
        : t('Milo and Juniper challenge you and Finn to 2v2! First to {n} or best score in {s}s.', { n: TARGET_SCORE, s: MATCH_SECONDS }),
    );
  }

  private addAce(name: string, team: Team, role: Role, x: number, y: number): void {
    const scene = this.shell.gameScene;
    const look = lookOf(name);
    const actor: Actor = {
      id: 'football-' + team + '-' + name,
      name,
      look,
      npc: true,
      self: false,
      x,
      y,
      dir: team === 'you' ? 'right' : 'left',
      moving: false,
      speed: 210,
      waitUntil: 0,
      mounted: false,
      view: null as unknown as CharacterView,
    };
    const view = new CharacterView(scene, actor);
    actor.view = view;
    this.aces.push({ actor, view, name, team, role, home: { x, y }, kickAt: 0 });
  }

  blockers(): RoomBlock[] {
    return [
      { kind: 'rect', x: PITCH.left + 12, y: CY, w: 34, h: MOUTH * 2 + 18 },
      { kind: 'rect', x: PITCH.right - 12, y: CY, w: 34, h: MOUTH * 2 + 18 },
    ];
  }

  press(): void {
    if (this.phase !== 'play' || this.finished) return;
    const time = this.shell.gameScene.time.now;
    if (time - this.lastKick < 280) return;
    const p = this.shell.player;
    const dx = this.ballPos.x - p.x;
    const dy = this.ballPos.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 112) {
      this.shell.toast(t('Get closer to the ball to kick it.'));
      return;
    }
    this.lastKick = time;
    // Kick the way the visitor is leaning at the ball, with a gentle pull
    // toward goal so a decent approach is rewarded.
    let kx = dx / (d || 1);
    let ky = dy / (d || 1);
    let gx = PITCH.right - 60 - this.ballPos.x;
    let gy = CY - this.ballPos.y;
    const glen = Math.hypot(gx, gy) || 1;
    gx /= glen;
    gy /= glen;
    kx = kx * 0.68 + gx * 0.32;
    ky = ky * 0.68 + gy * 0.32;
    const len = Math.hypot(kx, ky) || 1;
    this.ballVel.x = (kx / len) * 770;
    this.ballVel.y = (ky / len) * 770;
    p.view.hop();
    parkKick(sceneOf(this.shell));
  }

  update(dt: number, time: number): void {
    const p = this.shell.player;
    if (p) {
      // Keep the visitor on the pitch; the shell only clamps to the room.
      p.x = Phaser.Math.Clamp(p.x, PITCH.left + 24, PITCH.right - 24);
      p.y = Phaser.Math.Clamp(p.y, PITCH.top + 30, PITCH.bottom - 16);
    }
    if (this.phase === 'ready' && this.readyUntil === 0) this.readyUntil = time + 2200;
    if (this.phase === 'ready' && time >= this.readyUntil) {
      this.phase = 'play';
      if (!this.opened) {
        this.opened = true;
        this.playStartedAt = time;
        this.remain = MATCH_SECONDS;
      }
      this.shell.toast(t('Kick-off! Space or E kicks the ball.'));
      this.hud();
    }
    if (this.phase === 'play' && !this.finished) {
      this.remain = Math.max(0, MATCH_SECONDS - (time - this.playStartedAt) / 1000);
      this.updateAces(dt, time);
      this.stepBall(dt, time);
      if (this.remain <= 0) this.finishMatch(time, t('The final whistle blows.'));
    }
    this.ball.setPosition(this.ballPos.x, this.ballPos.y).setDepth(this.ballPos.y + 3);
    this.ballSpin += Math.hypot(this.ballVel.x, this.ballVel.y) * dt * 0.012;
    this.ball.setRotation(this.ballSpin);
    for (const ace of this.aces) ace.view.update(time, dt * 1000);
    if (!this.finished && time - this.lastHud > 120) {
      this.lastHud = time;
      this.shell.hud(this.hudState());
    }
  }

  private updateAces(dt: number, time: number): void {
    const b = this.ballPos;
    for (const ace of this.aces) {
      let tx = b.x + 8;
      let ty = b.y;
      if (ace.role === 'keeper') {
        tx = PITCH.right - 94;
        ty = Phaser.Math.Clamp(b.y, CY - MOUTH + 16, CY + MOUTH - 16);
      } else if (ace.team === 'you' && ace.role === 'support') {
        const d = Math.hypot(b.x - ace.actor.x, b.y - ace.actor.y);
        if (b.x < W / 2 + 80 || d < 240) {
          tx = b.x - 12;
          ty = b.y - 10;
        } else {
          tx = W / 2 - 210;
          ty = Phaser.Math.Clamp(b.y - 130, PITCH.top + 70, PITCH.bottom - 70);
        }
      }
      const dx = tx - ace.actor.x;
      const dy = ty - ace.actor.y;
      const d = Math.hypot(dx, dy);
      const nearBall = Math.hypot(b.x - ace.actor.x, b.y - ace.actor.y) < 44;
      if (d > 12 && !nearBall) {
        const speed = ace.role === 'keeper' ? 170 : 206;
        const step = Math.min(d, speed * dt);
        ace.actor.x = Phaser.Math.Clamp(ace.actor.x + (dx / d) * step, PITCH.left + 40, PITCH.right - 40);
        ace.actor.y = Phaser.Math.Clamp(ace.actor.y + (dy / d) * step, PITCH.top + 44, PITCH.bottom - 30);
        const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
        ace.actor.dir = dir;
        ace.view.setDir(dir);
        ace.actor.moving = true;
      } else {
        ace.actor.moving = false;
      }

      if (time >= ace.kickAt && Math.hypot(b.x - ace.actor.x, b.y - ace.actor.y) < 48) {
        ace.kickAt = time + 950 + Math.random() * 550;
        const goalX = ace.team === 'them' ? PITCH.left + 80 : PITCH.right - 80;
        const goalY = CY + (Math.random() * 150 - 75);
        let kx = goalX - b.x;
        let ky = goalY - b.y;
        const len = Math.hypot(kx, ky) || 1;
        kx /= len;
        ky /= len;
        this.ballVel.x = kx * (540 + Math.random() * 130);
        this.ballVel.y = ky * (540 + Math.random() * 130);
        ace.view.hop();
        parkKick(sceneOf(this.shell));
      }
    }
  }

  private stepBall(dt: number, time: number): void {
    const b = this.ballPos;
    const prevX = b.x;
    const prevY = b.y;
    b.x += this.ballVel.x * dt;
    b.y += this.ballVel.y * dt;
    const damp = Math.exp(-0.9 * dt);
    this.ballVel.x *= damp;
    this.ballVel.y *= damp;

    // Goal! Test the crossing of the goal-line plane BEFORE the wall
    // clamp below pins the ball to it (the old check used a threshold
    // beyond the clamp, so goals into the net never registered). The
    // visitor attacks the right-hand goal; the opponents attack the left.
    const mouthY = MOUTH - BALL_R * 0.4;
    const crossY = (line: number): number => prevY + ((b.y - prevY) * (line - prevX)) / (b.x - prevX || 1);
    const lineL = PITCH.left + BALL_R;
    const lineR = PITCH.right - BALL_R;
    if (prevX > lineL && b.x <= lineL && Math.abs(crossY(lineL) - CY) < mouthY) {
      b.x = lineL - 12;
      b.y = crossY(lineL);
      this.scoreGoal('them', time);
      return;
    }
    if (prevX < lineR && b.x >= lineR && Math.abs(crossY(lineR) - CY) < mouthY) {
      b.x = lineR + 12;
      b.y = crossY(lineR);
      this.scoreGoal('you', time);
      return;
    }

    // Otherwise the painted goal frames and touchlines bounce the ball.
    if (b.x < PITCH.left + BALL_R) {
      b.x = PITCH.left + BALL_R;
      this.ballVel.x = Math.abs(this.ballVel.x) * 0.66;
    } else if (b.x > PITCH.right - BALL_R) {
      b.x = PITCH.right - BALL_R;
      this.ballVel.x = -Math.abs(this.ballVel.x) * 0.66;
    }
    if (b.y < PITCH.top + BALL_R) {
      b.y = PITCH.top + BALL_R;
      this.ballVel.y = Math.abs(this.ballVel.y) * 0.66;
    } else if (b.y > PITCH.bottom - BALL_R) {
      b.y = PITCH.bottom - BALL_R;
      this.ballVel.y = -Math.abs(this.ballVel.y) * 0.66;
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
        this.ballVel.x += nx * 120;
        this.ballVel.y += ny * 120;
      }
    };
    collide(this.shell.player);
    for (const ace of this.aces) collide(ace.actor);

    const speed = Math.hypot(this.ballVel.x, this.ballVel.y);
    if (speed > 940) {
      this.ballVel.x = (this.ballVel.x / speed) * 940;
      this.ballVel.y = (this.ballVel.y / speed) * 940;
    } else if (speed < 4) {
      this.ballVel.x = 0;
      this.ballVel.y = 0;
    }
  }

  private scoreGoal(team: Team, time: number): void {
    if (this.phase !== 'play') return;
    if (team === 'you') this.you += 1;
    else this.them += 1;
    const scorer = team === 'you' ? 'You' : this.opponents.length > 1 ? 'Them' : this.opponents[0];
    this.shell.toast(
      team === 'you'
        ? t('GOAL! {score} — lovely finish.', { score: this.you + ' – ' + this.them })
        : t('{name} scores. {score}', { name: scorer, score: this.you + ' – ' + this.them }),
    );
    this.shell.player.view.emote(team === 'you' ? 'jump' : 'laugh');
    this.hud();
    if (this.you >= TARGET_SCORE || this.them >= TARGET_SCORE) {
      this.finishMatch(time, this.you > this.them ? t('First to {n}! What a match.', { n: TARGET_SCORE }) : t('{name} reaches {n} first. Run it back?', { name: this.opponents.join(' & '), n: TARGET_SCORE }));
      return;
    }
    // Back to the centre spot for the restart.
    this.ballPos = { x: W / 2, y: CY };
    this.ballVel = { x: 0, y: 0 };
    const p = this.shell.player;
    p.x = this.start.x;
    p.y = this.start.y;
    for (const ace of this.aces) {
      ace.actor.x = ace.home.x;
      ace.actor.y = ace.home.y;
    }
    this.phase = 'ready';
    this.readyUntil = time + 1400;
    // The 'ready' branch only starts the clock for the opening kick-off.
    this.playStartedAt = time + 1400 - (MATCH_SECONDS - this.remain) * 1000;
  }

  private finishMatch(time: number, extra: string): void {
    if (this.finished) return;
    this.finished = true;
    this.phase = 'finished';
    const won = this.you > this.them;
    const coins = won ? 24 + this.you * 3 : 6 + this.you * 2;
    const prize = won ? (this.mode === '1v1' ? 'medal' : 'trophy') : undefined;
    this.shell.player.view.emote(won ? 'jump' : 'heart');
    this.shell.finish(
      {
        coins,
        score: this.you,
        prize,
        message: won
          ? t('⚽ {score} — you win! {coins} coins and a keepsake for the shelf.', { score: this.you + ' – ' + this.them, coins })
          : t('⚽ {score} — a good match. {coins} coins for the effort.', { score: this.you + ' – ' + this.them, coins }),
      },
      this.you + ' – ' + this.them,
      won ? t('Winners! · {extra}', { extra }) : extra,
    );
  }

  private hud(): void {
    this.shell.hud(this.hudState());
  }

  hudState(): GameHudState {
    const title = '⚽ ' + t('Matchday Pitch') + ' · ' + this.mode;
    if (this.phase === 'finished') {
      return { title, big: this.you + ' – ' + this.them, sub: t('Final whistle — back to the park…'), pct: 1, canStop: false };
    }
    if (this.phase === 'ready') {
      return {
        title,
        big: this.you + ' – ' + this.them,
        sub: this.you === 0 && this.them === 0 ? t('Coach Rafa’s whistle is about to go…') : t('Kick-off!'),
        pct: 0,
        canStop: false,
      };
    }
    return {
      title,
      big: this.you + ' – ' + this.them,
      sub: t('{time}s · first to {n} · Space or E to kick', { time: Math.ceil(this.remain), n: TARGET_SCORE }),
      pct: this.remain / MATCH_SECONDS,
      canStop: true,
      stopLabel: t('Kick'),
    };
  }

  leave(): void {
    if (this.finished) return;
    this.shell.toast(t('You jog off the pitch to the touchline.'));
  }

  override speed(): number {
    return 252;
  }
}

function sceneOf(shell: { gameScene: Phaser.Scene }): Phaser.Scene {
  return shell.gameScene;
}

/** A soft thump for a kick; kept local so the room has no audio dependency. */
function parkKick(scene: Phaser.Scene): void {
  const cam = scene.cameras?.main;
  if (cam) cam.shake(70, 0.0016);
}
