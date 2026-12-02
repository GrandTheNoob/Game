import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const canvas = document.querySelector('#scene');
const intro = document.querySelector('#intro');
const startButton = document.querySelector('#startButton');
const loadingLabel = document.querySelector('#loading');
const speedValue = document.querySelector('#speedValue');
const modeLabel = document.querySelector('#modeLabel');
const toast = document.querySelector('#toast');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bc7dc);
scene.fog = new THREE.Fog(0x9bc7dc, 75, 190);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 320);
const isMobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.8));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = !isMobile;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const hemi = new THREE.HemisphereLight(0xe4f6ff, 0x64745b, 2.0);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d7, 2.5);
sun.position.set(-45, 70, 32);
sun.castShadow = !isMobile;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -100;
sun.shadow.camera.right = 100;
sun.shadow.camera.top = 100;
sun.shadow.camera.bottom = -100;
sun.shadow.normalBias = 0.04;
scene.add(sun);

const mat = (color, roughness = 0.9, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const grassMat = mat(0x83a96e);
const roadMat = mat(0x303940, 0.98);
const sidewalkMat = mat(0xc3c8c0);
const lineMat = mat(0xe4dfc9);
const yellowLineMat = mat(0xe5c65d);
const buildingMats = [0xc6d4d8, 0xd5c9b8, 0xb9c9b9, 0xd7c3c0, 0xbac8d7, 0xd8d5c9];

function box(parent, width, height, depth, material, x, y, z, cast = true, receive = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  parent.add(mesh);
  return mesh;
}

// Ground and the compact street grid.
box(scene, 160, 0.8, 160, grassMat, 0, -0.42, 0, false, true);
const roadPositions = [-35, 0, 35];
for (const x of roadPositions) {
  box(scene, x === 0 ? 13 : 10, 0.035, 150, roadMat, x, 0.012, 0, false, true);
}
for (const z of roadPositions) {
  box(scene, 150, 0.035, z === 0 ? 13 : 10, roadMat, 0, 0.014, z, false, true);
}

// Sidewalk bands alongside the roads.
for (const x of roadPositions) {
  const half = x === 0 ? 6.5 : 5;
  for (const side of [-1, 1]) {
    box(scene, 1.5, 0.09, 150, sidewalkMat, x + side * (half + 0.75), 0.065, 0, false, true);
  }
}
for (const z of roadPositions) {
  const half = z === 0 ? 6.5 : 5;
  for (const side of [-1, 1]) {
    box(scene, 150, 0.09, 1.5, sidewalkMat, 0, 0.068, z + side * (half + 0.75), false, true);
  }
}

// Dashed lane markings.
for (const x of roadPositions) {
  for (let z = -72; z <= 72; z += 8) {
    box(scene, 0.13, 0.018, 3.7, lineMat, x, 0.045, z, false, false);
  }
}
for (const z of roadPositions) {
  for (let x = -72; x <= 72; x += 8) {
    box(scene, 3.7, 0.018, 0.13, lineMat, x, 0.047, z, false, false);
  }
}
// Yellow centre lines along the two main streets.
for (let p = -72; p <= 72; p += 5) {
  if (Math.abs(p) < 9) continue;
  box(scene, 0.09, 0.02, 0.65, yellowLineMat, -0.45, 0.05, p, false, false);
  box(scene, 0.09, 0.02, 0.65, yellowLineMat, 0.45, 0.05, p, false, false);
  box(scene, 0.65, 0.02, 0.09, yellowLineMat, p, 0.052, -0.45, false, false);
  box(scene, 0.65, 0.02, 0.09, yellowLineMat, p, 0.052, 0.45, false, false);
}

const colliders = [];
function addBuilding(x, z, width, depth, height, material, index) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  scene.add(group);
  // Small raised base and the main building body.
  box(group, width + 1.4, 0.34, depth + 1.4, mat(0xaaaead), 0, 0.17, 0, false, true);
  box(group, width, height, depth, material, 0, height / 2 + 0.34, 0, true, true);
  box(group, width + 0.35, 0.35, depth + 0.35, mat(0x7d8b8b), 0, height + 0.50, 0, true, true);
  // Repeated windows on front and rear walls.
  const windowMat = new THREE.MeshStandardMaterial({ color: 0x6f9eae, roughness: 0.32, metalness: 0.12, emissive: 0x172b33, emissiveIntensity: 0.15 });
  const floors = Math.min(4, Math.max(2, Math.floor((height - 2) / 3.15)));
  const across = Math.max(2, Math.floor(width / 4.5));
  for (let f = 0; f < floors; f++) {
    const wy = 1.7 + f * 3.05;
    for (let i = 0; i < across; i++) {
      const wx = -width / 2 + (i + 0.5) * (width / across);
      for (const side of [-1, 1]) {
        box(group, 1.05, 1.3, 0.06, windowMat, wx, wy + 0.34, side * (depth / 2 + 0.035), false, false);
      }
    }
  }
  // Side windows.
  const sideAcross = Math.max(2, Math.floor(depth / 4.5));
  for (let f = 0; f < floors; f++) {
    const wy = 1.7 + f * 3.05;
    for (let i = 0; i < sideAcross; i++) {
      const wz = -depth / 2 + (i + 0.5) * (depth / sideAcross);
      for (const side of [-1, 1]) {
        box(group, 0.06, 1.3, 1.05, windowMat, side * (width / 2 + 0.035), wy + 0.34, wz, false, false);
      }
    }
  }
  // Door and a little sign at street level.
  box(group, 1.55, 2.35, 0.08, mat(0x5d6b73), 0, 1.18, depth / 2 + 0.07, false, false);
  box(group, 1.0, 0.13, 0.11, mat(0x9af05c), 0, 2.55, depth / 2 + 0.14, false, false);
  colliders.push({ minX: x - width / 2 - 0.75, maxX: x + width / 2 + 0.75, minZ: z - depth / 2 - 0.75, maxZ: z + depth / 2 + 0.75 });
}

const blockCenters = [-52.5, -17.5, 17.5, 52.5];
let buildingIndex = 0;
for (const x of blockCenters) {
  for (const z of blockCenters) {
    const width = 12.5 + ((buildingIndex * 7) % 4) * 1.15;
    const depth = 12.8 + ((buildingIndex * 3) % 4) * 0.95;
    const height = 11 + ((buildingIndex * 11) % 5) * 3.2;
    addBuilding(x, z, width, depth, height, buildingMats[buildingIndex % buildingMats.length], buildingIndex);
    buildingIndex++;
  }
}

// Trees placed on some corners; their geometry is intentionally simple and light.
const trunkMat = mat(0x795b3d);
const leafMats = [mat(0x477c53), mat(0x5b8c5c), mat(0x6c9b60)];
function addTree(x, z, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);
  box(g, 0.42 * scale, 2.1 * scale, 0.42 * scale, trunkMat, 0, 1.05 * scale, 0, true, true);
  box(g, 2.3 * scale, 2.0 * scale, 2.3 * scale, leafMats[(Math.abs(Math.floor(x + z)) + 10) % 3], 0, 2.75 * scale, 0, true, true);
  box(g, 1.7 * scale, 1.7 * scale, 1.7 * scale, leafMats[(Math.abs(Math.floor(x + z)) + 11) % 3], 0, 3.7 * scale, 0, true, true);
}
for (const a of [-70, -35, 0, 35, 70]) {
  for (const b of [-70, -35, 0, 35, 70]) {
    if (Math.abs(a) < 10 || Math.abs(b) < 10) continue;
    if ((Math.round(a + b) / 5) % 2 === 0) {
      addTree(a + (a > 0 ? -7 : 7), b + (b > 0 ? -7 : 7), 0.78 + (Math.abs(a + b) % 3) * 0.07);
    }
  }
}

// Street lights around the central junction.
const lampMat = mat(0x303b43, 0.7, 0.3);
const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff1c1, emissive: 0xffcf74, emissiveIntensity: 1.6, roughness: 0.35 });
function addLamp(x, z, rotation = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotation; scene.add(g);
  box(g, 0.18, 6.3, 0.18, lampMat, 0, 3.15, 0);
  box(g, 1.35, 0.14, 0.14, lampMat, 0.58, 6.15, 0);
  box(g, 0.5, 0.2, 0.5, bulbMat, 1.13, 6.0, 0, false, false);
}
addLamp(-8.8, -8.8, 0); addLamp(8.8, -8.8, Math.PI / 2); addLamp(-8.8, 8.8, -Math.PI / 2); addLamp(8.8, 8.8, Math.PI);

// A few roadside props add scale to the streets.
const benchMat = mat(0x8c6b4c);
function addBench(x, z, angle) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = angle; scene.add(g);
  box(g, 1.8, 0.15, 0.62, benchMat, 0, 0.58, 0);
  box(g, 1.8, 0.62, 0.12, benchMat, 0, 0.9, -0.24);
  for (const s of [-0.65, 0.65]) box(g, 0.12, 0.55, 0.5, lampMat, s, 0.28, 0);
}
addBench(8.6, 12, 0); addBench(-8.7, -12, Math.PI);

// Character: exact Minecraft skin atlas (64x64), mapped to all body parts.
function fallbackMaterial(color) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.92 });
}
function createCharacter() {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const head = new THREE.Group(); head.position.y = 1.91; body.add(head);

  const headCube = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.68, 0.68),
    [fallbackMaterial(0xf0d15b), fallbackMaterial(0xf0d15b), fallbackMaterial(0xf0d15b),
     fallbackMaterial(0xdcae83), fallbackMaterial(0xe9bd91), fallbackMaterial(0xe0b17f)]
  );
  headCube.castShadow = true; headCube.receiveShadow = true; head.add(headCube);


  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.34), fallbackMaterial(0x259ac1));
  torso.position.set(0, 1.16, 0); torso.castShadow = true; torso.receiveShadow = true; body.add(torso);

  const armL = new THREE.Group(); armL.position.set(-0.43, 1.48, 0); body.add(armL);
  const armMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.74, 0.28), fallbackMaterial(0x259ac1));
  armMeshL.position.y = -0.37; armMeshL.castShadow = true; armMeshL.receiveShadow = true; armL.add(armMeshL);

  const armR = new THREE.Group(); armR.position.set(0.43, 1.48, 0); body.add(armR);
  const armMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.74, 0.28), fallbackMaterial(0x259ac1));
  armMeshR.position.y = -0.37; armMeshR.castShadow = true; armMeshR.receiveShadow = true; armR.add(armMeshR);

  const legL = new THREE.Group(); legL.position.set(-0.17, 0.78, 0); body.add(legL);
  const legMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.70, 0.30), fallbackMaterial(0xd8e1e4));
  legMeshL.position.y = -0.35; legMeshL.castShadow = true; legMeshL.receiveShadow = true; legL.add(legMeshL);

  const legR = new THREE.Group(); legR.position.set(0.17, 0.78, 0); body.add(legR);
  const legMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.70, 0.30), fallbackMaterial(0xd8e1e4));
  legMeshR.position.y = -0.35; legMeshR.castShadow = true; legMeshR.receiveShadow = true; legR.add(legMeshR);

  root.userData.headCube = headCube;
  root.userData.skinMeshes = { torso, armMeshL, armMeshR, legMeshL, legMeshR };
  root.userData.parts = { head, armL, armR, legL, legR };
  return root;
}

const character = createCharacter();
// Spawn on the open central road so the first forward movement is not blocked by a building.
character.position.set(-2.0, 0.02, 0.0);
scene.add(character);

// Low-poly police officers patrol the sidewalks. They are deliberately simple
// and lightweight so they do not add a heavy load on phones.
const policeUniformMat = mat(0x203b68, 0.88);
const policePantsMat = mat(0x172d4d, 0.92);
const policeBootMat = mat(0x101820, 0.9);
const policeBeltMat = mat(0x20252b, 0.8);
const policeSkinMat = mat(0xd7a77e, 0.95);
const policeBadgeMat = new THREE.MeshStandardMaterial({ color: 0xe7c45a, metalness: 0.55, roughness: 0.38 });
const policeCapMat = mat(0x182f55, 0.86);
const policeVisorMat = mat(0x111e31, 0.72);

function createPoliceOfficer() {
  const root = new THREE.Group();
  const torso = box(root, 0.66, 0.8, 0.38, policeUniformMat, 0, 1.25, 0);
  box(root, 0.7, 0.13, 0.41, policeBeltMat, 0, 0.86, 0);
  // Small, clearly visible badge and shoulder patches identify the uniform.
  box(root, 0.13, 0.16, 0.035, policeBadgeMat, 0.19, 1.43, 0.21, false, false);
  box(root, 0.16, 0.18, 0.035, policeCapMat, -0.29, 1.48, 0.205, false, false);
  box(root, 0.16, 0.18, 0.035, policeCapMat, 0.29, 1.48, 0.205, false, false);
  // Head and cap.
  box(root, 0.55, 0.58, 0.55, policeSkinMat, 0, 1.94, 0);
  box(root, 0.62, 0.10, 0.66, policeCapMat, 0, 2.25, 0.03);
  box(root, 0.48, 0.20, 0.48, policeCapMat, 0, 2.37, -0.01);
  box(root, 0.22, 0.07, 0.035, policeBadgeMat, 0, 2.26, 0.365, false, false);

  const armL = new THREE.Group(); armL.position.set(-0.43, 1.53, 0); root.add(armL);
  box(armL, 0.25, 0.72, 0.29, policeUniformMat, 0, -0.36, 0);
  const armR = new THREE.Group(); armR.position.set(0.43, 1.53, 0); root.add(armR);
  box(armR, 0.25, 0.72, 0.29, policeUniformMat, 0, -0.36, 0);

  const legL = new THREE.Group(); legL.position.set(-0.17, 0.82, 0); root.add(legL);
  box(legL, 0.28, 0.70, 0.30, policePantsMat, 0, -0.35, 0);
  box(legL, 0.31, 0.15, 0.42, policeBootMat, 0, -0.68, 0.055);
  const legR = new THREE.Group(); legR.position.set(0.17, 0.82, 0); root.add(legR);
  box(legR, 0.28, 0.70, 0.30, policePantsMat, 0, -0.35, 0);
  box(legR, 0.31, 0.15, 0.42, policeBootMat, 0, -0.68, 0.055);

  root.userData.parts = { armL, armR, legL, legR, torso };
  return root;
}

const policeOfficers = [];
function addPolicePatrol(startX, startZ, route, initialWaypoint, speed, phase) {
  const officer = createPoliceOfficer();
  officer.position.set(startX, 0.02, startZ);
  officer.userData.route = route.map(([x, z]) => new THREE.Vector3(x, 0.02, z));
  officer.userData.waypoint = initialWaypoint;
  officer.userData.direction = 1;
  officer.userData.speed = speed;
  officer.userData.phase = phase;
  scene.add(officer);
  policeOfficers.push(officer);
}

// Two officers walk separate sidewalk patrols through the central streets.
addPolicePatrol(-7.25, -22, [[-7.25, -30], [-7.25, 30]], 1, 1.35, 0.2);
addPolicePatrol(22, 7.25, [[-30, 7.25], [30, 7.25]], 1, 1.2, 2.1);

function updatePolice(delta, elapsed) {
  for (const officer of policeOfficers) {
    const route = officer.userData.route;
    const destination = route[officer.userData.waypoint];
    const dx = destination.x - officer.position.x;
    const dz = destination.z - officer.position.z;
    const distance = Math.hypot(dx, dz);

    if (distance < 0.35) {
      let next = officer.userData.waypoint + officer.userData.direction;
      if (next >= route.length || next < 0) {
        officer.userData.direction *= -1;
        next = officer.userData.waypoint + officer.userData.direction;
      }
      officer.userData.waypoint = next;
    } else {
      const step = Math.min(distance, officer.userData.speed * delta);
      officer.position.x += (dx / distance) * step;
      officer.position.z += (dz / distance) * step;
      officer.rotation.y = Math.atan2(dx, dz);
    }

    const swing = Math.sin(elapsed * 7.5 + officer.userData.phase) * 0.42;
    const parts = officer.userData.parts;
    parts.armL.rotation.x = swing;
    parts.armR.rotation.x = -swing;
    parts.legL.rotation.x = -swing;
    parts.legR.rotation.x = swing;
  }
}

// The PNG supplied in chat is bundled locally as assets/skin.png.
const skinLoader = new THREE.TextureLoader();
skinLoader.load('./assets/skin.png', (atlas) => {
  const source = atlas.image;
  if (!source || source.width !== 64 || source.height !== 64) {
    console.warn('Ожидался стандартный PNG-скин Minecraft 64×64.');
    return;
  }
  const crop = (sx, sy, sw, sh) => {
    const c = document.createElement('canvas'); c.width = sw; c.height = sh;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, sw, sh);
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.generateMipmaps = false;
    return texture;
  };
  const makeMaterials = (rects, isOverlay = false) => rects.map(([x, y, w, h]) =>
    new THREE.MeshStandardMaterial({
      map: crop(x, y, w, h),
      roughness: 0.95,
      transparent: isOverlay,
      alphaTest: isOverlay ? 0.025 : 0,
      depthWrite: !isOverlay
    })
  );

  // BoxGeometry face order: +X, -X, +Y, -Y, +Z (front), -Z (back).
  character.userData.headCube.material = makeMaterials([
    [0, 8, 8, 8], [16, 8, 8, 8], [8, 0, 8, 8], [16, 0, 8, 8], [8, 8, 8, 8], [24, 8, 8, 8]
  ]);
  // Only the base skin layer is used; no additional outer clothing/hat layer is added.

  const meshes = character.userData.skinMeshes;
  // Torso base layer.
  meshes.torso.material = makeMaterials([
    [28, 20, 4, 12], [16, 20, 4, 12], [20, 16, 8, 4], [28, 16, 8, 4], [20, 20, 8, 12], [32, 20, 8, 12]
  ]);
  // Right and left arms use their own classic-skin UV regions.
  meshes.armMeshR.material = makeMaterials([
    [48, 20, 4, 12], [40, 20, 4, 12], [44, 16, 4, 4], [48, 16, 4, 4], [44, 20, 4, 12], [52, 20, 4, 12]
  ]);
  meshes.armMeshL.material = makeMaterials([
    [40, 52, 4, 12], [32, 52, 4, 12], [36, 48, 4, 4], [40, 48, 4, 4], [36, 52, 4, 12], [44, 52, 4, 12]
  ]);
  // Right and left legs.
  meshes.legMeshR.material = makeMaterials([
    [8, 20, 4, 12], [0, 20, 4, 12], [4, 16, 4, 4], [8, 16, 4, 4], [4, 20, 4, 12], [12, 20, 4, 12]
  ]);
  meshes.legMeshL.material = makeMaterials([
    [24, 52, 4, 12], [16, 52, 4, 12], [20, 48, 4, 4], [24, 48, 4, 4], [20, 52, 4, 12], [28, 52, 4, 12]
  ]);
}, undefined, (error) => {
  console.error('Не удалось загрузить встроенный PNG-скин:', error);
});

// Load the supplied Honda model. A simple fallback car is created if the model fails to load.
const car = new THREE.Group();
car.position.set(1.35, 0.02, 0.0);
scene.add(car);
let carWheels = [];
let carReady = false;
function createFallbackCar() {
  const bodyMat = mat(0xe9edf0, 0.45, 0.35);
  box(car, 1.95, 0.58, 4.2, bodyMat, 0, 0.72, 0);
  box(car, 1.55, 0.72, 2.2, mat(0x3e5967, 0.32, 0.2), 0, 1.34, -0.16);
  const tireMat = mat(0x161b20, 0.95);
  for (const x of [-1.0, 1.0]) for (const z of [-1.35, 1.35]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38,0.38,0.24,12), tireMat);
    wheel.rotation.z = Math.PI / 2; wheel.position.set(x,0.43,z); wheel.castShadow = true; car.add(wheel); carWheels.push(wheel);
  }
}
const gltfLoader = new GLTFLoader();
gltfLoader.load('./assets/honda-civic-type-r.glb', (gltf) => {
  while (car.children.length) car.remove(car.children[0]);
  const model = gltf.scene;
  model.scale.setScalar(1);
  model.traverse((node) => {
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
      if (/circle/i.test(node.name)) carWheels.push(node);
    }
  });
  car.add(model);
  carReady = true;
  loadingLabel.classList.add('hidden');
}, undefined, (error) => {
  console.warn('Не получилось загрузить GLB-модель, включена запасная машина.', error);
  createFallbackCar();
  carReady = true;
  loadingLabel.classList.add('hidden');
});

// Sound files supplied with the project.
const engineAudio = new Audio('./assets/engine.mp3');
engineAudio.loop = true;
engineAudio.volume = 0;
engineAudio.preload = 'auto';
const doorAudio = new Audio('./assets/car-door.mp3');
doorAudio.volume = 0.45;
doorAudio.preload = 'auto';
const stepsAudio = new Audio('./assets/footsteps.mp3');
stepsAudio.loop = true;
stepsAudio.volume = 0.38;
stepsAudio.preload = 'auto';
let audioUnlocked = false;
function playOneShot(audio) {
  if (!audioUnlocked) return;
  try { audio.currentTime = 0; audio.play().catch(() => {}); } catch (_) {}
}
function stopAudio(audio) { audio.pause(); }

const keys = new Set();
let started = false;
let inCar = false;
let carSpeed = 0;
let carYaw = 0;
let cameraYaw = 0;
let cameraPitch = 0.28;
let cameraDistance = 8.5;
let pointerDown = false;
let lastPointer = { x: 0, y: 0 };
let lastUiUpdate = 0;
let toastTimeout = 0;
const clock = new THREE.Clock();
const target = new THREE.Vector3();
const desiredCamera = new THREE.Vector3();
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const moveVector = new THREE.Vector3();

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove('show'), 1700);
}
function playDoor() { playOneShot(doorAudio); }

function enterOrExitCar() {
  if (!started) return;
  if (inCar) {
    if (Math.abs(carSpeed) > 1.2) {
      showToast('Сначала останови автомобиль');
      return;
    }
    inCar = false;
    character.visible = true;
    const side = new THREE.Vector3(Math.cos(carYaw), 0, -Math.sin(carYaw));
    character.position.copy(car.position).addScaledVector(side, 2.15);
    character.position.y = 0.02;
    character.rotation.y = carYaw + Math.PI / 2;
    playDoor();
    showToast('Ты вышел из автомобиля');
  } else {
    const distance = character.position.distanceTo(new THREE.Vector3(car.position.x, character.position.y, car.position.z));
    if (distance > 3.6) {
      showToast('Подойди ближе к автомобилю');
      return;
    }
    if (!carReady) {
      showToast('Автомобиль ещё загружается');
      return;
    }
    inCar = true;
    character.visible = false;
    carSpeed = 0;
    playDoor();
    showToast('Ты за рулём — хорошей поездки!');
  }
  updateModeUI();
}
function updateModeUI() {
  modeLabel.textContent = inCar ? 'ЗА РУЛЁМ' : 'ПЕШКОМ';
  modeLabel.style.color = inCar ? '#9af05c' : '#c8d6df';
  document.querySelector('#hints').innerHTML = inCar
    ? '<span><kbd>W</kbd> газ</span><span><kbd>S</kbd> тормоз / назад</span><span><kbd>A</kbd><kbd>D</kbd> поворот</span><span><kbd>E</kbd> выйти</span><span><kbd>ПКМ</kbd> + мышь — камера</span>'
    : '<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> движение</span><span><kbd>SHIFT</kbd> бег</span><span><kbd>E</kbd> сесть в авто</span><span><kbd>ПКМ</kbd> + мышь — камера</span>';
}

// Use physical keyboard codes so WASD works on both English and Russian layouts.
function getGameKey(event) {
  const code = event.code || '';
  if (code === 'KeyW') return 'w';
  // Desktop layout: A and D are intentionally swapped by request.
  if (code === 'KeyA') return 'd';
  if (code === 'KeyS') return 's';
  if (code === 'KeyD') return 'a';
  if (code === 'KeyE') return 'e';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'shift';
  if (code === 'ArrowUp') return 'w';
  if (code === 'ArrowDown') return 's';
  if (code === 'ArrowLeft') return 'a';
  if (code === 'ArrowRight') return 'd';

  // Fallback for environments that do not provide KeyboardEvent.code.
  const key = (event.key || '').toLowerCase();
  const layoutFallback = { ц: 'w', ф: 'd', ы: 's', в: 'a', у: 'e' };
  return layoutFallback[key] || key;
}

window.addEventListener('keydown', (event) => {
  if (!started) return;
  const key = getGameKey(event);
  if (['w', 'a', 's', 'd', 'shift', 'e', ' '].includes(key)) event.preventDefault();
  if (['w', 'a', 's', 'd', 'shift'].includes(key)) keys.add(key);
  if (key === 'e' && !event.repeat) enterOrExitCar();
}, true);

window.addEventListener('keyup', (event) => {
  const released = getGameKey(event);
  if (!touchKeys.has(released)) keys.delete(released);
}, true);
window.addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) keys.clear();
});

// Camera rotation is available ONLY while the right mouse button (button 2) is held.
let cameraPointerId = null;
function stopCameraDrag() {
  pointerDown = false;
  cameraPointerId = null;
  canvas.classList.remove('camera-dragging');
}
canvas.addEventListener('contextmenu', (event) => event.preventDefault());
canvas.addEventListener('pointerdown', (event) => {
  if (!started || event.pointerType !== 'mouse' || event.button !== 2) return;
  pointerDown = true;
  cameraPointerId = event.pointerId;
  lastPointer.x = event.clientX;
  lastPointer.y = event.clientY;
  canvas.classList.add('camera-dragging');
  try { canvas.setPointerCapture(event.pointerId); } catch (_) {}
  event.preventDefault();
});
canvas.addEventListener('pointermove', (event) => {
  if (!pointerDown || !started || event.pointerId !== cameraPointerId) return;
  // If the right button was released outside the canvas, do not keep rotating.
  if (event.pointerType === 'mouse' && (event.buttons & 2) === 0) {
    stopCameraDrag();
    return;
  }
  const dx = event.clientX - lastPointer.x;
  const dy = event.clientY - lastPointer.y;
  lastPointer.x = event.clientX;
  lastPointer.y = event.clientY;
  cameraYaw -= dx * 0.005;
  cameraPitch = THREE.MathUtils.clamp(cameraPitch + dy * 0.003, 0.12, 0.82);
});
canvas.addEventListener('pointerup', (event) => {
  if (event.button === 2 || event.pointerId === cameraPointerId) stopCameraDrag();
});
canvas.addEventListener('pointercancel', stopCameraDrag);
window.addEventListener('mouseup', (event) => {
  if (event.button === 2) stopCameraDrag();
}, true);

// Touch controls: left virtual joystick, right-side camera drag, and large action buttons.
const mobileControls = document.querySelector('#mobileControls');
const stickZone = document.querySelector('#stickZone');
const stickKnob = document.querySelector('#stickKnob');
const actionButton = document.querySelector('#actionButton');
const sprintButton = document.querySelector('#sprintButton');
let stickPointerId = null;
let cameraTouchId = null;
let sprintTouchId = null;
const touchKeys = new Set();
function setTouchKey(key, on) {
  if (on) touchKeys.add(key); else touchKeys.delete(key);
  if (on) keys.add(key);
  else if (!touchKeys.has(key)) keys.delete(key);
}
function clearStick() {
  stickPointerId = null;
  ['w','a','s','d'].forEach(k => setTouchKey(k, false));
  stickKnob.style.transform = 'translate(0px, 0px)';
}
if (isMobile) mobileControls.classList.add('visible');
stickZone.addEventListener('pointerdown', (event) => {
  if (!started || event.pointerType !== 'touch' || stickPointerId !== null) return;
  stickPointerId = event.pointerId;
  stickZone.setPointerCapture(event.pointerId);
  updateStick(event);
  event.preventDefault();
});
function updateStick(event) {
  if (stickPointerId !== event.pointerId) return;
  const rect = stickZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
  const max = rect.width * 0.31;
  let dx = event.clientX - cx, dy = event.clientY - cy;
  const len = Math.hypot(dx,dy);
  if (len > max) { dx = dx / len * max; dy = dy / len * max; }
  stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  const nx = dx / max, ny = dy / max;
  setTouchKey('a', nx < -0.28); setTouchKey('d', nx > 0.28);
  setTouchKey('w', ny < -0.28); setTouchKey('s', ny > 0.28);
}
stickZone.addEventListener('pointermove', updateStick);
stickZone.addEventListener('pointerup', (e) => { if (e.pointerId === stickPointerId) clearStick(); });
stickZone.addEventListener('pointercancel', clearStick);
actionButton.addEventListener('pointerdown', (e) => { e.preventDefault(); if (started) enterOrExitCar(); });
sprintButton.addEventListener('pointerdown', (e) => {
  e.preventDefault(); sprintTouchId = e.pointerId; setTouchKey('shift', true);
});
function endSprint(e) {
  if (sprintTouchId === e.pointerId) { sprintTouchId = null; setTouchKey('shift', false); }
}
sprintButton.addEventListener('pointerup', endSprint);
sprintButton.addEventListener('pointercancel', endSprint);
sprintButton.addEventListener('lostpointercapture', endSprint);
canvas.addEventListener('pointerdown', (event) => {
  if (!started || event.pointerType !== 'touch' || cameraTouchId !== null) return;
  // Only the right half of the screen is reserved for camera look.
  if (event.clientX < window.innerWidth * 0.43) return;
  cameraTouchId = event.pointerId;
  lastPointer.x = event.clientX; lastPointer.y = event.clientY;
  try { canvas.setPointerCapture(event.pointerId); } catch (_) {}
  event.preventDefault();
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'touch' || event.pointerId !== cameraTouchId || !started) return;
  const dx = event.clientX - lastPointer.x, dy = event.clientY - lastPointer.y;
  lastPointer.x = event.clientX; lastPointer.y = event.clientY;
  cameraYaw -= dx * 0.006;
  cameraPitch = THREE.MathUtils.clamp(cameraPitch + dy * 0.004, 0.12, 0.82);
});
function endCameraTouch(event) {
  if (event.pointerId === cameraTouchId) cameraTouchId = null;
}
canvas.addEventListener('pointerup', endCameraTouch);
canvas.addEventListener('pointercancel', endCameraTouch);

canvas.addEventListener('wheel', (event) => {
  if (!started) return;
  event.preventDefault();
  cameraDistance = THREE.MathUtils.clamp(cameraDistance + event.deltaY * 0.008, 4.5, 17);
}, { passive: false });

function circleHitsCollider(x, z, radius, collider) {
  const nearestX = THREE.MathUtils.clamp(x, collider.minX, collider.maxX);
  const nearestZ = THREE.MathUtils.clamp(z, collider.minZ, collider.maxZ);
  const dx = x - nearestX; const dz = z - nearestZ;
  return dx * dx + dz * dz < radius * radius;
}
function blocked(x, z, radius) {
  if (Math.abs(x) > 75 || Math.abs(z) > 75) return true;
  return colliders.some(c => circleHitsCollider(x, z, radius, c));
}
function moveCharacter(dx, dz) {
  let nx = character.position.x + dx;
  if (!blocked(nx, character.position.z, 0.36)) character.position.x = nx;
  let nz = character.position.z + dz;
  if (!blocked(character.position.x, nz, 0.36)) character.position.z = nz;
}
function moveCar(dx, dz) {
  const nx = car.position.x + dx;
  if (!blocked(nx, car.position.z, 1.72)) car.position.x = nx;
  else carSpeed *= -0.18;
  const nz = car.position.z + dz;
  if (!blocked(car.position.x, nz, 2.25)) car.position.z = nz;
  else carSpeed *= -0.18;
}

function updateCharacter(delta, elapsed) {
  const { armL, armR, legL, legR, head } = character.userData.parts;
  let moving = false;
  if (!inCar) {
    forward.set(-Math.sin(cameraYaw), 0, Math.cos(cameraYaw));
    right.set(Math.cos(cameraYaw), 0, Math.sin(cameraYaw));
    moveVector.set(0,0,0);
    if (keys.has('w')) moveVector.add(forward);
    if (keys.has('s')) moveVector.sub(forward);
    if (keys.has('d')) moveVector.add(right);
    if (keys.has('a')) moveVector.sub(right);
    if (moveVector.lengthSq() > 0.001) {
      moveVector.normalize();
      const running = keys.has('shift');
      const speed = running ? 7.1 : 4.35;
      moveCharacter(moveVector.x * speed * delta, moveVector.z * speed * delta);
      character.rotation.y = Math.atan2(moveVector.x, moveVector.z);
      moving = true;
    }
    if (moving && audioUnlocked) {
      stepsAudio.playbackRate = keys.has('shift') ? 1.28 : 1.0;
      if (stepsAudio.paused) stepsAudio.play().catch(() => {});
    } else stopAudio(stepsAudio);
  } else {
    // Car controls: throttle, reverse/brake, and steering.
    const throttle = keys.has('w') ? 1 : 0;
    const reverse = keys.has('s') ? 1 : 0;
    const steer = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0);
    if (throttle) carSpeed += 13.5 * delta;
    if (reverse) carSpeed -= (carSpeed > 1.5 ? 26 : 8.5) * delta;
    carSpeed = THREE.MathUtils.clamp(carSpeed, -7.5, 23.5);
    if (!throttle && !reverse) carSpeed *= Math.exp(-1.35 * delta);
    if (Math.abs(carSpeed) < 0.06) carSpeed = 0;
    if (Math.abs(carSpeed) > 0.35) carYaw += steer * (Math.abs(carSpeed) / 23.5) * 1.75 * delta * Math.sign(carSpeed);
    car.rotation.y = carYaw;
    const dx = Math.sin(carYaw) * carSpeed * delta;
    const dz = Math.cos(carYaw) * carSpeed * delta;
    moveCar(dx, dz);
    const wheelSpin = carSpeed * delta / 0.36;
    for (const wheel of carWheels) {
      if (wheel && wheel.rotation) wheel.rotation.x += wheelSpin;
    }
    if (audioUnlocked && Math.abs(carSpeed) > 0.6) {
      engineAudio.volume = THREE.MathUtils.clamp(0.13 + Math.abs(carSpeed) / 23.5 * 0.48, 0.12, 0.62);
      if (engineAudio.paused) engineAudio.play().catch(() => {});
    } else {
      engineAudio.pause();
      engineAudio.volume = 0;
    }
    stopAudio(stepsAudio);
  }

  const swing = moving ? Math.sin(elapsed * (keys.has('shift') ? 13.5 : 10.5)) * 0.55 : 0;
  armL.rotation.x = swing;
  armR.rotation.x = -swing;
  legL.rotation.x = -swing;
  legR.rotation.x = swing;
  head.position.y = 1.88 + (moving ? Math.abs(Math.sin(elapsed * 10)) * 0.025 : Math.sin(elapsed * 1.5) * 0.008);
}

function updateCamera(delta) {
  if (inCar) {
    // The camera follows the car but remains manually orbitable.
    target.set(car.position.x, 1.35, car.position.z);
  } else {
    target.set(character.position.x, 1.25, character.position.z);
  }
  const horizontal = cameraDistance * Math.cos(cameraPitch);
  desiredCamera.set(
    target.x + Math.sin(cameraYaw) * horizontal,
    target.y + cameraDistance * Math.sin(cameraPitch) + 0.5,
    target.z - Math.cos(cameraYaw) * horizontal
  );
  camera.position.lerp(desiredCamera, 1 - Math.exp(-7 * delta));
  camera.lookAt(target);
}

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.04);
  const elapsed = clock.elapsedTime;
  if (started) {
    updatePolice(delta, elapsed);
    updateCharacter(delta, elapsed);
    updateCamera(delta);
  } else {
    target.set(-1.5, 1.2, 8.9);
    camera.lookAt(target);
  }
  if (elapsed - lastUiUpdate > 0.12) {
    const speed = inCar ? Math.round(Math.abs(carSpeed) * 3.6) : 0;
    speedValue.textContent = String(speed);
    lastUiUpdate = elapsed;
  }
  renderer.render(scene, camera);
}

startButton.addEventListener('click', () => {
  started = true;
  audioUnlocked = true;
  intro.classList.add('hidden');
  loadingLabel.classList.add('hidden');
  updateModeUI();
  showToast('Добро пожаловать в город!');
  canvas.focus?.({ preventScroll: true });
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.8));
});

// Lightweight read-only diagnostics; useful for checking the controls without changing game state.
Object.defineProperty(window, '__CITYBLOCK_TEST__', {
  configurable: false,
  enumerable: false,
  get() {
    return {
      started,
      inCar,
      keys: Array.from(keys),
      characterPosition: character.position.toArray(),
      carPosition: car.position.toArray(),
      cameraYaw,
      cameraPitch,
      cameraDistance,
      cameraDragging: pointerDown
    };
  }
});

// Keep the initial state focused on the character and the car.
camera.position.set(0, 7.5, -9);
camera.lookAt(-0.3, 1.2, 0);
animate();
