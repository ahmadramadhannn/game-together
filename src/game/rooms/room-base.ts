import Phaser from 'phaser';
import type { Actor } from '../character-view';
import type { Look } from '../../shared/protocol';
import type { GameHudState } from '../park';
import type { ItemKind } from '../../shared/protocol';
import type { GameId } from '../games/booths';

/**
 * A game room is a self-contained little scene: its own painted world, its own
 * camera and its own rules. The park only decides which room to open and what
 * the visitor walks home with.
 */

export interface RoomResult {
  coins: number;
  /** A prize item won in the room, if any. */
  prize?: ItemKind;
  /** Headline score where the game has one (stars, %, goals). */
  score?: number;
  /** Course time in ms where the game is against the clock. */
  timeMs?: number;
  /** Copy the park shows once the visitor is back outside. */
  message: string;
}

export interface RoomLaunchData {
  id: GameId;
  /** Optional mode for rooms that offer more than one (football 1v1/2v2). */
  variant?: string;
  look: Look;
  name: string;
  hud(state: GameHudState | null): void;
  done(result: RoomResult): void;
  toast(text: string): void;
}

export interface RoomBlockRect {
  kind: 'rect';
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface RoomBlockCircle {
  kind: 'circle';
  x: number;
  y: number;
  r: number;
}
export type RoomBlock = RoomBlockRect | RoomBlockCircle;

export interface RoomShellView {
  gameScene: Phaser.Scene;
  readonly width: number;
  readonly height: number;
  readonly player: Actor;
  hud(state: GameHudState): void;
  toast(text: string): void;
  /** Close the room at once with no reward — the visitor walks out (through a door, say). */
  leaveToPark(): void;
  setPlayerScale(x: number, y: number): void;
  finish(result: RoomResult, head: string, sub: string): void;
  readonly elapsed: number;
}

export abstract class RoomGame {
  abstract readonly id: GameId;
  abstract readonly title: string;
  /** The painted size of the room in world pixels. */
  abstract readonly width: number;
  abstract readonly height: number;
  /** Where the visitor steps in. */
  readonly start = { x: 200, y: 200 };
  /** Fit the whole room on screen instead of following the visitor. */
  readonly fitCamera: boolean = false;
  /** Fills the letterbox around a fitted room. */
  readonly bgColor: string = '#241d36';
  protected shell!: RoomShellView;
  /** The visitor is being walked by the room (intro, reward dance). */
  protected locked = false;

  attach(shell: RoomShellView): void {
    this.shell = shell;
  }

  /** Paint the room and place its props. Runs once when the room opens. */
  abstract create(): void;
  abstract update(dt: number, time: number): void;

  /** Space / E / the HUD action button. */
  press(): void {}

  /** Esc / the panel's ✕. Override for a goodbye animation. */
  leave(): void {}

  /** Walls the visitor cannot walk through. */
  blockers(): RoomBlock[] {
    return [];
  }

  movementLocked(): boolean {
    return this.locked;
  }

  /** Room-specific walking speed in px/s. */
  speed(): number {
    return 258;
  }

  /** True while the visitor is in water (the shell squashes the sprite). */
  swimming(): boolean {
    return false;
  }

  abstract hudState(): GameHudState;
}
