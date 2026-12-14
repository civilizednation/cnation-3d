// 품질 기준: 분할 수·재질·합치기는 src/core/quality.js의 프리셋만 사용한다 (숫자 직접 입력 금지).
// 기본값은 PRESETS.game (low · standard · merge). 예산과 규칙: docs/threejs-optimization-guide.md
import * as THREE from 'three';
import { createBuilder } from '../../core/builder.js';
import { RIG } from '../../core/rig.js';

export const meta = {
  id: 'kogi',
  name: '콕이',
  nameEn: 'Kogi',
  description: '배드민턴 셔틀콕 마스코트. 깃털 왕관에 초록 헤어밴드·운동화를 하고 라켓을 들었어요. 스매시와 만세를 해요.',
  tags: ['스포츠', '배드민턴', '마스코트'],
  motions: ['idle', 'walk', 'swing', 'cheer', 'wave', 'hop'],
  defaultMotion: 'swing',
  added: '2026-12-14',
};

const FEATHERS = 11;

/**
 * Builds 콕이, the shuttlecock mascot.
 * @param {{ detail?: string, material?: string, merge?: boolean, shadows?: boolean }} options
 *        see PRESETS in src/core/quality.js (default: PRESETS.game)
 */
export function create(options = {}) {
  const b = createBuilder({ name: 'Kogi', ...options });
  const { root } = b;

  const m = {
    cork: b.mat(0xf3e9d6, 0.55, { clearcoat: 0.2 }),
    feather: b.mat(0xfbfaf6, 0.5, { clearcoat: 0.15 }),
    rib: b.mat(0xe4ddcc, 0.6, { clearcoat: 0.1 }),
    green: b.mat(0x1f8a5a, 0.42, { clearcoat: 0.35 }),
    lightGreen: b.mat(0x55b886, 0.45, { clearcoat: 0.3 }),
    white: b.mat(0xffffff, 0.45, { clearcoat: 0.3 }),
    black: b.mat(0x17161a, 0.25, { clearcoat: 0.8 }),
    brow: b.mat(0x4a3428, 0.5),
    mouth: b.mat(0x8c2630, 0.45),
    tongue: b.mat(0xf07f86, 0.5),
    cheek: b.mat(0xf6a2a0, 0.6, { clearcoat: 0.1 }),
    navy: b.mat(0x3b4a6b, 0.3, { clearcoat: 0.6 }),
    grip: b.mat(0x2b3550, 0.6),
    string: b.mat(0xf4f4f4, 0.5, { clearcoat: 0 }),
    glint: b.basic(0xffffff),
  };

  const body = b.pivot(RIG.body, root, [0, 0.95, 0]);
  const head = b.pivot(RIG.head, body, [0, 2.6, 0]);
  const leftArm = b.pivot(RIG.leftArm, body, [-0.8, 1.55, 0]);
  const rightArm = b.pivot(RIG.rightArm, body, [0.8, 1.55, 0]);
  const rightHand = b.pivot(RIG.rightHand, rightArm, [1.27, 0.72, 0.1]);
  const leftFoot = b.pivot(RIG.leftFoot, root, [-0.3, 0.17, 0.12]);
  const rightFoot = b.pivot(RIG.rightFoot, root, [0.3, 0.17, 0.12]);

  // ── Body: the cork ball with a green headband ────────────────────────────
  b.lathe('Cork ball', [
    [0, 0.92], [0.35, 0.96], [0.62, 1.08], [0.8, 1.3], [0.88, 1.6],
    [0.88, 1.85], [0.84, 2.1], [0.8, 2.3], [0.76, 2.5], [0.7, 2.62], [0, 2.62],
  ], m.cork, body, { zScale: 0.92 });
  b.lathe('Green headband', [
    [0.8, 2.13], [0.87, 2.18], [0.86, 2.42], [0.79, 2.5],
  ], m.green, body, { zScale: 0.93 });
  b.lathe('Cork top', [
    [0.79, 2.48], [0.74, 2.6], [0.52, 2.68], [0, 2.7],
  ], m.cork, body, { zScale: 0.93 });

  // ── Face ─────────────────────────────────────────────────────────────────
  for (const s of [-1, 1]) {
    b.ellipsoid('Eye', m.black, [s * 0.3, 1.93, 0.73], [0.1, 0.13, 0.07], body, [0, s * 0.35, 0]);
    b.ellipsoid('Eye glint', m.glint, [s * 0.3 - 0.03, 1.98, 0.795], [0.035, 0.04, 0.02], body);
    b.ellipsoid('Determined brow', m.brow, [s * 0.32, 2.1, 0.71], [0.14, 0.035, 0.04], body, [0, s * 0.35, s * 0.35]);
    b.ellipsoid('Cheek', m.cheek, [s * 0.53, 1.7, 0.62], [0.13, 0.075, 0.035], body, [0, s * 0.62, 0]);
  }
  b.ellipsoid('Open mouth', m.mouth, [0, 1.6, 0.77], [0.19, 0.13, 0.06], body);
  b.ellipsoid('Tongue', m.tongue, [0, 1.53, 0.805], [0.11, 0.05, 0.03], body);

  // ── Head: a crown of feathers that sways with the head joint ────────────
  const up = new THREE.Vector3(0, 1, 0);
  const basis = new THREE.Matrix4();
  for (let i = 0; i < FEATHERS; i++) {
    const a = (i / FEATHERS) * Math.PI * 2 + Math.PI / 2;
    const radial = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const tangent = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const dir = up.clone().multiplyScalar(Math.cos(0.42)).addScaledVector(radial, Math.sin(0.42));
    const normal = new THREE.Vector3().crossVectors(tangent, dir);
    basis.makeBasis(tangent, dir, normal);
    const q = new THREE.Quaternion().setFromRotationMatrix(basis);
    const base = radial.clone().multiplyScalar(0.48).setY(2.6);
    const at = t => base.clone().addScaledVector(dir, t).toArray();

    const quill = b.cylinder('Feather quill', 0.045, 0.06, 0.6, m.rib, head, at(0.3));
    quill.quaternion.copy(q);
    const vane = b.ellipsoid('Feather vane', m.feather, at(1.0), [0.3, 0.72, 0.05], head);
    vane.quaternion.copy(q);
    const rib = b.box('Feather rib', [0.03, 1.1, 0.03], m.rib, head, base.clone().addScaledVector(dir, 0.95).addScaledVector(normal, 0.05).toArray());
    rib.quaternion.copy(q);
  }

  // ── Arms: thin sticks, green wristbands, white gloves ───────────────────
  for (const [arm, s] of [[leftArm, -1], [rightArm, 1]]) {
    b.ellipsoid('Arm', m.cork, [s * 1.02, 1.15, 0.05], [0.1, 0.42, 0.1], arm, [0, 0, s * 0.57]);
    b.cylinder('Wristband', 0.13, 0.13, 0.12, m.green, arm, [s * 1.19, 0.86, 0.07], [0, 0, s * 0.57]);
    b.ellipsoid('Glove', m.white, [s * 1.27, 0.7, 0.1], [0.2, 0.22, 0.19], arm);
    b.ellipsoid('Glove thumb', m.white, [s * 1.14, 0.74, 0.24], [0.08, 0.11, 0.08], arm, [0, 0, s * -0.5]);
  }

  // ── Legs and sneakers (stay on the ground) ──────────────────────────────
  for (const [foot, s] of [[leftFoot, -1], [rightFoot, 1]]) {
    b.ellipsoid('Leg', m.cork, [s * 0.3, 0.68, 0.02], [0.09, 0.34, 0.09], foot);
    b.cylinder('Sock', 0.12, 0.12, 0.16, m.white, foot, [s * 0.3, 0.38, 0.04]);
    b.ellipsoid('Sneaker', m.green, [s * 0.3, 0.2, 0.15], [0.26, 0.16, 0.38], foot);
    b.ellipsoid('Sneaker sole', m.white, [s * 0.3, 0.07, 0.15], [0.27, 0.06, 0.4], foot);
    b.ellipsoid('Sneaker toe', m.lightGreen, [s * 0.3, 0.17, 0.43], [0.17, 0.09, 0.1], foot);
    b.box('Sneaker strap', [0.3, 0.05, 0.06], m.white, foot, [s * 0.3, 0.33, 0.22]);
    b.box('Sneaker strap', [0.3, 0.05, 0.06], m.white, foot, [s * 0.3, 0.3, 0.35]);
  }

  // ── Racket in the right hand (turns with the wrist) ─────────────────────
  const rx = 1.27, rz = 0.1, headY = 1.78;
  b.cylinder('Racket grip', 0.065, 0.065, 0.55, m.grip, rightHand, [rx, 0.72, rz]);
  b.cylinder('Racket shaft', 0.03, 0.035, 0.45, m.navy, rightHand, [rx, 1.2, rz]);
  const frame = [];
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    frame.push([rx + 0.31 * Math.cos(a), headY + 0.4 * Math.sin(a), rz]);
  }
  b.ring('Racket frame', frame, 0.04, m.navy, rightHand, { scale: 0.75 });
  for (const x of [-0.2, -0.1, 0, 0.1, 0.2]) {
    const h = 2 * 0.4 * Math.sqrt(1 - (x / 0.31) ** 2);
    b.box('String', [0.012, h, 0.012], m.string, rightHand, [rx + x, headY, rz]);
  }
  for (const y of [-0.27, -0.135, 0, 0.135, 0.27]) {
    const w = 2 * 0.31 * Math.sqrt(1 - (y / 0.4) ** 2);
    b.box('String', [w, 0.012, 0.012], m.string, rightHand, [rx, headY + y, rz]);
  }

  return b.finish();
}
