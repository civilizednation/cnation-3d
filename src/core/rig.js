// Standard joint names for small biped characters.
//
// A character that names its pivot groups with these names (via builder.pivot)
// gets every shared motion (idle, walk, wave, hop) for free. Joints a character
// does not have are simply skipped by the motions.
//
//   root (on the ground; the app moves and turns it)
//   ├─ Body        pivot at the hips
//   │  ├─ Head     pivot at the neck
//   │  ├─ Left arm / Right arm   pivots at the shoulders
//   │     └─ Left hand / Right hand  optional wrist pivots for held items (racket…)
//   └─ Left foot / Right foot    stay on the ground (children of root)
//
// Characters face +Z, stand on y = 0 and are roughly 4–5 units tall.

export const RIG = {
  body: 'Body',
  head: 'Head',
  leftArm: 'Left arm',
  rightArm: 'Right arm',
  leftFoot: 'Left foot',
  rightFoot: 'Right foot',
  leftHand: 'Left hand', // optional
  rightHand: 'Right hand', // optional
};

/** Finds the joints of a character (also works on clones). Missing joints are null. */
export function getParts(root) {
  const parts = {};
  for (const [key, name] of Object.entries(RIG)) parts[key] = root.getObjectByName(name) || null;
  return parts;
}
