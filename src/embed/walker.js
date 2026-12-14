import * as THREE from 'three';
import { createCharacter, getCharacter } from '../characters/index.js';
import { MotionPlayer } from '../core/motions.js';
import { PRESETS } from '../core/quality.js';
import { setupRenderer, createStudioScene, createBlobShadow, measure, disposeObject } from '../core/stage.js';

// A small character that strolls along the bottom of any page.
//
// It draws into a small square canvas that is moved with a CSS transform, so
// the GPU only ever draws `size × size` pixels, and it never takes the pointer,
// so the page underneath stays fully clickable.

const WALK_YAW = 1.05; // 3/4 view so the face stays visible while walking

const DEFAULTS = {
  character: 'santa',
  size: 120, // canvas size in CSS px (the character is ~85% of this tall)
  bottom: 0, // px from the bottom of the viewport
  speed: 1, // walking cadence (1 = slow stroll)
  zIndex: 2147483000,
  rest: true, // stop now and then, face the viewer and wave
  container: null,
};

export function mountWalker(options = {}) {
  const opts = { ...DEFAULTS, ...options };
  if (!getCharacter(opts.character)) {
    console.warn(`[cnation-3d] Unknown character "${opts.character}"`);
    return { element: null, destroy() {}, pause() {}, resume() {} };
  }
  const size = Math.max(40, Number(opts.size) || DEFAULTS.size);
  const container = opts.container || document.body;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.dataset.cnation3dWalker = opts.character;
  Object.assign(canvas.style, {
    position: 'fixed',
    left: '0px',
    bottom: `${Number(opts.bottom) || 0}px`,
    width: `${size}px`,
    height: `${size}px`,
    pointerEvents: 'none',
    zIndex: String(opts.zIndex),
    willChange: 'transform',
  });

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (error) {
    console.warn('[cnation-3d] WebGL is not available', error);
    return { element: null, destroy() {}, pause() {}, resume() {} };
  }
  setupRenderer(renderer);
  renderer.setSize(size, size, false);
  container.appendChild(canvas);

  const scene = createStudioScene(renderer);
  const character = createCharacter(opts.character, PRESETS.game);
  const motions = getCharacter(opts.character).meta.motions;
  scene.add(character);
  const shadow = createBlobShadow();
  scene.add(shadow);
  const player = new MotionPlayer(character, { motion: 'walk', cadence: Number(opts.speed) || 1 });

  // Orthographic camera framed on the character's height.
  const { height } = measure(character);
  const viewHeight = height * 1.18;
  const half = viewHeight / 2;
  const camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 100);
  camera.position.set(0, height * 1.05, 14);
  camera.lookAt(0, height * 0.47, 0);

  const pxPerUnit = size / viewHeight;
  const margin = size * 0.12;
  let x = Math.random() * Math.max(0, window.innerWidth - size);
  let dir = Math.random() < 0.5 ? -1 : 1;
  let yaw = dir * WALK_YAW;
  let mode = reducedMotion ? 'still' : 'walk';
  let modeTime = 0;
  let nextRest = 9 + Math.random() * 14;
  let turnFrom = yaw;
  let turnTo = yaw;
  let turnNext = 'walk';
  let running = true;
  let frame = 0;
  const clock = new THREE.Clock();

  const maxX = () => Math.max(0, window.innerWidth - size + margin);
  const minX = () => -margin;
  const ease = t => t * t * (3 - 2 * t);

  function startTurn(to, next) {
    mode = 'turn';
    modeTime = 0;
    turnFrom = yaw;
    turnTo = to;
    turnNext = next;
    player.play('idle');
  }

  function step(dt) {
    modeTime += dt;
    if (mode === 'walk') {
      player.play('walk');
      nextRest -= dt;
      if (dir > 0 && x >= maxX()) {
        dir = -1;
        startTurn(-WALK_YAW, 'walk');
      } else if (dir < 0 && x <= minX()) {
        dir = 1;
        startTurn(WALK_YAW, 'walk');
      } else if (opts.rest && nextRest <= 0) {
        nextRest = 14 + Math.random() * 18;
        startTurn(0, 'rest');
      }
    } else if (mode === 'turn') {
      const t = Math.min(1, modeTime / 1.1);
      yaw = turnFrom + (turnTo - turnFrom) * ease(t);
      if (t >= 1) {
        mode = turnNext;
        modeTime = 0;
        if (mode === 'rest') player.play(motions.includes('wave') ? 'wave' : 'idle');
      }
    } else if (mode === 'rest') {
      if (modeTime > 2.8) startTurn(dir * WALK_YAW, 'walk');
    } else if (mode === 'still') {
      yaw = 0;
      player.play('idle');
    }

    const travelled = player.update(dt);
    if (mode === 'walk') {
      x += dir * travelled * Math.sin(WALK_YAW) * pxPerUnit;
      x = Math.min(Math.max(x, minX()), maxX());
    }
    character.rotation.y = yaw;
    canvas.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
    renderer.render(scene, camera);
  }

  function loop() {
    if (!running) return;
    frame = requestAnimationFrame(loop);
    step(clock.getDelta());
  }

  function onResize() {
    x = Math.min(Math.max(x, minX()), maxX());
  }
  window.addEventListener('resize', onResize);

  if (reducedMotion) {
    x = maxX() - margin;
    step(0);
    running = false;
  } else {
    loop();
  }

  return {
    element: canvas,
    pause() {
      running = false;
      cancelAnimationFrame(frame);
    },
    resume() {
      if (running || reducedMotion) return;
      running = true;
      clock.getDelta();
      loop();
    },
    destroy() {
      this.pause();
      window.removeEventListener('resize', onResize);
      disposeObject(character);
      renderer.dispose();
      canvas.remove();
    },
  };
}
