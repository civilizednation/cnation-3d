// 품질 기준: 분할 수·재질·합치기는 src/core/quality.js의 프리셋만 사용한다 (숫자 직접 입력 금지).
// 기본값은 PRESETS.game (low · standard · merge). 예산과 규칙: docs/threejs-optimization-guide.md
import * as THREE from 'three';
import { createBuilder } from '../../core/builder.js';
import { RIG } from '../../core/rig.js';

export const meta = {
  id: 'santa',
  name: '산타 할아버지',
  nameEn: 'Little Santa',
  description: '폭신한 수염과 한쪽으로 늘어진 모자의 작은 산타. 뒤뚱뒤뚱 천천히 걷고 손을 흔들어요.',
  tags: ['크리스마스', '사람', '겨울'],
  motions: ['idle', 'walk', 'wave', 'hop'],
  defaultMotion: 'walk',
  added: '2026-12-14',
};

/**
 * Builds the little Santa.
 * @param {{ detail?: string, material?: string, merge?: boolean, shadows?: boolean }} options
 *        see PRESETS in src/core/quality.js (default: PRESETS.game)
 */
export function create(options = {}) {
  const b = createBuilder({ name: 'Little Santa', ...options });
  const { root } = b;

  const m = {
    red: b.mat(0xc80c13, 0.27, { clearcoat: 0.85 }),
    brightRed: b.mat(0xe52b23, 0.25, { clearcoat: 0.9 }),
    fur: b.mat(0xf8f7f1, 0.43, { clearcoat: 0.27 }),
    furShade: b.mat(0xe9eae7, 0.54, { clearcoat: 0.18 }),
    skin: b.mat(0xf9b685, 0.48, { clearcoat: 0.2 }),
    pink: b.mat(0xe57668, 0.56, { clearcoat: 0.16 }),
    black: b.mat(0x151417, 0.23, { clearcoat: 0.8 }),
    bootShine: b.mat(0x383638, 0.32),
    belt: b.mat(0x1b1718, 0.32, { clearcoat: 0.52 }),
    gold: b.mat(0xf6bc55, 0.22, { metalness: 0.83, clearcoat: 0.5 }),
    glint: b.basic(0xffffff),
  };

  const body = b.pivot(RIG.body, root, [0, 0.45, 0]);
  const head = b.pivot(RIG.head, body, [0, 2.15, 0.1]);
  const leftArm = b.pivot(RIG.leftArm, body, [-0.86, 1.78, 0]);
  const rightArm = b.pivot(RIG.rightArm, body, [0.86, 1.78, 0]);
  const leftFoot = b.pivot(RIG.leftFoot, root, [-0.48, 0.19, 0.28]);
  const rightFoot = b.pivot(RIG.rightFoot, root, [0.48, 0.19, 0.28]);

  // ── Body: bell-shaped coat, fluffy hem, belt and golden buckle ───────────
  b.lathe('Red bell-shaped coat', [
    [0, 0.46], [0.66, 0.46], [0.92, 0.52], [1.08, 0.65],
    [1.1, 0.84], [1.06, 1.14], [0.96, 1.52], [0.77, 1.91],
    [0.48, 2.12], [0, 2.15],
  ], m.red, body, { zScale: 0.82 });
  b.lathe('Fluffy white coat hem', [
    [0, 0.4], [0.68, 0.4], [0.93, 0.44], [1.08, 0.54],
    [1.11, 0.64], [1.08, 0.71], [1.01, 0.72],
  ], m.fur, body, { zScale: 0.84 });

  const beltPath = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    beltPath.push([1.096 * Math.cos(a), 0.87, 0.825 * Math.sin(a)]);
  }
  b.ring('Black belt', beltPath, 0.105, m.belt, body);
  b.box('Golden belt buckle', [0.6, 0.47, 0.08], m.gold, body, [0, 0.87, 0.91]);
  b.box('Buckle inset', [0.37, 0.25, 0.025], m.belt, body, [0, 0.87, 0.963]);
  b.ellipsoid('Buckle pin', m.gold, [-0.02, 0.87, 0.983], [0.12, 0.035, 0.025], body);

  // ── Feet ──────────────────────────────────────────────────────────────────
  for (const [foot, s] of [[leftFoot, -1], [rightFoot, 1]]) {
    b.ellipsoid('Boot', m.black, [s * 0.48, 0.19, 0.28], [0.36, 0.19, 0.44], foot, [0, s * -0.1, 0]);
    b.ellipsoid('Boot toe shine', m.bootShine, [s * 0.48, 0.26, 0.58], [0.19, 0.045, 0.08], foot);
  }

  // ── Arms: sleeves, cuffs and glossy mittens ──────────────────────────────
  for (const [arm, s] of [[leftArm, -1], [rightArm, 1]]) {
    b.ellipsoid('Sleeve', m.brightRed, [s * 1.02, 1.27, 0.02], [0.29, 0.66, 0.31], arm, [0, 0, s * 0.3]);
    b.ellipsoid('Sleeve white cuff', m.fur, [s * 1.21, 0.89, 0.12], [0.34, 0.17, 0.36], arm, [0, 0, s * 0.28]);
    b.ellipsoid('Black mitten', m.black, [s * 1.28, 0.65, 0.17], [0.24, 0.28, 0.29], arm, [0, 0, s * 0.16]);
    b.ellipsoid('Mitten thumb', m.black, [s * 1.12, 0.62, 0.34], [0.11, 0.15, 0.13], arm, [0, 0, s * -0.55]);
  }

  // ── Head: face, hair and beard ───────────────────────────────────────────
  b.ellipsoid('Round peach face', m.skin, [0, 2.52, 0.11], [0.77, 0.78, 0.65], head);
  b.ellipsoid('Back hair', m.fur, [0, 2.42, -0.2], [0.74, 0.62, 0.44], head);
  for (const s of [-1, 1]) {
    b.ellipsoid('Curly side hair', m.fur, [s * 0.68, 2.46, 0.04], [0.26, 0.52, 0.4], head);
    b.ellipsoid('Lower side curl', m.fur, [s * 0.73, 2.04, 0.24], [0.28, 0.38, 0.37], head);
    b.ellipsoid('Beard cheek curl', m.fur, [s * 0.62, 1.82, 0.43], [0.3, 0.32, 0.34], head);
  }

  const beardShape = new THREE.Shape();
  beardShape.moveTo(-0.65, 2.28);
  beardShape.bezierCurveTo(-0.82, 2.25, -0.87, 2.03, -0.77, 1.94);
  beardShape.bezierCurveTo(-0.82, 1.73, -0.68, 1.63, -0.53, 1.64);
  beardShape.bezierCurveTo(-0.56, 1.46, -0.37, 1.42, -0.24, 1.5);
  beardShape.bezierCurveTo(-0.15, 1.32, -0.09, 1.27, 0, 1.2);
  beardShape.bezierCurveTo(0.09, 1.27, 0.15, 1.32, 0.24, 1.5);
  beardShape.bezierCurveTo(0.37, 1.42, 0.56, 1.46, 0.53, 1.64);
  beardShape.bezierCurveTo(0.68, 1.63, 0.82, 1.73, 0.77, 1.94);
  beardShape.bezierCurveTo(0.87, 2.03, 0.82, 2.25, 0.65, 2.28);
  beardShape.bezierCurveTo(0.35, 2.3, -0.35, 2.3, -0.65, 2.28);
  b.extrude('Sculpted pointed beard', beardShape, { depth: 0.13, bevelSize: 0.14, bevelThickness: 0.15 }, m.fur, head, [0, 0, 0.58]);
  b.ellipsoid('Beard central volume', m.fur, [0, 1.85, 0.68], [0.52, 0.42, 0.24], head);
  b.ellipsoid('Beard lower tuft', m.fur, [0, 1.57, 0.69], [0.31, 0.3, 0.2], head);
  for (const s of [-1, 1]) {
    b.ellipsoid('Beard rounded tuft', m.furShade, [s * 0.37, 1.63, 0.65], [0.22, 0.23, 0.13], head);
  }

  // Blush, bead eyes and tiny raised brows give the face its toy-like expression.
  for (const s of [-1, 1]) {
    b.ellipsoid('Rosy cheek', m.pink, [s * 0.47, 2.37, 0.655], [0.18, 0.115, 0.09], head);
    b.ellipsoid('Glossy black eye', m.black, [s * 0.32, 2.66, 0.715], [0.115, 0.133, 0.086], head);
    b.ellipsoid('Eye glint', m.glint, [s * 0.32 - 0.034, 2.71, 0.794], [0.028, 0.032, 0.01], head);
    b.ellipsoid('White eyebrow', m.fur, [s * 0.33, 2.88, 0.65], [0.145, 0.058, 0.08], head, [0, 0, s * -0.12]);
  }
  b.ellipsoid('Left moustache', m.fur, [-0.25, 2.29, 0.82], [0.35, 0.16, 0.19], head, [0, 0, 0.17]);
  b.ellipsoid('Right moustache', m.fur, [0.25, 2.29, 0.82], [0.35, 0.16, 0.19], head, [0, 0, -0.17]);
  b.ellipsoid('Cherry red nose', m.brightRed, [0, 2.45, 1.0], [0.17, 0.16, 0.16], head);

  // ── Hat: tapering tube that rises, arcs over and droops to the right ─────
  const hat = b.sweep('Floppy red Santa hat', {
    points: [
      [0, 2.98, 0.03], [0, 3.36, 0.0], [0.05, 3.72, -0.04], [0.22, 4.03, -0.08], [0.5, 4.19, -0.1],
      [0.8, 4.1, -0.09], [1.02, 3.86, -0.06], [1.18, 3.58, -0.03], [1.3, 3.36, 0.0],
    ],
    width: [[0, 0.8], [0.14, 0.76], [0.3, 0.62], [0.47, 0.45], [0.62, 0.33], [0.8, 0.22], [1, 0.07]],
    depth: [[0, 0.59], [0.14, 0.58], [0.3, 0.52], [0.47, 0.41], [0.62, 0.31], [0.8, 0.21], [1, 0.07]],
  }, m.brightRed, head);

  const brimPath = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    brimPath.push([0.8 * Math.cos(a), 3.0 - 0.05 * Math.cos(a), 0.585 * Math.sin(a) + 0.03]);
  }
  b.ring('Thick white hat brim', brimPath, 0.205, m.fur, head, { scale: 4 / 3 });
  b.ellipsoid('Fluffy hat pompom', m.fur, [hat.tip.x + 0.03, hat.tip.y - 0.07, hat.tip.z], [0.27, 0.26, 0.27], head);

  return b.finish();
}
