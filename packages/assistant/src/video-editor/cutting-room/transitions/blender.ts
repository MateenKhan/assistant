import { createProgram, createTexture, renderShader, setupQuad, uploadTexture, type AccentColours, type Gl, type ShaderProgram } from '../third-party/hyperframes/webgl';
import { transitionRow } from './transition-table';

export type BlendContext = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
export type BlendSource = OffscreenCanvas | HTMLCanvasElement | ImageBitmap;
export type BlendTarget = { readonly context: BlendContext; readonly width: number; readonly height: number };
export type BlendCanvas = OffscreenCanvas | HTMLCanvasElement;
export type BlendPath = 'webgl' | 'plain';

export type Blender = {
  readonly blend: (target: BlendTarget, from: BlendSource, to: BlendSource, kind: string, progress: number) => BlendPath;
  readonly dispose: () => void;
};

type GlState = { readonly gl: Gl; readonly quad: WebGLBuffer; readonly from: WebGLTexture; readonly to: WebGLTexture; readonly programs: Map<string, ShaderProgram | null> };

const FULL_ALPHA = 1;
const GL_OPTIONS: WebGLContextAttributes = { premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false };

export function plainDissolve(target: BlendTarget, from: BlendSource, to: BlendSource, progress: number): BlendPath {
  const { context, width, height } = target;
  context.drawImage(from, 0, 0, width, height);
  context.globalAlpha = Math.min(FULL_ALPHA, Math.max(0, progress));
  context.drawImage(to, 0, 0, width, height);
  context.globalAlpha = FULL_ALPHA;
  return 'plain';
}

function glStateOn(canvas: BlendCanvas): GlState | null {
  const gl = canvas.getContext('webgl', GL_OPTIONS) as Gl | null;
  if (!gl) return null;
  const quad = setupQuad(gl);
  const from = createTexture(gl);
  const to = createTexture(gl);
  if (!quad || !from || !to) return null;
  return { gl, quad, from, to, programs: new Map() };
}

function programFor(state: GlState, kind: string): ShaderProgram | null {
  if (state.programs.has(kind)) return state.programs.get(kind) ?? null;
  const shader = transitionRow(kind)?.shader ?? null;
  const program = shader ? createProgram(state.gl, shader) : null;
  state.programs.set(kind, program);
  return program;
}

export function createBlender(makeCanvas: (width: number, height: number) => BlendCanvas, accents: AccentColours): Blender {
  let canvas: BlendCanvas | null = null;
  let state: GlState | null = null;
  let unavailable = false;
  let lost = false;

  const ready = (width: number, height: number): GlState | null => {
    if (unavailable || lost) return null;
    if (!canvas) {
      canvas = makeCanvas(width, height);
      canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        lost = true;
        state = null;
      });
      canvas.addEventListener('webglcontextrestored', () => {
        lost = false;
      });
    }
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    state ??= glStateOn(canvas);
    if (!state) unavailable = true;
    return state;
  };

  return {
    blend(target, from, to, kind, progress) {
      const now = ready(target.width, target.height);
      const program = now ? programFor(now, kind) : null;
      if (!now || !program || !canvas || now.gl.isContextLost()) return plainDissolve(target, from, to, progress);
      uploadTexture(now.gl, now.from, from);
      uploadTexture(now.gl, now.to, to);
      renderShader(now.gl, now.quad, program, { from: now.from, to: now.to }, progress, accents, target.width, target.height);
      target.context.drawImage(canvas, 0, 0, target.width, target.height);
      return 'webgl';
    },
    dispose() {
      if (state) {
        for (const program of state.programs.values()) if (program) state.gl.deleteProgram(program.program);
        state.gl.deleteTexture(state.from);
        state.gl.deleteTexture(state.to);
        state.gl.deleteBuffer(state.quad);
      }
      state = null;
      canvas = null;
    },
  };
}
