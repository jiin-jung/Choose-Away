import * as THREE from 'three';
import { FirstPerson } from './first-person.ts';
import type { InputSource } from './input.ts';
import { seededRandom, type Site, type SurvivalSession } from '../simulation/session.ts';

export const sites = {
  wreck: { x: 11, z: 126, marker: '01' },
  palms: { x: -17, z: 105, marker: '02' },
  stream: { x: -28, z: 67, marker: '03' },
  wood: { x: -51, z: 111, marker: '04' },
  beach: { x: -81, z: 79, marker: '05' },
} satisfies Record<Site, { x: number; z: number; marker: string }>;
const locations = Object.entries(sites) as [Site, (typeof sites)[Site]][];
const sand = new THREE.Color('#dbc295');
const grass = new THREE.Color('#4d783c');
const trail = new THREE.Color('#9a885c');
const clearings = [
  { x: 9, z: 122, width: 32, depth: 17, height: 3.2 },
  { x: -76, z: 81, width: 22, depth: 19, height: 2.8 },
  { x: -6, z: 82, width: 16, depth: 13, height: 5.9 },
];
const stone = new THREE.Color('#727d67');
const skyDay = new THREE.Color('#8bc9ca');
const skyNight = new THREE.Color('#17283e');
const skyStorm = new THREE.Color('#788c91');
const groundMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
const temporary = new THREE.Object3D();

function shore(x: number, z: number) {
  const angle = Math.atan2(z / 154, x / 126);
  return Math.hypot(x / 126, z / 154) / (1 + .045 * Math.cos(angle * 5) + .030 * Math.sin(angle * 3));
}

function clearingAt(x: number, z: number, area: typeof clearings[number]) {
  return 1 - THREE.MathUtils.smoothstep(Math.hypot((x - area.x) / area.width, (z - area.z) / area.depth), .62, 1);
}

const trails = [[sites.wreck, sites.palms], [sites.palms, sites.stream], [sites.palms, sites.wood], [sites.wood, sites.beach]];

function trailAt(x: number, z: number) {
  return Math.min(...trails.map(([start, end]) => {
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const t = THREE.MathUtils.clamp(((x - start.x) * dx + (z - start.z) * dz) / (dx * dx + dz * dz), 0, 1);
    return Math.hypot(x - start.x - t * dx, z - start.z - t * dz);
  }));
}

export function heightAt(x: number, z: number) {
  const radius = shore(x, z);
  const mountain = Math.exp(-(((x - 12) / 55) ** 2 + ((z + 53) / 53) ** 2)) * 59;
  const ridge = Math.exp(-(((x + 40) / 47) ** 2 + ((z + 4) / 63) ** 2)) * 23;
  const inland = Math.max(0, 1 - radius / .88);
  let height = Math.min(5, (1 - radius) * 19) - .35
    + (mountain + ridge) * Math.min(1, inland * 4)
    + Math.sin(x * .12) * Math.cos(z * .09) * inland * 3.7;
  const land = 1 - THREE.MathUtils.smoothstep(radius, .87, .96);
  for (const area of clearings) height = THREE.MathUtils.lerp(height, area.height, clearingAt(x, z, area) * land);
  return height;
}

const material = (color: string) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 1 });
const woodMaterial = material('#69513c');
const rockMaterial = material('#667064');
const fuselage = material('#d4dbcd');
const amber = material('#b45835');
const dark = material('#243d3f');
const streamMaterial = material('#56a69b');
const ember = new THREE.MeshBasicMaterial({ color: '#ffa24a' });

function mesh<M extends THREE.Material>(geometry: THREE.BufferGeometry, surface: M, x: number, y: number, z: number) {
  const object = new THREE.Mesh(geometry, surface);
  object.position.set(x, y, z);
  return object;
}

function terrain(random: () => number) {
  const geometry = new THREE.PlaneGeometry(340, 390, 108, 122).rotateX(-Math.PI / 2).toNonIndexed();
  const position = geometry.attributes.position;
  const colors: number[] = [];
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i += 3) {
    const x = (position.getX(i) + position.getX(i + 1) + position.getX(i + 2)) / 3;
    const z = (position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2)) / 3;
    const radius = shore(x, z);
    const altitude = heightAt(x, z);
    color.copy(sand).lerp(grass, THREE.MathUtils.smoothstep(.91 - radius, 0, .20));
    color.lerp(trail, (1 - THREE.MathUtils.smoothstep(trailAt(x, z), 1.6, 4)) * .64);
    color.lerp(stone, THREE.MathUtils.smoothstep(altitude, 24, 64));
    color.multiplyScalar(.89 + random() * .19);
    for (let vertex = i; vertex < i + 3; vertex++) {
      position.setY(vertex, heightAt(position.getX(vertex), position.getZ(vertex)));
      colors.push(color.r, color.g, color.b);
    }
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, groundMaterial);
}

function ocean() {
  const geometry = new THREE.PlaneGeometry(4500, 4500).rotateX(-Math.PI / 2);
  const surface = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, light: { value: 1 }, sky: { value: skyDay.clone() } },
    vertexShader: `
      varying vec2 point;
      void main() {
        point = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform float light;
      uniform vec3 sky;
      varying vec2 point;
      void main() {
        vec2 p = point / vec2(126.0, 154.0);
        float a = atan(p.y, p.x);
        float radius = length(p) / (1.0 + .045 * cos(a * 5.0) + .030 * sin(a * 3.0));
        float waves = sin(point.y * .46 + point.x * .16 - time * 1.1) * sin(point.x * .31 - point.y * .18 + time * .48);
        float glint = sin(point.y * 1.13 - point.x * .18 + time * 1.5) * .45 + .55;
        vec3 water = mix(vec3(.065, .55, .50), vec3(.019, .25, .32), smoothstep(.98, 1.50, radius));
        float foam = (1.0 - smoothstep(.004, .019, abs(radius - 1.01 + waves * .009))) * .65;
        water += (waves * .034 + pow(glint, 16.0) * .075) * (1.0 - smoothstep(55.0, 220.0, distance(point, cameraPosition.xz)));
        water = mix(water, vec3(.58, .76, .69), foam);
        float distanceFog = 1.0 - exp(-distance(point, cameraPosition.xz) * .0036);
        gl_FragColor = vec4(mix(water * (.17 + .83 * light), sky, distanceFog), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  return mesh(geometry, surface, 0, 0, 0);
}

function leafGeometry() {
  const vertices: number[] = [];
  for (let i = 0; i < 8; i++) {
    const progress = i / 8;
    const next = (i + 1) / 8;
    const arc = (t: number) => 1.8 * t - 2.4 * t * t;
    const width = Math.sin(progress * Math.PI) * .47 + .06;
    for (const side of [-1, 1]) {
      vertices.push(progress * 3.8, arc(progress), 0,
        next * 3.8, arc(next), 0, (progress * 3.8 + .52), arc(progress) - .20, width * side);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

interface Tree {
  base: THREE.Vector3;
  tip: THREE.Vector3;
  radius: number;
}

function vegetation(scene: THREE.Scene, random: () => number): Tree[] {
  const trees: Tree[] = [];
  const palms = [{ x: -10, z: 117 }, { x: -18, z: 106 }, { x: -24, z: 110 }, { x: 28, z: 124 }, { x: 33, z: 121 }];
  palms.push({ x: 18, z: 113 }, { x: 10, z: 107 }, { x: -2, z: 106 }, { x: -22, z: 115 });
  const broadleaf = [{ x: -5, z: 96 }, { x: -8, z: 103 }, { x: -29, z: 96 }, { x: 11, z: 92 }];
  for (let i = 0; i < 750; i++) {
    const x = (random() - .5) * 240;
    const z = (random() - .5) * 278;
    const radius = shore(x, z);
    if (radius > .89 || radius < .12 || heightAt(x, z) > 43
      || clearings.some(area => clearingAt(x, z, area) > .30) || trailAt(x, z) < 3.4
      || locations.some(([, site]) => Math.hypot(site.x - x, site.z - z) < 8)) continue;
    (radius > .64 ? palms : broadleaf).push({ x, z });
  }

  const stalks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.095, .21, 1, 6), woodMaterial, palms.length);
  const foliage = material('#537b32');
  foliage.side = THREE.DoubleSide;
  const fronds = new THREE.InstancedMesh(leafGeometry(), foliage, palms.length * 8);
  const leafColor = new THREE.Color();
  palms.forEach(({ x, z }, index) => {
    const size = .70 + random() * .65;
    const height = 6.7 * size;
    const ground = heightAt(x, z);
    const lean = (random() - .5) * .36;
    temporary.position.set(x - Math.sin(lean) * height / 2, ground + Math.cos(lean) * height / 2, z);
    temporary.rotation.set(0, 0, lean);
    temporary.scale.set(size, height, size);
    temporary.updateMatrix();
    stalks.setMatrixAt(index, temporary.matrix);
    trees.push({ base: new THREE.Vector3(x, ground, z),
      tip: new THREE.Vector3(x - Math.sin(lean) * height, ground + height, z),
      radius: .21 * size });
    const rotation = random() * 7;
    for (let leaf = 0; leaf < 8; leaf++) {
      temporary.position.set(x - Math.sin(lean) * height, ground + Math.cos(lean) * height, z);
      temporary.rotation.set(0, rotation + leaf * .785, (random() - .45) * .37);
      temporary.scale.setScalar(size * (.84 + random() * .28));
      temporary.updateMatrix();
      fronds.setMatrixAt(index * 8 + leaf, temporary.matrix);
      fronds.setColorAt(index * 8 + leaf, leafColor.setHSL(.21 + random() * .06, .36 + random() * .23, .61 + random() * .24));
    }
  });
  scene.add(stalks, fronds);

  const canopy = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), material('#57854b'), broadleaf.length * 3);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.27, .49, 1, 6), woodMaterial, broadleaf.length);
  broadleaf.forEach(({ x, z }, index) => {
    const ground = heightAt(x, z);
    const scale = .65 + random() * .89;
    temporary.position.set(x, ground + 3.8 * scale, z);
    temporary.rotation.set(0, random() * 7, .04);
    temporary.scale.set(scale, 7.6 * scale, scale);
    temporary.updateMatrix();
    trunks.setMatrixAt(index, temporary.matrix);
    trees.push({ base: new THREE.Vector3(x, ground, z),
      tip: new THREE.Vector3(x - .30 * scale, ground + 7.6 * scale, z),
      radius: .49 * scale });
    for (let branch = 0; branch < 3; branch++) {
      temporary.position.set(x + (branch - 1) * 2.1 * scale, ground + (branch === 1 ? 8.4 : 6.9) * scale, z + (branch % 2) * 1.6);
      temporary.rotation.set(0, random() * 7, .06);
      temporary.scale.set(3.8 * scale, 2.55 * scale, 3.5 * scale);
      temporary.updateMatrix();
      canopy.setMatrixAt(index * 3 + branch, temporary.matrix);
      canopy.setColorAt(index * 3 + branch, leafColor.setHSL(.26 + random() * .07, .26, .61 + random() * .28));
    }
  });
  scene.add(trunks, canopy);

  const pebbles = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), rockMaterial, 230);
  for (let i = 0; i < pebbles.count; i++) {
    const angle = random() * Math.PI * 2;
    const radius = .38 + random() * .59;
    const x = Math.cos(angle) * 126 * radius;
    const z = Math.sin(angle) * 154 * radius;
    const size = .28 + random() ** 3 * 2.25;
    temporary.position.set(x, heightAt(x, z) + size * .25, z);
    temporary.rotation.set(random(), random() * 7, random());
    temporary.scale.set(size, size * .64, size * .86);
    temporary.updateMatrix();
    pebbles.setMatrixAt(i, temporary.matrix);
  }
  scene.add(pebbles);
  undergrowth(scene, random);
  return trees;
}

function undergrowth(scene: THREE.Scene, random: () => number) {
  const grassVertices: number[] = [];
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.4;
    const x = Math.sin(angle);
    const z = Math.cos(angle);
    grassVertices.push(x * .17 - z * .13, 0, z * .17 + x * .13,
      x * .17 + z * .13, 0, z * .17 - x * .13, x * .48, .46 + (i % 3) * .17, z * .48);
  }
  const blades = new THREE.BufferGeometry();
  blades.setAttribute('position', new THREE.Float32BufferAttribute(grassVertices, 3));
  blades.computeVertexNormals();
  const leaf = material('#7caa50');
  leaf.side = THREE.DoubleSide;
  const tufts = new THREE.InstancedMesh(blades, leaf, 3400);
  const shrubs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), material('#5c8a40'), 720);
  const ferns = new THREE.InstancedMesh(leafGeometry(), leaf, 1050);
  const tint = new THREE.Color();
  let grassCount = 0;
  let shrubCount = 0;
  let fernCount = 0;

  for (let attempt = 0; attempt < 5100 && grassCount < tufts.instanceMatrix.count; attempt++) {
    const x = (random() - .5) * 242;
    // Most undergrowth sits on the playable southern routes and around the clearings.
    const z = random() < .62 ? 52 + random() * 87 : (random() - .5) * 279;
    const radius = shore(x, z);
    const y = heightAt(x, z);
    if (radius > .90 || y > 35 || y < 1.25 || trailAt(x, z) < 2.15
      || clearings.some(area => clearingAt(x, z, area) > .75)
      || locations.some(([, site]) => Math.hypot(x - site.x, z - site.z) < 5.5)) continue;
    const variation = random();
    const size = .48 + random() * .84;
    temporary.position.set(x, y - .12, z);
    temporary.rotation.set(0, random() * Math.PI * 2, 0);
    temporary.scale.setScalar(size);
    temporary.updateMatrix();
    tufts.setMatrixAt(grassCount, temporary.matrix);
    tufts.setColorAt(grassCount++, tint.setHSL(.19 + variation * .13, .31 + variation * .36, .48 + variation * .29));

    if (radius > .85) continue;
    if (variation > .79 && shrubCount < shrubs.instanceMatrix.count) {
      temporary.position.y += size * .23;
      temporary.scale.set(size * 1.2, size * .69, size);
      temporary.updateMatrix();
      shrubs.setMatrixAt(shrubCount, temporary.matrix);
      shrubs.setColorAt(shrubCount++, tint.setHSL(.25 + random() * .11, .31 + random() * .33, .59 + random() * .29));
    }
    if (variation < .10 && fernCount + 6 <= ferns.instanceMatrix.count) {
      temporary.position.y += .24;
      temporary.scale.setScalar(size * .32);
      for (let leafIndex = 0; leafIndex < 6; leafIndex++) {
        temporary.rotation.set(0, leafIndex * Math.PI / 3 + variation * 5, .20 + random() * .24);
        temporary.updateMatrix();
        ferns.setMatrixAt(fernCount, temporary.matrix);
        ferns.setColorAt(fernCount++, tint.setHSL(.23 + random() * .06, .34, .65 + random() * .22));
      }
    }
  }
  tufts.count = grassCount;
  shrubs.count = shrubCount;
  ferns.count = fernCount;
  scene.add(tufts, shrubs, ferns);
}

function aircraft(wreck: boolean) {
  const group = new THREE.Group();
  const length = wreck ? 12 : 9;
  const hull = mesh(new THREE.CylinderGeometry(1.08, 1.28, length, 10, 1, wreck), fuselage, 0, 0, 0);
  hull.rotation.x = -Math.PI / 2;
  group.add(hull, mesh(new THREE.SphereGeometry(1.08, 10, 7), fuselage, 0, 0, -length / 2));
  const wings = mesh(new THREE.BoxGeometry(wreck ? 9 : 16, .26, 2.55), fuselage, wreck ? -3.4 : 0, -.46, .30);
  wings.rotation.z = wreck ? .15 : 0;
  group.add(wings);
  if (wreck) {
    for (const x of [-1, 1]) {
      for (let i = 0; i < 5; i++) group.add(mesh(new THREE.BoxGeometry(.20, .47, .84), dark, x * 1.13, .41, -4 + i * 1.96));
      group.add(mesh(new THREE.BoxGeometry(.20, .32, length - .14), amber, x * 1.15, -.33, 0));
    }
    group.add(mesh(new THREE.BoxGeometry(2.7, .3, 5.2), amber, 4, -.45, 2));
  } else {
    group.add(mesh(new THREE.BoxGeometry(4.7, .16, 1.28), fuselage, 0, .23, 4.0));
    group.add(mesh(new THREE.BoxGeometry(.21, 2.3, 1.7), amber, 0, 1.12, 3.9));
  }
  return group;
}

function makeHand() {
  const hand = new THREE.Group();
  const club = new THREE.Group();
  const grip = mesh(new THREE.CylinderGeometry(.043, .037, .80, 6), material('#866342'), 0, .32, 0);
  const clubHead = mesh(new THREE.CylinderGeometry(.084, .049, .31, 6), material('#725238'), -.03, .57, 0);
  clubHead.rotation.z = .18;
  const knot = mesh(new THREE.CylinderGeometry(.026, .039, .19, 5), material('#977248'), -.089, .46, .01);
  knot.rotation.z = .66;
  club.add(grip, clubHead, knot);
  const skin = material('#b78360');
  const palm = mesh(new THREE.BoxGeometry(.142, .17, .115), skin, .028, -.026, .022);
  palm.rotation.z = -.28;
  const thumb = mesh(new THREE.BoxGeometry(.051, .106, .077), skin, -.041, .021, .034);
  thumb.rotation.z = .21;
  const forearm = mesh(new THREE.CylinderGeometry(.060, .103, .60, 8), material('#626c54'), .15, -.17, .27);
  forearm.rotation.set(-1.02, 0, .48);
  hand.add(club, palm, thumb, forearm);
  return { hand, club };
}

export class IslandView {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(66, 1, .08, 1250);
  private readonly fog = new THREE.FogExp2(skyDay, .0050);
  private readonly sunlight = new THREE.DirectionalLight('#fff0ce', 2.25);
  private readonly ambient = new THREE.HemisphereLight('#e6f8ff', '#6d6853', 1.50);
  private readonly lamp = new THREE.PointLight('#dcefff', 0, 30);
  private readonly water = ocean();
  private readonly plane = aircraft(false);
  private readonly fire = new THREE.Group();
  private readonly smoke = new THREE.Group();
  private readonly sos: THREE.Mesh;
  private readonly markers: HTMLElement[] = [];
  private readonly sky = skyDay.clone();
  private readonly held = makeHand();
  private readonly handScene = new THREE.Scene();
  private readonly handCamera = new THREE.PerspectiveCamera(63, 1, .025, 6);
  private readonly handLight = new THREE.HemisphereLight('#fff1d3', '#7a8260', 2.5);
  private readonly ray = new THREE.Ray();
  private readonly rayPoint = new THREE.Vector3();
  private readonly trees: Tree[];
  private readonly branches: THREE.InstancedMesh;
  private readonly gathered = new Map<number, THREE.Matrix4>();
  private readonly chips = new THREE.Group();
  private hitAt = -Infinity;
  private swingAt = -Infinity;
  private sprinting = false;
  private readonly player = new FirstPerson();
  private readonly projected = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  private stride = 0;
  private elapsed = 0;

  constructor(viewport: HTMLElement, labels: HTMLElement, seed: string) {
    const random = seededRandom(seed);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.domElement.className = 'island-canvas';
    this.renderer.domElement.setAttribute('aria-label', '1인칭 섬 화면');
    this.scene.background = this.sky;
    this.scene.fog = this.fog;
    this.scene.add(terrain(random), this.water, this.ambient, this.sunlight, this.plane);
    this.sunlight.position.set(-80, 130, 42);
    this.camera.add(this.lamp);
    this.lamp.position.set(0, 0, -1);
    this.scene.add(this.camera);
    viewport.append(this.renderer.domElement);

    this.trees = vegetation(this.scene, random);
    this.branches = new THREE.InstancedMesh(new THREE.CylinderGeometry(.035, .064, 1, 6), material('#a98254'), this.trees.length);
    this.trees.forEach((tree, id) => {
      temporary.position.set(tree.base.x + tree.radius * .65, tree.base.y + 1.12, tree.base.z + .03);
      temporary.rotation.set(.31, id % 5 * .13, -.76);
      temporary.scale.set(1, .90 + tree.radius * 1.38, 1);
      temporary.updateMatrix();
      this.branches.setMatrixAt(id, temporary.matrix);
    });
    const chip = new THREE.TetrahedronGeometry(.10, 0);
    const bark = material('#b78953');
    for (let i = 0; i < 5; i++) this.chips.add(mesh(chip, bark, 0, 0, 0));
    this.scene.add(this.branches, this.chips);
    const handSun = new THREE.DirectionalLight('#f9d9b7', 1.10);
    handSun.position.set(-1, 2, 1);
    this.handScene.add(this.held.hand, this.handLight, handSun);
    const wreck = aircraft(true);
    wreck.position.set(9, heightAt(9, 124) + 1.19, 124);
    wreck.rotation.set(.04, -.93, .11);
    this.scene.add(wreck);

    const stream = sites.stream;
    for (let i = 0; i < 6; i++) {
      this.scene.add(mesh(new THREE.CircleGeometry(2.4 + random(), 8).rotateX(-Math.PI / 2),
        streamMaterial, stream.x + i * .8, heightAt(stream.x + i * .8, stream.z + i * 1.45) + .23, stream.z + i * 1.45));
    }
    for (let i = 0; i < 8; i++) {
      const x = sites.wood.x + (random() - .5) * 9;
      const z = sites.wood.z + (random() - .5) * 9;
      const log = mesh(new THREE.CylinderGeometry(.21, .37, 2.2 + random() * 3, 5), woodMaterial, x, heightAt(x, z) + .26, z);
      log.rotation.set(Math.PI / 2, 0, random() * 8, 'YXZ');
      this.scene.add(log);
    }

    const beach = sites.beach;
    this.fire.position.set(beach.x + 2, heightAt(beach.x + 2, beach.z) + .14, beach.z);
    const flame = mesh(new THREE.ConeGeometry(.63, 1.36, 6), ember, 0, .65, 0);
    for (let i = 0; i < 8; i++) {
      const angle = i / 8 * Math.PI * 2;
      this.fire.add(mesh(new THREE.DodecahedronGeometry(.25, 0), rockMaterial, Math.sin(angle) * 1.04, .09, Math.cos(angle) * 1.04));
    }
    this.fire.add(flame);
    this.smoke.position.copy(this.fire.position);
    const smokeMaterial = new THREE.MeshBasicMaterial({ color: '#f2eedc', transparent: true, opacity: .54, depthWrite: false });
    for (let i = 0; i < 10; i++) this.smoke.add(mesh(new THREE.IcosahedronGeometry(1, 0), smokeMaterial, 0, 0, 0));

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const paint = canvas.getContext('2d')!;
    paint.fillStyle = '#514334';
    paint.font = '900 176px monospace';
    paint.textAlign = 'center';
    paint.textBaseline = 'middle';
    paint.fillText('SOS', 256, 128);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    this.sos = mesh(new THREE.PlaneGeometry(13, 6.5).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: texture, transparent: true, alphaTest: .2 }), beach.x - 7, heightAt(beach.x - 7, beach.z) + .18, beach.z);
    this.sos.rotation.z = .31;
    this.scene.add(this.fire, this.smoke, this.sos);

    const cloudMaterial = new THREE.MeshBasicMaterial({ color: '#dae5d6', fog: true });
    for (let i = 0; i < 21; i++) {
      const angle = random() * Math.PI * 2;
      const distance = 130 + random() * 400;
      const x = Math.sin(angle) * distance;
      const z = Math.cos(angle) * distance;
      const y = 35 + random() * 49;
      const size = 1 + random() * 2;
      for (let cloud = 0; cloud < 3; cloud++) {
        const puff = mesh(new THREE.IcosahedronGeometry(1, 1), cloudMaterial, x + cloud * size * 7, y + random() * 5, z);
        puff.scale.set(size * (10 + random() * 7), size * (1.5 + random() * 2.8), size * (4 + random() * 3));
        this.scene.add(puff);
      }
    }
    for (const [x, z, size] of [[-184, -88, 15], [-190, -104, 9], [169, -35, 13], [-137, 130, 6]]) {
      const stack = mesh(new THREE.DodecahedronGeometry(1, 0), rockMaterial, x, 0, z);
      stack.scale.set(size * .71, size, size * .57);
      this.scene.add(stack);
    }

    for (const [, site] of locations) {
      const label = document.createElement('span');
      label.className = 'site-marker';
      label.textContent = site.marker;
      label.hidden = true;
      labels.append(label);
      this.markers.push(label);
    }
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = viewport;
      this.renderer.setSize(width, height);
      this.camera.aspect = width / Math.max(1, height);
      this.camera.updateProjectionMatrix();
      this.handCamera.aspect = this.camera.aspect;
      this.handCamera.updateProjectionMatrix();
    };
    window.addEventListener('resize', resize);
    resize();
    this.reset();
  }

  reset() {
    this.player.reset(16, 136, .19, -.10);
    this.stride = 0;
    this.sprinting = false;
    this.swingAt = -Infinity;
    this.hitAt = -Infinity;
    for (const [id, matrix] of this.gathered) this.branches.setMatrixAt(id, matrix);
    this.branches.instanceMatrix.needsUpdate = true;
    this.gathered.clear();
  }

  get heading() {
    return ['북', '북서', '서', '남서', '남', '남동', '동', '북동'][Math.round(this.player.yaw / (Math.PI / 4)) % 8];
  }

  look(horizontal: number, vertical: number) {
    this.player.look(horizontal, vertical);
  }

  move(input: InputSource, seconds: number) {
    const sprint = input.isActive('SPRINT');
    const moved = this.player.move(input, seconds, sprint ? 7.7 : 4.9, (x, z) => heightAt(x, z) >= .17
      && !this.trees.some(tree => (tree.base.x - x) ** 2 + (tree.base.z - z) ** 2 < (tree.radius + .24) ** 2));
    this.sprinting = sprint && moved;
    if (moved) this.stride += (sprint ? 15 : 11) * seconds;
  }

  aimBranch(): number | undefined {
    this.player.aim(this.camera, this.eyeHeight);
    this.ray.origin.copy(this.camera.position);
    this.camera.getWorldDirection(this.ray.direction);
    let nearest = 3.15;
    let target: number | undefined;
    this.trees.forEach((tree, id) => {
      if (this.gathered.has(id) || Math.abs(tree.base.x - this.player.x) > 3.8
        || Math.abs(tree.base.z - this.player.z) > 3.8) return;
      const distance = this.ray.distanceSqToSegment(tree.base, tree.tip, this.rayPoint);
      const reach = this.rayPoint.distanceTo(this.ray.origin);
      if (reach <= .18 || reach >= nearest || distance > (tree.radius + .21) ** 2) return;
      nearest = reach;
      target = id;
    });
    return target;
  }

  strike(tree: number | undefined, collected: boolean) {
    this.swingAt = this.elapsed;
    if (tree === undefined) return;
    this.hitAt = this.elapsed;
    const base = this.trees[tree].base;
    this.chips.position.set(base.x, base.y + 1.24, base.z);
    if (!collected) return;
    const matrix = new THREE.Matrix4();
    this.branches.getMatrixAt(tree, matrix);
    this.gathered.set(tree, matrix);
    this.branches.setMatrixAt(tree, new THREE.Matrix4().makeScale(0, 0, 0));
    this.branches.instanceMatrix.needsUpdate = true;
  }

  private get eyeHeight() {
    return heightAt(this.player.x, this.player.z) + 1.68 + Math.sin(this.stride) * (this.sprinting ? .053 : .035);
  }


  get nearby(): Site | null {
    let closest: Site | null = null;
    let distance = 7.2;
    for (const [key, point] of locations) {
      const next = Math.hypot(this.player.x - point.x, this.player.z - point.z);
      if (next < distance) {
        closest = key;
        distance = next;
      }
    }
    return closest;
  }

  get isExposed() { return shore(this.player.x, this.player.z) > .73; }

  render(seconds: number, run: SurvivalSession | null, markers: boolean) {
    this.elapsed += seconds;
    const dawn = run ? Math.max(.16, Math.min(1, (run.hour - 4) / 2.7, (22.65 - run.hour) / 2.8)) : 1;
    const gloomy = run?.weather === 'rain' ? .72 : run?.weather === 'cloud' ? .36 : 0;
    this.sky.copy(skyNight).lerp(skyDay, dawn).lerp(skyStorm, gloomy * dawn);
    this.fog.color.copy(this.sky);
    this.fog.density = .0048 + gloomy * .007;
    this.ambient.intensity = .36 + dawn * (1.32 - gloomy * .20);
    this.sunlight.intensity = dawn * 2.15 * (1 - gloomy);
    this.lamp.intensity = run?.night && run.packed.has('phone') ? 48 : 0;
    this.water.material.uniforms.sky.value.copy(this.sky);
    this.water.material.uniforms.light.value = dawn * (1 - gloomy * .42);
    this.water.material.uniforms.time.value = this.elapsed;

    if (run) {
      this.player.aim(this.camera, this.eyeHeight);
      const fov = THREE.MathUtils.lerp(this.camera.fov, this.sprinting && markers ? 72 : 66, Math.min(1, seconds * 9));
      if (fov !== this.camera.fov) {
        this.camera.fov = fov;
        this.camera.updateProjectionMatrix();
      }
    } else {
      this.camera.position.set(-111, 13, 173);
      this.camera.lookAt(-57, 10, 54);
    }
    this.camera.updateMatrixWorld();
    this.plane.visible = run?.plane ?? false;
    if (this.plane.visible && run) {
      this.plane.position.set(-138 + Math.sin(run.planeProgress * Math.PI) * 53, 41, 215 - run.planeProgress * 430);
      this.plane.rotation.y = -.26 + run.planeProgress * .52;
    }
    this.fire.visible = run?.fire ?? false;
    this.fire.children[8].scale.y = .92 + Math.sin(this.elapsed * 7) * .15;
    this.sos.visible = run?.sos ?? false;
    this.smoke.visible = run?.smoking ?? false;
    if (this.smoke.visible) {
      this.smoke.children.forEach((puff, index) => {
        const age = (index + this.elapsed * 2.6) % 10;
        puff.position.set(age * .29, 1 + age * 1.45, Math.sin(age + index) * .65);
        puff.scale.setScalar(.36 + age * .27);
      });
    }
    const hitAge = this.elapsed - this.hitAt;
    this.chips.visible = Boolean(run) && hitAge < .30;
    if (this.chips.visible) {
      this.chips.children.forEach((chip, index) => {
        const angle = index * 2.4;
        chip.position.set(Math.sin(angle) * hitAge * 4, hitAge * (2.5 - hitAge * 9), Math.cos(angle) * hitAge * 4);
        chip.rotation.set(hitAge * 6 + index, hitAge * 9, angle);
        chip.scale.setScalar(1 - hitAge * 2.8);
      });
    }
    this.renderMarkers(markers);
    this.renderer.render(this.scene, this.camera);
    if (markers && run) {
      const { hand, club } = this.held;
      club.visible = run.clubEquipped;
      const progress = Math.min(1, (this.elapsed - this.swingAt) / .37);
      const stroke = Math.sin(progress * Math.PI);
      const bob = Math.cos(this.stride) * .015;
      if (club.visible) {
        hand.position.set(.44 - stroke * .40, -.49 + stroke * .37 + bob, -1.0 - stroke * .18);
        hand.rotation.set(-.23 - stroke * 1.13, -.32 + stroke * .80, -.40 + stroke * 1.10);
      } else {
        hand.position.set(.46 - stroke * .45, -.65 + stroke * .52 + bob, -.96 - stroke * .46);
        hand.rotation.set(-.30 - stroke * .70, -.32, -.40 + stroke * .29);
      }
      this.handLight.intensity = .55 + 2.05 * dawn;
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(this.handScene, this.handCamera);
      this.renderer.autoClear = true;
    }
  }

  private renderMarkers(show: boolean) {
    this.camera.getWorldDirection(this.direction);
    locations.forEach(([, point], index) => {
      const marker = this.markers[index];
      const distance = Math.hypot(this.player.x - point.x, this.player.z - point.z);
      const forward = (point.x - this.player.x) * this.direction.x + (point.z - this.player.z) * this.direction.z;
      this.projected.set(point.x, heightAt(point.x, point.z) + 2.2, point.z).project(this.camera);
      marker.hidden = !show || distance < 6 || distance > 78 || forward < 1
        || Math.abs(this.projected.x) > .94 || Math.abs(this.projected.y) > .73;
      if (!marker.hidden) {
        marker.style.left = `${(this.projected.x + 1) * 50}%`;
        marker.style.top = `${(1 - this.projected.y) * 50}%`;
      }
    });
  }
}
