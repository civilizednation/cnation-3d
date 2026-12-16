# cnation-3d 사용법 — 내 앱·게임에 캐릭터 넣기

캐릭터를 고르는 곳: https://civilizednation.github.io/cnation-3d/
캐릭터 목록(기계용): https://civilizednation.github.io/cnation-3d/catalog.json

> **다른 프로젝트의 Claude에게**
> 사용자가 cnation-3d 캐릭터를 넣어 달라고 하면 이 문서를 따른다.
> 1. `catalog.json`에서 캐릭터 `id`와 사용 가능한 `motions`를 확인한다.
> 2. 프로젝트 종류에 맞는 방법을 고른다: 일반 웹앱 → **A 또는 B**, React/Next.js → **C**, Three.js 게임 → **D**.
> 3. 품질은 기본값(`PRESETS.game`)을 그대로 쓴다. 바꾸지 않는다.
> 4. 넣은 위치·동작과 방법을 사용자에게 보고한다.

---

## A. 화면 아래를 걸어다니게 하기 (어떤 웹앱이든)

`</body>` 앞에 한 줄:

```html
<script src="https://civilizednation.github.io/cnation-3d/cnation-3d.js"
        data-character="santa" data-size="110"></script>
```

| 속성 | 기본값 | 설명 |
|---|---|---|
| `data-character` | – | 캐릭터 id (`catalog.json` 참고) |
| `data-size` | `120` | 크기(px) |
| `data-bottom` | `0` | 화면 아래에서 띄울 거리(px). 하단 탭바가 있으면 그 높이만큼 |
| `data-speed` | `1` | 걸음 속도 배율 |
| `data-rest` | `true` | 가끔 멈춰서 손 흔들기 |
| `data-z-index` | `2147483000` | 겹침 순서 |

클릭을 가로채지 않으므로(`pointer-events: none`) 앱 사용을 방해하지 않는다.

## B. 원하는 자리에 넣기 (어떤 웹앱이든)

넣고 싶은 위치에 `div`를 두고, 스크립트는 페이지에 **한 번만** 넣는다.

```html
<div data-cnation-3d="santa" data-motion="wave" style="width:200px;height:220px"></div>

<script src="https://civilizednation.github.io/cnation-3d/cnation-3d.js"></script>
```

| 속성 | 기본값 | 설명 |
|---|---|---|
| `data-cnation-3d` | – | 캐릭터 id |
| `data-motion` | 캐릭터 기본 동작 | `idle` 대기 · `walk` 걷기 · `wave` 손 흔들기 · `hop` 깡충 · `swing` 스매시 · `cheer` 만세 (캐릭터마다 `catalog.json`의 motions 참고) |
| `data-rotate` | `false` | 천천히 회전 |
| `data-interactive` | `false` | 드래그로 돌려보기 |
| `data-preset` | `game` | `game` · `hero` (크게 보여줄 때만) |

- 크기는 `div`의 크기를 따른다. 높이가 없으면 200px.
- 화면 밖에 있으면 자동으로 멈춘다.
- 한 페이지에 **8개 이하**로 쓴다 (브라우저의 WebGL 캔버스 수 제한).
- A와 B는 같은 스크립트라서 함께 써도 한 번만 넣으면 된다.

## C. React · Next.js

스크립트를 한 번 넣고, 컴포넌트에서는 `div`만 그린다. 나중에 그려진 `div`도 자동으로 찾아서 캐릭터를 띄운다.

```jsx
// Vite/CRA: index.html 에 <script src="https://civilizednation.github.io/cnation-3d/cnation-3d.js" defer></script>
// Next.js (app/layout.tsx):
import Script from 'next/script';
<Script src="https://civilizednation.github.io/cnation-3d/cnation-3d.js" strategy="afterInteractive" />

// 컴포넌트
export function Santa() {
  return <div data-cnation-3d="santa" data-motion="wave" style={{ width: 200, height: 220 }} />;
}
```

JS에서 직접 제어하려면 `window.Cnation3D`를 쓴다:

```js
const walker = window.Cnation3D.mountWalker({ character: 'santa', size: 90, bottom: 64 });
walker.pause(); walker.resume(); walker.destroy();

const inline = window.Cnation3D.mountInline(element, { character: 'santa', motion: 'hop' });
inline.play('wave'); inline.destroy();
```

## D. Three.js 게임 (예: cnation TACTICS)

```bash
npm i github:civilizednation/cnation-3d
```

```js
import { createCharacter, MotionPlayer, createBlobShadow } from 'cnation-3d';

const santa = createCharacter('santa');      // PRESETS.game: 삼각형 약 9,400 · 호출 6
santa.scale.setScalar(0.25);                  // 원래 키 약 4.4 단위 → 게임 단위에 맞게
scene.add(santa, createBlobShadow());

const motion = new MotionPlayer(santa, { motion: 'idle' });

// 매 프레임
const moved = motion.update(dt);              // walk 중 이동 거리(모델 단위, scale 전)
motion.play('walk');                          // idle · walk · wave · hop · swing · cheer (부드럽게 전환)
```

- `three`는 게임이 가진 것을 같이 쓴다 (peer dependency). 중복으로 들어가지 않는다.
- 캐릭터는 +Z 방향을 보고 y=0에 서 있다. 방향은 `santa.rotation.y`로 돌린다.
- 같은 캐릭터 여러 개: `createCharacter`를 한 번 하고 `santa.clone()`으로 복제한다 (지오메트리·재질 공유). 복제본마다 `new MotionPlayer(clone, { phase: i * 2.3 })`로 걸음을 엇갈리게 한다.
- 걸을 때 발이 미끄러지지 않으려면 캐릭터를 `moved × scale`만큼 앞으로 옮긴다.
- 렌더러 설정은 `setupRenderer(renderer)`, 조명은 `createStudioScene(renderer)`를 참고한다.

## E. GLB 파일로 가져가기 (블렌더 · 유니티 · 다른 3D 도구)

갤러리 상세 화면의 **GLB 다운로드** 버튼을 누르면 캐릭터 모양과 그 캐릭터의 **모든 움직임**이
파일 하나(`<id>-<프리셋>.glb`)에 담겨요. 움직임은 `idle`, `walk`, `swing`처럼 이름 붙은
애니메이션 클립으로 들어가고, 끝과 처음이 이어져서 무한 반복해도 끊기지 않아요.
걷기는 제자리 걸음이에요 (앞으로 이동은 쓰는 쪽에서).

코드에서 직접 만들 때:

```js
import { createCharacter, bakeMotions } from 'cnation-3d';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

const kogi = createCharacter('kogi');
const animations = bakeMotions(kogi, ['idle', 'swing', 'cheer']); // AnimationClip[]
const glb = await new GLTFExporter().parseAsync(kogi, { binary: true, animations });
```

`bakeMotions`의 결과는 Three.js `AnimationMixer`로 바로 재생할 수도 있어요.

## 캐릭터가 업데이트되면?

- A·B·C: 스크립트 주소가 같으므로 cnation-3d가 배포되면 자동으로 최신 캐릭터가 나온다 (캐시로 최대 10분).
- D: `npm update cnation-3d` 후 다시 빌드한다.
