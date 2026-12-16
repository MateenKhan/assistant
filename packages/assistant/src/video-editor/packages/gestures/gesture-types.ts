export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface PointerSample {
  readonly pointerId: number;
  readonly x: number;
  readonly y: number;
}

export interface Placement {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly rotation: number;
}

export interface GestureChange {
  readonly moveX: number;
  readonly moveY: number;
  readonly scale: number;
  readonly turn: number;
  readonly pivotX: number;
  readonly pivotY: number;
}

export const NO_CHANGE: GestureChange = { moveX: 0, moveY: 0, scale: 1, turn: 0, pivotX: 0, pivotY: 0 };
