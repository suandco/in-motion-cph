import {
  BufferGeometry, CapsuleGeometry, CatmullRomCurve3, CylinderGeometry, Group, Mesh,
  MeshStandardMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Two Copenhagen bikes, modelled in code as chunky toys. Side view: x is forward, y is up,
// the ground is y = 0 and one unit is about a metre.

type P = [x: number, y: number, z?: number];
type Paint = MeshStandardMaterial;

const paint = (color: string, roughness = 0.42) => new MeshStandardMaterial({ color, roughness });
const BLUE = paint('#2a30dc');
const RED = paint('#ec4630');
const SKY = paint('#a9c0ff');
const CREAM = paint('#fff3df');
const TAN = paint('#c9803f', 0.6);
const TYRE = paint('#23233a', 0.8);
const METAL = paint('#d5dae8', 0.3);
const WOOD = paint('#e2ab69', 0.7);

export interface Bike { model: Group; wheels: Group[] }

class Builder {
  model = new Group();
  wheels: Group[] = [];

  add(geometry: BufferGeometry, material: Paint, [x, y, z = 0]: P = [0, 0]) {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    this.model.add(mesh);
    return mesh;
  }

  /** A round-ended tube through the points. */
  tube(points: P[], radius: number, material: Paint) {
    const path = points.map(([x, y, z = 0]) => new Vector3(x, y, z));
    const curve = new CatmullRomCurve3(path, false, 'centripetal');
    this.add(new TubeGeometry(curve, path.length > 2 ? 28 : 1, radius, 12), material);
    for (const end of [path[0], path[path.length - 1]]) {
      this.add(new SphereGeometry(radius, 12, 8), material, [end.x, end.y, end.z]);
    }
  }

  wheel(x: number, radius: number, z = 0, rim: Paint = CREAM) {
    const wheel = new Group();
    const part = (geometry: BufferGeometry, material: Paint) => {
      const mesh = new Mesh(geometry, material);
      wheel.add(mesh);
      return mesh;
    };
    part(new TorusGeometry(radius - 0.045, 0.045, 14, 44), TYRE);
    part(new TorusGeometry(radius - 0.098, 0.02, 10, 40), rim);
    part(new CylinderGeometry(0.038, 0.038, 0.11, 16), METAL).rotation.x = Math.PI / 2;
    for (let i = 0; i < 5; i++) {
      part(new CylinderGeometry(0.0075, 0.0075, (radius - 0.1) * 2, 6), METAL).rotation.z = (i * Math.PI) / 5;
    }
    wheel.position.set(x, radius, z);
    this.wheels.push(wheel);
    this.model.add(wheel);
  }

  fender(x: number, radius: number, from: number, to: number, material: Paint, z = 0) {
    const mesh = this.add(new TorusGeometry(radius + 0.035, 0.026, 8, 30, to - from), material, [x, radius, z]);
    mesh.rotation.z = from;
    mesh.scale.z = 1.7;
  }

  /** Fork or stays: one leg on each side of the wheel. */
  legs(top: P, wheel: P, material: Paint, radius = 0.021) {
    for (const z of [-0.07, 0.07]) this.tube([[top[0], top[1], z * 0.6], [wheel[0], wheel[1], z]], radius, material);
  }

  saddle(x: number, y: number, foot: P, material: Paint = TAN) {
    this.tube([foot, [x, y - 0.02]], 0.022, METAL);
    const nose = this.add(new CapsuleGeometry(0.045, 0.17, 6, 14), material, [x + 0.03, y + 0.015]);
    nose.rotation.z = Math.PI / 2;
    this.add(new SphereGeometry(0.1, 20, 14), material, [x - 0.07, y + 0.02]).scale.set(0.95, 0.52, 1.05);
  }

  /** Swept-back handlebar with grips and a bell. */
  bar(x: number, y: number, grips: Paint = TAN, back = 0.2, width = 0.27) {
    for (const s of [-1, 1]) {
      this.tube([[x, y], [x + 0.03, y + 0.03, s * 0.12], [x - back * 0.4, y + 0.05, s * width], [x - back, y + 0.03, s * width]], 0.018, METAL);
      this.tube([[x - back * 0.55, y + 0.045, s * width], [x - back - 0.03, y + 0.025, s * width]], 0.031, grips);
    }
    this.add(new SphereGeometry(0.035, 16, 10), METAL, [x, y + 0.06, 0.1]);
  }

  /** Cranks, pedals and a chain guard towards the rear wheel. */
  drive(x: number, y: number, rear: P, guard: Paint) {
    const dx = rear[0] - x, dy = rear[1] - y;
    const cover = this.add(new CapsuleGeometry(0.062, Math.hypot(dx, dy) * 0.86, 6, 18), guard, [x + dx * 0.45, y + dy * 0.45, 0.075]);
    cover.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
    cover.scale.z = 0.35;
    this.add(new CylinderGeometry(0.035, 0.035, 0.22, 14), METAL, [x, y]).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) {
      this.tube([[x, y, s * 0.115], [x + s * 0.11, y - s * 0.09, s * 0.125]], 0.016, METAL);
      this.add(new RoundedBoxGeometry(0.11, 0.032, 0.09, 3, 0.014), TYRE, [x + s * 0.11, y - s * 0.09, s * 0.18]);
    }
  }

  lamp(x: number, y: number) {
    this.add(new SphereGeometry(0.05, 18, 12), METAL, [x, y]);
    this.add(new SphereGeometry(0.036, 16, 10), CREAM, [x + 0.025, y]);
  }

  done(): Bike { return { model: this.model, wheels: this.wheels }; }
}

/** The classic step-through with a front basket. */
function city(): Bike {
  const b = new Builder();
  const R = 0.35;
  b.wheel(-0.53, R); b.wheel(0.55, R);
  b.tube([[0.4, 0.8], [0.27, 0.46], [0.08, 0.3], [-0.06, 0.29]], 0.037, BLUE);
  b.tube([[0.42, 0.89], [0.45, 0.72]], 0.042, BLUE);
  b.tube([[-0.06, 0.29], [-0.2, 0.74]], 0.034, BLUE);
  b.legs([-0.17, 0.66], [-0.53, R], BLUE); b.legs([-0.06, 0.29], [-0.53, R], BLUE);
  b.legs([0.45, 0.74], [0.55, R], BLUE, 0.024);
  b.fender(-0.53, R, 0.5, 3.3, BLUE); b.fender(0.55, R, 0.55, 2.7, BLUE);
  b.saddle(-0.24, 0.92, [-0.2, 0.74]);
  b.tube([[0.42, 0.89], [0.4, 1.03]], 0.02, METAL);
  b.bar(0.4, 1.03);
  b.drive(-0.06, 0.29, [-0.53, R], CREAM);
  // Wicker basket
  b.add(new CylinderGeometry(0.17, 0.125, 0.22, 28, 1), WOOD, [0.66, 0.92]);
  for (const y of [0.83, 0.92, 1.03]) {
    b.add(new TorusGeometry(0.135 + (y - 0.81) * 0.18, 0.019, 8, 32), TAN, [0.66, y]).rotation.x = Math.PI / 2;
  }
  b.lamp(0.6, 0.73);
  return b.done();
}

/** The Christiania trike: a big box between two front wheels. */
function trike(): Bike {
  const b = new Builder();
  const R = 0.32;
  b.wheel(-0.68, R); b.wheel(0.45, R, 0.38); b.wheel(0.45, R, -0.38);
  b.tube([[0.1, 0.42], [-0.12, 0.32], [-0.26, 0.3]], 0.04, RED);
  b.tube([[-0.26, 0.3], [-0.38, 0.74]], 0.035, RED);
  b.tube([[0.08, 0.6], [-0.34, 0.6]], 0.03, RED);
  b.legs([-0.35, 0.64], [-0.68, R], RED); b.legs([-0.26, 0.3], [-0.68, R], RED);
  b.fender(-0.68, R, 0.5, 3.2, RED);
  b.saddle(-0.42, 0.92, [-0.38, 0.74]);
  b.drive(-0.26, 0.3, [-0.68, R], CREAM);
  b.add(new RoundedBoxGeometry(0.72, 0.44, 0.58, 4, 0.045), SKY, [0.45, 0.62]);
  b.add(new RoundedBoxGeometry(0.78, 0.055, 0.64, 3, 0.025), WOOD, [0.45, 0.85]);
  b.add(new CylinderGeometry(0.026, 0.026, 0.72, 12), METAL, [0.45, R]).rotation.x = Math.PI / 2;
  // Push bar behind the box
  b.tube([[0.08, 0.72, -0.24], [0, 1.0, -0.25], [0, 1.0, 0.25], [0.08, 0.72, 0.24]], 0.021, METAL);
  for (const s of [-1, 1]) b.tube([[0, 1.0, s * 0.13], [0, 1.0, s * 0.24]], 0.034, TAN);
  return b.done();
}

/** Models dropped in `src/bikes/*.glb` join the loading screen by themselves. They must face +x. */
const files = Object.values(import.meta.glob<string>('./bikes/*.glb', { query: '?url', import: 'default', eager: true }));

/** Hands over each bike as soon as it is ready: the two built here at once, the files when they arrive. */
export function eachBike(add: (bike: Bike) => void) {
  for (const build of [city, trike]) add(build());
  if (!files.length) return;
  void import('three/addons/loaders/GLTFLoader.js').then(({ GLTFLoader }) => {
    for (const file of files) {
      new GLTFLoader().load(file, ({ scene }) => add({ model: scene, wheels: [] }), undefined,
        (error) => console.warn('This bike could not be loaded.', file, error));
    }
  });
}
