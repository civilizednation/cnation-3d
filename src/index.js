// cnation-3d library entry (for Three.js apps and games).
//
//   import { createCharacter, MotionPlayer, PRESETS } from 'cnation-3d';
//   const santa = createCharacter('santa');            // PRESETS.game by default
//   scene.add(santa);
//   const motion = new MotionPlayer(santa, { motion: 'walk' });
//   // each frame: const moved = motion.update(dt);
//
// `three` is a peer dependency: the app's own copy is used, nothing is bundled twice.
export { characters, getCharacter, createCharacter } from './characters/index.js';
export { MotionPlayer, MOTIONS, MOTION_NAMES } from './core/motions.js';
export { bakeMotion, bakeMotions } from './core/bake.js';
export { RIG, getParts } from './core/rig.js';
export { PRESETS, DETAIL, DEFAULT_QUALITY, detailFor } from './core/quality.js';
export { createBuilder, smoothProfile } from './core/builder.js';
export {
  BUDGET, setupRenderer, getEnvironment, createStudioScene, createBlobShadow, measure, frameCharacter, describe, disposeObject,
} from './core/stage.js';
export { mountWalker } from './embed/walker.js';
export { mountInline } from './embed/inline.js';
