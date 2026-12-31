import {
  Box3, CanvasTexture, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, PerspectiveCamera,
  PlaneGeometry, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three';
import { eachBike, type Bike } from './bikes';

/** How long each bike stays before the next one takes its place. */
const BEAT = 420;
/** Five beats at least, even when the images are already in the cache. */
const SHORTEST = BEAT * 5;
/** The last bike stays a moment on 100%. */
const HOLD = 260;

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The loading screen. `real` gives the true progress, from 0 to 1. Resolves once it is out of the way. */
export function runLoader(real: () => number): Promise<void> {
  const root = document.querySelector<HTMLElement>('#loader')!;
  const count = root.querySelector<HTMLElement>('#loader-count')!;
  const stage = createStage(root.querySelector('canvas')!);
  const start = performance.now();
  let shown = 0;
  let last = start;
  let full = 0;

  return new Promise((resolve) => {
    const tick = (frame: number) => {
      // A frame can be stamped slightly before the moment it was asked for
      const now = Math.max(frame, last);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      // The number follows the real download, but never outruns the bikes
      const target = Math.min(real(), (now - start) / SHORTEST);
      shown = Math.min(target, shown + Math.max(0.2, (target - shown) * 10) * dt);
      if (target >= 1 && shown > 0.995) shown = 1;
      const percent = Math.floor(shown * 100);
      count.textContent = `${percent}%`;
      root.setAttribute('aria-valuenow', String(percent));
      stage?.draw(now - start, dt);
      if (shown === 1 && !full) full = now;
      if (!full || now - full < HOLD) { requestAnimationFrame(tick); return; }
      root.classList.add('done');
      document.documentElement.classList.remove('loading');
      setTimeout(() => { root.remove(); stage?.dispose(); }, 400);
      resolve();
    };
    requestAnimationFrame(tick);
  });
}

function createStage(canvas: HTMLCanvasElement) {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    return null; // The text and the percentage still work
  }
  renderer.setPixelRatio(Math.min(3, Math.max(2, devicePixelRatio)));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);

  const scene = new Scene();
  const camera = new PerspectiveCamera(20, canvas.clientWidth / canvas.clientHeight, 0.1, 20);
  camera.position.set(0, 1.0, 4.6);
  camera.lookAt(0, 0, 0);
  const key = new DirectionalLight('#fff6ea', 2.6);
  key.position.set(2, 4, 4);
  const rim = new DirectionalLight('#b3c5f5', 1.6);
  rim.position.set(-4, 2, -2);
  scene.add(new HemisphereLight('#ffffff', '#c3cdf8', 2), key, rim);

  const turntable = new Group();
  scene.add(turntable);
  const shadow = softShadow();
  turntable.add(shadow);

  // Same width on screen for all of them, seen at an angle, so they swap in place
  const ready: (Bike & { holder: Group; scale: number })[] = [];
  eachBike((bike) => {
    const box = new Box3().setFromObject(bike.model);
    const size = box.getSize(new Vector3());
    const scale = 1.24 / Math.max(size.x * 0.83 + size.z * 0.56, size.y * 1.25);
    const holder = new Group();
    bike.model.position.x = -(box.min.x + box.max.x) / 2;
    holder.add(bike.model);
    holder.visible = false;
    turntable.add(holder);
    bike.model.position.y -= box.min.y;
    ready.push({ ...bike, holder, scale });
  });
  turntable.position.y = -0.46;

  let current = -1;
  return {
    draw(time: number, dt: number) {
      const index = Math.floor(time / (reducedMotion ? BEAT * 2 : BEAT)) % ready.length;
      if (index !== current) {
        if (current >= 0) ready[current].holder.visible = false;
        current = index;
        ready[index].holder.visible = true;
      }
      const { holder, wheels, scale } = ready[index];
      // Pam: it lands already in place, a bit squashed, and springs back
      const t = (time % BEAT) / 1000;
      const spring = reducedMotion ? 0 : Math.exp(-t * 13) * Math.cos(t * 34);
      holder.scale.set(scale * (1 + spring * 0.1), scale * (1 - spring * 0.2), scale * (1 + spring * 0.1));
      turntable.rotation.y = reducedMotion ? -0.6 : -0.85 + (time / SHORTEST) * 0.55;
      if (!reducedMotion) for (const wheel of wheels) wheel.rotation.z -= dt * 7;
      renderer.render(scene, camera);
    },
    dispose() {
      scene.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

function softShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, 'rgba(29,34,120,0.34)');
  fade.addColorStop(0.5, 'rgba(29,34,120,0.16)');
  fade.addColorStop(1, 'rgba(29,34,120,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 128);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  const mesh = new Mesh(new PlaneGeometry(1.6, 0.66), new MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}
