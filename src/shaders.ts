/** How many hole-free areas the shader accepts. */
export const KEEP = 8;

export const faceVertex = /* glsl */ `
varying vec2 vUv;
varying float vFacing;
void main() {
  vUv = uv;
  vFacing = normalize(normalMatrix * normal).z;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// One shader draws the image both as a cube face and as the full-screen view.
// The plane is cut in square cells. Every cell loads on its own:
// empty -> one flat colour -> 2x2 -> 4x4 -> 8x8 -> sharp.
export const faceFragment = /* glsl */ `
uniform sampler2D uTexA;
uniform sampler2D uTexB;
uniform vec2 uSizeA;
uniform vec2 uSizeB;
uniform float uAspect;  // width / height of the plane
uniform float uRows;    // cells from top to bottom
uniform float uSeed;
uniform float uTime;
uniform float uLoad;    // 0 nothing loaded, 1 loaded
uniform float uView;    // 0 cube face, 1 full screen
uniform float uFrame;   // white margin around the image, in plane heights
uniform float uFocus;   // 1 full colour, 0 one pale blue tone
uniform float uMix;     // 0 image A, 1 image B
uniform vec4 uKeep[KEEP];  // areas (x0, y0, x1, y1) that never get a hole: menu, buttons, panel, subject
varying vec2 vUv;
varying float vFacing;

// Position and proportions of the image inside its frame
vec2 inner;
float aspect;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec2 coverUv(vec2 uv, vec2 size) {
  float image = size.x / size.y;
  vec2 scale = aspect < image ? vec2(aspect / image, 1.0) : vec2(1.0, image / aspect);
  return (uv - 0.5) * scale + 0.5;
}

vec4 sampleLoading(sampler2D tex, vec2 size, vec2 grid, float s) {
  vec4 sharp = texture2D(tex, coverUv(inner, size));
  if (s > 0.85) return sharp;
  float n = s < 0.3 ? 1.0 : s < 0.5 ? 2.0 : s < 0.68 ? 4.0 : 8.0;
  vec2 q = (floor(grid * n) + 0.5) / n;
  vec2 uv = clamp(q / (vec2(aspect, 1.0) * uRows) + 0.5, 0.0, 1.0);
  float lod = log2(max(1.0, size.y / (uRows * n)));
  return textureLod(tex, coverUv(uv, size), lod);
}

// Holes only appear in the full-screen view, and they gather at its edges.
float holeChance(vec2 cell) {
  vec2 size = vec2(aspect, 1.0) * uRows;
  vec2 lo = cell / size + 0.5;
  vec2 hi = (cell + 1.0) / size + 0.5;
  for (int i = 0; i < KEEP; i++) {
    vec4 k = uKeep[i];
    if (hi.x > k.x && lo.x < k.z && hi.y > k.y && lo.y < k.w) return 0.0;
  }
  vec2 mid = (lo + hi) * 0.5 * size;
  float edge = min(min(mid.x, size.x - mid.x), min(mid.y, size.y - mid.y));
  return (edge < 1.0 ? 0.4 : edge < 2.0 ? 0.17 : edge < 3.0 ? 0.04 : 0.0) * uView;
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  vec2 half_ = vec2(uAspect, 1.0) * 0.5 - uFrame;
  // Anti-aliased edge between the image and its frame
  vec2 over = (abs(p) - half_) / fwidth(p);
  float frame = uFrame > 0.0 ? clamp(max(over.x, over.y) + 0.5, 0.0, 1.0) : 0.0;
  inner = clamp(p / (2.0 * half_) + 0.5, 0.0005, 0.9995);
  aspect = half_.x / half_.y;

  vec2 grid = (inner - 0.5) * vec2(aspect, 1.0) * uRows;
  vec2 cell = floor(grid);
  vec2 id = cell + 100.0;
  float order = hash(id + 7.7);

  // The holes keep moving slowly, as if the image never finishes loading.
  float t = uTime * 0.045 + hash(id + 3.1) * 8.0;
  float epoch = floor(t);
  float chance = holeChance(cell);
  bool hole = hash(id + epoch * 1.7) < chance;
  bool wasHole = hash(id + (epoch - 1.0) * 1.7) < chance;
  float s = hole ? 0.0 : wasHole ? 0.1 + fract(t) * 14.0 : 1.0;

  // On the cube nothing is missing: now and then a cell only gets sharp again
  if (uView < 0.5 && hash(id + uSeed * 13.0 + epoch * 2.3) < 0.07) s = min(s, 0.3 + fract(t) * 9.0);

  s = min(s, (uLoad * 1.6 - order) / 0.6);

  bool showB = false;
  if (uMix > 0.0) {
    float m = (uMix * 1.5 - order) / 0.5;
    if (m > 0.0) { showB = true; s = min(s, m); }
  }

  if (s < 0.1) discard;
  vec4 a = sampleLoading(uTexA, uSizeA, grid, s);
  vec4 b = sampleLoading(uTexB, uSizeB, grid, s);
  vec3 color = showB ? b.rgb : a.rgb;

  // Faces that wait their turn: a pale duotone of the brand blue
  float tone = pow(dot(color, vec3(0.2126, 0.7152, 0.0722)), 0.4545);
  vec3 pale = mix(vec3(0.33, 0.43, 0.86), vec3(0.88, 0.91, 1.0), smoothstep(0.1, 0.85, tone));
  color = mix(pale, color, uFocus);
  color = mix(color, vec3(1.0), frame);

  // A little shade gives the cube its volume; the front face keeps its true colour
  color *= mix(0.8, 1.0, smoothstep(0.0, 0.8, vFacing));

  // Full screen: the top edge darkens softly so the menu stays readable
  color *= 1.0 - 0.5 * uView * smoothstep(0.8, 1.0, vUv.y);

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;
