// Drop-in script for any web app (built to dist/cnation-3d.js).
//
// 1) A character walking along the bottom of the page:
//    <script src="https://civilizednation.github.io/cnation-3d/cnation-3d.js"
//            data-character="santa" data-size="110"></script>
//
// 2) A character inside any element (no data-character on the script needed):
//    <div data-cnation-3d="santa" data-motion="wave" style="width:200px;height:220px"></div>
//    <script src="https://civilizednation.github.io/cnation-3d/cnation-3d.js"></script>
//
// 3) From JavaScript: window.Cnation3D.mountWalker({...}) / mountInline(el, {...})
import { mountWalker } from './embed/walker.js';
import { mountInline } from './embed/inline.js';
import { characters } from './characters/index.js';

const script = document.currentScript;

const bool = (value, fallback) => (value == null ? fallback : value !== 'false');

/** Renders every [data-cnation-3d] element that is not rendered yet. */
function scan(root = document) {
  root.querySelectorAll('[data-cnation-3d]').forEach(el => {
    if (el.__cnation3d) return;
    const d = el.dataset;
    mountInline(el, {
      character: d.cnation3d || 'santa',
      motion: d.motion || null,
      preset: d.preset || 'game',
      rotate: bool(d.rotate, false),
      interactive: bool(d.interactive, false),
    });
  });
}

const api = {
  mountWalker,
  mountInline,
  scan,
  characters: characters.map(c => ({ ...c.meta })),
};
window.Cnation3D = api;

function start() {
  const d = script?.dataset || {};
  if (d.character && d.mode !== 'none') {
    mountWalker({
      character: d.character,
      size: d.size ? Number(d.size) : undefined,
      bottom: d.bottom ? Number(d.bottom) : undefined,
      speed: d.speed ? Number(d.speed) : undefined,
      zIndex: d.zIndex ? Number(d.zIndex) : undefined,
      rest: bool(d.rest, true),
    });
  }
  scan();
  // Elements added later by SPA frameworks (React, Vue, …) are picked up too.
  let pending = false;
  new MutationObserver(() => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; scan(); });
  }).observe(document.body, { childList: true, subtree: true });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
else start();

export default api;
