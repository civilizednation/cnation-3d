import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { characters, getCharacter, createCharacter } from '../characters/index.js';
import { MotionPlayer, MOTIONS } from '../core/motions.js';
import { bakeMotions } from '../core/bake.js';
import { PRESETS } from '../core/quality.js';
import {
  BUDGET, setupRenderer, createStudioScene, createBlobShadow, frameCharacter, describe, disposeObject,
} from '../core/stage.js';
import { mountWalker } from '../embed/walker.js';
import './style.css';

// Gallery: one WebGL renderer draws every preview. Each "view" is a DOM element;
// every frame the renderer draws that view's scene into the element's rectangle
// (scissor test), so a page full of live previews costs a single GL context.

const PUBLIC_URL = 'https://civilizednation.github.io/cnation-3d/';
const REPO_URL = 'https://github.com/civilizednation/cnation-3d';

const app = document.querySelector('#app');
const stage = document.querySelector('#stage');
const renderer = new THREE.WebGLRenderer({ canvas: stage, antialias: true, alpha: true, powerPreference: 'high-performance' });
setupRenderer(renderer);
renderer.setClearColor(0x000000, 0);

const views = new Set();

function createView(el, id, { preset = 'game', motion, interactive = false, spin = 0 } = {}) {
  const entry = getCharacter(id);
  const scene = createStudioScene(renderer);
  scene.add(createBlobShadow());
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  const view = { el, scene, camera, spin, interactive, preset, character: null, player: null, controls: null, stats: null, aspect: 0 };

  function build() {
    const previous = view.character;
    const yaw = previous ? previous.rotation.y : spin ? 0.5 : 0;
    const playing = view.player?.current || motion || entry.meta.defaultMotion || 'idle';
    if (previous) {
      scene.remove(previous);
      disposeObject(previous);
    }
    view.character = createCharacter(id, PRESETS[view.preset]);
    view.character.rotation.y = yaw;
    scene.add(view.character);
    view.player = new MotionPlayer(view.character, { motion: playing });
    view.stats = describe(view.character);
  }
  build();

  const rect = el.getBoundingClientRect();
  camera.aspect = rect.width / Math.max(rect.height, 1);
  const framed = frameCharacter(camera, view.character, { padding: interactive ? 1.3 : 1.18 });
  view.aspect = camera.aspect;
  if (interactive) {
    view.controls = new OrbitControls(camera, el);
    view.controls.target.copy(framed.target);
    view.controls.enableDamping = true;
    view.controls.enablePan = false;
    view.controls.minDistance = framed.distance * 0.45;
    view.controls.maxDistance = framed.distance * 2.2;
    view.controls.update();
  }

  view.setPreset = name => {
    view.preset = name;
    build();
  };
  view.dispose = () => {
    view.controls?.dispose();
    disposeObject(view.character);
    views.delete(view);
  };
  views.add(view);
  return view;
}

function clearViews() {
  for (const view of [...views]) view.dispose();
}

// ── Render loop ─────────────────────────────────────────────────────────────
const clock = new THREE.Clock();
let width = 0;
let height = 0;

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1);
  // Measure the canvas itself, not window.inner*: on mobile Safari the two differ
  // while the address bar shows/hides, which stretched previews onto the text.
  const c = renderer.domElement.getBoundingClientRect();
  const w = c.width;
  const h = c.height;
  if (w !== width || h !== height) {
    width = w;
    height = h;
    renderer.setSize(w, h, false);
  }
  renderer.setScissorTest(false);
  renderer.clear();
  renderer.setScissorTest(true);

  for (const view of views) {
    if (!view.el.isConnected) { view.dispose(); continue; }
    const r = view.el.getBoundingClientRect();
    const left = r.left - c.left;
    const top = r.top - c.top;
    if (top + r.height < 0 || top > h || left + r.width < 0 || left > w || r.width < 2 || r.height < 2) continue;
    view.player.update(dt);
    view.character.rotation.y += view.spin * dt;
    const aspect = r.width / r.height;
    if (Math.abs(aspect - view.aspect) > 0.001) {
      view.aspect = aspect;
      view.camera.aspect = aspect;
      if (!view.interactive) frameCharacter(view.camera, view.character, { padding: 1.18 });
      view.camera.updateProjectionMatrix();
    }
    view.controls?.update();
    const y = h - (top + r.height);
    renderer.setViewport(left, y, r.width, r.height);
    renderer.setScissor(left, y, r.width, r.height);
    renderer.render(view.scene, view.camera);
  }
}
requestAnimationFrame(frame);

// ── Helpers ─────────────────────────────────────────────────────────────────
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => n.toLocaleString('ko-KR');
const kb = b => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.round(b / 1024)} KB`);

const toastEl = document.querySelector('#toast');
let toastTimer = 0;
function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1800);
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
  }
  toast('복사했어요');
}

function withinBudget(stats) {
  return stats.tris <= BUDGET.tris && stats.calls <= BUDGET.calls && stats.materials <= BUDGET.materials;
}

// ── List page ───────────────────────────────────────────────────────────────
const listState = { query: '', tag: '' };

function renderList() {
  clearViews();
  const tags = [...new Set(characters.flatMap(c => c.meta.tags))];
  app.innerHTML = `
    <section class="hero">
      <div>
        <h1>캐릭터 보관함</h1>
        <p>모습과 움직임을 보고 골라서, 내 앱과 게임에 바로 넣으세요 · ${characters.length}종</p>
      </div>
      <div class="filters">
        <input class="search" type="search" placeholder="이름·태그 검색" value="${esc(listState.query)}" aria-label="캐릭터 검색" />
        <button class="chip" data-tag="" aria-pressed="${!listState.tag}">전체</button>
        ${tags.map(t => `<button class="chip" data-tag="${esc(t)}" aria-pressed="${listState.tag === t}">${esc(t)}</button>`).join('')}
      </div>
    </section>
    <div class="grid" id="grid"></div>`;

  const grid = app.querySelector('#grid');
  const draw = () => {
    clearViews();
    const q = listState.query.trim().toLowerCase();
    const list = characters.filter(({ meta }) => {
      const hay = [meta.id, meta.name, meta.nameEn, ...meta.tags].join(' ').toLowerCase();
      return (!q || hay.includes(q)) && (!listState.tag || meta.tags.includes(listState.tag));
    });
    grid.innerHTML = list.map(({ meta }) => `
      <a class="card" href="#/c/${meta.id}">
        <div class="preview" data-id="${meta.id}"></div>
        <div class="card-body">
          <h2>${esc(meta.name)}<span class="en">${esc(meta.nameEn)}</span></h2>
          <div class="tags">${meta.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
          <div class="card-stats" data-stats="${meta.id}"></div>
        </div>
      </a>`).join('') + `
      <div class="add-card"><b>＋ 새 캐릭터</b>Claude에게<br>“cnation-3d에 ○○ 캐릭터 추가해줘”<br>라고 요청하세요</div>`;
    if (!list.length) grid.insertAdjacentHTML('afterbegin', '<p class="empty">조건에 맞는 캐릭터가 없어요.</p>');
    grid.querySelectorAll('.preview').forEach(el => {
      const view = createView(el, el.dataset.id, { spin: 0.35 });
      const s = view.stats;
      grid.querySelector(`[data-stats="${el.dataset.id}"]`).innerHTML =
        `<span>삼각형 ${fmt(s.tris)} · 호출 ${s.calls}</span>` +
        `<span class="badge ${withinBudget(s) ? 'ok' : 'warn'}">${withinBudget(s) ? '예산 OK' : '예산 초과'}</span>`;
    });
  };
  draw();

  app.querySelector('.search').addEventListener('input', e => { listState.query = e.target.value; draw(); });
  app.querySelectorAll('.chip').forEach(chip => chip.addEventListener('click', () => {
    listState.tag = chip.dataset.tag;
    app.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', String(c === chip)));
    draw();
  }));
}

// ── Detail page ─────────────────────────────────────────────────────────────
let walker = null;

function snippets(meta) {
  const src = `${PUBLIC_URL}cnation-3d.js`;
  return {
    walker: {
      label: '화면을 걸어다니기',
      hint: '어떤 웹앱이든 </body> 앞에 한 줄. 화면 아래를 천천히 걸어다니고 클릭은 가리지 않아요.',
      code: [`<script src="${src}" data-character="${meta.id}" data-size="110"></script>`],
    },
    inline: {
      label: '원하는 자리에 넣기',
      hint: '넣고 싶은 위치에 div를 두고, 스크립트는 페이지에 한 번만. data-motion: idle · walk · wave · hop',
      code: [
        `<div data-cnation-3d="${meta.id}" data-motion="${meta.defaultMotion}" style="width:200px;height:220px"></div>`,
        `<script src="${src}"></script>`,
      ],
    },
    react: {
      label: 'React · Next.js',
      hint: '스크립트를 페이지에 한 번 넣으면 나중에 그려진 div도 자동으로 찾아서 캐릭터를 띄워요.',
      code: [
        `// index.html (Next.js는 layout에서 <Script src=... strategy="afterInteractive" />)\n<script src="${src}" defer></script>`,
        `export function ${meta.nameEn.replace(/[^A-Za-z]/g, '') || 'Character'}() {\n  return <div data-cnation-3d="${meta.id}" data-motion="${meta.defaultMotion}" style={{ width: 200, height: 220 }} />;\n}`,
      ],
    },
    three: {
      label: 'Three.js 게임',
      hint: '게임이 쓰는 three를 그대로 같이 써서 용량이 거의 늘지 않아요. 기본 품질은 PRESETS.game.',
      code: [
        'npm i github:civilizednation/cnation-3d',
        `import { createCharacter, MotionPlayer, createBlobShadow } from 'cnation-3d';\n\nconst ${meta.id} = createCharacter('${meta.id}');   // 키 약 4.4 단위, +Z 방향을 봄\nscene.add(${meta.id});\nconst motion = new MotionPlayer(${meta.id}, { motion: '${meta.defaultMotion}' });\n\n// 매 프레임\nconst moved = motion.update(dt);   // walk일 때 이동 거리\nmotion.play('wave');               // ${meta.motions.join(' · ')}`,
      ],
    },
    claude: {
      label: 'Claude에게 요청',
      hint: '다른 앱·게임 작업 창에서 Claude에게 그대로 붙여넣으세요. 원하는 위치와 동작만 마지막 줄에 적으면 돼요.',
      code: [
        `cnation-3d 캐릭터 보관함의 "${meta.name}"(id: ${meta.id}) 캐릭터를 이 프로젝트에 넣어줘.\n- 사용법: ${REPO_URL}/blob/main/docs/USAGE.md\n- 캐릭터 목록: ${PUBLIC_URL}catalog.json\n- 일반 웹앱이면 스크립트 방식(${src}), Three.js 프로젝트면 npm i github:civilizednation/cnation-3d 후 createCharacter('${meta.id}') 사용\n- 사용 가능한 동작: ${meta.motions.join(', ')}\n- 넣을 위치와 동작: (여기에 적기, 예: 메인 화면 오른쪽 아래에서 손 흔들기)`,
      ],
    },
  };
}

function renderDetail(id) {
  const entry = getCharacter(id);
  if (!entry) {
    location.hash = '#/';
    return;
  }
  clearViews();
  const { meta } = entry;
  const tabs = snippets(meta);
  app.innerHTML = `
    <a class="back" href="#/">← 보관함</a>
    <div class="detail">
      <div class="viewer" id="viewer"><span class="viewer-hint">드래그로 돌려보기 · 휠/핀치로 확대</span></div>
      <div class="info">
        <h1>${esc(meta.name)}<span class="en">${esc(meta.nameEn)}</span></h1>
        <div class="tags">${meta.tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
        <p class="desc">${esc(meta.description)}</p>

        <div class="section">
          <h3>움직임</h3>
          <div class="seg" id="motions">
            ${meta.motions.map(m => `<button data-v="${m}" aria-pressed="${m === meta.defaultMotion}">${MOTIONS[m].label}</button>`).join('')}
          </div>
        </div>

        <div class="section">
          <h3>품질 프리셋</h3>
          <div class="seg" id="presets">
            <button data-v="game" aria-pressed="true">game (기본)</button>
            <button data-v="hero">hero</button>
            <button data-v="showcase">showcase</button>
          </div>
          <p class="hint">앱·게임에는 game을 쓰세요. 화면을 크게 차지할 때만 hero, showcase는 원본 비교용이에요.</p>
          <dl class="stats" id="stats"></dl>
        </div>

        <div class="section">
          <h3>가져다 쓰기</h3>
          <div class="tabs" role="tablist">
            ${Object.entries(tabs).map(([k, t], i) => `<button role="tab" data-tab="${k}" aria-selected="${i === 0}">${t.label}</button>`).join('')}
          </div>
          <div id="snippet"></div>
          <div class="actions" style="margin-top:12px">
            <button class="btn" id="walk-here" aria-pressed="false">이 페이지에서 걸어다니게 하기</button>
            <button class="btn" id="glb">GLB 다운로드 (움직임 ${meta.motions.length}개 포함)</button>
          </div>
          <p class="hint" style="margin-top:10px">GLB 안에 ${meta.motions.map(m => MOTIONS[m].label).join(' · ')}이(가) 이름 붙은 애니메이션으로 들어가요. 블렌더·유니티·웹 3D 뷰어에서 골라 재생할 수 있어요 (걷기는 제자리 걸음).</p>
        </div>
      </div>
    </div>`;

  const view = createView(app.querySelector('#viewer'), id, { interactive: true });

  const renderStats = () => {
    const s = view.stats;
    const row = (label, value, ok, limit) =>
      `<dt>${label}</dt><dd>${value}</dd><dd class="limit">${limit ? `${ok ? '✓' : '⚠'} ${limit}` : ''}</dd>`;
    app.querySelector('#stats').innerHTML =
      row('삼각형', fmt(s.tris), s.tris <= BUDGET.tris, `예산 ${fmt(BUDGET.tris)}`) +
      row('그리기 호출', s.calls, s.calls <= BUDGET.calls, `예산 ${BUDGET.calls}`) +
      row('재질', s.materials, s.materials <= BUDGET.materials, `예산 ${BUDGET.materials}`) +
      row('정점 메모리', kb(s.bytes), true, '');
  };
  renderStats();

  app.querySelector('#motions').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    view.player.play(b.dataset.v);
    app.querySelectorAll('#motions button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  });
  app.querySelector('#presets').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    view.setPreset(b.dataset.v);
    renderStats();
    app.querySelectorAll('#presets button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  });

  const showTab = key => {
    const t = tabs[key];
    app.querySelector('#snippet').innerHTML = `<p class="hint" style="margin:0 0 8px">${esc(t.hint)}</p>` +
      t.code.map((c, i) => `<div class="code"><pre>${esc(c)}</pre><button class="copy" data-i="${i}">복사</button></div>`).join('');
    app.querySelectorAll('#snippet .copy').forEach(b => b.addEventListener('click', () => copy(t.code[Number(b.dataset.i)])));
    app.querySelectorAll('[role=tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === key)));
  };
  app.querySelectorAll('[role=tab]').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
  showTab('walker');

  const walkButton = app.querySelector('#walk-here');
  walkButton.setAttribute('aria-pressed', String(walker?.id === id));
  walkButton.addEventListener('click', () => {
    if (walker) {
      walker.api.destroy();
      const same = walker.id === id;
      walker = null;
      walkButton.setAttribute('aria-pressed', 'false');
      if (same) return;
    }
    walker = { id, api: mountWalker({ character: id, size: 110 }) };
    walkButton.setAttribute('aria-pressed', 'true');
  });

  app.querySelector('#glb').addEventListener('click', async e => {
    const button = e.currentTarget;
    button.disabled = true;
    try {
      const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
      const model = createCharacter(id, PRESETS[view.preset]);
      const animations = bakeMotions(model, meta.motions);
      const glb = await new GLTFExporter().parseAsync(model, { binary: true, animations });
      disposeObject(model);
      const url = URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${id}-${view.preset}.glb`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error(error);
      toast('GLB를 만들지 못했어요');
    } finally {
      button.disabled = false;
    }
  });
}

// ── Router ──────────────────────────────────────────────────────────────────
function route() {
  const match = location.hash.match(/^#\/c\/([\w-]+)/);
  if (match) renderDetail(match[1]);
  else renderList();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
route();
