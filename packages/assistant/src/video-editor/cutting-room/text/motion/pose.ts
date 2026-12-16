export interface Pose {
  x: number;
  y: number;
  turn: number;
  scaleX: number;
  scaleY: number;
  skewX: number;
  skewY: number;
  alpha: number;
  blur: number;
  glow: number;
  hidden: boolean;
}

export function restingPose(): Pose {
  return { x: 0, y: 0, turn: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, alpha: 1, blur: 0, glow: 0, hidden: false };
}

export function rest(pose: Pose): Pose {
  pose.x = 0;
  pose.y = 0;
  pose.turn = 0;
  pose.scaleX = 1;
  pose.scaleY = 1;
  pose.skewX = 0;
  pose.skewY = 0;
  pose.alpha = 1;
  pose.blur = 0;
  pose.glow = 0;
  pose.hidden = false;
  return pose;
}

export function isResting(pose: Pose): boolean {
  return pose.x === 0 && pose.y === 0 && pose.turn === 0 && pose.scaleX === 1 && pose.scaleY === 1 && pose.skewX === 0 && pose.skewY === 0 && pose.alpha === 1 && pose.blur === 0 && pose.glow === 0 && !pose.hidden;
}
