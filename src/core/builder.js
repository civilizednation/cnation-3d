// 품질 기준: 분할 수·재질·합치기는 src/core/quality.js의 프리셋만 사용한다 (숫자 직접 입력 금지).
// 기본값은 PRESETS.game (low · standard · merge). 예산과 규칙: docs/threejs-optimization-guide.md
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEFAULT_QUALITY, detailFor } from './quality.js';

// Shared toolkit for building characters out of soft primitives.
//
// Coordinates are always given in ROOT space (the rest pose); `attach` converts
// them into the parent's local space, so a whole figure can be laid out in one
// frame and still be split into animated pivot groups.
//
//   const b = createBuilder({ name: 'Snowman', ...options });
//   const body = b.pivot(RIG.body, b.root, [0, 0.5, 0]);
//   b.ellipsoid('Belly', b.mat(0xffffff), [0, 1, 0], [1, 1, 1], body);
//   return b.finish();               // merges meshes when options.merge is true

/** Catmull-Rom interpolation through scalar keys [[u, value], ...]. */
export function smoothProfile(keys, u) {
  if (u <= keys[0][0]) return keys[0][1];
  const last = keys.length - 1;
  if (u >= keys[last][0]) return keys[last][1];
  let i = 0;
  while (u > keys[i + 1][0]) i++;
  const p0 = keys[Math.max(i - 1, 0)][1];
  const p1 = keys[i][1];
  const p2 = keys[i + 1][1];
  const p3 = keys[Math.min(i + 2, last)][1];
  const t = (u - keys[i][0]) / (keys[i + 1][0] - keys[i][0]);
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export function createBuilder({
  name = 'Character',
  detail = DEFAULT_QUALITY.detail,
  material = DEFAULT_QUALITY.material,
  merge = DEFAULT_QUALITY.merge,
  shadows = false,
} = {}) {
  const d = detailFor(detail);
  const physical = material === 'physical';
  const origins = new WeakMap();
  const pivots = [];
  const sphere = new THREE.SphereGeometry(1, d.sphere[0], d.sphere[1]);
  const materials = new Map();

  const root = new THREE.Group();
  root.name = name;
  origins.set(root, new THREE.Vector3());

  /**
   * Shared material. `extra.clearcoat` / `extra.metalness` describe the look;
   * the standard (game) material approximates the clear coat with lower roughness.
   */
  function mat(color, roughness = 0.3, extra = {}) {
    const key = JSON.stringify([color, roughness, extra]);
    if (materials.has(key)) return materials.get(key);
    const { clearcoat = 0.45, metalness = 0 } = extra;
    const m = physical
      ? new THREE.MeshPhysicalMaterial({ color, roughness, metalness, clearcoat, clearcoatRoughness: 0.23 })
      : new THREE.MeshStandardMaterial({ color, roughness: roughness * (1 - clearcoat * 0.35), metalness });
    materials.set(key, m);
    return m;
  }

  /** Unlit material for tiny highlights (eye glints). */
  function basic(color) {
    const key = `basic:${color}`;
    if (!materials.has(key)) materials.set(key, new THREE.MeshBasicMaterial({ color }));
    return materials.get(key);
  }

  function attach(parent, object, abs = [0, 0, 0]) {
    const o = origins.get(parent);
    object.position.set(abs[0] - o.x, abs[1] - o.y, abs[2] - o.z);
    if (object.isMesh) {
      object.castShadow = shadows;
      object.receiveShadow = shadows;
    }
    parent.add(object);
    return object;
  }

  /** Animated joint. Name it with a RIG name so shared motions can drive it. */
  function pivot(pivotName, parent, abs) {
    const group = new THREE.Group();
    group.name = pivotName;
    origins.set(group, new THREE.Vector3(...abs));
    attach(parent, group, abs);
    group.userData.restPosition = group.position.toArray();
    group.userData.restRotation = [group.rotation.x, group.rotation.y, group.rotation.z];
    pivots.push(group);
    return group;
  }

  function ellipsoid(meshName, m, position, scale, parent, rotation = [0, 0, 0]) {
    const mesh = new THREE.Mesh(sphere, m);
    mesh.name = meshName;
    mesh.scale.set(...scale);
    mesh.rotation.set(...rotation);
    return attach(parent, mesh, position);
  }

  /** Geometry already written in root space. */
  function mesh(meshName, geometry, m, parent) {
    const object = new THREE.Mesh(geometry, m);
    object.name = meshName;
    return attach(parent, object, [0, 0, 0]);
  }

  /** Solid of revolution around the Y axis from [radius, y] points. */
  function lathe(meshName, points, m, parent, { zScale = 1 } = {}) {
    const geometry = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), d.lathe);
    const object = mesh(meshName, geometry, m, parent);
    object.scale.z = zScale;
    return object;
  }

  /** Closed tube through points (belts, rims). `scale` > 1 for big rings. */
  function ring(meshName, points, radius, m, parent, { scale = 1 } = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), true, 'centripetal');
    const segments = Math.max(8, Math.round(d.tubeRing * scale));
    return mesh(meshName, new THREE.TubeGeometry(curve, segments, radius, d.tubeRadial, true), m, parent);
  }

  /**
   * Tapering tube swept along an open curve (hats, tails, horns).
   * width/depth are [[u, radius], ...] keys along the curve (u = 0..1).
   */
  function sweep(meshName, { points, width, depth = width }, m, parent) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'centripetal');
    const [rings, sides] = d.sweep;
    const positions = [];
    const indices = [];
    const tangent = new THREE.Vector3();
    const side = new THREE.Vector3();
    const front = new THREE.Vector3();
    const zAxis = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i <= rings; i++) {
      const u = i / rings;
      const p = curve.getPointAt(u);
      curve.getTangentAt(u, tangent).normalize();
      side.crossVectors(tangent, zAxis).normalize();
      front.crossVectors(side, tangent).normalize();
      const rx = smoothProfile(width, u);
      const rz = smoothProfile(depth, u);
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * Math.PI * 2;
        const c = Math.cos(a) * rx;
        const s = Math.sin(a) * rz;
        positions.push(p.x + side.x * c + front.x * s, p.y + side.y * c + front.y * s, p.z + side.z * c + front.z * s);
      }
    }
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < sides; j++) {
        const a = i * (sides + 1) + j;
        const b = a + sides + 1;
        indices.push(a, b, b + 1, a, b + 1, a + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return { mesh: mesh(meshName, geometry, m, parent), tip: curve.getPointAt(1) };
  }

  /** Bevelled flat shape (beards, ears, badges). Shape drawn in root-space XY. */
  function extrude(meshName, shape, { depth = 0.1, bevelSize = 0.1, bevelThickness = 0.1 } = {}, m, parent, abs = [0, 0, 0]) {
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: true, bevelSize, bevelThickness, bevelSegments: d.bevel, curveSegments: d.curve, steps: 1,
    });
    const object = new THREE.Mesh(geometry, m);
    object.name = meshName;
    return attach(parent, object, abs);
  }

  /** Cylinder along Y (sticks, handles, quills). Radial segments follow the preset. */
  function cylinder(meshName, radiusTop, radiusBottom, height, m, parent, position, rotation = [0, 0, 0]) {
    const geometry = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, Math.max(6, d.tubeRadial), 1);
    const object = new THREE.Mesh(geometry, m);
    object.name = meshName;
    object.rotation.set(...rotation);
    return attach(parent, object, position);
  }

  function box(meshName, size, m, parent, position) {
    const object = new THREE.Mesh(new THREE.BoxGeometry(...size), m);
    object.name = meshName;
    return attach(parent, object, position);
  }

  /** Call last: merges each pivot's meshes into one draw call when merge is on. */
  function finish() {
    if (merge) {
      const merged = physical
        ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.23 })
        : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.27 });
      for (const group of [root, ...pivots]) mergeMeshes(group, merged, shadows);
      sphere.dispose();
      materials.forEach(m => m.dispose());
    }
    return root;
  }

  return { root, d, mat, basic, attach, pivot, ellipsoid, mesh, lathe, ring, sweep, extrude, cylinder, box, finish };
}

// Bakes every mesh directly under `group` into one geometry, storing each
// original material's colour per vertex, so the part is a single draw call.
function mergeMeshes(group, material, shadows) {
  const meshes = group.children.filter(child => child.isMesh);
  if (meshes.length === 0) return;
  const geometries = meshes.map(m => {
    m.updateMatrix();
    const source = m.geometry;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', source.attributes.position.clone());
    geometry.setAttribute('normal', source.attributes.normal.clone());
    const count = source.attributes.position.count;
    geometry.setIndex(source.index ? source.index.clone() : Array.from({ length: count }, (_, i) => i));
    geometry.applyMatrix4(m.matrix);
    const { r, g, b } = m.material.color;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geometry;
  });
  const merged = new THREE.Mesh(mergeGeometries(geometries, false), material);
  merged.name = `${group.name} (merged)`;
  merged.castShadow = shadows;
  merged.receiveShadow = shadows;
  for (const old of meshes) {
    group.remove(old);
    if (old.geometry.type !== 'SphereGeometry') old.geometry.dispose();
  }
  geometries.forEach(geometry => geometry.dispose());
  group.add(merged);
}
