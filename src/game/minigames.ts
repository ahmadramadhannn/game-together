import Phaser from 'phaser';
import type { ActionPrompt, GameHudState } from './park';
import { BOOTH_LIST, GAME_BOOTHS, standMarkerTexture, boothTexture, type BoothGuide, type GameBoothDef, type GameId } from './games/booths';
import { boothPreviewCanvas } from './games/previews';
import { openModal } from '../ui/modal';
import { t } from '../i18n';

/** The slice of the park the booths need: a scene, a toast and the room door. */
export interface MiniGameHost {
  scene: Phaser.Scene;
  toast(text: string): void;
  setGame(state: GameHudState | null): void;
  enterRoom(id: GameId): void;
  quitRoom(): void;
  refreshPrompt(): void;
}

export interface MiniPrompt {
  prompt: ActionPrompt;
  d: number;
  priority?: boolean;
}

/**
 * The park-side half of the games: painted kiosks, their doormats and the
 * prompt that steps through the door. Each game itself lives in its own room
 * scene, so nothing here knows how a game is played.
 */
export class MiniGames {
  private readonly host: MiniGameHost;
  private readonly mats = new Map<GameId, Phaser.GameObjects.Image>();
  private ring?: Phaser.GameObjects.Image;
  private ringTween?: Phaser.Tweens.Tween;
  private highlight: GameId | null = null;
  private hover = 0;

  constructor(host: MiniGameHost) {
    this.host = host;
  }

  build(): void {
    const scene = this.host.scene;
    for (const def of BOOTH_LIST) {
      const key = 'booth-' + def.id;
      if (scene.textures.exists(key)) scene.textures.remove(key);
      scene.textures.addCanvas(key, boothTexture(def));
      scene.add.image(def.x, def.y, key).setOrigin(0.5, 1).setDepth(def.y);

      const matKey = 'booth-mat-' + def.id;
      if (scene.textures.exists(matKey)) scene.textures.remove(matKey);
      scene.textures.addCanvas(matKey, standMarkerTexture(def.accent));
      const mat = scene.add.image(def.standX, def.standY, matKey).setOrigin(0.5, 0.5).setDepth(def.standY - 6).setAlpha(0.92);
      this.mats.set(def.id, mat);
      scene.tweens.add({
        targets: mat,
        alpha: 0.65,
        duration: 1500 + Math.random() * 500,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  /** A pulsing ring under the kiosk the visitor is close enough to enter. */
  update(_dt: number, time: number): void {
    const def = this.highlight ? GAME_BOOTHS[this.highlight] : null;
    if (!def) {
      if (this.ring) {
        this.ringTween?.remove();
        this.ring.destroy();
        this.ring = undefined;
        this.ringTween = undefined;
      }
      this.hover = 0;
      return;
    }
    if (!this.ring) {
      const scene = this.host.scene;
      if (!scene.textures.exists('booth-ring')) {
        const { canvas, ctx } = ringCanvas();
        scene.textures.addCanvas('booth-ring', canvas);
      }
      this.ring = scene.add.image(def.standX, def.standY, 'booth-ring').setOrigin(0.5).setDepth(def.standY - 7);
      this.ringTween = scene.tweens.add({
        targets: this.ring,
        scaleX: 1.12,
        scaleY: 1.12,
        alpha: 0.7,
        duration: 640,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
    this.ring.setPosition(def.standX, def.standY).setDepth(def.standY - 7);
    this.hover = time;
  }

  promptFor(x: number, y: number): MiniPrompt | null {
    let best: GameBoothDef | null = null;
    let bestD = Infinity;
    for (const def of BOOTH_LIST) {
      const d = Math.hypot(def.standX - x, def.standY - y);
      if (d < def.radius && d < bestD) {
        bestD = d;
        best = def;
      }
    }
    if (!best) {
      this.highlight = null;
      return null;
    }
    this.highlight = best.id;
    return {
      d: bestD,
      prompt: { kind: 'play', label: t('Check out {name}', { name: t(best.name) }), target: best.id, icon: best.icon },
    };
  }

  /** A press at a booth opens its guide; Play inside it goes through the door. */
  handlePlayTarget(target: string): boolean {
    const def = (GAME_BOOTHS as Record<string, GameBoothDef | undefined>)[target];
    if (!def) return false;
    openModal({
      title: `${def.icon} ${t(def.name)}`,
      body: guideBody(def.guide),
      visual: boothPreviewCanvas(def.id, def.accent),
      actions: [
        { label: t('Not now'), secondary: true },
        {
          label: t('Play now'),
          primary: true,
          onClick: () => {
            this.host.setGame(null);
            this.host.enterRoom(def.id);
          },
        },
      ],
    });
    return true;
  }

  isGameActive(): boolean {
    return false;
  }

  isMovementLocked(): boolean {
    return false;
  }

  handleMovement(): boolean {
    return false;
  }

  pressAction(): void {}

  quitGame(): boolean {
    this.host.quitRoom();
    return true;
  }
}

function guideBody(guide: BoothGuide): string {
  const list = (items: string[]) => `<ul>${items.map((item) => `<li>${t(item)}</li>`).join('')}</ul>`;
  return `
    <p>${t(guide.summary)}</p>
    <p><strong>${t('How it looks.')}</strong> ${t(guide.looks)}</p>
    <p><strong>${t('How to play.')}</strong></p>${list(guide.howToPlay)}
    <p><strong>${t('Controls.')}</strong></p>${list(guide.controls)}
    <p><strong>${t('Goal.')}</strong> ${t(guide.goal)}</p>
  `;
}

function ringCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 150;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.beginPath();
  ctx.ellipse(120, 78, 98, 46, 0, 0, Math.PI * 2);
  const grad = ctx.createRadialGradient(120, 78, 40, 120, 78, 100);
  grad.addColorStop(0, 'rgba(255, 246, 214, 0)');
  grad.addColorStop(0.72, 'rgba(255, 246, 214, 0.35)');
  grad.addColorStop(1, 'rgba(255, 246, 214, 0)');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 64, 48, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(120, 78, 96, 44, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 9]);
  ctx.beginPath();
  ctx.ellipse(120, 78, 88, 39, 0, 0, Math.PI * 2);
  ctx.stroke();
  return { canvas, ctx };
}
