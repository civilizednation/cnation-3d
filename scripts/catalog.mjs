// Writes dist/catalog.json: a machine-readable list of every character, with
// stats per preset and ready-to-use embed snippets. Other apps (and Claude
// sessions in other repos) can read it to see what is available.
import { writeFileSync, mkdirSync } from 'node:fs';
import { characters } from '../src/characters/index.js';
import { PRESETS } from '../src/core/quality.js';
import { describe, BUDGET } from '../src/core/stage.js';
import { MOTIONS } from '../src/core/motions.js';

const PUBLIC_URL = 'https://civilizednation.github.io/cnation-3d/';
const script = `${PUBLIC_URL}cnation-3d.js`;

const catalog = {
  name: 'cnation-3d',
  updated: new Date().toISOString(),
  gallery: PUBLIC_URL,
  script,
  npm: 'npm i github:civilizednation/cnation-3d',
  usage: 'https://github.com/civilizednation/cnation-3d/blob/main/docs/USAGE.md',
  budget: BUDGET,
  motions: Object.fromEntries(Object.entries(MOTIONS).map(([k, m]) => [k, m.label])),
  characters: characters.map(({ meta, create }) => {
    const stats = {};
    for (const [name, preset] of Object.entries(PRESETS)) {
      const { tris, calls, materials } = describe(create(preset));
      stats[name] = { triangles: tris, drawCalls: calls, materials };
    }
    return {
      ...meta,
      page: `${PUBLIC_URL}#/c/${meta.id}`,
      stats,
      embed: {
        walker: `<script src="${script}" data-character="${meta.id}" data-size="110"></script>`,
        inline: `<div data-cnation-3d="${meta.id}" data-motion="${meta.defaultMotion}" style="width:200px;height:220px"></div>`,
        three: `import { createCharacter, MotionPlayer } from 'cnation-3d'; const c = createCharacter('${meta.id}');`,
      },
    };
  }),
};

mkdirSync('dist', { recursive: true });
writeFileSync('dist/catalog.json', `${JSON.stringify(catalog, null, 2)}\n`);
console.log(`catalog.json: ${catalog.characters.length} character(s)`);
