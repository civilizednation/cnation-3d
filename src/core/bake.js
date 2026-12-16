import * as THREE from 'three';
import { MOTIONS, MotionPlayer } from './motions.js';
import { getParts } from './rig.js';

// Records the procedural motions as keyframed AnimationClips, so they can be
// saved inside a GLB (GLTFExporter `animations`) or played with an AnimationMixer.
//
//   const clips = bakeMotions(character, ['idle', 'walk', 'swing']);
//   new GLTFExporter().parseAsync(character, { binary: true, animations: clips });
//
// Walk is baked in place (the app moves the character).

const WARMUP = 1; // at least this many seconds skipped first so ease-ins are finished
const SEAM = 0.4; // seconds at the end blended back to the start for a clean loop

/**
 * @param {THREE.Object3D} root character built on the standard RIG
 * @param {string} name motion name, e.g. 'swing'
 * @param {{ fps?: number }} options
 * @returns {THREE.AnimationClip}
 */
export function bakeMotion(root, name, { fps = 30 } = {}) {
  const motion = MOTIONS[name];
  if (!motion) throw new Error(`Unknown motion: ${name}`);
  const duration = motion.loop || 2;
  const parts = Object.values(getParts(root)).filter(Boolean);
  restPose(parts);
  const rest = parts.map(part => ({ p: part.position.toArray(), q: part.quaternion.toArray() }));
  const player = new MotionPlayer(root, { motion: name });
  const step = 1 / fps;
  const frames = Math.round(duration * fps);
  // Skip whole loops so the clip starts where the motion starts (e.g. the smash wind-up).
  const warmFrames = Math.round(Math.ceil(WARMUP / duration) * duration * fps);

  // Sample from t = 0 to WARMUP + duration, one pose per frame.
  const samples = []; // samples[i] = [{ p, q }] per part
  for (let i = 0; i <= warmFrames + frames; i++) {
    if (i > 0) player.update(step);
    samples.push(parts.map(part => ({ p: part.position.clone(), q: part.quaternion.clone() })));
  }

  const seamFrames = Math.min(Math.round(SEAM * fps), frames);
  const times = new Float32Array(frames + 1);
  const tracks = [];
  parts.forEach((part, k) => {
    const pos = new Float32Array((frames + 1) * 3);
    const rot = new Float32Array((frames + 1) * 4);
    const p = new THREE.Vector3();
    const q = new THREE.Quaternion();
    for (let f = 0; f <= frames; f++) {
      times[f] = f / fps;
      const now = samples[warmFrames + f][k];
      p.copy(now.p);
      q.copy(now.q);
      // Blend the last frames towards the frames just before the loop start.
      const into = f - (frames - seamFrames);
      if (into > 0) {
        const before = samples[warmFrames + f - frames][k];
        const w = into / seamFrames;
        const e = w * w * (3 - 2 * w);
        p.lerp(before.p, e);
        q.slerp(before.q, e);
      }
      p.toArray(pos, f * 3);
      q.toArray(rot, f * 4);
    }
    // Skip a track only when the joint never leaves its rest pose.
    if (!staysAt(pos, rest[k].p)) tracks.push(new THREE.VectorKeyframeTrack(`${part.name}.position`, times, pos));
    if (!staysAt(rot, rest[k].q)) tracks.push(new THREE.QuaternionKeyframeTrack(`${part.name}.quaternion`, times, rot));
  });

  restPose(parts);
  return new THREE.AnimationClip(name, duration, tracks);
}

/** Bakes several motions (default: every motion the player knows). */
export function bakeMotions(root, names = Object.keys(MOTIONS), options) {
  return names.filter(n => MOTIONS[n]).map(n => bakeMotion(root, n, options));
}

function staysAt(values, rest) {
  const size = rest.length;
  for (let i = 0; i < values.length; i++) {
    if (Math.abs(values[i] - rest[i % size]) > 1e-5) return false;
  }
  return true;
}

function restPose(parts) {
  for (const part of parts) {
    const rest = part.userData.restPosition;
    const rot = part.userData.restRotation || [0, 0, 0];
    if (rest) part.position.set(...rest);
    part.rotation.set(...rot);
  }
}
