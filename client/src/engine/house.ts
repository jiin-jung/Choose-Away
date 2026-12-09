import * as THREE from 'three';
import { FirstPerson } from './first-person.ts';
import type { InputSource } from './input.ts';
import type { Island, ItemId } from '../simulation/session.ts';

export type HouseTarget = ItemId | 'door' | 'tv';

const color = (value: string) => new THREE.MeshStandardMaterial({ color: value, roughness: .87 });
const walnut = color('#745341');
const pine = color('#c09b71');
const cream = color('#eedec1');
const navy = color('#28343c');
const green = color('#416c60');
const rust = color('#ae674f');
const brass = color('#d7a95d');
const glass = color('#a7d2cb');
const paper = color('#f6f0dc');
const light = new THREE.MeshBasicMaterial({ color: '#c6e3d8' });
type Surface = THREE.Material;

function box(w: number, h: number, d: number, material: Surface, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  return mesh;
}
function cylinder(top: number, bottom: number, height: number, material: Surface, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, 12), material);
  mesh.position.set(x, y, z);
  return mesh;
}
function sign(lines: string[], width: number, height: number, background: string, foreground: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round(512 * height / width);
  const context = canvas.getContext('2d')!;
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = foreground;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '700 42px "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  lines.forEach((line, index) => context.fillText(line, 256, (index + .5) * canvas.height / lines.length, 470));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }));
}

function prop(id: ItemId) {
  const group = new THREE.Group();
  switch (id) {
    case 'watch': group.add(box(.58, .046, .14, walnut, 0, .026), cylinder(.14, .14, .068, brass, 0, .061), cylinder(.098, .098, .011, paper, 0, .10), box(.019, .01, .07, navy, 0, .111, -.024)); break;
    case 'mirror': group.add(cylinder(.25, .25, .05, green, 0, .026), cylinder(.21, .21, .012, glass, 0, .054), box(.15, .05, .27, green, 0, .028, .27)); break;
    case 'knife': group.add(box(.46, .087, .18, rust, 0, .049), box(.36, .035, .19, brass, 0, .094), cylinder(.032, .032, .02, navy, -.15, .119)); break;
    case 'glasses': group.add(cylinder(.115, .115, .04, navy, -.13, .04), cylinder(.115, .115, .04, navy, .13, .04), cylinder(.083, .083, .024, glass, -.13, .07), cylinder(.083, .083, .024, glass, .13, .07), box(.10, .04, .03, navy, 0, .04), box(.03, .05, .21, navy, -.22, .036, .13), box(.03, .05, .21, navy, .22, .036, .13)); break;
    case 'bottle': group.add(cylinder(.10, .13, .41, glass, 0, .21), cylinder(.132, .132, .16, paper, 0, .20), cylinder(.072, .072, .074, green, 0, .45)); break;
    case 'bag': group.add(box(.42, .045, .44, glass, 0, .023), box(.42, .055, .045, green, 0, .034, -.19)); break;
    case 'scarf': group.add(box(.46, .085, .50, rust, 0, .044), box(.41, .02, .4, cream, 0, .091), box(.40, .026, .08, rust, 0, .106, .10), box(.40, .026, .065, rust, 0, .106, -.14)); break;
    case 'sewing': group.add(box(.41, .13, .32, green, 0, .07), box(.45, .05, .35, paper, 0, .15), cylinder(.07, .07, .027, rust, 0, .19)); break;
    case 'floss': group.add(box(.24, .09, .29, paper, 0, .046), box(.25, .095, .08, glass, 0, .06, -.11)); break;
    case 'balm': group.add(cylinder(.065, .065, .26, rust, -.096, .13), cylinder(.067, .067, .075, cream, -.096, .255), cylinder(.12, .12, .095, paper, .11, .05)); break;
    case 'umbrella': {
      const cloth = cylinder(.063, .12, .72, green, 0, .11);
      cloth.rotation.z = Math.PI / 2;
      group.add(cloth, box(.17, .12, .11, walnut, .40, .11), box(.08, .17, .14, brass, .06, .10));
      break;
    }
    case 'repellent': group.add(box(.22, .36, .16, green, 0, .19), box(.21, .15, .17, brass, 0, .182), cylinder(.075, .075, .1, cream, 0, .42)); break;
    case 'phone': group.add(box(.22, .07, .42, navy, -.14, .039), box(.19, .009, .35, glass, -.14, .078), box(.23, .106, .30, cream, .15, .057), box(.06, .013, .02, green, .15, .116, -.1)); break;
    case 'notebook': group.add(box(.38, .07, .47, paper, 0, .04), box(.4, .04, .48, green, 0, .096), box(.40, .019, .044, brass, 0, .122, .085), box(.032, .05, .35, rust, .25, .035)); break;
    case 'lighter': group.add(box(.13, .075, .31, rust, 0, .044), box(.145, .083, .085, brass, 0, .05, -.12)); break;
  }
  return group;
}

const things: { id: ItemId; x: number; y: number; z: number; angle?: number }[] = [
  { id: 'watch', x: -.98, y: .77, z: -.91, angle: .34 },
  { id: 'notebook', x: -.40, y: .77, z: -1.62, angle: -.2 },
  { id: 'phone', x: .67, y: .77, z: -.88, angle: .25 },
  { id: 'glasses', x: .35, y: .77, z: -1.68, angle: .1 },
  { id: 'lighter', x: -.16, y: .77, z: -.73, angle: -.3 },
  { id: 'bottle', x: 3.42, y: .91, z: .83 },
  { id: 'bag', x: 4.71, y: .91, z: .83, angle: -.18 },
  { id: 'knife', x: 3.35, y: .91, z: -.33, angle: .3 },
  { id: 'repellent', x: 4.32, y: .91, z: -.37 },
  { id: 'floss', x: 4.12, y: .91, z: .36, angle: .2 },
  { id: 'mirror', x: -5.59, y: .96, z: 1.72 },
  { id: 'scarf', x: -3.85, y: .96, z: 1.75, angle: -.16 },
  { id: 'sewing', x: -4.71, y: .96, z: 1.57, angle: .13 },
  { id: 'balm', x: -4.28, y: .96, z: 1.49, angle: .15 },
  { id: 'umbrella', x: 2.55, y: .63, z: 4.68, angle: -.33 },
];

export class HouseView {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(70, 1, .035, 40);
  private readonly player = new FirstPerson();
  private readonly ray = new THREE.Raycaster();
  private readonly center = new THREE.Vector2();
  private readonly bounds: { x: number; z: number; w: number; d: number }[] = [];
  private readonly blockers: THREE.Mesh[] = [];
  private readonly targets: THREE.Mesh[] = [];
  private readonly props = new Map<ItemId, THREE.Group>();
  private readonly hitMaterial = new THREE.MeshBasicMaterial({ visible: false });
  private readonly contactShadow: THREE.MeshBasicMaterial;

  constructor(hint: Island['hint']) {
    this.scene.background = new THREE.Color('#d3b896');
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = shadowCanvas.height = 64;
    const shadowPaint = shadowCanvas.getContext('2d')!;
    const falloff = shadowPaint.createRadialGradient(32, 32, 12, 32, 32, 32);
    falloff.addColorStop(0, '#17131080');
    falloff.addColorStop(1, '#17131000');
    shadowPaint.fillStyle = falloff;
    shadowPaint.fillRect(0, 0, 64, 64);
    this.contactShadow = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false,
    });
    this.scene.add(new THREE.HemisphereLight('#fff5da', '#9c8273', 2));
    const sunlight = new THREE.DirectionalLight('#ffe2b3', 2.3);
    sunlight.position.set(-3, 7, -3);
    this.scene.add(sunlight);
    const wall = color('#c7bda4');
    const plank = ['#b48560', '#bb8e67', '#af805c', '#bc916c', '#a57754'].map(color);
    for (let i = 0; i < 28; i++) {
      const x = -6.42 + i * .475;
      for (let row = 0; row < 4; row++) {
        this.scene.add(box(.472, .13, 2.84, plank[(i * 7 + row * 3) % plank.length], x, -.065, -4.25 + row * 2.84));
      }
    }
    this.scene.add(
      box(13.3, .16, 11.3, wall, 0, 3.14),
      box(.16, 3.1, 11.15, wall, -6.62, 1.55),
      box(.16, 3.1, 11.15, wall, 6.62, 1.55),
      box(13.3, 3.1, .16, wall, 0, 1.55, 5.57),
      box(13.3, 3.1, .16, wall, 0, 1.55, -5.57),
      box(13.18, .12, .06, cream, 0, .078, -5.46),
      box(13.18, .12, .06, cream, 0, .078, 5.46),
      box(3.4, .025, 2.7, green, -.2, .014, -1.07),
      box(3.37, .026, .08, cream, -.2, .017, .19),
      box(3.37, .026, .08, cream, -.2, .017, -2.29),
      box(1.7, .025, .89, rust, 3.9, .014, 4.82),
    );
    for (const x of [-4.55, 4.50]) {
      this.scene.add(box(2.70, 1.63, .09, cream, x, 2.02, -5.44), box(2.44, 1.39, .06, light, x, 2.02, -5.37),
        box(.065, 1.39, .08, cream, x, 2.02, -5.30), box(2.44, .062, .08, cream, x, 1.74, -5.30),
        box(2.78, .075, .29, walnut, x, 1.19, -5.32));
    }

    this.table(-.18, -1.13, 2.78, 1.38, .77, walnut, false);
    this.table(4.10, .21, 2.55, 1.95, .91, walnut, false);
    this.table(-4.71, 1.60, 2.65, .94, .96, pine, true);
    this.table(2.30, 4.64, 1.46, .66, .50, pine, false);
    this.table(0, -4.96, 2.31, .88, .67, walnut, true);
    this.table(-4.50, -2.68, 2.17, 3.14, .37, walnut, true);
    this.scene.add(box(2.06, .29, 3.07, cream, -4.50, .46, -2.70), box(2.07, .10, 1.75, rust, -4.50, .64, -2.07),
      box(.78, .11, .56, paper, -4.51, .65, -3.72), box(2.25, .75, .11, walnut, -4.50, .67, -4.27),
      box(1.55, .52, .46, green, 2.16, .36, 4.68), box(.51, .17, .23, walnut, 2.16, .72, 4.68));
    const clockRim = cylinder(.31, .31, .09, walnut, -1.95, 2.21, -5.45);
    const clockFace = cylinder(.26, .26, .091, paper, -1.95, 2.21, -5.39);
    clockRim.rotation.x = clockFace.rotation.x = Math.PI / 2;
    const minuteHand = box(.023, .19, .028, navy, -1.95, 2.28, -5.336);
    const hourHand = box(.1, .027, .028, navy, -1.91, 2.21, -5.335);
    this.scene.add(clockRim, clockFace, minuteHand, hourHand);
    const plant = new THREE.Group();
    plant.add(cylinder(.21, .15, .28, rust, 0, .14), cylinder(.18, .19, .034, walnut, 0, .28));
    for (const [x, y, z] of [[-.12, .48, 0], [.13, .52, -.07], [.06, .63, .09], [-.09, .65, -.08]]) {
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(.19, 0), green);
      leaf.scale.set(.9, 1.22, .64);
      leaf.position.set(x, y, z);
      plant.add(leaf);
    }
    plant.position.set(.92, .67, -4.94);
    this.scene.add(plant);
    for (const x of [-5.52, -4.71, -3.90]) {
      this.scene.add(box(.79, .23, .054, walnut, x, .70, 2.08), box(.16, .041, .10, brass, x, .69, 2.13));
    }
    for (let i = 0; i < 5; i++) this.scene.add(box(1.4, .026, .043, cream, 3.9, .018, 4.47 + i * .17));

    const tvScreen = sign(['거실 TV', hint.program], 1.74, .88, '#283f3b', '#ecdbad');
    tvScreen.position.set(0, 1.24, -4.76);
    this.scene.add(box(1.91, 1.04, .23, navy, 0, 1.25, -4.92), box(.49, .09, .44, navy, 0, .71, -4.9), tvScreen);
    this.addTarget('tv', new THREE.BoxGeometry(1.88, 1.06, .18), 0, 1.24, -4.70);

    this.scene.add(box(1.55, 2.65, .13, walnut, 3.90, 1.33, 5.44),
      box(1.37, 2.52, .15, green, 3.90, 1.26, 5.37),
      box(.92, 1.34, .055, cream, 3.90, 1.56, 5.27),
      box(.81, 1.23, .057, green, 3.90, 1.56, 5.24),
      box(.23, .067, .087, brass, 3.42, 1.15, 5.22),
      box(1.57, .079, .26, brass, 3.90, .04, 5.42));
    const doorLabel = sign(['현관'], .68, .28, '#2d5347', '#f1e0bc');
    doorLabel.position.set(3.90, 2.21, 5.19);
    this.scene.add(doorLabel);
    this.addTarget('door', new THREE.BoxGeometry(1.5, 2.52, .16), 3.90, 1.26, 5.20);

    for (const { id, x, y, z, angle = 0 } of things) {
      const model = prop(id);
      model.position.set(x, y, z);
      model.rotation.y = angle;
      this.scene.add(model);
      this.props.set(id, model);
      const h = id === 'bottle' || id === 'repellent' ? .52 : .19;
      this.addTarget(id, new THREE.BoxGeometry(id === 'umbrella' ? .92 : .52, h + .16, .51), x, y + h / 2 + .07, z);
    }
    this.reset();
  }

  private addTarget(id: HouseTarget, shape: THREE.BufferGeometry, x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(shape, this.hitMaterial);
    mesh.position.set(x, y, z);
    mesh.userData.id = id;
    this.targets.push(mesh);
    this.scene.add(mesh);
  }

  private table(x: number, z: number, w: number, d: number, h: number, material: Surface, solid: boolean) {
    this.bounds.push({ x, z, w, d });
    const surface = box(w, .13, d, material, x, h - .065, z);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.48, d * 1.65).rotateX(-Math.PI / 2), this.contactShadow);
    shadow.position.set(x + .16, .031, z + .15);
    this.scene.add(shadow, surface);
    this.blockers.push(surface);
    if (solid) {
      const body = box(w - .07, h - .14, d - .08, material, x, (h - .14) / 2, z);
      this.scene.add(body);
      this.blockers.push(body);
      return;
    }
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
      this.scene.add(box(.13, h - .10, .13, walnut, x + dx * (w / 2 - .12), (h - .10) / 2, z + dz * (d / 2 - .12)));
    }
  }

  reset() { this.player.reset(0, 3.35, .05, -.18); }
  look(x: number, y: number) { this.player.look(x, y); }

  move(input: InputSource, seconds: number) {
    this.player.move(input, seconds, input.isActive('SPRINT') ? 5.8 : 4.3, (x, z) => Math.abs(x) <= 6.28 && Math.abs(z) <= 5.21
      && !this.bounds.some(object => Math.abs(object.x - x) < object.w / 2 + .19 && Math.abs(object.z - z) < object.d / 2 + .19));
  }

  setPacked(packed: ReadonlySet<ItemId>) {
    for (const [id, model] of this.props) model.visible = !packed.has(id);
  }

  target(packed: ReadonlySet<ItemId>): HouseTarget | undefined {
    this.player.aim(this.camera, 1.64);
    this.ray.setFromCamera(this.center, this.camera);
    this.ray.far = 2.65;
    const [hit] = this.ray.intersectObjects(this.targets.filter(target => !packed.has(target.userData.id)), false);
    if (!hit) return undefined;
    const [blocker] = this.ray.intersectObjects(this.blockers, false);
    return blocker && blocker.distance < hit.distance ? undefined : hit.object.userData.id;
  }

  render(renderer: THREE.WebGLRenderer) {
    const canvas = renderer.domElement;
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    if (aspect !== this.camera.aspect) {
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    }
    this.player.aim(this.camera, 1.64);
    renderer.render(this.scene, this.camera);
  }
}
