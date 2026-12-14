// Character registry. To add a character:
//   1. create src/characters/<id>/index.js exporting `meta` and `create(options)`
//   2. import it here and add it to the list
// It then shows up in the gallery, the catalog.json and the drop-in script.
import * as santa from './santa/index.js';
import * as kogi from './kogi/index.js';

export const characters = [santa, kogi];

export function getCharacter(id) {
  return characters.find(c => c.meta.id === id) || null;
}

/**
 * Builds a character by id.
 * @param {string} id e.g. 'santa'
 * @param {object} options a PRESET from src/core/quality.js plus { shadows }
 */
export function createCharacter(id, options) {
  const character = getCharacter(id);
  if (!character) throw new Error(`[cnation-3d] Unknown character "${id}". Available: ${characters.map(c => c.meta.id).join(', ')}`);
  return character.create(options);
}
