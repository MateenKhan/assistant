export type TextGestureChange = {
  readonly moveX: number;
  readonly moveY: number;
  readonly scale: number;
  readonly turn: number;
  readonly pivotX: number;
  readonly pivotY: number;
};

export type ScreenPlacement = {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly rotation: number;
};

export type TextGestureUpdate = {
  readonly change: TextGestureChange;
  readonly pointerCount: number;
};

export type TextGestureCallbacks = {
  readonly onStart?: (update: TextGestureUpdate) => void;
  readonly onChange?: (update: TextGestureUpdate) => void;
  readonly onEnd?: (update: TextGestureUpdate) => void;
  readonly onCancel?: (update: TextGestureUpdate) => void;
  readonly onTap?: (update: TextGestureUpdate) => void;
};

export type TextGestures = {
  readonly bind: (element: HTMLElement, callbacks: TextGestureCallbacks) => () => void;
  readonly apply: (start: ScreenPlacement, change: TextGestureChange) => ScreenPlacement;
};

let installed: TextGestures | null = null;

export function installTextGestures(gestures: TextGestures): void {
  installed = gestures;
}

export function textGestures(): TextGestures | null {
  return installed;
}
