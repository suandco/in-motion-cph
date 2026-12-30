export const faceVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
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
uniform float uMix;     // 0 image A, 1 image B
uniform float uFill;    // 1 closes the holes (hover)
varying vec2 vUv;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec2 coverUv(vec2 uv, vec2 size) {
  float image = size.x / size.y;
  vec2 scale = uAspect < image ? vec2(uAspect / image, 1.0) : vec2(1.0, image / uAspect);
  return (uv - 0.5) * scale + 0.5;
}

vec4 sampleLoading(sampler2D tex, vec2 size, vec2 grid, float s) {
  vec4 sharp = texture2D(tex, coverUv(vUv, size));
  if (s > 0.85) return sharp;
  float n = s < 0.3 ? 1.0 : s < 0.5 ? 2.0 : s < 0.68 ? 4.0 : 8.0;
  vec2 q = (floor(grid * n) + 0.5) / n;
  vec2 uv = clamp(q / (vec2(uAspect, 1.0) * uRows) + 0.5, 0.0, 1.0);
  float lod = log2(max(1.0, size.y / (uRows * n)));
  return textureLod(tex, coverUv(uv, size), lod);
}

// Holes gather at the top and bottom edges in the full-screen view.
float holeChance(float y) {
  float cube = 0.13;
  float view = y > 0.9 ? 0.55 : y > 0.8 ? 0.36 : y > 0.7 ? 0.16
             : y < 0.1 ? 0.34 : y < 0.2 ? 0.16 : 0.035;
  return mix(cube, view, uView) * (1.0 - uFill);
}

void main() {
  vec2 grid = (vUv - 0.5) * vec2(uAspect, 1.0) * uRows;
  vec2 cell = floor(grid);
  vec2 id = cell + 100.0;
  float y = (cell.y + 0.5) / uRows + 0.5;
  float order = hash(id + 7.7);

  // The holes keep moving slowly, as if the image never finishes loading.
  float t = uTime * 0.045 + hash(id + 3.1) * 8.0;
  float epoch = floor(t);
  vec2 seed = hash(id + 9.4) < uView ? vec2(0.0) : vec2(uSeed * 13.0);
  float chance = holeChance(y);
  bool hole = hash(id + seed + epoch * 1.7) < chance;
  bool wasHole = hash(id + seed + (epoch - 1.0) * 1.7) < chance;
  float s = hole ? 0.0 : wasHole ? 0.1 + fract(t) * 14.0 : 1.0;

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

  // Seen from inside, through the holes of the cube
  if (!gl_FrontFacing) color = mix(color, vec3(1.0), 0.45);

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

// Top and bottom of the cube: flat brand blue with the same missing cells.
export const capFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uRows;
uniform float uLoad;
varying vec2 vUv;
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
void main() {
  vec2 id = floor(vUv * uRows) + 40.0;
  if (hash(id + 2.0) < 0.13 || hash(id) > uLoad * 1.01) discard;
  gl_FragColor = vec4(uColor, 1.0);
  #include <colorspace_fragment>
}`;
