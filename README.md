# cnation-3d

cnation 3D 캐릭터 보관함 — Three.js 코드로 만든 가볍고 부드러운 3D 캐릭터를 모아 두고,
모습과 움직임을 보면서 골라 내 앱과 게임에 넣습니다.

- 갤러리: https://civilizednation.github.io/cnation-3d/
- 캐릭터 목록(JSON): https://civilizednation.github.io/cnation-3d/catalog.json
- 사용법: [docs/USAGE.md](docs/USAGE.md)
- 최적화 지침: [docs/threejs-optimization-guide.md](docs/threejs-optimization-guide.md)

## 바로 쓰기

```html
<!-- 화면 아래를 걸어다니는 산타 -->
<script src="https://civilizednation.github.io/cnation-3d/cnation-3d.js" data-character="santa" data-size="110"></script>

<!-- 원하는 자리에서 손 흔드는 산타 -->
<div data-cnation-3d="santa" data-motion="wave" style="width:200px;height:220px"></div>
```

```js
// Three.js 게임:  npm i github:civilizednation/cnation-3d
import { createCharacter, MotionPlayer } from 'cnation-3d';
const santa = createCharacter('santa');
const motion = new MotionPlayer(santa, { motion: 'walk' });
```

## 캐릭터

| id | 이름 | 동작 | 삼각형 · 호출 (game) |
|---|---|---|---|
| `santa` | 산타 할아버지 | 대기 · 걷기 · 손 흔들기 · 깡충 | 9,392 · 6 |
| `kogi` | 콕이 (셔틀콕) | 대기 · 걷기 · 스매시 · 만세 · 손 흔들기 · 깡충 | 8,192 · 7 |

새 캐릭터는 Claude에게 "cnation-3d에 ○○ 캐릭터 추가해줘"라고 요청하면 [CLAUDE.md](CLAUDE.md)의 절차대로 만들어집니다.

## 개발

```bash
npm install
npm run dev     # 갤러리
npm run build   # dist/: 갤러리 + cnation-3d.js + catalog.json
```
