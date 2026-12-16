import type { GestureChange } from './gesture-types';

export function composeChanges(first: GestureChange, then: GestureChange): GestureChange {
  const cos = Math.cos(then.turn) * then.scale;
  const sin = Math.sin(then.turn) * then.scale;
  const dx = first.pivotX + first.moveX - then.pivotX;
  const dy = first.pivotY + first.moveY - then.pivotY;
  return {
    pivotX: first.pivotX,
    pivotY: first.pivotY,
    scale: first.scale * then.scale,
    turn: first.turn + then.turn,
    moveX: then.pivotX + cos * dx - sin * dy + then.moveX - first.pivotX,
    moveY: then.pivotY + sin * dx + cos * dy + then.moveY - first.pivotY,
  };
}
