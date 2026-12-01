import './style.css';
import * as THREE from 'three';
import Lenis from 'lenis';
if (new URLSearchParams(location.search).get('embed') === '1') document.documentElement.classList.add('is-embed');
import './playground.js';
import './changelog.js';

/* ------------------------------------------------------------------ */
/* Three studio lights, each drifting through its own colour path at   */
/* its own pace, so the planet is always lit by three colours at once. */
/* key = upper-left beam, rim = upper-right edge light, fill = floor.  */
/* ------------------------------------------------------------------ */
const LIGHTS = {
  key:  { period: 15, phase: 0.00, stops: ['#ffb347', '#ff7a59', '#ffd66b', '#ff5fa2'] },   // amber, coral, gold, pink
  rim:  { period: 19, phase: 0.35, stops: ['#2f7bff', '#1fe0a0', '#19c6ff', '#8a6bff'] },   // cobalt, mint, cyan, violet
  fill: { period: 23, phase: 0.70, stops: ['#c04cff', '#ff4f8b', '#ff3fd0', '#5b5bff'] },   // orchid, rose, magenta, indigo
};

// Blend in OKLab so the in-between colours stay rich instead of going grey.
const toLin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toSrgb = (v) => { v = Math.min(1, Math.max(0, v)); return v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055; };
function hexToLab(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = toLin(((n >> 16) & 255) / 255), g = toLin(((n >> 8) & 255) / 255), b = toLin((n & 255) / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s2 = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s2,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s2,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s2,
  ];
}
function labToVec(L, A, B, out) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s2 = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  out.set(
    toSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s2),
    toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s2),
    toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s2),
  );
}
Object.values(LIGHTS).forEach((l) => { l.lab = l.stops.map(hexToLab); });
// u is in turns around the light's colour path
function lightColour(light, u, out) {
  const n = light.lab.length;
  const x = (((u % 1) + 1) % 1) * n;
  const i = Math.floor(x);
  let f = x - i;
  f = f * f * (3 - 2 * f);
  const a = light.lab[i % n], b = light.lab[(i + 1) % n];
  labToVec(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, out);
}

// The page background takes the opposite hue of each light: flip a and b in OKLab,
// held in a mid lightness band so a dark complement reads as mint or sky, never olive.
const bgOut = { r: 0, g: 0, b: 0, set(r, g, b) { this.r = r; this.g = g; this.b = b; } };
function complementCss(light, u) {
  const n = light.lab.length;
  const x = (((u % 1) + 1) % 1) * n;
  const i = Math.floor(x);
  let f = x - i;
  f = f * f * (3 - 2 * f);
  const a = light.lab[i % n], b = light.lab[(i + 1) % n];
  const L = Math.min(0.78, Math.max(0.66, a[0] + (b[0] - a[0]) * f));
  labToVec(L, -(a[1] + (b[1] - a[1]) * f), -(a[2] + (b[2] - a[2]) * f), bgOut);
  return `rgb(${Math.round(bgOut.r * 255)} ${Math.round(bgOut.g * 255)} ${Math.round(bgOut.b * 255)})`;
}
let bgNext = 0;
function syncBackground(lt, now) {
  if (now < bgNext) return;
  bgNext = now + 90; // about 11 updates a second; the colours move over 15 to 23 s
  root.style.setProperty('--bg-a', complementCss(LIGHTS.key, LIGHTS.key.phase + lt / LIGHTS.key.period));
  root.style.setProperty('--bg-b', complementCss(LIGHTS.rim, LIGHTS.rim.phase + lt / LIGHTS.rim.period));
  root.style.setProperty('--bg-c', complementCss(LIGHTS.fill, LIGHTS.fill.phase + lt / LIGHTS.fill.period));
}

const root = document.documentElement;
const shotT = Number(new URLSearchParams(location.search).get('t')) || 0;
// screenshot helper: ?only=<section id> shows just that section
const onlyId = new URLSearchParams(location.search).get('only');
if (onlyId) document.querySelectorAll('main > section').forEach((sec) => { if (sec.id !== onlyId) sec.style.display = 'none'; });
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Smooth scroll */
const lenis = new Lenis({ duration: 1.1, smoothWheel: false });
window.kaniLenis = lenis;
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const el = document.querySelector(id);
    if (!el) return;
    e.preventDefault();
    lenis.scrollTo(el, { offset: id === '#top' ? 0 : -80 });
  });
});


/* ------------------------------------------------------------------ */
/* Hero WebGL: the glass planet under three studio lights that orbit   */
/* it on their own. Nothing here reads the pointer.                    */
/* ------------------------------------------------------------------ */
const stage = document.querySelector('.hero-stage');
const canvas = document.getElementById('gl');
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
} catch (err) {
  renderer = null;
}

const cur = { key: new THREE.Vector3(), rim: new THREE.Vector3(), fill: new THREE.Vector3() };
const uniforms = {
  uTex: { value: null },
  uRes: { value: new THREE.Vector2(1, 1) },
  uImgAspect: { value: 1376 / 768 },
  uTime: { value: 0 },
  uIntro: { value: 0 },
  uKey: { value: cur.key },
  uRim: { value: cur.rim },
  uFill: { value: cur.fill },
};

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const fragmentShader = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uTex;
  uniform vec2 uRes;
  uniform float uImgAspect;
  uniform float uTime;
  uniform float uIntro;
  uniform vec3 uKey;
  uniform vec3 uRim;
  uniform vec3 uFill;

  const vec2 PLANET = vec2(0.497, 0.50);   // planet centre in image uv
  const float RING_ANG = 0.44;             // the ring rises to the right
  const vec2 RING_AB = vec2(0.58, 0.15);   // ring semi axes, in planet units

  float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
  float face(vec2 n, float ang, float tight) {
    return pow(max(dot(n, vec2(cos(ang), sin(ang))), 0.0), tight);
  }
  float adiff(float a, float b) { return abs(mod(a - b + 3.14159265, 6.2831853) - 3.14159265); }

  void main() {
    float sa = uRes.x / uRes.y;
    float t = uTime;
    vec2 AS = vec2(uImgAspect, 1.0);

    // fit the photo by height with a little air around it
    float showH = 1.08;
    vec2 p = vUv - 0.5;
    p.y *= showH;
    p.x *= showH * sa / uImgAspect;

    // a slow 3D drift: roll, pitch squash, yaw perspective, float
    vec2 q = p * AS;
    q = rot(sin(t * 0.37) * 0.045 + sin(t * 0.13) * 0.025) * q;
    q.y *= 1.0 + sin(t * 0.29) * 0.035;
    q.x *= 1.0 + q.y * sin(t * 0.23 + 1.0) * 0.16;
    q.y *= 1.0 + q.x * sin(t * 0.31) * 0.10;
    q += vec2(sin(t * 0.27) * 0.006, sin(t * 0.42) * 0.014);
    float r = length(q);

    // liquid flow inside the sphere: one sample, bent, so colours never split
    float inSph = smoothstep(0.30, 0.20, r);
    vec2 fl = vec2(sin(q.y * 9.0 + t * 0.62) + sin(q.x * 6.0 - t * 0.47),
                   cos(q.x * 8.0 - t * 0.53) + cos(q.y * 7.0 + t * 0.41));
    vec2 tq = q + fl * 0.0042 * inSph;
    vec2 tuv = tq / AS + PLANET;

    float inside = step(0.0, tuv.x) * step(tuv.x, 1.0) * step(0.0, tuv.y) * step(tuv.y, 1.0);
    vec3 base = texture2D(uTex, clamp(tuv, 0.001, 0.999)).rgb * inside;
    base = max(base - 0.05, 0.0) / 0.95;   // the photo's black goes fully to nothing
    float L = luma(base);

    vec2 n = normalize(q / vec2(1.0, 0.82) + 1e-4);

    // three lights orbit, quick enough to see them move
    float aK = 2.35 + t * 0.34 + sin(t * 0.21) * 0.7;
    float aR = -0.40 - t * 0.27 + sin(t * 0.17 + 1.3) * 0.8;
    float aF = 4.30 + t * 0.22 + sin(t * 0.13 + 2.1) * 0.6;
    float fK = face(n, aK, 2.4);
    float fR = face(n, aR, 3.0);
    float fF = face(n, aF, 2.6);

    float glass = smoothstep(0.05, 0.55, L);
    float hot = smoothstep(0.55, 0.95, L);

    float wK = fK + 0.04, wR = fR + 0.04, wF = fF + 0.04;
    vec3 tint = (uKey * wK + uRim * wR + uFill * wF) / (wK + wR + wF);
    tint = min(tint / max(0.001, luma(tint)) * 0.9, vec3(2.1));
    vec3 toned = L * mix(tint, vec3(1.0), hot * 0.45) * 1.14;
    vec3 c = mix(base, toned, 0.88);
    vec3 lit = uKey * fK + uRim * fR * 1.15 + uFill * fF;
    c += lit * glass * L * 0.7;

    // sheen band sweeping with the key light
    vec2 sd = vec2(cos(aK + 1.57), sin(aK + 1.57));
    float band = exp(-pow(dot(q, sd) / 0.05 - sin(t * 0.5) * 2.0, 2.0));
    c += uKey * band * glass * L * 0.5 * smoothstep(0.6, 0.2, r);

    // glints that travel along the ring
    vec2 rq = rot(-RING_ANG) * q;
    float rho = length(rq / RING_AB);
    float ringM = smoothstep(0.62, 0.78, rho) * smoothstep(1.16, 1.0, rho) * smoothstep(0.24, 0.32, r + abs(rq.y) * 0.6);
    float phi = atan(rq.y / RING_AB.y, rq.x / RING_AB.x);
    float g1 = exp(-pow(adiff(phi, t * 0.55) / 0.11, 2.0));
    float g2 = exp(-pow(adiff(phi, -t * 0.41 + 2.4) / 0.08, 2.0));
    float g3 = exp(-pow(adiff(phi, t * 0.73 + 4.1) / 0.06, 2.0));
    float sparkle = pow(0.5 + 0.5 * sin(phi * 38.0 - t * 3.2 + sin(phi * 5.0 + t * 0.9) * 2.5), 14.0);
    float ringL = ringM * smoothstep(0.08, 0.5, L);
    c += (mix(vec3(1.0), uKey, 0.35) * g1 + mix(vec3(1.0), uRim, 0.4) * g2 + mix(vec3(1.0), uFill, 0.4) * g3) * ringL * 1.1;
    c += mix(uRim, uKey, 0.5 + 0.5 * sin(phi * 3.0 + t)) * sparkle * ringL * 0.35;

    // caustics drifting through the sphere
    vec2 w = q * 7.5;
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      w += 0.55 * vec2(sin(w.y * 1.3 + t * 0.45 + fi), cos(w.x * 1.1 - t * 0.38 + fi * 1.7));
    }
    float caus = pow(1.0 - abs(sin(w.x) * cos(w.y)), 7.0);
    vec3 cc = mix(uRim, uFill, 0.5 + 0.5 * sin(w.x * 0.3 + t * 0.3));
    c += cc * caus * smoothstep(0.29, 0.16, r) * (0.05 + 0.32 * L) * 0.75;

    c = c / (1.0 + c * 0.2) * 1.1;

    // soft fade to nothing at the canvas edges, then write premultiplied alpha
    vec2 e = smoothstep(0.0, 0.08, vUv) * smoothstep(0.0, 0.08, 1.0 - vUv);
    c *= e.x * e.y * uIntro;
    float a = clamp(max(max(c.r, c.g), c.b), 0.0, 1.0);
    gl_FragColor = vec4(min(c, vec3(a)), a);
  }
`;

let heroVisible = true;
let texReady = false;

if (renderer) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

  const resize = () => {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    renderer.setSize(w, h, false);
    uniforms.uRes.value.set(w, h);
  };
  resize();
  new ResizeObserver(resize).observe(stage);

  new THREE.TextureLoader().load('/kani-hero.jpg', (tex) => {
    tex.colorSpace = THREE.NoColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    uniforms.uTex.value = tex;
    uniforms.uImgAspect.value = tex.image.width / tex.image.height;
    texReady = true;
    if (shotT) canvas.style.transition = 'none';
    // Let the loop paint two frames with the texture before fading in, so no empty canvas shows.
    requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.add('is-live')));
  });

  new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }, { threshold: 0 }).observe(stage);

  const clock = new THREE.Clock();
  const loop = (now) => {
    lenis.raf(now);
    const dt = Math.min(clock.getDelta(), 0.05);
    // light time keeps running off screen so the background keeps breathing with it
    uniforms.uTime.value += reduceMotion ? dt * 0.15 : dt;
    if (shotT) uniforms.uTime.value = shotT;
    syncBackground(uniforms.uTime.value, now);
    if (heroVisible && texReady) {
      uniforms.uIntro.value = shotT ? 1 : Math.min(1, uniforms.uIntro.value + dt / 1.8);
      const lt = uniforms.uTime.value;
      lightColour(LIGHTS.key, LIGHTS.key.phase + lt / LIGHTS.key.period, cur.key);
      lightColour(LIGHTS.rim, LIGHTS.rim.phase + lt / LIGHTS.rim.period, cur.rim);
      lightColour(LIGHTS.fill, LIGHTS.fill.phase + lt / LIGHTS.fill.period, cur.fill);
      if (!reduceMotion) canvas.style.transform = `rotateX(${(Math.sin(lt * 0.31) * 5).toFixed(2)}deg) rotateY(${(Math.sin(lt * 0.23 + 1) * 7).toFixed(2)}deg) translateY(${(Math.sin(lt * 0.42) * -6).toFixed(1)}px)`;
      renderer.render(scene, camera);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
} else {
  stage.classList.add('no-gl');
  const t0 = performance.now();
  const loop = (now) => { lenis.raf(now); syncBackground(reduceMotion ? 0 : (now - t0) / 1000, now); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}

requestAnimationFrame(() => document.body.classList.add('is-ready'));

/* Suggestions */
document.getElementById('suggestForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('suggestInput');
  const status = document.getElementById('suggestStatus');
  const text = input.value.trim();
  if (!text) { status.textContent = 'Write your idea first.'; input.focus(); return; }
  window.location.href = `mailto:kani@prettierweb.com?subject=${encodeURIComponent('Kani suggestion')}&body=${encodeURIComponent(text)}`;
  status.textContent = 'Your mail app should open with this ready to send.';
});
