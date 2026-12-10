# 인계 — 사이트 화면(레이아웃 · 스타일 · 배포) 담당 창

2026-11-14 ~ 12-06 에 한 창이 맡았던 일을 다른 창이 이어받도록 적는다.
같이 볼 것: 구조 · 만드는 법은 [`LAYOUT.md`](LAYOUT.md), 어느 파일이 어디로 나가나는 [`SYNC.md`](SYNC.md) 맨 위,
지금 어디까지 갔나 · 기록은 `macroBIM/STATUS.md`.

---

## 1. 이 창의 역할

**`www.macrobim.com` 의 겉모습과 그걸 서버에 내보내는 길.**

- 화면 틀: 머리줄 · 홈 · 푸터 · 화면 전환 (`layout_body.js` · `layout_body_test.js`)
- 스타일: `layout_top.css`(운영 새 화면) · `css/site.css`(사이트 공용 머리줄 · 푸터 · 글꼴) · dev 의 `layout_style.css`
- 배포: `/dev/` 시험 화면, `/css/` 공용 폴더, 운영 `index.html`(서버 파일)
- **엔진은 이 역할이 아니다** — PLATE3D · PIER · REBAR · PSCBOX · DARI3D 엔진은 다른 창들이 macroBIM · design 에서 만든다.
  이 창은 그것들이 들어갈 자리(메뉴 · 페이지 · 폭 · 버튼 모양)만 맞췄다.

---

## 2. 한 일 (시간 순)

| 날짜 | 무엇 | 커밋 |
|---|---|---|
| 11-14 | 사이트를 스토어(애플풍) 스타일로: 왼쪽 사이드바 → 상단 머리줄, 메뉴 `HOME · PLATE3D · PIER · STORE`, 새 홈(카드 3개), 스토어와 같은 푸터 | design `761b5a6` (운영) |
| 11-14 | `/dev/` 시험 화면 + 서버 자동 배포(`dev/_deploy.php` · `deploy-dev.yml`) | dev 브랜치 |
| 11-14 | 사이트 공용 `/css/` 폴더 + 배포(`css/_deploy.php` · `deploy-css.yml`) — 머리줄 · 푸터 `site.css` | |
| 11-14 | PIER 버튼을 스토어 버튼 모양으로, `3D View · Download STL · Download DXF` / PLATE3D 화면이 창에 꼭 맞게 / 푸터 영어 | |
| 11-15 | 첫 화면 로딩: 한글 글꼴(Pretendard)은 한글이 있을 때만 → 1MB → 약 300KB, `/dev/` 의 쓸데없는 통계 요청 뺌, dev 배포 `?v=` 를 파일 내용 해시로 | `44220cd` 운영 · `01e4927` dev |
| 11-15 | 운영 `index.html` 정리본(스크립트 ~30개 → `layout_body.js` 하나, `?v=` 10분 자동) — 사용자가 FTP 로 덮어씀 | 서버 파일 |
| 11-30 | `LAYOUT.md` (레이아웃 만든 법) | `9ade4d6` |
| 12-06 | 사이트 푸터에서 대표자 이름 · 주소 뺌 (스토어 푸터는 그대로) | `2d205ff` 운영 · `cd6e282` dev |

사이에 다른 창이 dev 에 메뉴를 붙였다: `PSCBOX · REBAR · REBAR PARA`, `DARI3D`(전 BriBIM), PIER 는 dev 에서 `bim_pier_dev.js`.

---

## 3. 사용자가 정한 것 — 바꾸기 전에 묻는다

- **대화는 한국어**, 사이트 문구는 **영어**(전 세계 대상). 메뉴는 대문자 영어.
- **"도면 전문 사이트"로 보이게.** 빔 계산(MacroBEAM) · 표 · 단면 도면은 메뉴에서 뺐다(코드는 남김).
- 홈 큰 제목은 `3D BIM & Drawings, faster.` 그대로(사용자가 되돌림). 작은 제목 · 설명은 도면 중심 문구.
- 모양의 기준은 **스토어**(`/store/`) — 공용 파일을 쓰고, 따로 만들지 않는다(`/css/site.css` 가 그 공용 파일).
- **사이트 푸터: 대표자 이름 · 주소 없음.** 스토어 푸터는 판매 페이지라 사업자 정보 전부 유지.
  대표자 영문 표기는 `Park Youngjin`(사용자 확인).
- **시안 먼저**: 큰 화면 변경은 dev(`/dev/`)나 시안으로 먼저 보여 주고 운영으로.
- 대시보드는 시험에서만(운영에 안 보냄).
- `index_box1cell.php` 는 건드리지 않는다(사용자 지시 — 서버에 지금은 없다).
- 운영 `index.html` 의 위쪽 PHP(QnA · 방문자 수)는 손대지 않는다.

---

## 4. 이어받을 때 알아 둘 것

- **로컬 체크아웃을 믿지 않는다.** 세션이 다시 열리면 `/home/user/design` · `/home/user/macroBIM` 이 옛 브랜치
  (`claude/friendly-keller-w8m0L`)에 있을 수 있고, 거기서 `git pull --rebase` 하면 옛 커밋이 충돌한다(12-06 에 밟음).
  `git fetch origin main dev` 후 **`git worktree add <임시폴더> origin/main`**(또는 `origin/dev`)에서 고치고
  `git push origin HEAD:main` 으로 올렸다.
- **이 환경에서는 `macrobim.github.io` · unpkg · cdnjs 가 막혀 있다.** 화면 확인은 Playwright 로 실제 사이트를 열고
  `page.route()` 로 github.io 요청을 로컬 체크아웃 파일로 바꿔 끼워서 했다. three.js 가 필요하면 `npm pack three@<버전>`
  (npm 저장소는 열려 있다)으로 받아 끼운다.
- 메뉴 검사 `tools/check_menu_reset.js` 는 `macroBIM/plate3d/tools/node_modules/playwright-core` 를 찾는다 — 없으면
  `module.exports = require('playwright')` 한 줄짜리 심을 만들어 돌리고 지운다.
- 서버 배포기(`_deploy.php`)는 배포로 바뀌지 않는다 — 고치면 사용자에게 파일을 주고 FTP 로 올려 달라고 한다.
  키는 서버 `/config/store_deploy.php` = design Secret `DEPLOY_KEY`(값은 어디에도 적지 않는다).
- 운영 `index.html` 은 저장소에 없다. 고칠 일이 있으면 사용자에게 원본을 받아 PHP 부분은 그대로 두고 HTML 만 고친다.

---

## 5. 남은 일

| | 상태 |
|---|---|
| 탭 로딩 표시가 안 멈춤(사용자 보고, 11-15) | 이 환경에선 재현 안 됨. 글꼴 · index.html 정리 뒤 사용자가 "좋아졌다". 다시 보고되면 Cloudflare 방문통계 스크립트(`cloudflareinsights` beacon)부터 |
| 스토어도 공용 `/css/site.css` 를 쓰게 | 안 함 — 지금 스토어는 자기 `store.css`. 하려면 스토어 페이지에 한 줄 + `site.css` 를 main 에 (store 저장소, 실제 스토어에 나간다 — 사용자 확인) |
| dev 에 붙은 메뉴(PSCBOX · REBAR · REBAR PARA · DARI3D)를 운영으로 | 그 창들의 판단. 옮길 때는 `SYNC.md` 「dev → 운영 순서」 — 바뀐 부분만 `layout_body.js` 로, dev 를 main 에 통째로 합치지 않는다 |
| 통신판매업 변경신고(호스팅 woobi → 카페24) | 사용자 일. 신고증에는 호스팅 칸이 없다 — 처음 신고서의 「호스트서버 소재지」 확인 후 필요하면 정부24 에서 변경신고 |
