# CLAUDE.md — cnation-3d

코드로 만든 경량 3D 캐릭터 보관함. 갤러리(`index.html`)에서 모습·움직임을 보고 골라서
다른 앱·게임에 넣는다 (사용법: `docs/USAGE.md`).

## 규칙
- Three.js 작업 전에 [`docs/threejs-optimization-guide.md`](docs/threejs-optimization-guide.md)를 읽고 따른다 (1장 예산, 11장 작업 규칙).
- 분할 수·재질·합치기는 **`src/core/quality.js`의 프리셋만** 사용한다. 캐릭터 파일에 분할 숫자를 쓰지 않는다.
  캐릭터는 `createBuilder()`로 만들면 이 규칙이 자동으로 지켜진다. 기본값은 `PRESETS.game`.
- 캐릭터 1개 예산(game 프리셋): 삼각형 10,000 · 그리기 호출 8 · 재질 2 이하 (`BUDGET`, 갤러리에 표시됨).
- 공개 API(`src/index.js`, `data-*` 속성, `window.Cnation3D`, 캐릭터 id)는 다른 앱이 쓰고 있다. 이름을 바꾸거나 없애지 않는다.

## 캐릭터 추가 절차
1. `src/characters/<id>/index.js` 생성 — `src/characters/santa/index.js`를 본보기로:
   - 파일 상단에 품질 기준 주석 두 줄
   - `export const meta = { id, name, nameEn, description, tags, motions, defaultMotion, added }`
   - `export function create(options) { const b = createBuilder({ name, ...options }); ...; return b.finish(); }`
2. 움직이는 부위는 `b.pivot(RIG.xxx, ...)`로 만든다 (`src/core/rig.js`). 표준 관절 이름을 쓰면 idle · walk · wave · hop · swing · cheer를 그대로 쓸 수 있다.
   손에 드는 물건(라켓 등)은 `RIG.rightHand` 손목 관절에 붙인다 (`src/characters/kogi/index.js` 참고).
   키 약 4~5 단위, y=0에 서고 +Z를 보게 만든다.
3. `src/characters/index.js`의 목록에 추가 → 갤러리·`catalog.json`·드롭인 스크립트에 자동 반영.
4. 검증: `npm run build` 후 갤러리에서 정면·측면·뒤·위, 모든 동작 확인 + 예산 OK 확인. 결과 수치를 사용자에게 보고.

## 구조
- `src/core/` — quality(프리셋) · builder(도형·합치기) · rig(관절 이름) · motions(동작) · stage(조명·그림자·통계)
- `src/characters/` — 캐릭터 1개 = 폴더 1개
- `src/embed/` — walker(화면을 걸어다니기) · inline(원하는 자리에 넣기)
- `src/widget.js` — 드롭인 스크립트 진입점 → `dist/cnation-3d.js`
- `src/gallery/` — 갤러리 앱 (렌더러 1개로 모든 미리보기를 그림)
- `scripts/catalog.mjs` — `dist/catalog.json` 생성

## 빌드·배포
- `npm run dev` / `npm run build` (갤러리 + `cnation-3d.js` + `catalog.json`)
- `main`에 푸시하면 GitHub Actions가 GitHub Pages에 배포: https://civilizednation.github.io/cnation-3d/
- 이미 쓰는 곳: sgd.cnation.kr (현재는 cnation-cristmas의 `santa-walker.js` 사용)
