import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Rendering helpers shared by the gallery and the embeds: the soft "toy studio"
// look (tone mapping + room environment + three lights), blob shadows, stats.

/** Budget for one character (docs/threejs-optimization-guide.md, section 1). */
export const BUDGET = { tris: 10000, calls: 8, materials: 2 };

export function setupRenderer(renderer, { pixelRatio = 2 } = {}) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatio));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.5;
  return renderer;
}

const environments = new WeakMap();

/** Room environment map, created once per renderer. */
export function getEnvironment(renderer) {
  if (!environments.has(renderer)) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    environments.set(renderer, pmrem.fromScene(new RoomEnvironment(), 0.04).texture);
    pmrem.dispose();
  }
  return environments.get(renderer);
}

/** Scene with the studio lighting used for every character. */
export function createStudioScene(renderer) {
  const scene = new THREE.Scene();
  scene.environment = getEnvironment(renderer);
  scene.environmentIntensity = 0.7;
  scene.add(new THREE.AmbientLight(0xffd7ba, 0.55));
  const key = new THREE.DirectionalLight(0xffe7cf, 3.8);
  key.position.set(-3, 7, 7);
  const rim = new THREE.DirectionalLight(0xff8870, 2.2);
  rim.position.set(4, 5, -4);
  const fill = new THREE.DirectionalLight(0xffffff, 1.1);
  fill.position.set(5, 2, 6);
  scene.add(key, rim, fill);
  return scene;
}

let blobMaterial = null;
const blobGeometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

/** Soft round shadow under a character (shared texture and material). */
export function createBlobShadow(width = 3.6, depth = 2.8) {
  if (!blobMaterial) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const g = canvas.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, 'rgba(0,0,0,0.42)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    blobMaterial = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false });
  }
  const shadow = new THREE.Mesh(blobGeometry, blobMaterial);
  shadow.scale.set(width, 1, depth);
  shadow.position.y = 0.01;
  shadow.name = 'Blob shadow';
  return shadow;
}

/** Size of a character at rest: { height, width, center }. */
export function measure(root) {
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  return { height: size.y, width: Math.max(size.x, size.z), center: box.getCenter(new THREE.Vector3()), box };
}

/** Points a perspective camera so the whole character fits (front, slightly above). */
export function frameCharacter(camera, root, { padding = 1.25, elevation = 0.12 } = {}) {
  const { height, width, center } = measure(root);
  const fov = THREE.MathUtils.degToRad(camera.fov);
  const fitH = (height * padding) / 2 / Math.tan(fov / 2);
  const fitW = (width * padding) / 2 / Math.tan(fov / 2) / Math.max(camera.aspect, 0.2);
  const distance = Math.max(fitH, fitW);
  camera.position.set(center.x, center.y + distance * elevation, center.z + distance);
  camera.lookAt(center);
  camera.updateProjectionMatrix();
  return { target: center, distance };
}

/** Triangle / draw-call / material / memory counts for one character. */
export function describe(root) {
  let calls = 0;
  let tris = 0;
  let bytes = 0;
  const materials = new Set();
  const geometries = new Set();
  root.traverse(o => {
    if (!o.isMesh) return;
    calls++;
    materials.add(o.material);
    const g = o.geometry;
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    if (geometries.has(g)) return;
    geometries.add(g);
    for (const attr of Object.values(g.attributes)) bytes += attr.array.byteLength;
    if (g.index) bytes += g.index.array.byteLength;
  });
  return { tris, calls, materials: materials.size, bytes };
}

/** Frees the GPU memory of a character (or any object tree). */
export function disposeObject(root) {
  const seen = new Set();
  root.traverse(o => {
    if (!o.isMesh || o.name === 'Blob shadow') return;
    if (!seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
    if (!seen.has(o.material)) { seen.add(o.material); o.material.dispose(); }
  });
}
