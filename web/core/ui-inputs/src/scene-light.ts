/**
 * The light of a scene: a field of one colour, lit as if it fell on pleated cloth. It is drawn on the canvas of the
 * scene in the colour the stylesheet gives it, so a brand or a theme changes it without code. One graphics context,
 * made at the first scene, draws them all: a browser keeps only a few. Where there is none (a server, a blocked
 * GPU) the canvas stays unmarked and the background of the stylesheet shows.
 */
export interface SceneLightOptions {
  /** Which folds to draw: any number, always the same drawing for the same number. */
  readonly seed: number;
  /** Lets the folds drift in when the scene comes into view. */
  readonly live: boolean;
}
export interface SceneLight {
  update(options: SceneLightOptions): void;
  destroy(): void;
}

/** Motion that starts by itself ends within five seconds (WCAG 2.2.2). */
const SETTLE_MS = 4800;
const FRAME_MS = 40;
const DRIFT = 0.55;
/** The cloth is soft: a larger drawing would only cost more. */
const MAX_SIDE = 1600;

/** Where the drift is after a time in view: it slows down to 0, the frame of a still scene. */
export function sceneTime(elapsed: number): number {
  const left = Math.max(0, 1 - elapsed / SETTLE_MS);
  return left === 0 ? 0 : -DRIFT * left ** 3;
}

const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAGMENT = `precision highp float;
uniform vec2 size;uniform vec3 base;uniform float seed,time;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*size)/max(size.x*.7,size.y);
  float a=-.62;uv=mat2(cos(a),-sin(a),sin(a),cos(a))*uv;
  float bend=noise(uv*vec2(.9,1.3)+seed)*1.5+noise(uv*2.1-seed+time)*.35;
  float across=uv.x*2.2+bend;
  // Each pleat rises slowly and drops sharply, so its crest catches the light.
  float fold=fract(across);
  float crest=pow(fold,4.)*(1.-smoothstep(.965,1.,fold));
  float fine=pow(.5+.5*sin(across*31.+noise(uv*5.+seed)*3.),6.)*.10;
  float pool=smoothstep(.25,.85,noise(uv*1.25+seed*1.7+time*.6));
  float light=crest*(.18+.95*pool)+fine*pool+fold*.07;
  vec3 c=mix(base*.62,base,.35+.65*fold);
  c=mix(c,mix(base,vec3(1.),.8),clamp(light,0.,1.)*.86);
  c+=(hash(gl_FragCoord.xy)-.5)*.022;
  gl_FragColor=vec4(c,1.);
}`;

type Uniform = 'size' | 'base' | 'seed' | 'time';
interface Painter {
  readonly canvas: HTMLCanvasElement;
  readonly gl: WebGLRenderingContext;
  readonly at: Readonly<Record<Uniform, WebGLUniformLocation | null>>;
}
/** The one context of the page: undefined before the first scene, null where the browser offers none. */
let painter: Painter | null | undefined;

function createPainter(document: Document): Painter | null {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
  const program = gl?.createProgram();
  if (!gl || !program) return null;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  // The browser may take the context back: the next drawing makes another.
  canvas.addEventListener('webglcontextlost', () => { painter = undefined; });
  const at = (name: Uniform) => gl.getUniformLocation(program, name);
  return { canvas, gl, at: { size: at('size'), base: at('base'), seed: at('seed'), time: at('time') } };
}

/** The colour the stylesheet gives the scene, in any notation, as three shares of 1. */
function colourOf(scene: Element, context: CanvasRenderingContext2D): [number, number, number] {
  context.fillStyle = getComputedStyle(scene).backgroundColor;
  context.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data;
  return [red / 255, green / 255, blue / 255];
}

export function createSceneLight(canvas: HTMLCanvasElement, options: SceneLightOptions): SceneLight {
  const scene = canvas.parentElement;
  const context = canvas.getContext('2d');
  if (!context || !scene) return { update: () => undefined, destroy: () => undefined };
  const document = canvas.ownerDocument;
  let current = options;
  let colour: [number, number, number] | undefined;
  let frame = 0;
  let visible = false;

  function draw(time: number): void {
    if (!context || !scene || !canvas.width || !canvas.height) return;
    painter ??= painter === null ? null : createPainter(document);
    if (!painter) return;
    colour ??= colourOf(scene, context);
    const { canvas: source, gl, at } = painter;
    if (source.width !== canvas.width || source.height !== canvas.height) {
      source.width = canvas.width;
      source.height = canvas.height;
      gl.viewport(0, 0, source.width, source.height);
    }
    gl.uniform2f(at.size, source.width, source.height);
    gl.uniform3f(at.base, ...colour);
    gl.uniform1f(at.seed, current.seed);
    gl.uniform1f(at.time, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    context.drawImage(source, 0, 0);
    canvas.dataset['drawn'] = '';
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function play(): void {
    cancelAnimationFrame(frame);
    if (!current.live || !visible || calm.matches) return draw(0);
    let from: number | undefined;
    let last = -FRAME_MS;
    const tick = (now: number): void => {
      const elapsed = now - (from ??= now);
      if (elapsed - last >= FRAME_MS || elapsed >= SETTLE_MS) {
        last = elapsed;
        draw(sceneTime(elapsed));
      }
      if (elapsed < SETTLE_MS) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }

  const sized = new ResizeObserver(() => {
    const width = Math.min(MAX_SIDE, canvas.clientWidth);
    const height = Math.min(MAX_SIDE, canvas.clientHeight);
    if (width === canvas.width && height === canvas.height) return;
    canvas.width = width;
    canvas.height = height;
    draw(0);
  });
  const seen = new IntersectionObserver((entries) => {
    visible = entries.at(-1)?.isIntersecting ?? false;
    if (current.live) play();
  });
  // A brand, a style or a theme is an attribute of the page: the colour is read again when one changes.
  const recolour = (): void => {
    colour = undefined;
    draw(0);
  };
  const themed = new MutationObserver(recolour);
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  sized.observe(canvas);
  seen.observe(canvas);
  themed.observe(document.documentElement, { attributes: true });
  scheme.addEventListener('change', recolour);

  return {
    update(next) {
      if (next.seed === current.seed && next.live === current.live) return;
      current = next;
      play();
    },
    destroy() {
      cancelAnimationFrame(frame);
      sized.disconnect();
      seen.disconnect();
      themed.disconnect();
      scheme.removeEventListener('change', recolour);
    },
  };
}
