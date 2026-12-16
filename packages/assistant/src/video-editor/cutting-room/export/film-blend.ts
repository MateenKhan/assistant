import type { AccentColours } from '../third-party/hyperframes/webgl';
import { createBlender, type BlendCanvas } from '../transitions/blender';
import type { MaterialBlend, Surface } from './draw-plan';
import type { FrameBlend } from './frame-plan';

export type FilmBlends = { readonly at: (blend: FrameBlend) => MaterialBlend; readonly dispose: () => void };

export function filmBlend(makeCanvas: (width: number, height: number) => BlendCanvas, accents: AccentColours, makeSides: () => readonly [() => Surface, () => Surface]): FilmBlends {
  const blender = createBlender(makeCanvas, accents);
  let sides: readonly [() => Surface, () => Surface] | null = null;
  const both = (): readonly [Surface, Surface] => {
    sides ??= makeSides();
    return [sides[0](), sides[1]()];
  };
  return {
    at: (blend) => ({
      sides: both,
      into: (target, from, to) => {
        target.context.clearRect(0, 0, target.width, target.height);
        blender.blend(target, from.context.canvas, to.context.canvas, blend.kind, blend.progress);
      },
    }),
    dispose: () => blender.dispose(),
  };
}
