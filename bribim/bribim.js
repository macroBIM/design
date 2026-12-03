/*  bribim.js — BriBIM (콘크리트 교량 BIM).  2026-12-03 첫 판 · 12-04 상부 네 단계.
 *
 *  화면 = 왼쪽 단계 메뉴 · 가운데 입력 칸 · 오른쪽 3D.
 *  상부 : 선형 → 단면 → 거더 배치 → 바닥판 · 부대시설  (선형이 첫 단계이자 바탕 — 상부는 선형을 따라 만든다)
 *  하부 : PIER 화면에서 따로 만든다. 합칠 때 측점 · 좌우 거리 · 높이(받침표)만 넘긴다 (사용자 결정 2026-12-03).
 *  첫 형식 : PSC 빔교 (I형 거더 여러 개 + 슬래브). 거더는 지간마다 곧은 단순보, 바닥판은 선형을 따라간다.
 *
 *  이 파일은 공개(화면)다. 계산 엔진은 여기 없다 — 들어 있는 것은 그리기용 기하와 개략 수량뿐.
 *  들머리 : window.BRIBIM.mount(rootId)   ·   모델 : window.BRIBIM.model  (단계 사이에 이어지는 값)
 *  좌표(3D) : x = 진행 방향 · y = 위 · z = 오른쪽(+) / 왼쪽(−).  단위 m.  단면 · 두께 입력은 mm.
 */
(function () {
  'use strict';
  var THREE_URLS = ['https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js', 'https://unpkg.com/three@0.128.0/build/three.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'];
  var STORE_KEY = 'bribim.model.v2';

  // ── 단계 ──────────────────────────────────────────────────────────────────
  var STEPS = [
    { group: '상부 (Superstructure)' },
    { id: 'align', no: 1, name: '선형', en: 'Alignment', state: 'on' },
    { id: 'section', no: 2, name: '단면', en: 'Girder section', state: 'on' },
    { id: 'girder', no: 3, name: '거더 배치', en: 'Girder layout', state: 'on' },
    { id: 'deck', no: 4, name: '바닥판 · 부대시설', en: 'Deck · barriers', state: 'on' },
    { group: '하부 (Substructure)' },
    { id: 'sub', no: 5, name: '교대 · 교각', en: 'Abutment · pier', state: 'link', page: 'draw-pier', note: '하부는 선형 없이도 모양이 정해진다 — PIER 화면에서 따로 만든다. 합칠 때 이 화면이 아래 받침표(어느 측점 · 좌우 어디 · 몇 m 높이)만 넘겨준다.' },
    { group: '공통' },
    { id: 'rebar', no: 6, name: '철근', en: 'Rebar', state: 'link', page: 'draw-pscboxu', note: '철근 자동 배치는 지금 REBAR 화면에 있다. 거더 단면을 그쪽으로 넘기는 연결은 다음에 한다.' },
    { id: 'out', no: 7, name: '수량 · 내보내기', en: 'Quantities · export', state: 'soon', plan: ['콘크리트 · 철근 수량표 (개략 수량은 4단계에 있다)', '도면 (DXF)', 'IFC'] }
  ];

  // ── 모델 (단계 사이에 이어지는 값) ────────────────────────────────────────
  //  section 의 치수는 **예시값**이다 — 표준도 값이 아니다.
  var PRESETS = {
    'I 1800': { H: 1800, Bt: 800, Tt: 160, Ht: 100, Tw: 200, Bb: 660, Tb: 200, Hb: 180 },
    'I 2000': { H: 2000, Bt: 900, Tt: 180, Ht: 120, Tw: 220, Bb: 700, Tb: 220, Hb: 200 },
    'I 2400': { H: 2400, Bt: 1000, Tt: 180, Ht: 120, Tw: 220, Bb: 760, Tb: 240, Hb: 220 },
    'T 2000 (상부 넓음)': { H: 2000, Bt: 1500, Tt: 160, Ht: 100, Tw: 200, Bb: 700, Tb: 220, Hb: 200 }
  };
  var DEF = {
    name: '새 교량',
    align: { sta0: 0, spans: '30 + 35 + 30', R: 0, turn: 'L', grade: 1.5, el0: 50, cross: 2.0, width: 12.0 },
    section: { preset: 'I 2000', H: 2000, Bt: 900, Tt: 180, Ht: 120, Tw: 220, Bb: 700, Tb: 220, Hb: 200 },
    girder: { n: 5, spacing: 2.5, offset: 0, gap: 0.05, bearing: 0.35, xmid: 1, xthk: 300 },
    deck: { slab: 240, haunch: 50, pave: 80, lw: 450, lh: 1000, rw: 450, rh: 1000 }
  };
  var model = JSON.parse(JSON.stringify(DEF));
  var layers = { align: true, girder: true, xbeam: true, slab: true, pave: true, barrier: true };
  var LAYER_NAMES = [['align', '선형'], ['girder', '거더'], ['xbeam', '가로보'], ['slab', '바닥판'], ['pave', '포장'], ['barrier', '방호벽']];
  var cur = 'align', root = null, three = null;

  function el(id) { return document.getElementById(id); }
  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function num(v, d) { var x = parseFloat(String(v).replace(/,/g, '')); return isFinite(x) ? x : d; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function f1(v) { return (Math.round(v * 10) / 10).toFixed(1); }
  function f2(v) { return (Math.round(v * 100) / 100).toFixed(2); }
  function f3(v) { return (Math.round(v * 1000) / 1000).toFixed(3); }
  function staTxt(s) { var k = Math.floor(s / 1000), m = s - k * 1000; return k + '+' + (m < 100 ? (m < 10 ? '00' : '0') : '') + f2(m); }
  function save() { try { window.localStorage.setItem(STORE_KEY, JSON.stringify(model)); } catch (e) { /* 저장 못 해도 그대로 쓴다 */ } }
  function load() {
    try {
      var s = window.localStorage.getItem(STORE_KEY); if (!s) return; var m = JSON.parse(s); if (!m || typeof m !== 'object') return;
      ['align', 'section', 'girder', 'deck'].forEach(function (g) { if (m[g] && typeof m[g] === 'object') Object.keys(DEF[g]).forEach(function (k) { if (m[g][k] != null) model[g][k] = m[g][k]; }); });
      if (typeof m.name === 'string') model.name = m.name;
    } catch (e) { /* 깨진 저장값은 버린다 */ }
  }

  // ── 기하 (그리기용) ───────────────────────────────────────────────────────
  //  평면 : 직선 또는 원곡선 하나(반지름 R) · 종단 : 일정 경사.  완화곡선 · 종단곡선은 다음 판.
  function spansOf(txt) { return String(txt).split(/[+,\s]+/).map(function (t) { return num(t, NaN); }).filter(function (v) { return isFinite(v) && v > 0 && v <= 500; }).slice(0, 60); }
  function calc() {
    var a = model.align, sp = spansOf(a.spans), L = sp.reduce(function (s, v) { return s + v; }, 0);
    var R = Math.abs(num(a.R, 0)), sgn = a.turn === 'R' ? 1 : -1, g = num(a.grade, 0) / 100, el0 = num(a.el0, 0);
    if (R > 0 && R < 20) R = 20;
    var W = clamp(num(a.width, 12), 1, 60), e = num(a.cross, 0) / 100;
    var at = function (s) {   // 시점에서 s(m) : 중심선 좌표 · 방향각 th(+x 에서 오른쪽으로 돈 각)
      var x, z, th;
      if (R > 0) { th = s / R; x = R * Math.sin(th); z = sgn * R * (1 - Math.cos(th)); th = sgn * th; } else { x = s; z = 0; th = 0; }
      return { s: s, x: x, y: el0 + g * s, z: z, th: th };
    };
    //  노면 높이 차 : 직선 = 가운데가 높고 양쪽으로 내림 · 곡선 = 바깥쪽이 높다
    var crossY = function (o) { return R ? (a.turn === 'R' ? -1 : 1) * e * o : -e * Math.abs(o); };
    var pt = function (s, o, dy) { var p = at(s); return { x: p.x - Math.sin(p.th) * o, y: p.y + crossY(o) + (dy || 0), z: p.z + Math.cos(p.th) * o, th: p.th }; };
    var sup = [], acc = 0;
    for (var i = 0; i <= sp.length; i++) { var p = at(acc); p.name = i === 0 ? 'A1' : (i === sp.length ? 'A2' : 'P' + i); p.rel = acc; p.sta = num(a.sta0, 0) + acc; sup.push(p); if (i < sp.length) acc += sp[i]; }
    //  단면 (mm → m)
    var S = model.section, mm = function (k, lo, hi) { return clamp(num(S[k], DEF.section[k]), lo, hi) / 1000; };
    var H = mm('H', 300, 6000), Bt = mm('Bt', 200, 4000), Tt = mm('Tt', 50, 1000), Ht = mm('Ht', 0, 1000), Tw = mm('Tw', 80, 2000), Bb = mm('Bb', 150, 4000), Tb = mm('Tb', 50, 1500), Hb = mm('Hb', 0, 1500);
    Tw = Math.min(Tw, Bt, Bb); if (Tt + Ht + Tb + Hb > H * 0.95) { var k = H * 0.95 / (Tt + Ht + Tb + Hb); Tt *= k; Ht *= k; Tb *= k; Hb *= k; }
    //  I 단면 외곽 (원점 = 윗면 가운데 · y 아래로 −) — 반시계
    var poly = [[-Bt / 2, 0], [-Bt / 2, -Tt], [-Tw / 2, -Tt - Ht], [-Tw / 2, -(H - Tb - Hb)], [-Bb / 2, -(H - Tb)], [-Bb / 2, -H], [Bb / 2, -H], [Bb / 2, -(H - Tb)], [Tw / 2, -(H - Tb - Hb)], [Tw / 2, -Tt - Ht], [Bt / 2, -Tt], [Bt / 2, 0]];
    var A = 0, Sy = 0; for (i = 0; i < poly.length; i++) { var p1 = poly[i], p2 = poly[(i + 1) % poly.length], cr = p1[0] * p2[1] - p2[0] * p1[1]; A += cr / 2; Sy += (p1[1] + p2[1]) * cr / 6; }
    var sec = { H: H, Bt: Bt, Tt: Tt, Ht: Ht, Tw: Tw, Bb: Bb, Tb: Tb, Hb: Hb, poly: poly, A: Math.abs(A), yc: A ? H + Sy / A : H / 2 };   // yc = 밑면에서 도심까지
    //  바닥판
    var D = model.deck, dm = function (k, lo, hi) { return clamp(num(D[k], DEF.deck[k]), lo, hi) / 1000; };
    var deck = { slab: dm('slab', 100, 1000), haunch: dm('haunch', 0, 500), pave: dm('pave', 0, 300), lw: dm('lw', 0, 3000), lh: dm('lh', 0, 3000), rw: dm('rw', 0, 3000), rh: dm('rh', 0, 3000) };
    deck.lw = Math.min(deck.lw, W * 0.45); deck.rw = Math.min(deck.rw, W * 0.45);
    var drop = deck.pave + deck.slab + deck.haunch;   // 노면에서 거더 윗면까지
    //  거더 배치
    var G = model.girder, n = Math.round(clamp(num(G.n, 5), 1, 40)), spc = clamp(num(G.spacing, 2.5), 0.3, 20), off = clamp(num(G.offset, 0), -30, 30);
    var gap = clamp(num(G.gap, 0.05), 0, 2), bo = clamp(num(G.bearing, 0.35), 0, 3), xmid = Math.round(clamp(num(G.xmid, 1), 0, 10)), xthk = clamp(num(G.xthk, 300), 100, 2000) / 1000;
    var offs = []; for (i = 0; i < n; i++) offs.push(off + (i - (n - 1) / 2) * spc);
    var girders = [], bearings = [];
    sp.forEach(function (len, k) {
      var s0 = sup[k].rel + gap, s1 = sup[k + 1].rel - gap; if (s1 - s0 < 1) return;
      offs.forEach(function (o, j) {
        var a0 = pt(s0, o, -drop), b0 = pt(s1, o, -drop), dx = b0.x - a0.x, dy = b0.y - a0.y, dz = b0.z - a0.z, Lg = Math.sqrt(dx * dx + dy * dy + dz * dz);
        var gd = { span: k, j: j, o: o, a: a0, b: b0, L: Lg, d: [dx / Lg, dy / Lg, dz / Lg] };
        girders.push(gd);
        [[0, bo, sup[k], '종점쪽'], [1, Lg - bo, sup[k + 1], '시점쪽']].forEach(function (q) {
          var t = clamp(q[1], 0, Lg);
          bearings.push({ sup: q[2].name, side: k === 0 && q[0] === 0 ? '' : (k === sp.length - 1 && q[0] === 1 ? '' : q[3]), g: 'G' + (j + 1), sta: num(a.sta0, 0) + (q[0] === 0 ? s0 + bo : s1 - bo), o: o,
                          x: a0.x + gd.d[0] * t, y: a0.y + gd.d[1] * t - H, z: a0.z + gd.d[2] * t });
        });
      });
    });
    var Lg = 0; girders.forEach(function (g2) { Lg += g2.L; });
    var over = { l: W / 2 + offs[0] - Bt / 2, r: W / 2 - offs[n - 1] - Bt / 2 };   // 바닥판 끝에서 바깥 거더 플랜지 끝까지 (내민 길이)
    return { spans: sp, L: L, R: R, W: W, e: e, at: at, pt: pt, crossY: crossY, sup: sup, sec: sec, deck: deck, drop: drop, n: n, spc: spc, offs: offs, gap: gap, bo: bo, xmid: xmid, xthk: xthk, girders: girders, bearings: bearings, Lg: Lg, over: over };
  }
  //  바닥판 쪽 횡단 외곽들 (o = 중심에서 오른쪽 +, h = 노면 기준 높이) — crossY 를 접어 넣는다
  function profiles(c) {
    var W = c.W, d = c.deck, cy = c.crossY, P = function (o, h) { return [o, cy(o) + h]; }, crown = !c.R;
    var strip = function (o1, o2, top, bot) {   // 노면과 나란한 띠 (직선이면 가운데에서 꺾인다)
      var t = [P(o1, top)], b = [P(o1, bot)];
      if (crown && o1 < 0 && o2 > 0) { t.push(P(0, top)); b.push(P(0, bot)); }
      t.push(P(o2, top)); b.push(P(o2, bot)); return b.concat(t.reverse());
    };
    var barrier = function (o1, w, h, left) {   // 바깥면은 곧고 안쪽면이 기운 방호벽 (밑변 w · 윗변 w/2 이상 0.2)
      if (w <= 0 || h <= 0) return null; var tw = Math.min(w, Math.max(w * 0.5, 0.2)), base = -d.pave;
      return left ? [P(o1, base), P(o1 + w, base), [o1 + tw, cy(o1 + w) + base + h], [o1, cy(o1) + base + h]]
                  : [P(o1 - w, base), P(o1, base), [o1, cy(o1) + base + h], [o1 - tw, cy(o1 - w) + base + h]];
    };
    return { slab: strip(-W / 2, W / 2, -d.pave, -d.pave - d.slab), pave: d.pave > 0 ? strip(-W / 2 + d.lw, W / 2 - d.rw, 0, -d.pave) : null,
             bl: barrier(-W / 2, d.lw, d.lh, true), br: barrier(W / 2, d.rw, d.rh, false) };
  }
  function areaOf(p) { var A = 0; for (var i = 0; i < p.length; i++) { var a = p[i], b = p[(i + 1) % p.length]; A += a[0] * b[1] - b[0] * a[1]; } return Math.abs(A) / 2; }

  // ── 화면 ──────────────────────────────────────────────────────────────────
  function html() {
    var left = '';
    STEPS.forEach(function (s) {
      if (s.group) { left += '<div class="bb-group">' + esc(s.group) + '</div>'; return; }
      left += '<button type="button" class="bb-step" data-step="' + s.id + '"><span class="bb-no">' + s.no + '</span><span class="bb-nm">' + esc(s.name) + '<small>' + esc(s.en) + '</small></span>' +
              '<span class="bb-st bb-st-' + s.state + '">' + (s.state === 'on' ? '' : s.state === 'link' ? '따로' : '준비 중') + '</span></button>';
    });
    return '<div class="bb-root">' +
      '<div class="bb-bar"><b class="bb-logo">BriBIM</b><span class="bb-sub">콘크리트 교량 BIM — PSC 빔교 상부 (선형 · 단면 · 거더 배치 · 바닥판)</span>' +
      '<input class="bb-name" id="bbName" value="' + esc(model.name) + '" spellcheck="false" title="교량 이름">' +
      '<button type="button" class="bb-lite" data-act="reset" title="모든 입력을 처음 값으로">처음 값으로</button></div>' +
      '<div class="bb-grid"><nav class="bb-left">' + left + '</nav>' +
      '<section class="bb-mid" id="bbMid"></section>' +
      '<section class="bb-right"><div class="bb-view-bar"><span id="bbViewCap">3D</span><span class="bb-vbtns">' +
      ['ISO', 'TOP', 'SIDE', 'FRONT'].map(function (v) { return '<button type="button" data-view="' + v + '">' + v + '</button>'; }).join('') + '</span></div>' +
      '<div class="bb-layers">' + LAYER_NAMES.map(function (l) { return '<label><input type="checkbox" data-layer="' + l[0] + '"' + (layers[l[0]] ? ' checked' : '') + '> ' + l[1] + '</label>'; }).join('') + '</div>' +
      '<div class="bb-view" id="bbView"><div class="bb-view-msg" id="bbViewMsg">3D 를 불러오는 중…</div></div>' +
      '<div class="bb-hint">끌기 = 돌리기 · 오른쪽 끌기(또는 Shift) = 옮기기 · 휠 = 확대 · 입력은 이 브라우저에 저장된다</div></section></div></div>';
  }
  function field(grp, key, label, unit, hint) {
    return '<label class="bb-f"><span>' + esc(label) + '</span><input type="text" spellcheck="false" data-g="' + grp + '" data-k="' + key + '" value="' + esc(model[grp][key]) + '">' + '<em>' + esc(unit || '') + '</em>' + (hint ? '<small>' + esc(hint) + '</small>' : '') + '</label>';
  }
  function head(s, desc) { return '<h2>' + s.no + ' · ' + esc(s.name) + ' <small>' + esc(s.en) + '</small></h2>' + (desc ? '<p class="bb-desc">' + desc + '</p>' : ''); }
  function card(title, body) { return '<div class="bb-card"><h3>' + title + '</h3>' + body + '</div>'; }
  var MID = {
    align: function (s) {
      var a = model.align;
      return head(s, '상부는 선형을 따라 만든다. 여기서 넣은 측점 · 지간이 뒤 단계(단면 · 거더 배치 · 바닥판)와 하부 자리의 바탕이 된다.') +
        card('지간', field('align', 'sta0', '시점 측점', 'm') + field('align', 'spans', '지간 구성', 'm', '예 : 30 + 35 + 30')) +
        card('평면선형', field('align', 'R', '곡선 반지름 R', 'm', '0 = 직선') +
          '<label class="bb-f"><span>곡선 방향</span><select data-g="align" data-k="turn"><option value="L"' + (a.turn === 'L' ? ' selected' : '') + '>왼쪽</option><option value="R"' + (a.turn === 'R' ? ' selected' : '') + '>오른쪽</option></select><em></em></label>') +
        card('종단선형', field('align', 'el0', '시점 계획고', 'm') + field('align', 'grade', '종단경사', '%', '+ = 오르막')) +
        card('횡단', field('align', 'width', '교폭', 'm') + field('align', 'cross', '편경사', '%', '직선 = 양쪽으로 내림 · 곡선 = 한쪽으로')) +
        card('지점 <small>(계산값)</small>', '<div data-out="sup"></div>') +
        '<p class="bb-note">이번 판 : 직선 또는 원곡선 하나 · 일정한 종단경사. 완화곡선 · 종단곡선 · 선형 파일 읽기는 다음에 넣는다.</p>';
    },
    section: function (s) {
      var S = model.section;
      return head(s, '거더 한 개의 단면이다. 이 단면이 지간마다 밀려 거더가 된다.') +
        card('형식', '<label class="bb-f"><span>미리 넣은 치수</span><select data-g="section" data-k="preset">' + Object.keys(PRESETS).concat(['직접 입력']).map(function (k) { return '<option' + (S.preset === k ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select><em></em><small>예시 치수다 — 표준도 값이 아니다</small></label>') +
        card('단면 그림', '<div data-out="secfig"></div>') +
        card('치수', field('section', 'H', '높이 H', 'mm') + field('section', 'Bt', '상부 플랜지 폭', 'mm') + field('section', 'Tt', '상부 플랜지 두께', 'mm') + field('section', 'Ht', '상부 헌치 높이', 'mm') +
          field('section', 'Tw', '복부 두께', 'mm') + field('section', 'Bb', '하부 플랜지 폭', 'mm') + field('section', 'Tb', '하부 플랜지 두께', 'mm') + field('section', 'Hb', '하부 헌치 높이', 'mm')) +
        card('단면 값 <small>(계산값)</small>', '<div data-out="secval"></div>') +
        '<p class="bb-note">이번 판 : I형 · T형(상부 플랜지를 넓힌 것). 박스 단면과 구간별 단면 변화는 다음에 넣는다.</p>';
    },
    girder: function (s) {
      return head(s, '거더는 지간마다 곧은 단순보로 놓는다(곡선교에서도 거더는 곧고 바닥판만 휜다). 받침 자리는 하부로 넘길 값이다.') +
        card('횡단면', '<div data-out="xsec"></div>') +
        card('배치', field('girder', 'n', '거더 수', '개') + field('girder', 'spacing', '거더 간격', 'm') + field('girder', 'offset', '중심에서 옮김', 'm', '+ = 오른쪽으로')) +
        card('거더 끝', field('girder', 'gap', '지점 중심 ~ 거더 끝', 'm') + field('girder', 'bearing', '거더 끝 ~ 받침 중심', 'm')) +
        card('가로보', field('girder', 'xmid', '지간 안 가로보 수', '개', '받침 위 가로보는 늘 놓는다') + field('girder', 'xthk', '가로보 두께', 'mm')) +
        card('거더 <small>(계산값)</small>', '<div data-out="gsum"></div>') +
        card('받침표 <small>(하부로 넘길 값)</small>', '<div data-out="bear"></div>');
    },
    deck: function (s) {
      return head(s, '바닥판 · 포장 · 방호벽은 선형을 따라간다. 계획고는 포장 윗면(중심선)이다.') +
        card('횡단면', '<div data-out="xsec"></div>') +
        card('바닥판', field('deck', 'slab', '슬래브 두께', 'mm') + field('deck', 'haunch', '거더 위 헌치', 'mm', '슬래브 밑면 ~ 거더 윗면 (거더 끝에서)') + field('deck', 'pave', '포장 두께', 'mm')) +
        card('왼쪽 방호벽 · 연석', field('deck', 'lw', '밑변 폭', 'mm', '0 = 없음') + field('deck', 'lh', '높이', 'mm', '연석이면 250 쯤')) +
        card('오른쪽 방호벽 · 연석', field('deck', 'rw', '밑변 폭', 'mm', '0 = 없음') + field('deck', 'rh', '높이', 'mm')) +
        card('개략 수량 <small>(계산값)</small>', '<div data-out="qty"></div>') +
        '<p class="bb-note">수량은 단면적 × 길이로 낸 개략값이다(가로보 · 거더 끝 블록 · 헌치는 뺐다).</p>';
    }
  };
  function midSoon(s) { return head(s) + '<div class="bb-soon"><b>준비 중</b><p>이 단계에 들어갈 것 :</p><ul>' + (s.plan || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>'; }
  function midLink(s) {
    return head(s) + '<div class="bb-soon"><b>따로 만든다</b><p>' + esc(s.note) + '</p><button type="button" class="bb-btn" data-go="' + s.page + '">' + (s.id === 'sub' ? 'PIER' : 'REBAR') + ' 화면 열기 →</button></div>' +
      (s.id === 'sub' ? card('지점', '<div data-out="sup"></div>') + card('받침표 <small>(하부로 넘길 값)</small>', '<div data-out="bear"></div>') : '');
  }
  // ── 계산값 표 · 그림 ──────────────────────────────────────────────────────
  var OUT = {
    sup: function (c) {
      var h = '<table class="bb-t"><tr><th>지점</th><th>측점</th><th>지간 (m)</th><th>계획고 (m)</th><th>x (m)</th><th>z (m)</th></tr>';
      c.sup.forEach(function (p, i) { h += '<tr><td><b>' + p.name + '</b></td><td>' + staTxt(p.sta) + '</td><td>' + (i < c.spans.length ? f2(c.spans[i]) : '-') + '</td><td>' + f3(p.y) + '</td><td>' + f3(p.x) + '</td><td>' + f3(p.z) + '</td></tr>'; });
      return h + '</table><div class="bb-sum">교량 길이 <b>' + f2(c.L) + ' m</b> · 지간 ' + c.spans.length + '개 · 교각 ' + Math.max(0, c.spans.length - 1) + '기' + (c.R ? ' · R = ' + f2(c.R) + ' m' : ' · 직선') + '</div>';
    },
    secval: function (c) { var s = c.sec; return '<div class="bb-sum">단면적 <b>' + f3(s.A) + ' m²</b> · 도심 높이(밑면에서) ' + f3(s.yc) + ' m · 단위 무게(24.5 kN/m³) ' + f1(s.A * 24.5) + ' kN/m</div>'; },
    secfig: function (c) {
      var s = c.sec, w = Math.max(s.Bt, s.Bb), K = Math.min(250 / w, 230 / s.H), W = 320, Hh = s.H * K + 40, X = function (x) { return W / 2 + x * K; }, Y = function (y) { return 14 - y * K; };
      var d = s.poly.map(function (p, i) { return (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); }).join(' ') + ' Z';
      var dim = function (x1, y1, x2, y2, t, dx, dy) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="#94a3b8" stroke-width="1"/><text x="' + ((x1 + x2) / 2 + (dx || 0)) + '" y="' + ((y1 + y2) / 2 + (dy || 0)) + '" font-size="10.5" fill="#475569" text-anchor="middle">' + t + '</text>'; };
      return '<svg viewBox="0 0 ' + W + ' ' + Hh.toFixed(0) + '" style="width:100%;max-height:300px"><path d="' + d + '" fill="#e2e8f0" stroke="#334155" stroke-width="1.4"/>' +
        dim(X(-s.Bt / 2), 7, X(s.Bt / 2), 7, Math.round(s.Bt * 1000), 0, -1) + dim(X(-s.Bb / 2), Y(-s.H) + 12, X(s.Bb / 2), Y(-s.H) + 12, Math.round(s.Bb * 1000), 0, 12) +
        dim(X(w / 2) + 16, Y(0), X(w / 2) + 16, Y(-s.H), 'H ' + Math.round(s.H * 1000), 24, 4) + '<text x="' + (X(s.Tw / 2) + 6) + '" y="' + Y(-s.H / 2) + '" font-size="10.5" fill="#475569">t ' + Math.round(s.Tw * 1000) + '</text></svg>';
    },
    xsec: function (c) {   // 지간 중앙의 횡단면 (바닥판 · 포장 · 방호벽 · 거더)
      var pr = profiles(c), s = c.sec, W = c.W, top = Math.max(c.deck.lh, c.deck.rh) + 0.2, bot = c.drop + s.H + Math.abs(c.crossY(W / 2)) + 0.3, K = Math.min(330 / W, 220 / (top + bot)), VW = 350, VH = (top + bot) * K + 10;
      var X = function (o) { return VW / 2 + o * K; }, Y = function (h) { return (top - h) * K + 4; }, path = function (p) { return p.map(function (q, i) { return (i ? 'L' : 'M') + X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1); }).join(' ') + ' Z'; };
      var g = '<path d="' + path(pr.slab) + '" fill="#cbd5e1" stroke="#334155" stroke-width="1"/>';
      if (pr.pave) g += '<path d="' + path(pr.pave) + '" fill="#475569" stroke="#1e293b" stroke-width="0.6"/>';
      [pr.bl, pr.br].forEach(function (b) { if (b) g += '<path d="' + path(b) + '" fill="#e2e8f0" stroke="#334155" stroke-width="1"/>'; });
      c.offs.forEach(function (o, j) {
        var y0 = c.crossY(o) - c.drop; g += '<path d="' + path(s.poly.map(function (p) { return [o + p[0], y0 + p[1]]; })) + '" fill="#f1f5f9" stroke="#334155" stroke-width="1"/>';
        g += '<text x="' + X(o) + '" y="' + (Y(y0 - s.H) + 11) + '" font-size="9.5" fill="#64748b" text-anchor="middle">G' + (j + 1) + '</text>';
      });
      g += '<line x1="' + X(0) + '" y1="2" x2="' + X(0) + '" y2="' + VH + '" stroke="#dc2626" stroke-width="0.8" stroke-dasharray="5 4"/>';
      var warn = (c.over.l < 0 || c.over.r < 0) ? '<div class="bb-warn">바깥 거더가 바닥판 밖으로 나간다 — 거더 수 · 간격 · 교폭을 확인하세요</div>' : '';
      return '<svg viewBox="0 0 ' + VW + ' ' + VH.toFixed(0) + '" style="width:100%">' + g + '</svg><div class="bb-sum">교폭 ' + f2(W) + ' m · 거더 ' + c.n + '개 @ ' + f2(c.spc) + ' m · 내민 길이 왼쪽 ' + f2(c.over.l) + ' / 오른쪽 ' + f2(c.over.r) + ' m</div>' + warn;
    },
    gsum: function (c) {
      var h = '<table class="bb-t"><tr><th>지간</th><th>거더 길이 (m)</th><th>개수</th></tr>';
      c.spans.forEach(function (len, k) { var gs = c.girders.filter(function (g) { return g.span === k; }); if (!gs.length) return; var mn = Infinity, mx = 0; gs.forEach(function (g) { mn = Math.min(mn, g.L); mx = Math.max(mx, g.L); });
        h += '<tr><td><b>' + c.sup[k].name + ' ~ ' + c.sup[k + 1].name + '</b></td><td>' + (mx - mn > 0.005 ? f3(mn) + ' ~ ' + f3(mx) : f3(mn)) + '</td><td>' + gs.length + '</td></tr>'; });
      return h + '</table><div class="bb-sum">거더 <b>' + c.girders.length + '개</b> · 길이 합 ' + f2(c.Lg) + ' m</div>';
    },
    bear: function (c) {
      var h = '<div class="bb-scroll"><table class="bb-t"><tr><th>지점</th><th>거더</th><th>측점</th><th>좌우 (m)</th><th>받침 윗면 높이 (m)</th></tr>';
      c.bearings.slice().sort(function (p, q) { return p.sta - q.sta || p.o - q.o; }).forEach(function (b) { h += '<tr><td><b>' + b.sup + '</b>' + (b.side ? ' <small>' + b.side + '</small>' : '') + '</td><td>' + b.g + '</td><td>' + staTxt(b.sta) + '</td><td>' + f3(b.o) + '</td><td>' + f3(b.y) + '</td></tr>'; });
      return h + '</table></div><div class="bb-sum">받침 <b>' + c.bearings.length + '개</b> · 높이 = 거더 밑면 · 좌우 = 중심선에서 오른쪽 +</div>';
    },
    qty: function (c) {
      var pr = profiles(c), rows = [['거더', c.sec.A, c.Lg], ['바닥판', areaOf(pr.slab), c.L], ['포장', pr.pave ? areaOf(pr.pave) : 0, c.L], ['방호벽 (왼쪽)', pr.bl ? areaOf(pr.bl) : 0, c.L], ['방호벽 (오른쪽)', pr.br ? areaOf(pr.br) : 0, c.L]];
      var h = '<table class="bb-t"><tr><th>부재</th><th>단면적 (m²)</th><th>길이 (m)</th><th>부피 (m³)</th></tr>', con = 0;
      rows.forEach(function (r) { var v = r[1] * r[2]; if (r[0] !== '포장') con += v; h += '<tr><td><b>' + r[0] + '</b></td><td>' + f3(r[1]) + '</td><td>' + f2(r[2]) + '</td><td>' + f2(v) + '</td></tr>'; });
      return h + '</table><div class="bb-sum">콘크리트(포장 빼고) <b>' + f1(con) + ' m³</b></div>';
    }
  };
  function refresh() {   // 계산값 칸만 다시 채운다 (입력 칸은 건드리지 않는다 — 치던 글자가 안 날아가게)
    var c = calc(), mid = el('bbMid'); if (!mid) return c;
    Array.prototype.forEach.call(mid.querySelectorAll('[data-out]'), function (n) { var k = n.getAttribute('data-out'); if (OUT[k]) n.innerHTML = OUT[k](c); });
    return c;
  }
  function show(id) {
    cur = id;
    var s = STEPS.filter(function (x) { return x.id === id; })[0], mid = el('bbMid'); if (!s || !mid) return;
    Array.prototype.forEach.call(root.querySelectorAll('.bb-step'), function (b) { b.classList.toggle('active', b.getAttribute('data-step') === id); });
    mid.innerHTML = MID[id] ? MID[id](s) : (s.state === 'link' ? midLink(s) : midSoon(s));
    mid.scrollTop = 0; refresh();
    var cap = el('bbViewCap'); if (cap) cap.textContent = '3D — 상부';
  }
  function onInput(ev) {
    var t = ev.target; if (!t || !t.getAttribute) return;
    var g = t.getAttribute('data-g'), k = t.getAttribute('data-k');
    if (t.hasAttribute('data-layer')) { layers[t.getAttribute('data-layer')] = !!t.checked; draw3d(false); return; }
    if (!g || !k || !model[g]) return;
    model[g][k] = t.value;
    if (g === 'section' && k === 'preset') { var p = PRESETS[t.value]; if (p) { Object.keys(p).forEach(function (q) { model.section[q] = p[q]; }); show('section'); } }
    else if (g === 'section') { model.section.preset = '직접 입력'; var ps = root.querySelector('[data-g="section"][data-k="preset"]'); if (ps) ps.value = '직접 입력'; }
    save(); draw3d(g === 'align' && (k === 'spans' || k === 'R' || k === 'turn' || k === 'width'), refresh());   // 교량 크기가 바뀌면 화면에 다시 맞춘다
  }

  // ── 3D ────────────────────────────────────────────────────────────────────
  function loadThree(cb) {
    if (window.THREE) { cb(true); return; }
    (function next(i) {
      if (window.THREE) { cb(true); return; }
      if (i >= THREE_URLS.length) { cb(false); return; }
      var sc = document.createElement('script'); sc.src = THREE_URLS[i];
      sc.onload = function () { next(window.THREE ? i : i + 1); }; sc.onerror = function () { next(i + 1); };
      document.head.appendChild(sc);
    })(0);
  }
  function init3d() {
    var host = el('bbView'); if (!host || !window.THREE) return;
    var T = window.THREE, w = host.clientWidth || 600, h = host.clientHeight || 420;
    var renderer = new T.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(w, h); renderer.setClearColor(0xf4f6f9);
    host.appendChild(renderer.domElement);
    var scene = new T.Scene(), cam = new T.PerspectiveCamera(40, w / h, 0.1, 20000);
    scene.add(new T.AmbientLight(0xffffff, 0.62)); var dl = new T.DirectionalLight(0xffffff, 0.6); dl.position.set(0.5, 1, 0.7); scene.add(dl);
    var d2 = new T.DirectionalLight(0xffffff, 0.25); d2.position.set(-0.6, 0.3, -0.5); scene.add(d2);
    var grp = new T.Group(); scene.add(grp);
    three = { T: T, renderer: renderer, scene: scene, cam: cam, grp: grp, host: host, tgt: new T.Vector3(), az: -0.9, pol: 1.05, dist: 120, dirty: true };
    //  궤도 조작 (끌기 = 돌리기 · 오른쪽/Shift 끌기 = 옮기기 · 휠 = 확대) — 따로 받는 파일 없이
    var drag = null, dom = renderer.domElement;
    dom.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    dom.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey }; try { dom.setPointerCapture(e.pointerId); } catch (x) {} });
    dom.addEventListener('pointerup', function () { drag = null; });
    dom.addEventListener('pointermove', function (e) {
      if (!drag) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      if (drag.pan) { var k = three.dist * 0.0016, right = new T.Vector3(), up = new T.Vector3(); cam.matrixWorld.extractBasis(right, up, new T.Vector3()); three.tgt.addScaledVector(right, -dx * k).addScaledVector(up, dy * k); }
      else { three.az -= dx * 0.006; three.pol = clamp(three.pol - dy * 0.006, 0.05, Math.PI - 0.05); }
      three.dirty = true;
    });
    dom.addEventListener('wheel', function (e) { e.preventDefault(); three.dist = clamp(three.dist * (e.deltaY > 0 ? 1.12 : 0.89), 1, 8000); three.dirty = true; }, { passive: false });
    var ro = function () { var W = host.clientWidth, H = host.clientHeight; if (!W || !H) return; renderer.setSize(W, H); cam.aspect = W / H; cam.updateProjectionMatrix(); three.dirty = true; };
    window.addEventListener('resize', ro); three.resize = ro;
    (function loop() {
      if (!three || !document.body.contains(dom)) return;   // 화면이 치워지면 멈춘다
      if (three.dirty && host.offsetParent) {
        var s = Math.sin(three.pol), p = three.tgt;
        cam.position.set(p.x + three.dist * s * Math.sin(three.az), p.y + three.dist * Math.cos(three.pol), p.z + three.dist * s * Math.cos(three.az));
        cam.lookAt(p); renderer.render(scene, cam); three.dirty = false;
      }
      requestAnimationFrame(loop);
    })();
  }
  function label(text, color) {
    var T = three.T, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 256; c.height = 96;
    g.font = '600 44px Inter, Pretendard, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(255,255,255,0.92)'; var w = g.measureText(text).width + 36; g.fillRect((256 - w) / 2, 14, w, 68);
    g.strokeStyle = color; g.lineWidth = 4; g.strokeRect((256 - w) / 2, 14, w, 68); g.fillStyle = color; g.fillText(text, 128, 50);
    var sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, sizeAttenuation: false })); sp.renderOrder = 10; return sp;
  }
  function view(name) {
    if (!three) return;
    var v = { ISO: [-0.9, 1.05], TOP: [0, 0.06], SIDE: [0, Math.PI / 2 - 0.03], FRONT: [-Math.PI / 2, Math.PI / 2 - 0.08] }[name]; if (!v) return;
    three.az = v[0]; three.pol = v[1]; three.dirty = true;
  }
  //  외곽(2D) 을 틀(frame = 원점 o · 가로 x · 세로 y)들을 따라 이어 만든 덩어리. 양 끝은 막는다.
  function loft(poly, frames) {
    var T = three.T, m = poly.length, pos = [], idx = [], f, i, j;
    for (f = 0; f < frames.length; f++) { var F = frames[f]; for (i = 0; i < m; i++) pos.push(F.o[0] + F.x[0] * poly[i][0] + F.y[0] * poly[i][1], F.o[1] + F.x[1] * poly[i][0] + F.y[1] * poly[i][1], F.o[2] + F.x[2] * poly[i][0] + F.y[2] * poly[i][1]); }
    for (f = 0; f + 1 < frames.length; f++) for (i = 0; i < m; i++) { j = (i + 1) % m; var a = f * m + i, b = f * m + j, c2 = (f + 1) * m + i, d = (f + 1) * m + j; idx.push(a, b, c2, b, d, c2); }
    var tri = T.ShapeUtils.triangulateShape(poly.map(function (p) { return new T.Vector2(p[0], p[1]); }), []), last = (frames.length - 1) * m;
    tri.forEach(function (t) { idx.push(t[0], t[1], t[2], last + t[0], last + t[2], last + t[1]); });
    var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    geo = geo.toNonIndexed(); geo.computeVertexNormals(); return geo;   // 면마다 따로 — 모서리가 또렷하게
  }
  function draw3d(fit, c) {
    if (!three) return;
    var T = three.T, g = three.grp; c = c || calc();
    while (g.children.length) { var o = g.children.pop(); if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }
    if (!c.L) { three.dirty = true; return; }
    var mat = function (col, op) { return new T.MeshPhongMaterial({ color: col, side: T.DoubleSide, shininess: 8, transparent: op < 1, opacity: op }); };
    var add = function (geo, col, op, edge) { g.add(new T.Mesh(geo, mat(col, op == null ? 1 : op))); if (edge) g.add(new T.LineSegments(new T.EdgesGeometry(geo, 28), new T.LineBasicMaterial({ color: 0x475569 }))); };
    var line = function (pts, col) { g.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: col }))); };
    var V = function (p) { return new T.Vector3(p.x, p.y, p.z); };
    var n = clamp(Math.ceil(c.L / (c.R ? 1 : 5)), 2, 800), frames = [], cl = [], minY = Infinity, pts = [];
    for (var i = 0; i <= n; i++) { var p = c.at(c.L * i / n); frames.push({ o: [p.x, p.y, p.z], x: [-Math.sin(p.th), 0, Math.cos(p.th)], y: [0, 1, 0] }); cl.push(new T.Vector3(p.x, p.y + 0.03, p.z)); minY = Math.min(minY, p.y); }
    [-c.W / 2, c.W / 2].forEach(function (o) { for (var k = 0; k <= n; k += Math.max(1, Math.floor(n / 40))) pts.push(V(c.pt(c.L * k / n, o))); pts.push(V(c.pt(c.L, o))); });
    var pr = profiles(c);
    if (layers.slab) add(loft(pr.slab, frames), 0xc3ccd8, 1, !c.R);
    if (layers.pave && pr.pave) add(loft(pr.pave, frames), 0x4b5563, 1, false);
    if (layers.barrier) [pr.bl, pr.br].forEach(function (b) { if (b) add(loft(b, frames), 0xe2e8f0, 1, !c.R); });
    if (layers.girder) c.girders.forEach(function (gd) {
      var hx = Math.sqrt(gd.d[0] * gd.d[0] + gd.d[2] * gd.d[2]) || 1, x = [-gd.d[2] / hx, 0, gd.d[0] / hx];
      add(loft(c.sec.poly, [{ o: [gd.a.x, gd.a.y, gd.a.z], x: x, y: [0, 1, 0] }, { o: [gd.b.x, gd.b.y, gd.b.z], x: x, y: [0, 1, 0] }]), 0xf1f5f9, 1, true);
    });
    if (layers.xbeam) {   // 가로보 : 받침 위 + 지간 안 — 이웃한 두 거더의 복부 사이 (복부 높이만큼)
      var s = c.sec, top = -(s.Tt + s.Ht), bot = -(s.H - s.Tb - s.Hb), rect = [[-c.xthk / 2, bot], [c.xthk / 2, bot], [c.xthk / 2, top], [-c.xthk / 2, top]];
      c.spans.forEach(function (len, k) {
        var gs = c.girders.filter(function (q) { return q.span === k; }); if (gs.length < 2) return;
        var ts = [c.bo / gs[0].L, 1 - c.bo / gs[0].L]; for (var q = 1; q <= c.xmid; q++) ts.push(q / (c.xmid + 1));
        ts.forEach(function (t) {
          var fr = gs.map(function (gd) { var hx = Math.sqrt(gd.d[0] * gd.d[0] + gd.d[2] * gd.d[2]) || 1, tt = clamp(t, 0, 1) * gd.L; return { o: [gd.a.x + gd.d[0] * tt, gd.a.y + gd.d[1] * tt, gd.a.z + gd.d[2] * tt], x: [gd.d[0] / hx, 0, gd.d[2] / hx], y: [0, 1, 0] }; });
          add(loft(rect, fr), 0xd5dde7, 1, false);
        });
      });
    }
    var ground = minY - c.drop - c.sec.H - Math.max(5, c.L * 0.06);
    if (layers.align) {
      line(cl, 0xdc2626);
      c.sup.forEach(function (p) {
        var abut = p.name.charAt(0) === 'A', col = abut ? 0x0f766e : 0x1d4ed8, a = c.pt(p.rel, -c.W / 2, 0.03), b = c.pt(p.rel, c.W / 2, 0.03);
        line([V(a), V(b)], col); line([new T.Vector3(p.x, p.y - c.drop - c.sec.H, p.z), new T.Vector3(p.x, ground, p.z)], col);
        var sp = label(p.name, abut ? '#0f766e' : '#1d4ed8'), up = Math.max(c.deck.lh, c.deck.rh) + Math.max(1.2, c.L * 0.015); sp.scale.set(0.128, 0.048, 1); sp.position.set(p.x, p.y + up, p.z); g.add(sp);
      });
    }
    var box = new T.Box3().setFromPoints(pts), ctr = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3()), span = Math.max(size.x, size.z, 10);
    var grid = new T.GridHelper(Math.ceil(span * 1.4 / 10) * 10, Math.ceil(span * 1.4 / 10), 0x94a3b8, 0xdbe2ea); grid.position.set(ctr.x, ground, ctr.z); g.add(grid);
    if (fit) { three.tgt.set(ctr.x, (ctr.y + ground) / 2, ctr.z); three.dist = span * 1.5 + 12; }
    three.dirty = true;
  }

  // ── 스타일 (이 화면 것만 — 레이아웃 CSS 는 건드리지 않는다) ─────────────────
  var CSS = '.bb-root{font-family:"Inter","Pretendard",system-ui,sans-serif;color:#0f172a;font-size:13px}' +
    '.bb-bar{display:flex;align-items:center;gap:12px;padding:10px 14px;border:1px solid #e2e8f0;border-radius:10px;background:#fff;margin-bottom:10px}' +
    '.bb-logo{font-size:17px;letter-spacing:-.2px}.bb-sub{color:#64748b;font-size:12.5px;flex:1}' +
    '.bb-name{border:1px solid #cbd5e1;border-radius:6px;padding:5px 9px;font:inherit;width:200px}' +
    '.bb-lite{border:1px solid #cbd5e1;background:#fff;border-radius:6px;padding:5px 10px;font:inherit;font-size:12px;color:#475569;cursor:pointer}.bb-lite:hover{background:#f1f5f9}' +
    '.bb-grid{display:grid;grid-template-columns:210px minmax(320px,400px) minmax(0,1fr);gap:10px;align-items:start}' +
    '.bb-left,.bb-mid,.bb-right{border:1px solid #e2e8f0;border-radius:10px;background:#fff}' +
    '.bb-left{padding:8px}.bb-group{font-size:11px;font-weight:700;color:#64748b;letter-spacing:.3px;padding:10px 8px 5px}' +
    '.bb-step{display:flex;align-items:center;gap:9px;width:100%;border:0;background:none;padding:8px;border-radius:8px;cursor:pointer;text-align:left;font:inherit;color:inherit}' +
    '.bb-step:hover{background:#f1f5f9}.bb-step.active{background:#eff6ff;box-shadow:inset 3px 0 0 #2563eb}' +
    '.bb-no{flex:0 0 22px;height:22px;border-radius:50%;background:#e2e8f0;color:#334155;font-size:11.5px;font-weight:700;display:flex;align-items:center;justify-content:center}' +
    '.bb-step.active .bb-no{background:#2563eb;color:#fff}.bb-nm{flex:1;font-weight:600;line-height:1.25}.bb-nm small{display:block;font-weight:400;color:#94a3b8;font-size:11px}' +
    '.bb-st{font-size:10.5px;color:#94a3b8;white-space:nowrap}.bb-st-link{color:#0f766e}' +
    '.bb-mid{padding:14px 16px;max-height:calc(100vh - 170px);min-height:480px;overflow:auto}.bb-mid h2{font-size:16px;margin:0 0 4px}.bb-mid h2 small{font-weight:400;color:#94a3b8;font-size:12px}' +
    '.bb-desc{color:#64748b;font-size:12.5px;margin:0 0 12px;line-height:1.5}.bb-card{border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;margin-bottom:10px}' +
    '.bb-card h3{font-size:12.5px;margin:0 0 8px;color:#334155}.bb-card h3 small{font-weight:400;color:#94a3b8}' +
    '.bb-f{display:grid;grid-template-columns:128px minmax(0,1fr) 26px;align-items:center;gap:4px 8px;margin-bottom:6px}.bb-f span{color:#334155}.bb-f em{font-style:normal;color:#94a3b8;font-size:12px}' +
    '.bb-f input,.bb-f select{border:1px solid #cbd5e1;border-radius:6px;padding:5px 8px;font:inherit;width:100%;box-sizing:border-box;background:#fff}.bb-f input:focus,.bb-f select:focus{outline:2px solid #bfdbfe;border-color:#2563eb}' +
    '.bb-f small{grid-column:2 / 4;color:#94a3b8;font-size:11px;margin-top:-3px}' +
    '.bb-t{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums}.bb-t th{background:#f1f5f9;padding:5px 6px;text-align:right;font-weight:600;color:#475569;white-space:nowrap;position:sticky;top:0}.bb-t td{padding:4px 6px;text-align:right;border-bottom:1px solid #f1f5f9;white-space:nowrap}' +
    '.bb-t th:first-child,.bb-t td:first-child{text-align:left}.bb-t td small{color:#94a3b8}.bb-sum{margin-top:8px;color:#475569;font-size:12px;line-height:1.5}.bb-scroll{max-height:260px;overflow:auto;border:1px solid #f1f5f9;border-radius:6px}' +
    '.bb-warn{margin-top:6px;color:#b45309;background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:5px 8px;font-size:12px}' +
    '.bb-note{color:#94a3b8;font-size:11.5px;line-height:1.5;margin:4px 0 0}.bb-soon{border:1px dashed #cbd5e1;border-radius:8px;padding:14px;color:#475569;line-height:1.6;margin:10px 0}.bb-soon b{color:#0f172a}.bb-soon ul{margin:6px 0 0;padding-left:18px}' +
    '.bb-btn{margin-top:8px;border:1px solid #2563eb;background:#2563eb;color:#fff;border-radius:6px;padding:6px 12px;font:inherit;font-weight:600;cursor:pointer}' +
    '.bb-right{padding:0;overflow:hidden}.bb-view-bar{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-bottom:1px solid #e2e8f0;font-weight:600;font-size:12.5px;color:#334155}' +
    '.bb-vbtns button{border:1px solid #cbd5e1;background:#fff;border-radius:5px;padding:3px 8px;font:inherit;font-size:11px;font-weight:600;color:#475569;cursor:pointer;margin-left:4px}.bb-vbtns button:hover{background:#f1f5f9}' +
    '.bb-layers{display:flex;flex-wrap:wrap;gap:4px 14px;padding:6px 12px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#475569}.bb-layers label{cursor:pointer;white-space:nowrap}' +
    '.bb-view{position:relative;height:calc(100vh - 285px);min-height:420px;background:#f4f6f9}.bb-view canvas{display:block;touch-action:none;cursor:grab}' +
    '.bb-view-msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#94a3b8}.bb-hint{padding:6px 12px;border-top:1px solid #e2e8f0;color:#94a3b8;font-size:11px}' +
    '@media (max-width:1000px){.bb-grid{grid-template-columns:1fr}.bb-mid{max-height:none;min-height:0}.bb-view{height:420px}}';

  window.BRIBIM = {
    model: model,
    calc: calc,
    mount: function (rootId) {
      root = el(rootId); if (!root) return;
      var st = el('bbStyle'); if (!st) { st = document.createElement('style'); st.id = 'bbStyle'; document.head.appendChild(st); } st.textContent = CSS;
      load(); three = null; root.innerHTML = html();
      root.addEventListener('click', function (ev) {
        var b = ev.target.closest ? ev.target.closest('[data-step],[data-view],[data-go],[data-act]') : null; if (!b) return;
        if (b.hasAttribute('data-step')) show(b.getAttribute('data-step'));
        else if (b.hasAttribute('data-view')) view(b.getAttribute('data-view'));
        else if (b.hasAttribute('data-go') && typeof window.showPage === 'function') window.showPage(b.getAttribute('data-go'));
        else if (b.getAttribute('data-act') === 'reset') { ['align', 'section', 'girder', 'deck'].forEach(function (g) { Object.keys(DEF[g]).forEach(function (k) { model[g][k] = DEF[g][k]; }); }); save(); show(cur); draw3d(true); }
      });
      root.addEventListener('input', function (ev) { if (ev.target && ev.target.id === 'bbName') { model.name = ev.target.value; save(); } else if (ev.target && ev.target.tagName === 'INPUT' && ev.target.type === 'text') onInput(ev); });
      root.addEventListener('change', function (ev) { if (ev.target && (ev.target.tagName === 'SELECT' || ev.target.type === 'checkbox')) onInput(ev); });
      show(cur);
      loadThree(function (ok) {
        var msg = el('bbViewMsg');
        if (!ok) { if (msg) msg.textContent = '3D 를 불러오지 못했습니다 (three.js 를 받을 수 없음). 입력과 표 · 횡단면 그림은 그대로 쓸 수 있습니다.'; return; }
        if (msg) msg.parentNode.removeChild(msg);
        init3d(); draw3d(true);
      });
    },
    //  다른 화면에 갔다 돌아왔을 때 — 크기를 다시 재고 한 번 그린다
    wake: function () { if (three && three.resize) three.resize(); }
  };
})();
