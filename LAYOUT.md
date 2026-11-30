# macroBIM 웹사이트 레이아웃 — 어떻게 만들었나

`www.macrobim.com` 첫 화면(2026-11-14 운영)의 구조 · 파일 · 스타일 · 배포를 한 장에 적는다.
다른 창에서 메뉴나 화면을 더 붙일 때 이 문서만 보고 같은 방식으로 이어 갈 수 있게 쓴다.
어느 파일이 어느 화면에 나가는지 표는 [`SYNC.md`](SYNC.md) 맨 위에도 있다.

---

## 1. 한눈에

```
브라우저
 └ www.macrobim.com/            서버(카페24) index.html — PHP(QnA · 방문자 수) + 빈 틀
     ├ <link> layout_style.css   GitHub Pages (design main)   — 기본 스타일 (index_claude 와 같이 씀)
     ├ <link> layout_top.css     GitHub Pages (design main)   — 새 화면 스타일 (위에 덧씌움)
     ├ <link> /css/site.css      서버 /css/  (design css/)    — 머리줄 · 푸터 · 한글 글꼴
     └ <script> layout_body.js   GitHub Pages (design main)   — 메뉴 · 화면을 전부 만든다
           └ 메뉴를 누르면 그 화면의 엔진을 그때 받는다 (PIER · PLATE3D · …, macroBIM 저장소)
```

- **모양의 기준은 스토어(`www.macrobim.com/store/`)다.** 스토어는 애플 홈페이지를 참고했다:
  흰/옅은 회색 바탕, 검정 글씨, 색은 로고에만. 머리줄 · 푸터는 스토어와 **같은 클래스 · 같은 값**.
- **왼쪽 사이드바는 없다.** 상단 머리줄 하나. 메뉴는 대문자 영어.
- **사이트 문구는 영어**(전 세계 대상, 사용자 결정). 푸터 사업자 정보도 영어.
- "도면 전문 사이트"로 보이게 메뉴를 줄였다 — 빔 계산 · 표 · 단면 도면은 메뉴에서 뺐다(코드는 남아 있다).

---

## 2. 화면 구성

```
┌───────────────────────────────────────────────────────────────┐
│ [로고 macroBIM]   HOME  PLATE3D  PIER  STORE                  │ 머리줄 .site-head (높이 52, 배경 #fbfbfd)
├───────────────────────────────────────────────────────────────┤
│                     Structural Drawings                        │
│               3D BIM & Drawings, faster.                       │ 홈: 바탕 #f5f5f7
│         Enter the dimensions, get the drawing. …               │
│   ┌──────────┐  ┌──────────┐  ┌──────────┐                      │
│   │ PLATE 3D │  │  PIER    │  │  Store   │   흰 카드 3개        │ .home-cards / .home-card
│   └──────────┘  └──────────┘  └──────────┘                      │
│                                                                │
│ Terms · Privacy Policy · Refund · Support · Guide              │ 푸터 .site-foot (화면 맨 아래)
│ Copyright © 2026 Macro Engineering …          Republic of Korea│
│ 사업자 정보(영어) …                                             │
└───────────────────────────────────────────────────────────────┘
```

| 부분 | 내용 |
|---|---|
| 머리줄 | 로고(`/store/assets/img/macrobim-logo-h.svg`, 높이 28) + 메뉴. 폭 최대 1400 · 좌우 20 · 메뉴 간격 32 · 14px/600 · 현재 메뉴는 밑줄 2px |
| 홈 | 가운데 정렬 큰 제목(42px/800) + 회색 설명 + 카드 3개(3열, 900px 아래 1열). 바탕 `#f5f5f7`, 카드는 테두리 없는 흰색 · 모서리 18 · 올리면 1.5% 커지고 그림자 |
| 나머지 화면 | 제목 · 경로를 **한 줄로 작게**(17px / 12px). 본문 폭 최대 1400 · 좌우 20 — 머리줄 로고와 왼쪽 끝이 맞는다(스토어 상품 화면과 같은 폭) |
| 푸터 | 스토어 푸터와 같은 마크업. 약관 링크는 스토어 페이지(`/store/terms.html` 등)로. 화면이 짧아도 맨 아래 |
| PIER 버튼 | 스토어 상품 화면 버튼(연한 파랑 `#eff6ff` · 파란 글씨 `#1d4ed8` · 12px/600 · 모서리 6)과 같게. 이름 `3D View · Download STL · Download DXF` |
| 파비콘 | `/store/assets/img/macrobim-icon.svg` (2단 아이소메트릭 큐브) |

---

## 3. 파일 지도

| 파일 | 저장소 · 위치 | 나가는 곳 | 하는 일 |
|---|---|---|---|
| `index.html` | **서버에만** (`/www/index.html`, 저장소에 없음) | 운영 `/` | 위쪽 PHP(QnA API · 방문자 수 · `db.php`), 아래는 빈 틀. 스크립트는 `layout_body.js` **하나** |
| `layout_body.js` | design main | GitHub Pages | **운영** 메뉴 · 홈 · 푸터 · 화면 전환 · 엔진 불러오기 |
| `layout_body_test.js` | design **main** | GitHub Pages | 시험 페이지 `index_claude.html` — **왼쪽 메뉴 그대로**(REBAR PARA 등) |
| `layout_body_test.js` | design **dev** | 서버 `/dev/` | `/dev/` 시험 화면 — 상단 메뉴(운영 + 시험 메뉴) |
| `layout_style.css` | design main / dev | Pages / `/dev/` | 기본 스타일. main 것은 index_claude 도 쓴다 — **새 화면 규칙을 넣지 않는다** |
| `layout_top.css` | design main | GitHub Pages | 운영 새 화면 스타일(layout_style.css 위에 덧씌움) |
| `css/site.css` | design main / dev | 서버 `/css/` · `/css/dev/` | 머리줄 · 푸터 · 한글 글꼴. 클래스 이름이 스토어 `store.css` 와 같다 |
| `dev/index.html` | design dev | 서버 `/dev/` | `/dev/` 의 틀 (`?v=__V__` 는 배포가 채운다) |
| `dev/_deploy.php` · `css/_deploy.php` | design | 서버 (FTP 로 한 번) | 서버가 GitHub 에서 끌어가는 배포기 |

---

## 4. 화면이 그려지는 순서

1. `index.html` → `initLayout({ visits, totalVisits })`
2. `_ensureSiteCss()` — `layout_top.css` · `/css/site.css` · 파비콘이 `<head>` 에 없으면 건다
   (운영 index.html 은 이미 걸어 둔다 — 처음 그릴 때 깜빡이지 않게)
3. HTML 문자열 하나로 머리줄 · 모든 `page-view` · 푸터를 만들어 `#app-root` 에 넣는다
   (`#app-root` 는 `flex-direction:column` — 머리줄 위, 본문 아래)
4. `_bindNavigation()` — `.topnav-item[data-page]` 클릭 → `goPage(id)` → `showPage(id)`
5. `showPage(id)` — `#page-<id>` 에 `active`, 메뉴에 `aria-current="page"`(밑줄), 그리고 그 화면의
   `ensure…()` 를 불러 **그때** 엔진 스크립트를 받는다. 첫 화면은 아무 엔진도 받지 않는다.

---

## 5. 스타일 계층

| 순서 | 파일 | 무엇 |
|---|---|---|
| 1 | `layout_style.css` | 원래 사이트 스타일(사이드바 시절). 표 · 폼 · 카드 등 |
| 2 | `layout_top.css` | 새 화면: `body` 세로 배치 · 흰 바탕 · 글꼴, 본문 폭 1400, 홈, 제목 한 줄, PIER 버튼 |
| 3 | `/css/site.css` | `.site-head` `.brand` `.head-nav` `.site-foot` `.foot-*` + 한글 전용 Pretendard |

**규칙:** 새 화면에서 바꾸는 것은 2번에, 머리줄 · 푸터는 3번에. 1번은 손대지 않는다.

### 글꼴

- 영문 **Inter** — Google Fonts(`wght@400;500;600;700`), 페이지 `<head>` 가 건다.
- 한글 **Pretendard** — `site.css` 의 `@font-face` 에 `unicode-range`(한글 범위만). **화면에 한글이 있을 때만** 받는다.
  Pretendard 의 영문 글자가 곧 Inter 라 모양은 같다. 파일은 스토어 것(`/store/assets/fonts/*.subset.woff2`).
- 글꼴 순서: `font-family: 'Pretendard','Inter',-apple-system,…` — 영문은 Pretendard 를 건너 Inter 로 간다.
- **스토어의 `/store/assets/css/fonts.css` 를 걸지 않는다** — 걸면 Pretendard 4굵기(735KB, 카페24)를 첫 화면에서 다 받는다.

### 디자인 값

| | 값 |
|---|---|
| 글씨 | `#111` (제목 `#1d1d1f`), 흐린 글씨 `#86868b` / `#8a8a8a`, 경로 `#aaa` |
| 바탕 | 본문 `#fff`, 홈 `#f5f5f7`, 머리줄 `#fbfbfd` |
| 선 | 머리줄 아래 `rgba(0,0,0,.08)`, 푸터 선 `#d2d2d7` |
| 강조색 | 없음(무채색). 파랑은 로고와 버튼(`#eff6ff` / `#1d4ed8` / `#bfdbfe`)에만 |
| 폭 | 머리줄 · 푸터 · 본문 최대 1400 · 좌우 20. 홈 본문 1140 |
| 카드 | `padding 30` · `radius 18` · 흰색 · 테두리 없음 · hover `scale(1.015)` + `0 8px 28px rgba(0,0,0,.09)` |
| 태그(pill) | 10.5px/600 · `#f0f0f0` 바탕 · `#555` · 둥근 20 |

---

## 6. 메뉴 · 화면 붙이는 법

1. **dev 브랜치**의 `layout_body_test.js` 에서 `TOP NAV` 블록에 한 줄:
   ```js
   + '    <a class="topnav-item" href="#" data-page="<페이지id>">LABEL</a>'
   ```
   `LABEL` 은 대문자 영어. `data-page` 는 `#page-<페이지id>` 인 `page-view` 와 짝이다.
2. 그 `page-view` 가 없으면 만든다 — 제목 · 경로 · 마운트 자리:
   ```js
   + '<div class="page-view" id="page-<id>"><h1 class="page-heading">LABEL</h1>'
   + '<div class="breadcrumb"><a href="#">Home</a> / <span>LABEL</span></div><div id="mount-<id>"></div></div>'
   ```
   제목 한 줄 · 폭 1400 은 `layout_top.css` 가 알아서 맞춘다.
3. `showPage` 에서 그 화면을 열 때 엔진을 받는 `ensure…()` 를 부른다(다른 화면들과 같은 꼴 — 스크립트를 만들어 `onload` 에서 그린다).
4. 홈 카드에도 넣으려면 `.home-cards` 안에 `<a class="home-card">` 하나(아이콘 28px · `h3` · 설명 · 태그). 3의 배수가 보기 좋다.
5. 바깥 링크(스토어처럼)는 `topnav-item` 없이 `<a href="/…">` 로.
6. dev 에 push → 1분 안에 `www.macrobim.com/dev/` 에 나간다. 확인 후 운영으로(7절).

> 메뉴에서 뺀 예전 화면을 다시 넣을 때: 예전에는 그 화면이 운영 `index.html` 의 `<script>`(지금은 없음)에
> 기대던 것일 수 있다. 엔진을 `ensure…()` 로 받는지 확인한다.

---

## 7. 배포

| 무엇 | 어떻게 | 반영까지 |
|---|---|---|
| `/dev/` | design **dev** 에 push → `deploy-dev.yml` 이 서버 `/www/dev/_deploy.php` 를 부름 → 서버가 GitHub 에서 `dev/*` · `layout_style.css` · `layout_body_test.js` 를 끌어감 | ~1분 |
| `/css/` | `css/` 를 고쳐 push → `deploy-css.yml` → `/www/css/_deploy.php` (main → `/css/`, dev → `/css/dev/`) | ~1분 |
| 운영 레이아웃 | design **main** 에 push → GitHub Pages | ~1분 + 캐시 최대 10분 |

- 키: 서버 `/config/store_deploy.php` 의 `key` = design 저장소 Secret `DEPLOY_KEY` (스토어와 같은 값). 문서에 값을 적지 않는다.
- `/dev/` 의 `?v=` 는 배포가 **파일 내용 해시**로 붙인다 → 안 바뀐 파일은 Cloudflare 캐시가 산다.
- 운영 `index.html` 의 `?v=` 는 `floor(time()/600)` — **10분마다** 바뀐다. 그래서 GitHub 에 올린 것이 10분 안에 나가고 index.html 은 다시 올릴 일이 거의 없다.
- `_deploy.php` 자신은 배포로 안 바뀐다 — 고치면 FTP 로 다시 올린다.

### dev → 운영 옮기기

1. **바뀐 부분만** `layout_body.js` 로 옮긴다(파일을 덮지 않는다). 스타일은 `layout_top.css` 로.
2. **dev 브랜치를 main 에 통째로 합치지 않는다** — dev 의 `layout_body_test.js` · `layout_style.css` 가 main 으로 가면 index_claude 의 왼쪽 메뉴가 사라진다.
3. 검사: `node tools/check_sync_scope.js` · `node tools/check_menu_reset.js --prod` · `node tools/check_menu_reset.js`
   (마지막 것의 `Konva is not defined` 1건은 원래 있던 것 — 검사가 unpkg 를 막아서).
4. `macroBIM/STATUS.md` 「기록」에 한 줄.

---

## 8. 함정 (밟은 것)

- **index_claude 와 같이 쓰는 파일**(main 의 `layout_style.css` · `layout_body_test.js`)을 새 화면에 맞게 바꾸면 시험 페이지가 깨진다 → `layout_top.css` 로 덧씌운다.
- **PIER 엔진 `bim_pier_test.js` 는 index_claude 도 쓴다** → 버튼 이름은 레이아웃의 `relabelPier`(MutationObserver)가 바꾼다. 엔진은 손대지 않는다.
- **PLATE3D 프레임 높이**는 바깥 `.content-wrap` 의 아래 여백까지 빼야 페이지가 안 넘친다(`sizeFrame`).
- **처음 열 때 Home 밑줄**: Home 메뉴에 `aria-current="page"` 를 처음부터 넣어 둔다.
- **GitHub zipball 은 push 직후 한 커밋 전 것을 줄 때가 있다** → 배포 워크플로가 이번 커밋이 받아질 때까지 다시 부른다.
- **느려 보일 때 Cloudflare 탓이 아니다** — 캐시에 있으면 0.15s, 없으면 카페24 까지 0.5s+. 첫 화면은 요청 10개 · 약 300KB.
