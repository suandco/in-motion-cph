import {
  FrontSide, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, PerspectiveCamera,
  PlaneGeometry, Raycaster, Scene, ShaderMaterial, SRGBColorSpace, Texture, TextureLoader,
  Vector2, Vector4, WebGLRenderer,
} from 'three';
import { faceFragment, faceVertex, KEEP } from './shaders';
import type { Vision } from './content';

const TAU = Math.PI * 2;
const QUARTER = Math.PI / 2;
const FOV = 35;
const ROWS = 10;
const REST_YAW = 0.62;
const REST_PITCH = 0.42;
/** Faces 0 to 3 are the sides, then top and bottom. */
const TOP = 4;
const BOTTOM = 5;
/** How far a scroll gesture can pull the face closer before it opens by itself. */
const COMMIT = 0.3;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);
const wrap = (i: number, n: number) => ((i % n) + n) % n;
export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

type Tween = { from: number; to: number; start: number; ms: number; set: (v: number) => void; done?: () => void };

interface Events {
  onFront(index: number): void;
  onOpen(index: number): void;
  onClose(): void;
  onFrame(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement): void;
}

export class CubeScene {
  /** 0 cube, 1 full-screen image */
  private view = 0;
  private yaw = -REST_YAW;
  private pitch = REST_PITCH;
  private yawSpeed = 0;
  private recede = 0;
  private pull = 0;
  private lastPull = 0;
  private load = 0;
  /** How much of the images has arrived, from 0 to 1. */
  progress = 0;
  private open = false;
  private mixing = false;
  private hovering = false;
  private front = -1;
  private current = 0;
  private time = 40;
  private tweens = new Set<Tween>();

  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FOV, 1, 0.01, 60);
  private cube = new Group();
  private faces: Mesh<PlaneGeometry, ShaderMaterial>[] = [];
  private textures: Texture[] = [];
  private raycaster = new Raycaster();
  private aspect = 1;

  constructor(private canvas: HTMLCanvasElement, private visions: Vision[], private events: Events) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setClearColor(0xffffff, 0);
    this.scene.add(this.camera, this.cube);
    this.build();
    this.bindPointer();
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
    void this.loadTextures();
    let last = performance.now();
    this.renderer.setAnimationLoop(() => {
      const now = performance.now();
      this.frame(now, Math.min(0.05, (now - last) / 1000));
      last = now;
    });
  }

  get isOpen() { return this.open; }
  get isBusy() { return this.open !== (this.view === 1) && (this.open || this.view > COMMIT); }

  private build() {
    const plane = new PlaneGeometry(1, 1);
    this.visions.forEach((_, i) => {
      const material = new ShaderMaterial({
        vertexShader: faceVertex,
        fragmentShader: faceFragment,
        side: FrontSide,
        defines: { KEEP },
        uniforms: {
          uTexA: { value: null }, uTexB: { value: null },
          uSizeA: { value: new Vector2(1, 1) }, uSizeB: { value: new Vector2(1, 1) },
          uAspect: { value: 1 }, uRows: { value: ROWS }, uSeed: { value: i + 1 },
          uTime: { value: 0 }, uLoad: { value: 0 }, uView: { value: 0 }, uMix: { value: 0 },
          uFocus: { value: 0 },
          uKeep: { value: Array.from({ length: KEEP }, () => new Vector4(2, 2, 2, 2)) },
        },
      });
      const mesh = new Mesh(plane, material);
      if (i < TOP) {
        const angle = i * QUARTER;
        mesh.position.set(Math.sin(angle) / 2, 0, Math.cos(angle) / 2);
        mesh.rotation.y = angle;
      } else {
        const side = i === TOP ? 1 : -1;
        mesh.position.y = side / 2;
        mesh.rotation.x = -side * QUARTER;
      }
      mesh.userData.index = i;
      this.faces.push(mesh);
      this.cube.add(mesh);
    });
  }

  private async loadTextures() {
    const loader = new TextureLoader();
    await Promise.allSettled(this.visions.map(async (vision, i) => {
      const texture = await loader.loadAsync(vision.src)
        .finally(() => { this.progress += 1 / this.visions.length; });
      texture.colorSpace = SRGBColorSpace;
      texture.minFilter = LinearMipmapLinearFilter;
      texture.magFilter = LinearFilter;
      texture.anisotropy = 8;
      this.textures[i] = texture;
      this.setTexture(i, 'A', i);
      this.setTexture(i, 'B', i);
    }));
    this.progress = 1;
  }

  /** Bring the images in, cell by cell. */
  reveal() { this.tween(0, 1, 1800, (v) => { this.load = v; }); }

  private setTexture(face: number, slot: 'A' | 'B', image: number) {
    const texture = this.textures[image];
    if (!texture) return;
    const u = this.faces[face].material.uniforms;
    const { width, height } = texture.image as { width: number; height: number };
    u[`uTex${slot}`].value = texture;
    u[`uSize${slot}`].value.set(width, height);
  }

  private tween(from: number, to: number, ms: number, set: (v: number) => void, done?: () => void) {
    this.tweens.add({ from, to, start: performance.now(), ms: reducedMotion ? 1 : ms, set, done });
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.renderer.setPixelRatio(clamp(devicePixelRatio, 1.5, 2));
    this.renderer.setSize(w, h, false);
    this.aspect = w / h;
  }

  private frontIndex() {
    if (this.pitch > QUARTER / 2) return TOP;
    if (this.pitch < -QUARTER / 2) return BOTTOM;
    return wrap(Math.round(-this.yaw / QUARTER), TOP);
  }

  /** The turn that puts a face straight in front, by the shortest way from here. */
  private pose(index: number) {
    const yaw = index < TOP ? -index * QUARTER : 0;
    return {
      yaw: this.yaw + wrap(yaw - this.yaw + Math.PI, TAU) - Math.PI,
      pitch: index === TOP ? QUARTER : index === BOTTOM ? -QUARTER : 0,
    };
  }

  /** The same face at rest, seen at an angle so the cube reads as a volume. */
  private rest(index: number) {
    const { yaw, pitch } = this.pose(index);
    return {
      yaw: yaw - (index < TOP ? REST_YAW : 0.35),
      pitch: index < TOP ? REST_PITCH : pitch * 0.66,
    };
  }

  /** Areas of the screen, in 0 to 1 from the bottom left, that must stay free of holes. */
  setKeep(areas: number[][], image: number, subject: number[]) {
    const { width = 3, height = 2 } = (this.textures[image]?.image ?? {}) as { width?: number; height?: number };
    const ratio = width / height;
    // The subject is given on the image, from its top left; the image covers the screen
    const sx = Math.max(1, ratio / this.aspect), sy = Math.max(1, this.aspect / ratio);
    const [x0, y0, x1, y1] = subject;
    areas = [...areas, [
      (x0 - 0.5) * sx + 0.5, (0.5 - y1) * sy + 0.5,
      (x1 - 0.5) * sx + 0.5, (0.5 - y0) * sy + 0.5,
    ]];
    for (const face of this.faces) {
      (face.material.uniforms.uKeep.value as Vector4[]).forEach((v, i) => v.fromArray(areas[i] ?? [2, 2, 2, 2]));
    }
  }

  // ---- Input

  private bindPointer() {
    const el = this.canvas;
    let id: number | null = null;
    let x = 0, y = 0, moved = 0;

    el.addEventListener('pointerdown', (e) => {
      if (this.open || this.view > 0.01 || e.button !== 0) return;
      id = e.pointerId;
      x = e.clientX; y = e.clientY; moved = 0;
      this.yawSpeed = 0;
      el.setPointerCapture(id);
      el.classList.add('dragging');
    });
    el.addEventListener('pointermove', (e) => {
      if (id !== e.pointerId) {
        this.hovering = e.pointerType === 'mouse' && this.pick(e) !== null;
        return;
      }
      const dx = e.clientX - x, dy = e.clientY - y;
      x = e.clientX; y = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      this.yaw += dx * 0.0065;
      this.yawSpeed = dx * 0.0065 * 60;
      this.pitch = clamp(this.pitch + dy * 0.006, -1.4, 1.4);
    });
    const end = (e: PointerEvent) => {
      if (id !== e.pointerId) return;
      id = null;
      el.classList.remove('dragging');
      if (e.type === 'pointerup' && moved < 7) {
        const hit = this.pick(e);
        if (hit !== null) this.enter(hit);
      }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('pointerleave', () => { this.hovering = false; });
  }

  /** Index of the image under the pointer. */
  private pick(e: PointerEvent): number | null {
    const r = this.canvas.getBoundingClientRect();
    const p = new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    this.raycaster.setFromCamera(p, this.camera);
    const hit = this.raycaster.intersectObjects(this.cube.children)[0];
    return hit ? hit.object.userData.index : null;
  }

  turn(direction: number) {
    if (this.open || this.view > 0) return;
    const to = this.rest(wrap(this.frontIndex() + direction, this.faces.length));
    const { yaw, pitch } = this;
    this.yawSpeed = 0;
    this.tweens.clear();
    this.tween(0, 1, 900, (t) => {
      this.yaw = lerp(yaw, to.yaw, t);
      this.pitch = lerp(pitch, to.pitch, t);
    });
  }

  /** 0 at the top of the page, 1 once the next block is in place. */
  setRecede(progress: number) { this.recede = clamp(progress, 0, 1); }

  /** A scroll gesture towards the cube. Opens the front face once it is close enough. */
  pullCloser(amount: number) {
    if (this.open || this.view > COMMIT || this.load < 1) return;
    this.pull = clamp(this.pull + amount, 0, 1);
    this.lastPull = performance.now();
    if (this.pull >= 1) this.enter(this.frontIndex());
  }

  enter(index = this.frontIndex()) {
    if (this.open || this.load < 1 || this.view > COMMIT) return;
    this.open = true;
    this.pull = 0;
    this.current = index;
    this.tweens.clear();
    const target = this.pose(index);
    const { yaw, pitch, view } = this;
    this.tween(0, 1, 1500, (t) => {
      this.view = lerp(view, 1, t);
      // Orientation settles before the camera arrives
      const k = Math.min(1, t * 1.6);
      this.yaw = lerp(yaw, target.yaw, k);
      this.pitch = lerp(pitch, target.pitch, k);
    });
    this.events.onOpen(index);
  }

  /** Swap the full-screen image, cell by cell. */
  show(index: number) {
    if (!this.open || this.mixing || index === this.current || this.view < 1) return false;
    const from = this.current;
    const u = this.faces[from].material.uniforms;
    this.setTexture(from, 'B', index);
    this.mixing = true;
    this.tween(0, 1, 1300, (v) => { u.uMix.value = v; }, () => {
      // Hand over to the real face, so closing returns to the matching side of the cube
      u.uMix.value = 0;
      this.current = index;
      Object.assign(this, this.pose(index));
      this.mixing = false;
    });
    return true;
  }

  close() {
    if (!this.open || this.mixing || this.view < 1) return;
    this.open = false;
    const { yaw, pitch } = this;
    const to = this.rest(this.current);
    this.tween(1, 0, 1300, (v) => {
      this.view = v;
      const k = smooth(1 - v);
      this.yaw = lerp(yaw, to.yaw, k);
      this.pitch = lerp(pitch, to.pitch, k);
    });
    this.events.onClose();
  }

  // ---- Frame

  private frame(now: number, dt: number) {
    for (const t of [...this.tweens]) {
      const k = clamp((now - t.start) / t.ms, 0, 1);
      t.set(lerp(t.from, t.to, k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2));
      if (k === 1) { this.tweens.delete(t); t.done?.(); }
    }

    if (!this.open && now - this.lastPull > 220) this.pull = Math.max(0, this.pull - dt * 1.6);
    const peeking = !this.open && this.tweens.size === 0;
    if (peeking) this.view = lerp(this.view, this.pull * COMMIT, 1 - Math.exp(-dt * 12));
    if (peeking && this.view < 0.0005) this.view = 0;

    if (!this.open && this.view < 0.02 && !this.canvas.classList.contains('dragging')) {
      const idle = reducedMotion || this.hovering || this.tweens.size ? 0 : 0.09;
      this.yawSpeed = lerp(this.yawSpeed, idle, 1 - Math.exp(-dt * 2.6));
      this.yaw += this.yawSpeed * dt;
    }

    const front = this.frontIndex();
    if (front !== this.front) { this.front = front; this.events.onFront(front); }

    // Nothing to draw once the hero has scrolled away
    if (this.recede >= 1) return;
    if (!reducedMotion) this.time += dt;
    this.layout(front, dt);
    this.renderer.render(this.scene, this.camera);
    this.events.onFrame(this.renderer.getContext() as WebGL2RenderingContext, this.canvas);
  }

  private layout(front: number, dt: number) {
    const v = this.view;
    const active = this.open || v > 0.0005 ? (this.open ? this.current : front) : -1;

    // While peeking, the front face turns part of the way towards you
    const peek = this.open ? 0 : smooth(clamp(v / COMMIT, 0, 1)) * (this.tweens.size ? 0 : 0.55);
    const facing = this.pose(front);
    this.cube.rotation.set(
      lerp(this.pitch, facing.pitch, peek),
      lerp(this.yaw, facing.yaw, peek) + this.recede * 1.1,
      0,
    );

    // Resting distance keeps the cube at about 45% of the height, or 82% of a narrow width
    const slope = 2 * Math.tan((FOV * Math.PI) / 360);
    const rest = Math.max(2.25, 1.75 / this.aspect) / slope + 0.5;
    // The rush: the lens opens halfway through, then settles
    const fov = FOV + Math.sin(Math.PI * clamp(v, 0, 1)) * 16;
    const fit = 0.5 + 1 / (2 * Math.tan((fov * Math.PI) / 360));
    this.camera.fov = fov;
    this.camera.aspect = this.aspect;
    this.camera.position.set(0, 0, lerp(rest, fit, v) + this.recede * 5);
    this.camera.updateProjectionMatrix();
    // Lift the cube a little on narrow screens, where the text sits below
    this.cube.position.y = (this.aspect < 0.8 ? 0.16 : 0.04) * (1 - v);

    const others = clamp(1 - v * 1.7, 0, 1);
    const load = this.load * clamp(1 - this.recede * 1.15, 0, 1);
    const widen = smooth(clamp((v - 0.35) / 0.65, 0, 1));
    this.faces.forEach((face, i) => {
      const u = face.material.uniforms;
      const isActive = i === active;
      const aspect = isActive ? lerp(1, this.aspect, widen) : 1;
      face.scale.x = aspect;
      face.visible = isActive || others > 0;
      u.uAspect.value = aspect;
      u.uTime.value = this.time;
      u.uView.value = isActive ? smooth(clamp((v - 0.3) / 0.7, 0, 1)) : 0;
      // Only the image in front is in colour. It comes in as the cube turns.
      const focus = i === (this.open ? this.current : front) ? 1 : 0;
      u.uFocus.value = isActive && v === 1 ? 1 : lerp(u.uFocus.value, focus, 1 - Math.exp(-dt * 6));
      u.uLoad.value = isActive ? load : load * others;
    });
  }
}
