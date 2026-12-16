export type Gl = WebGLRenderingContext;

export type Rgb = readonly [number, number, number];

export type AccentColours = { readonly accent: Rgb; readonly dark: Rgb; readonly bright: Rgb };

export const VERTEX_SOURCE = 'attribute vec2 a_pos; varying vec2 v_uv; void main(){v_uv=a_pos*0.5+0.5; v_uv.y=1.0-v_uv.y; gl_Position=vec4(a_pos,0,1);}';

const QUAD_CORNERS = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
const QUAD_VERTICES = 4;
const COMPONENTS_PER_VERTEX = 2;
const FROM_UNIT = 0;
const TO_UNIT = 1;

type Locations = {
  readonly from: WebGLUniformLocation | null;
  readonly to: WebGLUniformLocation | null;
  readonly progress: WebGLUniformLocation | null;
  readonly resolution: WebGLUniformLocation | null;
  readonly accent: WebGLUniformLocation | null;
  readonly accentDark: WebGLUniformLocation | null;
  readonly accentBright: WebGLUniformLocation | null;
  readonly position: number;
};

export type ShaderProgram = { readonly program: WebGLProgram; readonly at: Locations };

export function setupQuad(gl: Gl): WebGLBuffer | null {
  const buffer = gl.createBuffer();
  if (!buffer) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, QUAD_CORNERS, gl.STATIC_DRAW);
  return buffer;
}

function compiled(gl: Gl, source: string, type: number): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

export function createProgram(gl: Gl, fragmentSource: string): ShaderProgram | null {
  const vertex = compiled(gl, VERTEX_SOURCE, gl.VERTEX_SHADER);
  const fragment = compiled(gl, fragmentSource, gl.FRAGMENT_SHADER);
  const program = vertex && fragment ? gl.createProgram() : null;
  if (program && vertex && fragment) {
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
  }
  if (vertex) gl.deleteShader(vertex);
  if (fragment) gl.deleteShader(fragment);
  if (!program) return null;
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return {
    program,
    at: {
      from: gl.getUniformLocation(program, 'u_from'),
      to: gl.getUniformLocation(program, 'u_to'),
      progress: gl.getUniformLocation(program, 'u_progress'),
      resolution: gl.getUniformLocation(program, 'u_resolution'),
      accent: gl.getUniformLocation(program, 'u_accent'),
      accentDark: gl.getUniformLocation(program, 'u_accent_dark'),
      accentBright: gl.getUniformLocation(program, 'u_accent_bright'),
      position: gl.getAttribLocation(program, 'a_pos'),
    },
  };
}

export function createTexture(gl: Gl): WebGLTexture | null {
  const texture = gl.createTexture();
  if (!texture) return null;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return texture;
}

export function uploadTexture(gl: Gl, texture: WebGLTexture, source: TexImageSource): void {
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
}

export function renderShader(gl: Gl, quad: WebGLBuffer, shader: ShaderProgram, textures: { readonly from: WebGLTexture; readonly to: WebGLTexture }, progress: number, colours: AccentColours, width: number, height: number): void {
  const { program, at } = shader;
  gl.viewport(0, 0, width, height);
  gl.useProgram(program);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, textures.from);
  gl.uniform1i(at.from, FROM_UNIT);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, textures.to);
  gl.uniform1i(at.to, TO_UNIT);
  gl.uniform1f(at.progress, progress);
  gl.uniform2f(at.resolution, width, height);
  gl.uniform3f(at.accent, colours.accent[0], colours.accent[1], colours.accent[2]);
  gl.uniform3f(at.accentDark, colours.dark[0], colours.dark[1], colours.dark[2]);
  gl.uniform3f(at.accentBright, colours.bright[0], colours.bright[1], colours.bright[2]);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.enableVertexAttribArray(at.position);
  gl.vertexAttribPointer(at.position, COMPONENTS_PER_VERTEX, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, QUAD_VERTICES);
}
