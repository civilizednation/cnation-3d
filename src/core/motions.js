import { getParts, RIG } from './rig.js';

// Shared procedural motions for characters built on the standard RIG.
//
//   const player = new MotionPlayer(character, { motion: 'walk' });
//   // every frame:
//   const distance = player.update(dt);   // model units travelled (walk only)
//   player.play('wave');                   // cross-fades to another motion
//
// Each motion writes offsets from the rest pose into a pose object; the player
// cross-fades between motions by blending those offsets.

const PART_KEYS = Object.keys(RIG);
const CHANNELS = ['px', 'py', 'pz', 'rx', 'ry', 'rz'];

const STRIDE = 0.17; // half a step, model units
const LIFT = 0.13;
const CYCLE = 1.6; // seconds per left+right step at cadence 1

function createPose() {
  const pose = {};
  for (const key of PART_KEYS) pose[key] = { px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0 };
  return pose;
}

function clearPose(pose) {
  for (const key of PART_KEYS) {
    const p = pose[key];
    p.px = p.py = p.pz = p.rx = p.ry = p.rz = 0;
  }
}

function foot(p, s) {
  if (s < Math.PI) {
    // Planted: slide back at exactly walking speed so the foot never skids.
    p.pz = STRIDE * (1 - (2 * s) / Math.PI);
  } else {
    const w = s - Math.PI;
    p.pz = -STRIDE * Math.cos(w);
    p.py = LIFT * Math.sin(w);
    p.rx = -0.28 * Math.sin(w);
  }
}

/** Motion library. `update(state, dt, pose, player)` fills the pose; walk returns speed. */
export const MOTIONS = {
  idle: {
    label: '대기',
    loop: (Math.PI * 2) / 0.7, // seconds per seamless loop (used when baking to GLB)
    create: () => ({ t: 0 }),
    update(s, dt, pose) {
      s.t += dt;
      const breathe = Math.sin(s.t * 2.1);
      pose.body.py = 0.008 * breathe;
      pose.leftArm.rz = -0.04 * breathe;
      pose.rightArm.rz = 0.04 * breathe;
      pose.head.rz = 0.025 * Math.sin(s.t * 0.9);
      pose.head.rx = 0.015 * Math.sin(s.t * 0.7);
    },
  },

  walk: {
    label: '걷기',
    loop: CYCLE, // seconds per seamless loop (used when baking to GLB)
    create: player => ({ phase: player.startPhase % (Math.PI * 2) }),
    update(s, dt, pose, player) {
      s.phase = (s.phase + (dt * Math.PI * 2 * player.cadence) / CYCLE) % (Math.PI * 2);
      const phase = s.phase;
      foot(pose.leftFoot, phase);
      foot(pose.rightFoot, (phase + Math.PI) % (Math.PI * 2));
      const roll = 0.075 * Math.sin(phase);
      pose.body.py = 0.05 * (1 - Math.cos(2 * phase)) * 0.5;
      pose.body.rz = roll;
      pose.body.ry = 0.06 * Math.cos(phase);
      pose.body.rx = 0.045;
      const swing = 0.42 * Math.cos(phase);
      pose.leftArm.rx = swing;
      pose.rightArm.rx = -swing;
      pose.head.rz = -roll * 0.55;
      pose.head.rx = 0.035 * Math.sin(2 * phase + 0.6) - 0.03;
      pose.head.ry = -0.05 * Math.cos(phase);
    },
  },

  wave: {
    label: '손 흔들기',
    loop: (Math.PI * 4) / 3.75, // seconds per seamless loop (used when baking to GLB)
    create: () => ({ t: 0 }),
    update(s, dt, pose) {
      s.t += dt;
      const ease = Math.min(1, s.t / 0.35);
      pose.rightArm.rz = (2.2 + 0.32 * Math.sin(s.t * 7.5)) * ease;
      pose.rightHand.rz = -pose.rightArm.rz * 0.85; // keep a held item upright
      pose.rightArm.rx = -0.25 * ease;
      pose.leftArm.rz = -0.06;
      pose.body.rz = -0.045 * ease;
      pose.body.py = 0.008 * Math.sin(s.t * 2.1);
      pose.head.rz = (0.07 + 0.03 * Math.sin(s.t * 3.75)) * ease;
      pose.head.ry = 0.08 * ease;
    },
  },

  hop: {
    label: '깡충',
    loop: 0.8, // seconds per seamless loop (used when baking to GLB)
    create: () => ({ t: 0 }),
    update(s, dt, pose) {
      s.t += dt;
      const period = 0.8;
      const u = (s.t % period) / period;
      const h = 0.55 * Math.sin(Math.PI * u);
      for (const key of ['body', 'leftFoot', 'rightFoot']) pose[key].py = h;
      pose.leftFoot.rx = pose.rightFoot.rx = -0.25 * Math.sin(Math.PI * u);
      pose.leftArm.rz = -0.5 * Math.sin(Math.PI * u);
      pose.rightArm.rz = 0.5 * Math.sin(Math.PI * u);
      pose.head.rx = -0.06 * Math.sin(Math.PI * u);
    },
  },
};

// Smash: wind up overhead, whip the wrist through contact, follow through.
// Keys: [u, arm rx, hand rx, body ry, body rx]
const SWING_KEYS = [
  [0, 0, 0, 0, 0],
  [0.3, -2.5, -0.2, -0.35, -0.08],
  [0.45, -2.9, 2.6, 0.1, 0],
  [0.58, -0.7, 2.0, 0.3, 0.12],
  [0.85, 0, 0, 0, 0],
  [1, 0, 0, 0, 0],
];

function sampleKeys(keys, u, column) {
  let i = 0;
  while (i < keys.length - 2 && u > keys[i + 1][0]) i++;
  const [a, b] = [keys[i], keys[i + 1]];
  const t = Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0])));
  const e = t * t * (3 - 2 * t);
  return a[column] + (b[column] - a[column]) * e;
}

Object.assign(MOTIONS, {
  swing: {
    label: '스매시',
    loop: 1.6, // seconds per seamless loop (used when baking to GLB)
    create: () => ({ t: 0 }),
    update(s, dt, pose) {
      s.t += dt;
      const u = (s.t % 1.6) / 1.6;
      pose.rightArm.rx = sampleKeys(SWING_KEYS, u, 1);
      pose.rightHand.rx = sampleKeys(SWING_KEYS, u, 2);
      pose.body.ry = sampleKeys(SWING_KEYS, u, 3);
      pose.body.rx = sampleKeys(SWING_KEYS, u, 4);
      pose.leftArm.rx = -0.6 * Math.sin(Math.PI * Math.min(1, u / 0.45)) * (u < 0.6 ? 1 : 0);
      const jump = u > 0.32 && u < 0.62 ? Math.sin(((u - 0.32) / 0.3) * Math.PI) * 0.35 : 0;
      for (const key of ['body', 'leftFoot', 'rightFoot']) pose[key].py = jump;
      pose.head.rz = 0.05 * Math.sin(s.t * 3);
    },
  },

  cheer: {
    label: '만세',
    loop: Math.PI / 2, // seconds per seamless loop (used when baking to GLB)
    create: () => ({ t: 0 }),
    update(s, dt, pose) {
      s.t += dt;
      const ease = Math.min(1, s.t / 0.3);
      const pump = Math.sin(s.t * 8);
      pose.leftArm.rz = -(2.35 + 0.2 * pump) * ease;
      pose.rightArm.rz = (2.35 + 0.2 * pump) * ease;
      pose.rightHand.rz = -pose.rightArm.rz * 0.9; // racket stays pointing up
      const h = 0.12 * Math.abs(Math.sin(s.t * 4));
      for (const key of ['body', 'leftFoot', 'rightFoot']) pose[key].py = h;
      pose.head.rz = 0.08 * Math.sin(s.t * 4);
    },
  },
});

export const MOTION_NAMES = Object.keys(MOTIONS);

export class MotionPlayer {
  /**
   * @param {THREE.Object3D} root character built on the standard RIG
   * @param {{ motion?: string, phase?: number, cadence?: number }} options
   */
  constructor(root, { motion = 'idle', phase = 0, cadence = 1 } = {}) {
    this.root = root;
    this.parts = getParts(root);
    this.cadence = cadence;
    this.startPhase = phase;
    this.current = MOTIONS[motion] ? motion : 'idle';
    this.tracks = {};
    for (const name of MOTION_NAMES) {
      this.tracks[name] = { weight: name === this.current ? 1 : 0, state: null, pose: createPose() };
    }
    this.blended = createPose();
  }

  /** Cross-fade to another motion ('idle' | 'walk' | 'wave' | 'hop'). */
  play(name) {
    if (!MOTIONS[name]) throw new Error(`Unknown motion: ${name}`);
    if (name !== this.current && this.tracks[name].weight === 0) this.tracks[name].state = null;
    this.current = name;
  }

  /** Walking speed in model units per second (when fully walking). */
  get groundSpeed() {
    return (4 * STRIDE) / (CYCLE / this.cadence);
  }

  /**
   * Advance and apply the pose.
   * @returns {number} distance travelled this frame (model units)
   */
  update(dt) {
    dt = Math.min(Math.max(dt, 0), 0.1);
    let total = 0;
    for (const name of MOTION_NAMES) {
      const track = this.tracks[name];
      const target = name === this.current ? 1 : 0;
      track.weight += (target - track.weight) * Math.min(1, dt * 6);
      if (target === 0 && track.weight < 0.002) track.weight = 0;
      if (target === 1 && track.weight > 0.998) track.weight = 1;
      if (track.weight > 0) {
        if (!track.state) track.state = MOTIONS[name].create(this);
        clearPose(track.pose);
        MOTIONS[name].update(track.state, dt, track.pose, this);
        total += track.weight;
      }
    }

    clearPose(this.blended);
    for (const name of MOTION_NAMES) {
      const track = this.tracks[name];
      if (track.weight === 0) continue;
      const w = track.weight / total;
      for (const key of PART_KEYS) {
        const src = track.pose[key];
        const dst = this.blended[key];
        for (const c of CHANNELS) dst[c] += src[c] * w;
      }
    }

    for (const key of PART_KEYS) {
      const part = this.parts[key];
      if (!part) continue;
      const p = this.blended[key];
      const rest = part.userData.restPosition;
      const rot = part.userData.restRotation || [0, 0, 0];
      part.position.set(rest[0] + p.px, rest[1] + p.py, rest[2] + p.pz);
      part.rotation.set(rot[0] + p.rx, rot[1] + p.ry, rot[2] + p.rz);
    }

    const walkWeight = this.tracks.walk.weight / (total || 1);
    return this.groundSpeed * walkWeight * dt;
  }
}
