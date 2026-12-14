import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCharacter, getCharacter } from '../characters/index.js';
import { MotionPlayer } from '../core/motions.js';
import { PRESETS } from '../core/quality.js';
import { setupRenderer, createStudioScene, createBlobShadow, frameCharacter, disposeObject } from '../core/stage.js';

// Renders a character inside any element, sized to that element.
//
//   <div data-cnation-3d="santa" data-motion="wave" style="width:200px;height:200px"></div>
//
// Each element gets its own small canvas. Browsers allow roughly 8–16 WebGL
// canvases per page, so keep inline characters to a handful per page.
// Rendering pauses while the element is off screen.

const DEFAULTS = {
  character: 'santa',
  motion: null, // defaults to the character's defaultMotion
  preset: 'game', // 'game' | 'hero' | 'showcase'
  rotate: false, // slowly turn around
  interactive: false, // drag to rotate
};

export function mountInline(element, options = {}) {
  const opts = { ...DEFAULTS, ...options };
  const entry = getCharacter(opts.character);
  if (!entry) {
    console.warn(`[cnation-3d] Unknown character "${opts.character}"`);
    return null;
  }
  if (element.__cnation3d) element.__cnation3d.destroy();

  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%' });
  if (!opts.interactive) canvas.style.pointerEvents = 'none';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', entry.meta.name);
  if (getComputedStyle(element).height === '0px' && !element.style.height) element.style.height = '200px';

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (error) {
    console.warn('[cnation-3d] WebGL is not available', error);
    return null;
  }
  setupRenderer(renderer);
  element.appendChild(canvas);

  const scene = createStudioScene(renderer);
  const character = createCharacter(opts.character, PRESETS[opts.preset] || PRESETS.game);
  scene.add(character, createBlobShadow());
  const player = new MotionPlayer(character, { motion: opts.motion || entry.meta.defaultMotion || 'idle' });

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  let controls = null;
  let target = new THREE.Vector3();

  function resize() {
    const { width, height } = element.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const framed = frameCharacter(camera, character);
    target = framed.target;
    if (controls) {
      controls.target.copy(target);
      controls.update();
    }
  }

  if (opts.interactive) {
    controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.enablePan = false;
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(element);
  resize();

  let visible = true;
  const intersection = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
  intersection.observe(element);

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const clock = new THREE.Clock();
  let frame = 0;
  let destroyed = false;

  function loop() {
    if (destroyed) return;
    frame = requestAnimationFrame(loop);
    const dt = clock.getDelta();
    if (!visible) return;
    if (!reducedMotion) {
      player.update(dt);
      if (opts.rotate) character.rotation.y += dt * 0.5;
    }
    controls?.update();
    renderer.render(scene, camera);
  }
  if (reducedMotion) player.play('idle');
  loop();

  const api = {
    element: canvas,
    character,
    play(motion) { player.play(motion); },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersection.disconnect();
      controls?.dispose();
      disposeObject(character);
      renderer.dispose();
      canvas.remove();
      delete element.__cnation3d;
    },
  };
  element.__cnation3d = api;
  return api;
}
