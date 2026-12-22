// A three-pass depth of field in WebGL 2, without dependencies.
//
//   1 prefilter  half size: the photograph, with its signed circle of confusion
//   2 gather     half size: a disc of samples, nearer planes spill over farther
//   3 compose    full size: the sharp photograph where it is in focus
//
// Colours go through untouched: no tone mapping, no gamma, no grading. One
// context, three programs and two targets are reused by every scene.

const vertex = `#version 300 es
out vec2 v_screen;
void main() {
  // One triangle that covers the viewport, no buffers.
  vec2 position = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v_screen = position;
  gl_Position = vec4(position * 2.0 - 1.0, 0.0, 1.0);
}`;

const common = `#version 300 es
precision highp float;
in vec2 v_screen;
out vec4 color;
uniform sampler2D u_image;
uniform sampler2D u_depth;
uniform vec2 u_coverScale;
uniform vec2 u_coverOffset;
uniform vec2 u_centre;
uniform vec4 u_signature;
uniform float u_focus;
uniform float u_aperture;
uniform float u_dolly;

// Screen (origin bottom left) to the photograph (origin top left), as
// object-fit: cover would place it, with nearer planes slightly enlarged.
vec2 photoUv(out float disparity) {
  vec2 uv = u_coverOffset + vec2(v_screen.x, 1.0 - v_screen.y) * u_coverScale;
  disparity = texture(u_depth, uv).r;
  // The right edge stays put: it carries the signature.
  float move = u_dolly * disparity * (1.0 - smoothstep(0.86, 0.96, uv.x));
  return u_centre + (uv - u_centre) / (1.0 + move);
}

// The white letters of the author's signature.
float letters(vec2 uv, vec3 rgb) {
  float inside = step(u_signature.x, uv.x) * step(uv.x, u_signature.z)
    * step(u_signature.y, uv.y) * step(uv.y, u_signature.w);
  return inside * smoothstep(0.72, 0.86, dot(rgb, vec3(0.2126, 0.7152, 0.0722)));
}

// Signed circle of confusion, -1..1: positive in front of the focal plane.
float confusion(float disparity) {
  return u_aperture * (disparity - u_focus);
}`;

const prefilter = `${common}
void main() {
  float disparity;
  vec2 uv = photoUv(disparity);
  vec3 rgb = texture(u_image, uv).rgb;
  // The letters count as sharp, so they never smear into their surroundings.
  color = vec4(rgb, 0.5 + 0.5 * confusion(disparity) * (1.0 - letters(uv, rgb)));
}`;

const gather = `#version 300 es
precision highp float;
in vec2 v_screen;
out vec4 color;
uniform sampler2D u_source;
uniform float u_radius; // largest blur, in pixels of this pass

const int SAMPLES = 40;
const float GOLDEN_ANGLE = 2.39996323;

void main() {
  vec2 texel = 1.0 / vec2(textureSize(u_source, 0));
  vec4 centre = texture(u_source, v_screen);
  float own = centre.a * 2.0 - 1.0;
  vec3 sum = centre.rgb;
  float total = 1.0;
  float spill = 0.0;
  for (int i = 0; i < SAMPLES; i++) {
    float distance = sqrt((float(i) + 0.5) / float(SAMPLES)) * u_radius;
    float angle = float(i) * GOLDEN_ANGLE;
    vec4 sampled = texture(u_source, v_screen + vec2(cos(angle), sin(angle)) * distance * texel);
    float theirs = sampled.a * 2.0 - 1.0;
    // Something behind cannot spill further than this pixel is already blurred;
    // something in front spreads as far as its own blur.
    float reach = theirs < own - 0.02 ? min(abs(theirs), abs(own)) : abs(theirs);
    float weight = clamp(reach * u_radius - distance + 1.0, 0.0, 1.0);
    sum += sampled.rgb * weight;
    total += weight;
    if (theirs > own + 0.05) spill = max(spill, theirs * weight);
  }
  color = vec4(sum / total, max(abs(own), spill));
}`;

const compose = `${common}
uniform sampler2D u_blurred;
uniform float u_radius; // largest blur, in pixels of the canvas
void main() {
  float disparity;
  vec2 uv = photoUv(disparity);
  vec3 sharp = texture(u_image, uv).rgb;
  vec4 blurred = texture(u_blurred, v_screen);
  float amount = max(abs(confusion(disparity)), blurred.a);
  // The signature stays as printed, whatever is in focus behind it.
  float mixed = smoothstep(0.6, 2.2, amount * u_radius) * (1.0 - letters(uv, sharp));
  color = vec4(mix(sharp, blurred.rgb, mixed), 1.0);
}`;

const sharedUniforms = ["u_image", "u_depth", "u_coverScale", "u_coverOffset", "u_centre", "u_signature", "u_focus", "u_aperture", "u_dolly"];

type Program = { handle: WebGLProgram; uniforms: Record<string, WebGLUniformLocation | null> };
type Target = { texture: WebGLTexture; framebuffer: WebGLFramebuffer };
export type SceneTextures = { image: WebGLTexture; depth: WebGLTexture };

export type DrawParameters = {
  coverScale: readonly [number, number];
  coverOffset: readonly [number, number];
  centre: readonly [number, number];
  signature: readonly [number, number, number, number];
  focus: number;
  aperture: number;
  dolly: number;
  /** Largest blur radius in canvas pixels. */
  radius: number;
};

export type DepthRenderer = {
  upload: (image: TexImageSource, depth: TexImageSource) => Promise<SceneTextures | null>;
  release: (textures: SceneTextures) => void;
  /** Sizes the canvas and its render targets. False: nothing can be drawn at this size. */
  resize: (width: number, height: number) => boolean;
  /** False when the canvas does not hold a valid frame and must not be shown. */
  draw: (textures: SceneTextures, parameters: DrawParameters) => boolean;
  dispose: () => void;
};

/**
 * Waits for the GPU without blocking the page: asking a question it cannot
 * answer yet stalls the main thread. False if the context dies first.
 */
async function until(gl: WebGL2RenderingContext, done: () => boolean) {
  for (let attempt = 0; attempt < 600; attempt++) {
    if (gl.isContextLost()) return false;
    if (done()) return true;
    await new Promise((resolve) => setTimeout(resolve, 16));
  }
  return false;
}

/** Starts compiling and linking; nothing is asked about the result yet. */
function link(gl: WebGL2RenderingContext, fragment: string): WebGLProgram | null {
  const program = gl.createProgram();
  const shaders = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const;
  for (const [type, source] of shaders) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return program;
}

async function compile(gl: WebGL2RenderingContext, fragments: readonly (readonly [string, string[]])[]): Promise<Program[] | null> {
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const handles = fragments.map(([fragment]) => link(gl, fragment));
  const discard = () => {
    for (const handle of handles) gl.deleteProgram(handle);
    return null;
  };
  if (handles.some((handle) => !handle)) return discard();
  if (parallel && !(await until(gl, () => handles.every((handle) => gl.getProgramParameter(handle!, parallel.COMPLETION_STATUS_KHR))))) return discard();
  // A shader that does not compile shows up here, as a failed link.
  if (!handles.every((handle) => gl.getProgramParameter(handle!, gl.LINK_STATUS))) return discard();
  return fragments.map(([, names], index) => ({
    handle: handles[index]!,
    uniforms: Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(handles[index]!, name)])),
  }));
}

function texture(gl: WebGL2RenderingContext, minify: number) {
  const handle = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, handle);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, minify);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return handle;
}

/** Null when this browser cannot draw it well: the DOM photograph remains. */
export async function createDepthRenderer(canvas: HTMLCanvasElement): Promise<DepthRenderer | null> {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
    // Drawn only when something changes: the last frame has to stay put.
    preserveDrawingBuffer: true,
    // A software rasteriser would cost more than the effect is worth.
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;

  const programs = await compile(gl, [
    [prefilter, sharedUniforms],
    [gather, ["u_source", "u_radius"]],
    [compose, [...sharedUniforms, "u_blurred", "u_radius"]],
  ]);
  if (!programs) {
    // Nothing will use this context: hand it back now.
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return null;
  }
  const [first, second, third] = programs;

  let targets: Target[] = [];
  let halfWidth = 0;
  let halfHeight = 0;
  const vertexArray = gl.createVertexArray();

  const dropTargets = () => {
    for (const target of targets) {
      gl.deleteTexture(target.texture);
      gl.deleteFramebuffer(target.framebuffer);
    }
    targets = [];
    halfWidth = halfHeight = 0;
  };

  /** False when a target cannot be rendered to; then none is left allocated. */
  const sizeTargets = (width: number, height: number) => {
    if (width === halfWidth && height === halfHeight) return true;
    dropTargets();
    for (let index = 0; index < 2; index++) {
      const handle = texture(gl, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      const framebuffer = gl.createFramebuffer();
      targets.push({ texture: handle, framebuffer });
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, handle, 0);
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (status !== gl.FRAMEBUFFER_COMPLETE) {
        dropTargets();
        return false;
      }
    }
    halfWidth = width;
    halfHeight = height;
    return true;
  };

  const bind = (unit: number, handle: WebGLTexture) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, handle);
  };

  const shared = (program: Program, textures: SceneTextures, p: DrawParameters) => {
    const u = program.uniforms;
    gl.useProgram(program.handle);
    bind(0, textures.image);
    bind(1, textures.depth);
    gl.uniform1i(u.u_image!, 0);
    gl.uniform1i(u.u_depth!, 1);
    gl.uniform2f(u.u_coverScale!, p.coverScale[0], p.coverScale[1]);
    gl.uniform2f(u.u_coverOffset!, p.coverOffset[0], p.coverOffset[1]);
    gl.uniform2f(u.u_centre!, p.centre[0], p.centre[1]);
    gl.uniform4f(u.u_signature!, ...p.signature);
    gl.uniform1f(u.u_focus!, p.focus);
    gl.uniform1f(u.u_aperture!, p.aperture);
    gl.uniform1f(u.u_dolly!, p.dolly);
  };

  return {
    async upload(image, depth) {
      gl.activeTexture(gl.TEXTURE0);
      const photograph = texture(gl, gl.LINEAR_MIPMAP_LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      const map = texture(gl, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, depth);
      // Once the GPU is done, asking for errors costs nothing.
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const done = fence !== null && (await until(gl, () => gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED));
      gl.deleteSync(fence);
      if (!done || gl.getError() !== gl.NO_ERROR) {
        gl.deleteTexture(photograph);
        gl.deleteTexture(map);
        return null;
      }
      return { image: photograph, depth: map };
    },
    release(textures) {
      gl.deleteTexture(textures.image);
      gl.deleteTexture(textures.depth);
    },
    resize(width, height) {
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      // A browser short of memory hands out a smaller buffer, which would crop.
      if (gl.drawingBufferWidth !== width || gl.drawingBufferHeight !== height) return false;
      return sizeTargets(Math.max(1, width >> 1), Math.max(1, height >> 1));
    },
    draw(textures, p) {
      const { width, height } = canvas;
      const [source, blurred] = targets;
      if (!source || !blurred) return false;
      gl.bindVertexArray(vertexArray);

      gl.viewport(0, 0, halfWidth, halfHeight);
      gl.bindFramebuffer(gl.FRAMEBUFFER, source.framebuffer);
      shared(first, textures, p);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, blurred.framebuffer);
      gl.useProgram(second.handle);
      bind(2, source.texture);
      gl.uniform1i(second.uniforms.u_source!, 2);
      gl.uniform1f(second.uniforms.u_radius!, p.radius / 2);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      shared(third, textures, p);
      bind(2, blurred.texture);
      gl.uniform1i(third.uniforms.u_blurred!, 2);
      gl.uniform1f(third.uniforms.u_radius!, p.radius);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // Every frame, because a target or a program can stop being valid between
      // two frames of the same size. The question makes the page wait for the GPU
      // process, once per frame drawn: nothing is asked while nothing changes.
      // A lost context reports its error only once, so it is asked separately.
      return gl.getError() === gl.NO_ERROR && !gl.isContextLost();
    },
    dispose() {
      dropTargets();
      gl.deleteVertexArray(vertexArray);
      for (const program of [first, second, third]) gl.deleteProgram(program.handle);
    },
  };
}
