// Planet: an optional ground for the whole window (Look > Material > Planet). It is the world from Prettier Web's
// Kani page, drawn with WebGL behind everything, in its own colours with the look's accent cast over it. The
// world turns slowly, and its light leans toward the pointer. Glass panels sit over it.
// The shaders below are made by a script from prettierweb/kani/index.html; only the colour grade at the end is new.
const Planet = (() => {
  const LIB = "\nprecision highp float;\nfloat hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }\nfloat hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\nfloat noise(vec3 x) {\n  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);\n  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),\n             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);\n}\nconst mat3 OCT = mat3(0.00, 1.60, 1.20, -1.60, 0.72, -0.96, -1.20, -0.96, 1.28);   // turn and double, so octaves don't line up\nfloat fbm3(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 3; i++) { s += a * noise(p); p = OCT * p + 11.7; a *= 0.5; } return s; }\nmat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }\n// rivers and the roads that follow them: distance from a thin wandering line\nfloat riv(vec3 s) { return abs(noise(s * 6.3 + 2.0) * 0.65 + noise(s * 13.1 + 5.0) * 0.35 - 0.5); }\n";
  const BAKE = "\n// Drawn once into a cube map, so the page only has to look the world up each frame.\n// r: height around sea level   g: mountain ridges   b: how many people live here   a: cloud\nuniform mat3 uFace; uniform float uN;\nfloat fbm(vec3 p, int n) { float a = 0.5, s = 0.0; for (int i = 0; i < 9; i++) { if (i >= n) break; s += a * noise(p); p = OCT * p + 11.7; a *= 0.53; } return s; }\nfloat ridged(vec3 p) {\n  float a = 0.5, s = 0.0, w = 1.0;\n  for (int i = 0; i < 6; i++) { float n = 1.0 - abs(2.0 * noise(p) - 1.0); n *= n; s += a * n * w; w = clamp(n * 1.7, 0.0, 1.0); p = OCT * p + 3.1; a *= 0.5; }\n  return s;\n}\n// wind a patch of sky round a point: a storm\nvec3 swirl(vec3 p, vec3 c, float k, float r) {\n  float ang = k * exp(-(1.0 - dot(p, c)) / r);\n  return p * cos(ang) + cross(c, p) * sin(ang) + c * dot(c, p) * (1.0 - cos(ang));\n}\nvoid main() {\n  vec3 s = normalize(uFace * vec3(gl_FragCoord.xy / uN * 2.0 - 1.0, 1.0));\n\n  vec3 w = vec3(fbm(s * 1.5 + 3.1, 4), fbm(s * 1.5 + 17.3, 4), fbm(s * 1.5 + 31.9, 4)) - 0.5;\n  vec3 q = s * 1.7 + w * 1.2;\n  float h = fbm(q + 4.0, 9) - 0.60;                                   // above zero is land\n  float land = smoothstep(0.0, 0.004, h);\n\n  float ranges = smoothstep(0.40, 0.56, fbm(s * 2.3 + 50.0, 3));\n  float m = clamp(ridged(s * 21.0 + w * 3.0 + 9.0) * 2.1 * (0.12 + 0.88 * ranges) * smoothstep(0.002, 0.035, h), 0.0, 1.0);\n\n  float pop = smoothstep(0.36, 0.56, fbm(s * 2.7 + 40.0, 3));\n  float coast = exp(-max(h, 0.0) / 0.016);\n  float river = exp(-riv(s) / 0.018);\n  float hot = smoothstep(0.60, 0.78, noise(s * 11.0 + 70.0));\n  float dens = land * (1.0 - smoothstep(0.10, 0.40, m)) * clamp(pop * (0.9 * max(coast, river) + 0.55 * hot) + 0.03, 0.0, 1.0);\n\n  // weather: long curved fronts, a few storms wound round a point, and the broken puffs that fill them in\n  vec3 c = s;\n  c = swirl(c, normalize(vec3(-0.5, 0.45, 0.7)), 1.7, 0.05);\n  c = swirl(c, normalize(vec3(0.7, -0.35, 0.6)), -1.5, 0.04);\n  c = swirl(c, normalize(vec3(-0.6, -0.5, -0.6)), 1.8, 0.06);\n  c = swirl(c, normalize(vec3(0.2, 0.6, -0.8)), -1.4, 0.04);\n  c = swirl(c, normalize(vec3(0.9, 0.3, -0.2)), 1.6, 0.05);\n  c = swirl(c, normalize(vec3(-0.9, 0.1, 0.1)), -1.7, 0.045);\n  vec3 cp = c * vec3(1.0, 1.5, 1.0);                                  // it runs in bands round the world\n  vec3 cw = vec3(fbm(cp * 1.6 + 60.0, 4), fbm(cp * 1.6 + 71.0, 4), fbm(cp * 1.6 + 83.0, 4)) - 0.5;\n  float front = 1.0 - abs(2.0 * fbm(cp * 1.25 + cw * 0.9 + 90.0, 4) - 1.0);\n  front = pow(front, 5.0);\n  float puffs = 0.0, pa = 0.5; vec3 pp = cp * 8.0 + cw * 1.1 + 30.0;\n  for (int i = 0; i < 7; i++) { puffs += pa * abs(2.0 * noise(pp) - 1.0); pp = OCT * pp + 5.3; pa *= 0.58; }\n  float systems = fbm(c * 1.25 + cw * 0.6 + 120.0, 3);\n  float cloud = front * 0.75 + (systems - 0.5) * 2.0 + (puffs - 0.48) * 1.5 + 0.34;\n\n  gl_FragColor = vec4(0.5 + h * 4.0, m, dens, cloud);\n}\n";
  const FRAG = "\nuniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform vec2 uC; uniform float uR; uniform float uBoost;\nuniform float uReveal; uniform vec3 uMoon; uniform samplerCube uMap;\nuniform vec3 uA; uniform vec3 uB; uniform vec3 uK; uniform float uGrade;\n\nconst vec3 PINK = vec3(1.0, 0.70, 0.94);\nconst vec3 VIOLET = vec3(0.616, 0.549, 1.0);\nconst vec3 TEAL = vec3(0.435, 0.878, 0.816);\nconst vec3 CORAL = vec3(1.0, 0.56, 0.42);\nconst vec3 ROSE = vec3(0.72, 0.22, 0.42);\nconst vec3 SUN = vec3(1.0, 0.93, 0.86);\n\n// the ship: a low orbit that comes up out of the night at the bottom right, crosses the dusk line and the lit edge,\n// hangs against the dark for a moment and goes round the back. Once round every 18 s.\nvec3 ship(float t) {\n  float a = 4.9 - t * 0.349;\n  return vec3(-cos(a), -sin(a) * 0.643, sin(a) * 0.766) * uR * 1.035;\n}\nvec3 toGround(vec3 v, float t) { v.yz = rot(-0.34) * v.yz; v.xz = rot(t * 0.020) * v.xz; return v; }   // the ground turns on a tilted axis\nvec3 toSky(vec3 v, float t) { v.yz = rot(-0.34) * v.yz; v.xz = rot(t * 0.016 + 2.0) * v.xz; return v; }  // the weather a little slower\n// lit windows: one lamp in some of the cells of a grid, more of them where more people live\nfloat lamps(vec3 s, float f, float prob) {\n  vec3 c = s * f, id = floor(c);\n  vec3 o = 0.5 + 0.5 * (vec3(hash3(id + 11.1), hash3(id + 23.7), hash3(id + 37.3)) - 0.5);\n  return step(1.0 - prob, hash3(id + 0.5)) * smoothstep(0.30, 0.05, length(fract(c) - o)) * (0.35 + 0.65 * hash3(id + 51.9));\n}\n\nvoid main() {\n  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;\n  float t = uTime;\n  float px = 1.0 / uRes.y;\n\n  // one sun, behind the world and up to its left. At the start it sits straight behind (a hairline of light),\n  // then it climbs out past the limb. The pointer moves it a few degrees, never round to the front.\n  float ease = 1.0 - pow(1.0 - uReveal, 3.0);\n  float th = mix(0.08, 1.02, ease) + (uMouse.y - 0.5) * 0.06;\n  float az = 2.72 - (uMouse.x - 0.5) * 0.10;\n  vec2 D = vec2(cos(az), sin(az));\n  vec3 L = vec3(D * sin(th), -cos(th));\n  vec2 sunP = uC + D * uR * mix(0.2, 1.03, ease * ease);   // hidden behind the world until the very end\n\n  vec2 pc = uv - uC; float d = length(pc);\n  float sunD = length(uv - sunP);\n\n  // the dark: near black, one faint drift of violet dust, warming a little toward the sun\n  vec3 col = vec3(0.006, 0.006, 0.018);\n  col += vec3(0.05, 0.022, 0.05) * exp(-sunD * 1.6);\n  float dust = fbm3(vec3(uv * 1.1, t * 0.01));\n  col += VIOLET * 0.035 * smoothstep(0.45, 0.80, dust);\n\n  // stars, dimmed where the sun and the bright limb fill the camera\n  float expo = (1.0 - exp(-sunD * sunD * 9.0)) * smoothstep(0.0, uR * 0.5, d - uR);\n  vec2 g = uv * 150.0; vec2 id = floor(g); float h = hash(id);\n  col += vec3(0.85, 0.85, 1.0) * 0.55 * smoothstep(0.994, 1.0, h) * smoothstep(0.42, 0.0, length(fract(g) - 0.5)) * expo;\n  g = uv * 46.0 + 7.0; id = floor(g); h = hash(id + 3.1);\n  col += mix(vec3(0.8, 0.85, 1.0), PINK, hash(id)) * 0.8 * smoothstep(0.988, 1.0, h) * smoothstep(0.30, 0.0, length(fract(g) - 0.5)) * expo;\n\n  // the moon, far off: a crescent turned toward the same sun, the rest of it just there against the stars\n  vec2 mp = (uv - uMoon.xy) / uMoon.z; float md = length(mp);\n  if (md < 1.0) {\n    vec3 mn = vec3(mp, sqrt(1.0 - md * md));\n    vec3 Lm = normalize(vec3(normalize(sunP - uMoon.xy) * 0.86, -0.50));\n    float tone = (0.55 + 0.45 * fbm3(mn * 3.2 + 5.0)) * mix(0.62, 1.0, smoothstep(0.42, 0.56, noise(mn * 1.9 + 9.0)));\n    float ml = smoothstep(-0.02, 0.30, dot(mn, Lm));\n    vec3 mc = vec3(0.86, 0.80, 0.88) * tone * ml * 1.15 + vec3(0.030, 0.026, 0.050) * tone;\n    col = mix(col, mc, smoothstep(1.0, 1.0 - 2.0 * px / uMoon.z, md));\n  }\n\n  vec2 e = pc / max(d, 1e-4);\n  float toSun = dot(e, D);                              // +1 on the limb under the sun, -1 on the far side\n  float limbLit = smoothstep(-0.55, 0.9, toSun);        // the air is lit a little past the terminator, then gives out\n\n  // the world, looked up from the map drawn at the start\n  vec2 p = pc / uR; p *= min(1.0, 0.9999 / max(length(p), 1e-4));\n  float z = sqrt(max(1.0 - dot(p, p), 0.0));\n  vec3 n = vec3(p, z);\n  vec3 s = toGround(n, t), Ls = toGround(L, t);\n  vec3 cs = toSky(n, t), Lc = toSky(L, t);\n  vec4 m0 = textureCube(uMap, s);\n  vec4 m1 = textureCube(uMap, s + Ls * 0.003);          // a step toward the sun: which way the ground slopes\n  float c0 = textureCube(uMap, cs).a;\n  float c1 = textureCube(uMap, cs + Lc * 0.016).a;      // the cloud between here and the sun\n\n  if (d >= uR) {\n    // the air, seen edge-on: a thin shell, brightest where the sun shines through it at us\n    float hgt = (d - uR) / uR;\n    float dens = exp(-hgt / 0.010);\n    float fwd = pow(max(toSun, 0.0), 6.0);\n    vec3 air = mix(vec3(0.20, 0.32, 0.95), mix(PINK, SUN, 0.5), fwd) * limbLit * (0.25 + 2.6 * fwd);\n    air += CORAL * 0.5 * exp(-pow((toSun - 0.15) / 0.22, 2.0)) * limbLit;   // red where the light comes in low\n    col += air * dens * 1.1;\n    col += vec3(0.25, 0.30, 0.9) * 0.10 * exp(-hgt / 0.05) * limbLit * (0.3 + fwd);\n    // the sun itself, just clear of the edge: a small hard disc, a tight bloom, one short streak from the lens\n    vec2 sq = uv - sunP;\n    col += SUN * (2.4 * smoothstep(0.0090, 0.0050, sunD) + 1.3 * exp(-sunD * 60.0)) * smoothstep(uR * 0.998, uR * 1.006, d);\n    col += mix(CORAL, SUN, 0.55) * 0.16 * exp(-sunD * 11.0);\n    col += SUN * 0.16 * exp(-abs(sq.y) * 260.0) * exp(-abs(sq.x) * 30.0);\n  } else {\n    float ndl = dot(n, L);\n    float crisp = smoothstep(0.04, 0.30, z);            // fine grain is dropped where the ground turns edge-on\n    float fine = (noise(s * 70.0) * 0.6 + noise(s * 150.0) * 0.4 - 0.5) * crisp;\n\n    float hgt = (m0.r - 0.5) * 0.25 + fine * 0.010;\n    float isLand = smoothstep(0.0, 1.6 * px / (uR * max(z, 0.15)), hgt);\n    float mtn = m0.g * isLand;\n\n    // mountains: the side toward the sun is bright, the side away is in its own shadow, and the tops catch light first\n    float slope = clamp((m0.g - m1.g) * 2.4 + (m0.r - m1.r) * 0.5, -0.09, 0.13);\n    float ndlG = ndl + isLand * (slope + mtn * 0.05) * smoothstep(-0.15, 0.05, ndl);\n\n    float day = smoothstep(-0.02, 0.35, ndlG);\n    float dusk = smoothstep(-0.20, 0.0, ndl) * (1.0 - smoothstep(0.0, 0.12, ndl));\n    float band = exp(-pow((ndl - 0.02) / 0.06, 2.0));\n\n    vec3 sea = mix(vec3(0.012, 0.055, 0.150), vec3(0.030, 0.170, 0.260), smoothstep(-0.030, 0.0, hgt));   // shallows by the shore\n    vec3 dry = mix(vec3(0.150, 0.105, 0.250), vec3(0.440, 0.320, 0.430), smoothstep(0.0, 0.09, hgt));\n    dry *= 0.62 + 0.76 * fbm3(s * 9.0 + 7.0) + fine * 0.45;\n    dry = mix(dry, vec3(0.26, 0.20, 0.33), smoothstep(0.10, 0.35, mtn));\n    dry = mix(dry, vec3(0.86, 0.80, 0.90), smoothstep(0.52, 0.80, mtn));                                    // snow on the high ridges\n    vec3 albedo = mix(sea, dry, isLand);\n\n    // clouds: their own layer above the ground. Thin at the edges, shaded on the side away from the sun.\n    float cfine = (noise(cs * 48.0) * 0.6 + noise(cs * 115.0) * 0.4 - 0.5) * crisp;\n    float cloud = smoothstep(0.30, 0.78, c0 + cfine * 0.24);\n    cloud *= sqrt(cloud);\n    float shade = smoothstep(0.34, 0.74, c1) * (1.0 - cloud);                  // their shadow, thrown a little way off\n\n    // sunlight reddens as it comes in low: white on the crescent, coral then deep rose at the edge of night\n    vec3 sunCol = mix(mix(ROSE, CORAL, smoothstep(-0.02, 0.10, ndl)), SUN, smoothstep(0.06, 0.32, ndl));\n    vec3 world = albedo * day * 1.5 * sunCol * (1.0 - 0.55 * shade);\n    world += albedo * vec3(0.30, 0.28, 0.70) * dusk * 0.22;\n\n    float cday = smoothstep(-0.06, 0.30, ndl);                                 // clouds ride high, so they keep the light a little longer\n    vec3 cloudCol = sunCol * cday * clamp(0.85 + 2.6 * (c0 - c1), 0.45, 1.25) * 1.15 + vec3(0.30, 0.26, 0.44) * dusk * 0.45;\n    world = mix(world, cloudCol, cloud * 0.92 * smoothstep(-0.2, 0.0, ndl));\n\n    // where day meets night: coral into deep rose, falling away into blue-violet dusk\n    world += mix(ROSE, CORAL, smoothstep(-0.02, 0.08, ndl)) * band * 0.06;\n    world += vec3(0.08, 0.06, 0.24) * dusk * 0.10;\n\n    // the sun on the water: one small sharp spot, only on the sea, only where it bounces to us\n    vec3 hv = normalize(L + vec3(0.0, 0.0, 1.0));\n    world += SUN * pow(max(dot(n, hv), 0.0), 30000.0) * 2.5 * (1.0 - isLand) * (1.0 - cloud) * day;\n\n    // the internet, drawn as what it is: towns crowd the coasts and rivers, and where they crowd, roads join them\n    float night = 1.0 - smoothstep(-0.24, -0.03, ndl);\n    if (night > 0.0) {\n      float people = m0.b * isLand;\n      float fs = clamp(uR * uRes.y / 734.0, 0.42, 1.0);                        // lamps stay a pixel or two wide on small screens\n      float lit = lamps(s, 230.0 * fs, people * sqrt(people) * 0.95) * 1.3\n                + lamps(s, 96.0 * fs, smoothstep(0.40, 0.95, people) * 0.55) * 3.2;\n      float road = smoothstep(0.006, 0.0, riv(s)) * smoothstep(0.55, 0.90, people) * 0.10;\n      float haze = people * people * 0.16;                                     // the spill of a whole city, under its lamps\n      vec3 glow = mix(vec3(1.0, 0.66, 0.38), PINK, 0.55 * smoothstep(0.5, 0.8, noise(s * 3.0 + 1.0)));\n      world += glow * (lit + road + haze) * night * crisp * (1.0 - cloud * 0.85);\n    }\n\n    // the air seen from above: a thin lit skin at the edge, only on the sun's side\n    float fres = pow(1.0 - z, 7.0);\n    float fwd = pow(max(toSun, 0.0), 4.0);\n    world += mix(vec3(0.25, 0.38, 1.0), mix(PINK, SUN, 0.4), fwd) * fres * limbLit * (0.3 + 1.2 * fwd);\n    col = world;\n  }\n\n  // the ship: a hull a few pixels long with its engine lit behind it. The hull shows only in sunlight;\n  // in the world's shadow there is just the engine.\n  float tt = t + uBoost;\n  vec3 s0 = ship(tt), s1 = ship(tt - 0.15);\n  if (s0.z > 0.0 || length(s0.xy) > uR) {\n    float along = dot(s0, L);\n    float inSun = along > 0.0 ? 1.0 : smoothstep(uR * 0.97, uR * 1.01, length(s0 - L * along));\n    vec2 back = s1.xy - s0.xy, fwdv = -normalize(back) * max(0.0050, 4.0 * px);\n    vec2 pa = pc - s0.xy;\n    float k = clamp(dot(pa, back) / dot(back, back), 0.0, 1.0);\n    float kh = clamp(dot(pa, fwdv) / dot(fwdv, fwdv), 0.0, 1.0);\n    float wd = max(0.0013, 1.1 * px);\n    float trail = smoothstep(wd, wd * 0.25, length(pa - back * k)) * (1.0 - k) * (1.0 - k);\n    float hull = smoothstep(wd * 1.5, wd * 0.6, length(pa - fwdv * kh));\n    col = mix(col, vec3(0.012, 0.012, 0.02), hull * (1.0 - inSun) * 0.8);\n    col += TEAL * trail * 1.6 + SUN * hull * inSun * 2.6;\n  }\n\n  col *= 1.0 - 0.22 * dot(uv, uv);                                   // the corners fall away\n  col = 1.0 - exp(-col * 1.6);                                       // soft roll-off, nothing clips\n  col += (hash(gl_FragCoord.xy + fract(t) * 91.0) - 0.5) * 0.012;    // a little grain, so the dark doesn't band\n  // Kani: space stays space and the world keeps its own light; the look's accent only casts over it, as a coloured sun would.\n  float kl = dot(col, vec3(0.299, 0.587, 0.114));\n  vec3 kg = kl * uK / max(dot(uK, vec3(0.299, 0.587, 0.114)), 0.08);\n  col = mix(col, kg, uGrade);\n  gl_FragColor = vec4(col, 1.0);\n}\n";
  let canvas = null;
  let gl = null;
  let prog = null;
  let baker = null;
  let U = null;
  let on = false;
  let raf = 0;
  let face = 0;
  let start = 0;
  let last = 0;
  let drawn = 0;
  let scale = 0.75;
  let slow = 0;
  let mouse = [0.5, 0.5];
  let aim = [0.5, 0.5];
  let tones = null;
  let why = ''; // why the world could not be drawn, if it could not
  const FACES = [[0, 0, -1, 0, -1, 0, 1, 0, 0], [0, 0, 1, 0, -1, 0, -1, 0, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, -1, 0], [1, 0, 0, 0, -1, 0, 0, 0, 1], [-1, 0, 0, 0, -1, 0, 0, 0, -1]];
  const N = 1024;
  let map = null;
  let fbo = null;

  function build(frag) {
    const sh = (type, s) => {
      const x = gl.createShader(type);
      gl.shaderSource(x, s);
      gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.warn((why = gl.getShaderInfoLog(x)));
      return x;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, LIB + frag));
    gl.bindAttribLocation(p, 0, 'p');
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  }

  function init() {
    canvas = document.createElement('canvas');
    canvas.id = 'planet';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.prepend(canvas);
    gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    baker = build(BAKE);
    prog = build(FRAG);
    if (!baker || !prog) return false;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    map = gl.createTexture();
    fbo = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, map);
    for (let i = 0; i < 6; i++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const u = (n) => gl.getUniformLocation(prog, n);
    U = { res: u('uRes'), time: u('uTime'), mouse: u('uMouse'), c: u('uC'), r: u('uR'), boost: u('uBoost'), reveal: u('uReveal'), moon: u('uMoon'), a: u('uA'), b: u('uB'), k: u('uK'), grade: u('uGrade') };
    addEventListener('pointermove', (e) => (aim = [e.clientX / innerWidth, 1 - e.clientY / innerHeight]), { passive: true });
    addEventListener('resize', () => face >= 6 && size());
    document.addEventListener('visibilitychange', () => on && !document.hidden && !raf && (raf = requestAnimationFrame(frame)));
    return true;
  }

  function bakeFace(i) {
    gl.useProgram(baker);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, map, 0);
    gl.viewport(0, 0, N, N);
    gl.uniformMatrix3fv(gl.getUniformLocation(baker, 'uFace'), false, FACES[i]);
    gl.uniform1f(gl.getUniformLocation(baker, 'uN'), N);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // A big world, its centre past the right edge, the moon up on the left, as on the Kani page.
  function size() {
    const w = Math.round(innerWidth * scale);
    const h = Math.round(innerHeight * scale);
    canvas.width = w;
    canvas.height = h;
    gl.viewport(0, 0, w, h);
    const a = innerWidth / innerHeight;
    gl.useProgram(prog);
    gl.uniform2f(U.res, w, h);
    gl.uniform2f(U.c, 0.5 * a + 0.03, -0.04);
    gl.uniform1f(U.r, 0.68);
    gl.uniform3f(U.moon, -0.29 * a, 0.27, 0.026);
    paint();
  }

  // the look's three tones as 0..1 rgb, read off a one-pixel canvas so any CSS colour works
  function rgb(css) {
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    const x = c.getContext('2d');
    x.fillStyle = css;
    x.fillRect(0, 0, 1, 1);
    const d = x.getImageData(0, 0, 1, 1).data;
    return [d[0] / 255, d[1] / 255, d[2] / 255];
  }
  // given: the look's ground, ink and accent as hex (read mid-fade, the variables gave the look before last)
  let given = null;
  function tint(t) {
    if (t) given = t;
    const s = getComputedStyle(document.documentElement);
    tones = given ? given.map(rgb) : ['--a', '--b', '--c'].map((v) => rgb(s.getPropertyValue(v).trim() || '#000'));
    paint();
  }
  function paint() {
    if (!gl || !prog || face < 6 || !tones) return;
    gl.useProgram(prog);
    gl.uniform3fv(U.a, tones[0]);
    gl.uniform3fv(U.b, tones[1]);
    gl.uniform3fv(U.k, tones[2]);
    // A hint of the accent only: a strong cast turned the world muddy olive or green on loud looks.
    gl.uniform1f(U.grade, 0.12);
  }

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function frame(now) {
    raf = 0;
    if (!on || document.hidden) return;
    raf = requestAnimationFrame(frame);
    if (face < 6) {
      bakeFace(face++);
      if (face === 6) {
        gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
        gl.useProgram(prog);
        gl.uniform1i(gl.getUniformLocation(prog, 'uMap'), 0);
        size();
        tint();
        start = last = now;
      }
      return;
    }
    // about thirty pictures a second is plenty for something that turns this slowly, and spares the pages
    if (now - drawn < 33) return;
    const dt = Math.min(0.08, (now - last) / 1000);
    last = drawn = now;
    const clock = (now - start) / 1000;
    mouse[0] += (aim[0] - mouse[0]) * 0.04;
    mouse[1] += (aim[1] - mouse[1]) * 0.04;
    gl.useProgram(prog);
    gl.uniform1f(U.time, still ? 14 : clock + 9);
    gl.uniform1f(U.reveal, still ? 1 : Math.min(1, clock / 4));
    gl.uniform2f(U.mouse, mouse[0], mouse[1]);
    gl.uniform1f(U.boost, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    slow = dt > 0.05 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 30 && scale > 0.4) {
      scale *= 0.8;
      slow = 0;
      size();
    }
    if (still) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function set(flag) {
    flag = !!flag;
    if (flag === on) return;
    on = flag;
    document.body.classList.toggle('planet', on);
    if (on) {
      if (!canvas && !init()) {
        on = false;
        document.body.classList.remove('planet');
        if (canvas) canvas.remove();
        return;
      }
      canvas.hidden = false;
      if (!raf) raf = requestAnimationFrame(frame);
    } else if (canvas) {
      canvas.hidden = true;
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }
  return { set, tint: (t) => (t && (given = t), on && gl && tint()), why: () => why };
})();
