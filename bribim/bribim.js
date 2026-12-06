/*  bribim.js — BriBIM (콘크리트 교량 BIM).  2026-12-03 첫 판 · 12-04 상부 네 단계 · 12-04 화면을 PLATE3D 꼴로.
 *
 *  화면 (PLATE3D 와 같은 구성 — 사용자 2026-12-04) :
 *    위   도구줄 (File · View · 보이는 층 · Example)
 *    왼쪽 목록 (선형 · 지점 · 거더 단면 · 거더 · 바닥판 · 수량)  — 3D 창과 높이가 같다
 *    오른쪽 3D 창
 *    세부 입력 = 목록의 줄을 누르면 뜨는 창 (그림 + 입력 칸 + 계산값)
 *
 *  범위 : 우선 상부까지만 — 선형 → 단면 → 거더 배치 → 바닥판 · 부대시설.  (하부 = PIER, 철근 = REBAR 화면에서 따로)
 *  첫 형식 : PSC 빔교 (I형 거더 여러 개 + 슬래브). 거더는 지간마다 곧은 단순보, 바닥판은 선형을 따라간다.
 *
 *  이 파일은 공개(화면)다. 계산 엔진은 여기 없다 — 들어 있는 것은 그리기용 기하와 개략 수량뿐.
 *  들머리 : window.BRIBIM.mount(rootId)   ·   모델 : window.BRIBIM.model
 *  좌표(3D) : x = 진행 방향 · y = 위 · z = 오른쪽(+) / 왼쪽(−).  단위 m.  단면 · 두께 입력은 mm.
 */
(function () {
  'use strict';
  var THREE_URLS = ['https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js', 'https://unpkg.com/three@0.128.0/build/three.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'];
  var STORE_KEY = 'bribim.model.v2';

  // ── 모델 ──────────────────────────────────────────────────────────────────
  //  section 의 미리 넣은 치수는 **예시값**이다 — 표준도 값이 아니다.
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
  var EXAMPLE = { name: '예제 — 곡선 3경간', align: { sta0: 1200, spans: '35 + 45 + 35', R: 250, turn: 'L', grade: 2.0, el0: 62.5, cross: 3.0, width: 12.4 },
                  section: PRESETS['I 2400'], girder: { n: 6, spacing: 2.1, offset: 0, gap: 0.05, bearing: 0.4, xmid: 2, xthk: 300 }, deck: { slab: 240, haunch: 60, pave: 80, lw: 450, lh: 1000, rw: 450, rh: 1000 } };
  var GROUPS = ['align', 'section', 'girder', 'deck'];
  var model = JSON.parse(JSON.stringify(DEF));
  var layers = { align: true, girder: true, xbeam: true, slab: true, pave: true, barrier: true };
  var LAYER_NAMES = [['align', '선형'], ['girder', '거더'], ['xbeam', '가로보'], ['slab', '바닥판'], ['pave', '포장'], ['barrier', '방호벽']];
  var COL = { girder: '#eef2f6', xbeam: '#c9d2dd', slab: '#b9c3cf', pave: '#4b5563', barrier: '#dfe5ec', cl: '#f87171', abut: '#2dd4bf', pier: '#60a5fa' };
  var folds = { sup: false, bear: true };
  var root = null, three = null, editing = null;

  function el(id) { return document.getElementById(id); }
  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function num(v, d) { var x = parseFloat(String(v).replace(/,/g, '')); return isFinite(x) ? x : d; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function f1(v) { return (Math.round(v * 10) / 10).toFixed(1); }
  function f2(v) { return (Math.round(v * 100) / 100).toFixed(2); }
  function f3(v) { return (Math.round(v * 1000) / 1000).toFixed(3); }
  function staTxt(s) { var k = Math.floor(s / 1000), m = s - k * 1000; return k + '+' + (m < 100 ? (m < 10 ? '00' : '0') : '') + f2(m); }
  function save() { try { window.localStorage.setItem(STORE_KEY, JSON.stringify(model)); } catch (e) { /* 저장 못 해도 그대로 쓴다 */ } }
  function take(m) {   // 바깥에서 온 값(저장 · 파일 · 예제)을 모델에 — 아는 칸만 받는다
    if (!m || typeof m !== 'object') return false;
    GROUPS.forEach(function (g) { if (m[g] && typeof m[g] === 'object') Object.keys(DEF[g]).forEach(function (k) { if (m[g][k] != null && typeof m[g][k] !== 'object') model[g][k] = m[g][k]; }); });
    if (typeof m.name === 'string') model.name = m.name.slice(0, 80);
    return true;
  }
  function load() { try { var s = window.localStorage.getItem(STORE_KEY); if (s) take(JSON.parse(s)); } catch (e) { /* 깨진 저장값은 버린다 */ } }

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
    var sup = [], acc = 0, i;
    for (i = 0; i <= sp.length; i++) { var p = at(acc); p.name = i === 0 ? 'A1' : (i === sp.length ? 'A2' : 'P' + i); p.rel = acc; p.sta = num(a.sta0, 0) + acc; sup.push(p); if (i < sp.length) acc += sp[i]; }
    //  단면 (mm → m)
    var S = model.section, mm = function (k, lo, hi) { return clamp(num(S[k], DEF.section[k]), lo, hi) / 1000; };
    var H = mm('H', 300, 6000), Bt = mm('Bt', 200, 4000), Tt = mm('Tt', 50, 1000), Ht = mm('Ht', 0, 1000), Tw = mm('Tw', 80, 2000), Bb = mm('Bb', 150, 4000), Tb = mm('Tb', 50, 1500), Hb = mm('Hb', 0, 1500);
    Tw = Math.min(Tw, Bt, Bb); if (Tt + Ht + Tb + Hb > H * 0.95) { var kk = H * 0.95 / (Tt + Ht + Tb + Hb); Tt *= kk; Ht *= kk; Tb *= kk; Hb *= kk; }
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
    var LgSum = 0; girders.forEach(function (g2) { LgSum += g2.L; });
    var over = { l: W / 2 + offs[0] - Bt / 2, r: W / 2 - offs[n - 1] - Bt / 2 };   // 바닥판 끝에서 바깥 거더 플랜지 끝까지 (내민 길이)
    return { spans: sp, L: L, R: R, W: W, e: e, g: g, at: at, pt: pt, crossY: crossY, sup: sup, sec: sec, deck: deck, drop: drop, n: n, spc: spc, offs: offs, gap: gap, bo: bo, xmid: xmid, xthk: xthk, girders: girders, bearings: bearings, Lg: LgSum, over: over };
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
  function qtyRows(c) {
    var pr = profiles(c);
    return [['거더', c.sec.A, c.Lg, 'girder'], ['바닥판', areaOf(pr.slab), c.L, 'slab'], ['포장', pr.pave ? areaOf(pr.pave) : 0, c.L, 'pave'], ['방호벽 (왼쪽)', pr.bl ? areaOf(pr.bl) : 0, c.L, 'barrier'], ['방호벽 (오른쪽)', pr.br ? areaOf(pr.br) : 0, c.L, 'barrier']];
  }

  // ── 화면 틀 ───────────────────────────────────────────────────────────────
  function html() {
    return '<div class="bb-root">' +
      '<div class="bb-bar">' +
      '  <span class="bb-menu"><button type="button" class="accent" data-menu="file">File <span class="car">&#9662;</span></button><span class="bb-drop" data-drop="file">' +
      '    <button type="button" data-act="reset">처음 값으로</button><button type="button" data-act="savejson">파일로 저장 (.json)</button><button type="button" data-act="openjson">파일 열기 (.json)</button></span></span>' +
      '  <span class="bb-menu"><button type="button" data-menu="view">View <span class="car">&#9662;</span></button><span class="bb-drop" data-drop="view">' +
      ['ISO', 'TOP', 'SIDE', 'FRONT'].map(function (v) { return '<button type="button" data-view="' + v + '">' + v + '</button>'; }).join('') + '<button type="button" data-act="fit">화면에 맞춤</button></span></span>' +
      '  <i class="sep"></i>' +
      LAYER_NAMES.map(function (l) { return '<label class="chk"><input type="checkbox" data-layer="' + l[0] + '"' + (layers[l[0]] ? ' checked' : '') + '> ' + l[1] + '</label>'; }).join('') +
      '  <input class="bb-name" id="bbName" value="' + esc(model.name) + '" spellcheck="false" title="교량 이름">' +
      '  <button type="button" class="guide ex" data-act="example">Example</button>' +
      '  <input type="file" id="bbFile" accept=".json,application/json" style="display:none">' +
      '</div>' +
      '<div class="bb-body"><aside class="bb-side" id="bbSide"></aside>' +
      '<div class="bb-view" id="bbView"><div class="bb-view-msg" id="bbViewMsg">3D 를 불러오는 중…</div></div></div>' +
      '<div class="bb-pv" id="bbPv" style="display:none"><div class="bb-win" role="dialog"><header><b id="bbPvTitle"></b><span id="bbPvSub"></span><button type="button" class="pvbtn" data-act="closeedit" title="닫기 (Esc)">닫기 ✕</button></header>' +
      '<div class="bb-win-body"><div class="bb-form" id="bbForm"></div><div class="bb-fig" id="bbFig"></div></div></div></div>' +
      '</div>';
  }

  // ── 왼쪽 목록 ─────────────────────────────────────────────────────────────
  function sw(col) { return '<i class="sw" style="background:' + col + '"></i>'; }
  // PLATE3D 목록과 같은 머리줄 : 동그라미 안 화살표 · 이름 · (개수) · — 도움말. 줄 전체가 접기 단추다
  var ICON_FOLD = '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6.9" stroke="currentColor" stroke-width="1.25"/><path d="M5.1 6.7 8 9.6l2.9-2.9" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function sect(key, title, count, hint, rows) {
    var shut = !!folds[key];
    return '<table class="' + (shut ? 'shut' : '') + '"><tr class="ghead"><td colspan="3" class="sechd" data-fold="' + key + '" title="목록 접기 · 펴기"><span class="fold' + (shut ? ' shut' : '') + '">' + ICON_FOLD + '</span>' +
           '<span class="sname">' + title + '</span>' + (count != null ? '<span class="scount">(' + count + ')</span>' : '') + (hint ? '<span class="shint">— ' + hint + '</span>' : '') + '</td></tr>' + rows + '</table>';
  }
  function row(edit, a, b, c2) { return '<tr' + (edit ? ' class="pick" data-edit="' + edit + '"' : '') + '><td class="bid">' + a + '</td><td class="num">' + (b || '') + '</td><td class="mat">' + (c2 || '') + '</td></tr>'; }
  function renderSide(c) {
    var side = el('bbSide'); if (!side) return; c = c || calc();
    var warn = c.L ? ((c.over.l < 0 || c.over.r < 0) ? '바깥 거더가 바닥판 밖으로 나간다' : '') : '지간 구성을 넣으세요';
    var h = '<div class="bb-result ' + (warn ? 'warn' : 'ok') + '"><b>' + (warn ? '! 확인' : '✓ Succeed') + '</b> · ' + esc(model.name) + '<br>PSC 빔교 · 지간 ' + c.spans.length + ' · 길이 ' + f2(c.L) + ' m · 거더 ' + c.girders.length + ' · 받침 ' + c.bearings.length + (warn ? '<br>' + warn : '') + '</div>';
    h += sect('align', '선형', 1, '줄을 눌러 입력', row('align', sw(COL.cl) + '중심선', f2(c.L) + ' m', c.R ? 'R ' + f1(c.R) : '직선') + row('align', '<i class="sw none"></i>종단 · 횡단', f2(c.g * 100) + ' %', '교폭 ' + f2(c.W)), 'align');
    h += sect('sup', '지점', c.sup.length, '', c.sup.map(function (p) { return row('align', sw(p.name.charAt(0) === 'A' ? COL.abut : COL.pier) + p.name, staTxt(p.sta), 'EL ' + f2(p.y)); }).join(''), 'align');
    h += sect('section', '거더 단면', 1, '줄을 눌러 입력', row('section', sw(COL.girder) + esc(model.section.preset), 'H ' + Math.round(c.sec.H * 1000), f3(c.sec.A) + ' m²'), 'section');
    h += sect('girder', '거더 배치', c.girders.length, '줄을 눌러 입력',
      c.offs.map(function (o, j) { var gs = c.girders.filter(function (g) { return g.j === j; }), Ls = 0; gs.forEach(function (g) { Ls += g.L; }); return row('girder', sw(COL.girder) + 'G' + (j + 1), (o >= 0 ? '+' : '') + f2(o), f2(Ls) + ' m'); }).join('') +
      row('girder', sw(COL.xbeam) + '가로보', '지간마다 ' + (c.xmid + 2), Math.round(c.xthk * 1000) + ' mm'), 'girder');
    h += sect('bear', '받침', c.bearings.length, '하부로 넘길 값', c.bearings.slice().sort(function (p, q) { return p.sta - q.sta || p.o - q.o; }).map(function (b) { return row('girder', '<i class="sw none"></i>' + b.sup + (b.side ? ' <small>' + b.side.charAt(0) + '</small>' : '') + ' · ' + b.g, staTxt(b.sta), 'EL ' + f3(b.y)); }).join(''), 'girder');
    h += sect('deck', '바닥판 · 부대시설', null, '줄을 눌러 입력',
      row('deck', sw(COL.slab) + '슬래브', Math.round(c.deck.slab * 1000) + ' mm', '헌치 ' + Math.round(c.deck.haunch * 1000)) + row('deck', sw(COL.pave) + '포장', Math.round(c.deck.pave * 1000) + ' mm', '') +
      row('deck', sw(COL.barrier) + '방호벽 (왼쪽)', c.deck.lw ? Math.round(c.deck.lw * 1000) + '×' + Math.round(c.deck.lh * 1000) : '없음', '') + row('deck', sw(COL.barrier) + '방호벽 (오른쪽)', c.deck.rw ? Math.round(c.deck.rw * 1000) + '×' + Math.round(c.deck.rh * 1000) : '없음', ''), 'deck');
    var con = 0, q = qtyRows(c);
    h += sect('qty', '개략 수량', null, '단면적 × 길이', q.map(function (r) { var v = r[1] * r[2]; if (r[0] !== '포장') con += v; return row('', sw(COL[r[3]]) + r[0], f2(v) + ' m³', f3(r[1]) + ' m²'); }).join('') + row('', '<i class="sw none"></i><b>콘크리트 합</b>', '<b>' + f1(con) + ' m³</b>', '포장 빼고'));
    side.innerHTML = h;
  }

  // ── 세부 입력 창 ──────────────────────────────────────────────────────────
  function field(grp, key, label, unit, hint) {
    return '<label class="bb-f"><span>' + esc(label) + '</span><input type="text" spellcheck="false" data-g="' + grp + '" data-k="' + key + '" value="' + esc(model[grp][key]) + '">' + '<em>' + esc(unit || '') + '</em>' + (hint ? '<small>' + esc(hint) + '</small>' : '') + '</label>';
  }
  function card(title, body) { return '<div class="bb-card"><h3>' + title + '</h3>' + body + '</div>'; }
  var EDIT = {
    align: { title: '선형', sub: 'Alignment — 상부는 선형을 따라 만든다. 여기 값이 지점 · 거더 · 바닥판의 바탕이다', fig: 'alignfig', form: function () {
      var a = model.align;
      return card('지간', field('align', 'sta0', '시점 측점', 'm') + field('align', 'spans', '지간 구성', 'm', '예 : 30 + 35 + 30')) +
        card('평면선형', field('align', 'R', '곡선 반지름 R', 'm', '0 = 직선') + '<label class="bb-f"><span>곡선 방향</span><select data-g="align" data-k="turn"><option value="L"' + (a.turn === 'L' ? ' selected' : '') + '>왼쪽</option><option value="R"' + (a.turn === 'R' ? ' selected' : '') + '>오른쪽</option></select><em></em></label>') +
        card('종단선형', field('align', 'el0', '시점 계획고', 'm') + field('align', 'grade', '종단경사', '%', '+ = 오르막')) +
        card('횡단', field('align', 'width', '교폭', 'm') + field('align', 'cross', '편경사', '%', '직선 = 양쪽으로 내림 · 곡선 = 한쪽으로')) +
        card('지점 <small>(계산값)</small>', '<div data-out="sup"></div>') +
        '<p class="bb-note">이번 판 : 직선 또는 원곡선 하나 · 일정한 종단경사. 완화곡선 · 종단곡선 · 선형 파일 읽기는 다음에 넣는다.</p>';
    } },
    section: { title: '거더 단면', sub: 'Girder section — 이 단면이 지간마다 밀려 거더가 된다', fig: 'secfig', form: function () {
      var S = model.section;
      return card('형식', '<label class="bb-f"><span>미리 넣은 치수</span><select data-g="section" data-k="preset">' + Object.keys(PRESETS).concat(['직접 입력']).map(function (k) { return '<option' + (S.preset === k ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select><em></em><small>예시 치수다 — 표준도 값이 아니다</small></label>') +
        card('치수', field('section', 'H', '높이 H', 'mm') + field('section', 'Bt', '상부 플랜지 폭', 'mm') + field('section', 'Tt', '상부 플랜지 두께', 'mm') + field('section', 'Ht', '상부 헌치 높이', 'mm') +
          field('section', 'Tw', '복부 두께', 'mm') + field('section', 'Bb', '하부 플랜지 폭', 'mm') + field('section', 'Tb', '하부 플랜지 두께', 'mm') + field('section', 'Hb', '하부 헌치 높이', 'mm')) +
        card('단면 값 <small>(계산값)</small>', '<div data-out="secval"></div>') +
        '<p class="bb-note">이번 판 : I형 · T형(상부 플랜지를 넓힌 것). 박스 단면과 구간별 단면 변화는 다음에 넣는다.</p>';
    } },
    girder: { title: '거더 배치', sub: 'Girder layout — 거더는 지간마다 곧은 단순보 (곡선교도 거더는 곧고 바닥판만 휜다)', fig: 'xsec', form: function () {
      return card('배치', field('girder', 'n', '거더 수', '개') + field('girder', 'spacing', '거더 간격', 'm') + field('girder', 'offset', '중심에서 옮김', 'm', '+ = 오른쪽으로')) +
        card('거더 끝', field('girder', 'gap', '지점 중심 ~ 거더 끝', 'm') + field('girder', 'bearing', '거더 끝 ~ 받침 중심', 'm')) +
        card('가로보', field('girder', 'xmid', '지간 안 가로보 수', '개', '받침 위 가로보는 늘 놓는다') + field('girder', 'xthk', '가로보 두께', 'mm')) +
        card('거더 <small>(계산값)</small>', '<div data-out="gsum"></div>') + card('받침표 <small>(하부로 넘길 값)</small>', '<div data-out="bear"></div>');
    } },
    deck: { title: '바닥판 · 부대시설', sub: 'Deck · barriers — 선형을 따라간다. 계획고는 포장 윗면(중심선)', fig: 'xsec', form: function () {
      return card('바닥판', field('deck', 'slab', '슬래브 두께', 'mm') + field('deck', 'haunch', '거더 위 헌치', 'mm', '슬래브 밑면 ~ 거더 윗면 (거더 끝에서)') + field('deck', 'pave', '포장 두께', 'mm')) +
        card('왼쪽 방호벽 · 연석', field('deck', 'lw', '밑변 폭', 'mm', '0 = 없음') + field('deck', 'lh', '높이', 'mm', '연석이면 250 쯤')) +
        card('오른쪽 방호벽 · 연석', field('deck', 'rw', '밑변 폭', 'mm', '0 = 없음') + field('deck', 'rh', '높이', 'mm')) +
        card('개략 수량 <small>(계산값)</small>', '<div data-out="qty"></div>') + '<p class="bb-note">수량은 단면적 × 길이로 낸 개략값이다(가로보 · 거더 끝 블록 · 헌치는 뺐다).</p>';
    } }
  };
  //  그림 (어두운 바탕 — PLATE3D 의 미리보기 창과 같은 느낌)
  var INK = '#e2c9a0', FILL = 'rgba(226,201,160,0.16)', DIM = '#94a3b8', TXT = '#cbd5e1';
  function svg(W, H, body) { return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet">' + body + '</svg>'; }
  var OUT = {
    sup: function (c) {
      var h = '<table class="bb-t"><tr><th>지점</th><th>측점</th><th>지간 (m)</th><th>계획고 (m)</th><th>x (m)</th><th>z (m)</th></tr>';
      c.sup.forEach(function (p, i) { h += '<tr><td><b>' + p.name + '</b></td><td>' + staTxt(p.sta) + '</td><td>' + (i < c.spans.length ? f2(c.spans[i]) : '-') + '</td><td>' + f3(p.y) + '</td><td>' + f3(p.x) + '</td><td>' + f3(p.z) + '</td></tr>'; });
      return h + '</table><div class="bb-sum">교량 길이 <b>' + f2(c.L) + ' m</b> · 지간 ' + c.spans.length + '개 · 교각 ' + Math.max(0, c.spans.length - 1) + '기' + (c.R ? ' · R = ' + f2(c.R) + ' m' : ' · 직선') + '</div>';
    },
    secval: function (c) { var s = c.sec; return '<div class="bb-sum">단면적 <b>' + f3(s.A) + ' m²</b> · 도심 높이(밑면에서) ' + f3(s.yc) + ' m · 단위 무게(24.5 kN/m³) ' + f1(s.A * 24.5) + ' kN/m</div>'; },
    alignfig: function (c) {   // 위 = 평면 (위에서 본 모양) · 아래 = 종단 (측점 − 계획고)
      var W = 640, H = 460; if (!c.L) return svg(W, H, '<text x="' + W / 2 + '" y="' + H / 2 + '" fill="' + TXT + '" text-anchor="middle" font-size="14">지간 구성을 넣으세요</text>');
      var n = 60, i, cl = [], lf = [], rt = [], xs = [], zs = [];
      for (i = 0; i <= n; i++) { var s = c.L * i / n, p = c.at(s), a = c.pt(s, -c.W / 2), b = c.pt(s, c.W / 2); cl.push(p); lf.push(a); rt.push(b); xs.push(a.x, b.x); zs.push(a.z, b.z); }
      var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), z0 = Math.min.apply(null, zs), z1 = Math.max.apply(null, zs), PH = 270, K = Math.min((W - 80) / Math.max(x1 - x0, 1), (PH - 70) / Math.max(z1 - z0, 1));
      var X = function (x) { return 40 + ((W - 80) - (x1 - x0) * K) / 2 + (x - x0) * K; }, Z = function (z) { return 34 + ((PH - 70) - (z1 - z0) * K) / 2 + (z - z0) * K; };
      var path = function (pts) { return pts.map(function (q, k) { return (k ? 'L' : 'M') + X(q.x).toFixed(1) + ' ' + Z(q.z).toFixed(1); }).join(' '); };
      var g = '<text x="14" y="20" fill="' + DIM + '" font-size="11">평면 (위에서 봄 · 아래쪽이 오른쪽)</text><path d="' + path(lf) + ' ' + path(rt.slice().reverse()).replace('M', 'L') + ' Z" fill="' + FILL + '" stroke="' + INK + '" stroke-width="1.2"/><path d="' + path(cl) + '" fill="none" stroke="' + COL.cl + '" stroke-width="1.4" stroke-dasharray="7 4"/>';
      c.sup.forEach(function (p) { var a = c.pt(p.rel, -c.W / 2), b = c.pt(p.rel, c.W / 2), col = p.name.charAt(0) === 'A' ? COL.abut : COL.pier;
        g += '<line x1="' + X(a.x) + '" y1="' + Z(a.z) + '" x2="' + X(b.x) + '" y2="' + Z(b.z) + '" stroke="' + col + '" stroke-width="2"/><text x="' + X(a.x) + '" y="' + (Z(a.z) - 7) + '" fill="' + col + '" font-size="12" font-weight="700" text-anchor="middle">' + p.name + '</text>'; });
      //  종단
      var y0 = Math.min(c.sup[0].y, c.sup[c.sup.length - 1].y), y1 = Math.max(c.sup[0].y, c.sup[c.sup.length - 1].y), top = PH + 40, hh = H - top - 46, SX = function (s) { return 50 + s / c.L * (W - 100); }, SY = function (y) { return top + hh - (y1 > y0 ? (y - y0) / (y1 - y0) : 0.5) * hh; };
      g += '<line x1="0" y1="' + (PH + 8) + '" x2="' + W + '" y2="' + (PH + 8) + '" stroke="#3a4250" stroke-width="1"/><text x="14" y="' + (PH + 28) + '" fill="' + DIM + '" font-size="11">종단 (세로를 키워 그림) · 경사 ' + f2(c.g * 100) + ' %</text>';
      g += '<line x1="' + SX(0) + '" y1="' + SY(c.sup[0].y) + '" x2="' + SX(c.L) + '" y2="' + SY(c.sup[c.sup.length - 1].y) + '" stroke="' + INK + '" stroke-width="1.6"/>';
      c.sup.forEach(function (p) { var col = p.name.charAt(0) === 'A' ? COL.abut : COL.pier, x = SX(p.rel), y = SY(p.y);
        g += '<line x1="' + x + '" y1="' + y + '" x2="' + x + '" y2="' + (top + hh + 8) + '" stroke="' + col + '" stroke-width="1" stroke-dasharray="3 3"/><circle cx="' + x + '" cy="' + y + '" r="3.5" fill="' + col + '"/>' +
             '<text x="' + x + '" y="' + (y - 8) + '" fill="' + TXT + '" font-size="10.5" text-anchor="middle">' + f2(p.y) + '</text><text x="' + x + '" y="' + (top + hh + 22) + '" fill="' + DIM + '" font-size="10.5" text-anchor="middle">' + staTxt(p.sta) + '</text>'; });
      return svg(W, H, g);
    },
    secfig: function (c) {
      var s = c.sec, w = Math.max(s.Bt, s.Bb), W = 640, H = 460, K = Math.min(380 / w, 360 / s.H), X = function (x) { return W / 2 + x * K; }, Y = function (y) { return (H - s.H * K) / 2 - y * K; };
      var d = s.poly.map(function (p, i) { return (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); }).join(' ') + ' Z';
      var dim = function (x1, y1, x2, y2, t, dx, dy, anc) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + DIM + '" stroke-width="1"/><text x="' + ((x1 + x2) / 2 + (dx || 0)) + '" y="' + ((y1 + y2) / 2 + (dy || 0)) + '" font-size="12" fill="' + TXT + '" text-anchor="' + (anc || 'middle') + '">' + t + '</text>'; };
      var mmv = function (v) { return Math.round(v * 1000); };
      return svg(W, H, '<path d="' + d + '" fill="' + FILL + '" stroke="' + INK + '" stroke-width="1.6"/>' +
        dim(X(-s.Bt / 2), Y(0) - 14, X(s.Bt / 2), Y(0) - 14, mmv(s.Bt), 0, -6) + dim(X(-s.Bb / 2), Y(-s.H) + 16, X(s.Bb / 2), Y(-s.H) + 16, mmv(s.Bb), 0, 16) +
        dim(X(w / 2) + 26, Y(0), X(w / 2) + 26, Y(-s.H), 'H ' + mmv(s.H), 8, 4, 'start') + dim(X(-w / 2) - 22, Y(0), X(-w / 2) - 22, Y(-s.Tt), mmv(s.Tt), -6, 4, 'end') + dim(X(-w / 2) - 22, Y(-(s.H - s.Tb)), X(-w / 2) - 22, Y(-s.H), mmv(s.Tb), -6, 4, 'end') +
        '<text x="' + (X(s.Tw / 2) + 8) + '" y="' + Y(-s.H / 2) + '" font-size="12" fill="' + TXT + '">t ' + mmv(s.Tw) + '</text>' +
        '<circle cx="' + X(0) + '" cy="' + Y(-(s.H - s.yc)) + '" r="3" fill="' + COL.cl + '"/><text x="' + (X(0) - 8) + '" y="' + (Y(-(s.H - s.yc)) + 4) + '" font-size="11" fill="' + COL.cl + '" text-anchor="end">도심</text>');
    },
    xsec: function (c) {   // 횡단면 (바닥판 · 포장 · 방호벽 · 거더)
      var pr = profiles(c), s = c.sec, Wd = c.W, top = Math.max(c.deck.lh, c.deck.rh) + 0.25, bot = c.drop + s.H + Math.abs(c.crossY(Wd / 2)) + 0.45, W = 640, H = 460, K = Math.min((W - 60) / Wd, (H - 70) / (top + bot));
      var X = function (o) { return W / 2 + o * K; }, y00 = (H - 30 - (top + bot) * K) / 2, Y = function (h) { return y00 + (top - h) * K; }, path = function (p) { return p.map(function (q, i) { return (i ? 'L' : 'M') + X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1); }).join(' ') + ' Z'; };
      var g = '<path d="' + path(pr.slab) + '" fill="rgba(185,195,207,0.30)" stroke="' + INK + '" stroke-width="1.2"/>';
      if (pr.pave) g += '<path d="' + path(pr.pave) + '" fill="rgba(75,85,99,0.9)" stroke="#9ca3af" stroke-width="0.8"/>';
      [pr.bl, pr.br].forEach(function (b) { if (b) g += '<path d="' + path(b) + '" fill="' + FILL + '" stroke="' + INK + '" stroke-width="1.2"/>'; });
      c.offs.forEach(function (o, j) {
        var yg = c.crossY(o) - c.drop; g += '<path d="' + path(s.poly.map(function (p) { return [o + p[0], yg + p[1]]; })) + '" fill="' + FILL + '" stroke="' + INK + '" stroke-width="1.2"/>';
        g += '<text x="' + X(o) + '" y="' + (Y(yg - s.H) + 15) + '" font-size="11" fill="' + TXT + '" text-anchor="middle">G' + (j + 1) + '</text>';
      });
      for (var j = 0; j + 1 < c.offs.length; j++) { var ya = Y(c.crossY(c.offs[j]) - c.drop - s.H) + 30; g += '<line x1="' + X(c.offs[j]) + '" y1="' + ya + '" x2="' + X(c.offs[j + 1]) + '" y2="' + ya + '" stroke="' + DIM + '" stroke-width="1"/>' + (j === 0 ? '<text x="' + (X(c.offs[0]) + X(c.offs[1])) / 2 + '" y="' + (ya + 14) + '" font-size="11" fill="' + TXT + '" text-anchor="middle">@ ' + f2(c.spc) + '</text>' : ''); }
      g += '<line x1="' + X(0) + '" y1="6" x2="' + X(0) + '" y2="' + (H - 6) + '" stroke="' + COL.cl + '" stroke-width="1" stroke-dasharray="6 4"/>';
      g += '<line x1="' + X(-Wd / 2) + '" y1="' + (Y(top) - 4) + '" x2="' + X(Wd / 2) + '" y2="' + (Y(top) - 4) + '" stroke="' + DIM + '" stroke-width="1"/><text x="' + X(0) + '" y="' + (Y(top) - 10) + '" font-size="12" fill="' + TXT + '" text-anchor="middle">교폭 ' + f2(Wd) + ' m</text>';
      var warn = (c.over.l < 0 || c.over.r < 0) ? '<text x="' + W / 2 + '" y="' + (H - 12) + '" font-size="12" fill="#fbbf24" text-anchor="middle">바깥 거더가 바닥판 밖으로 나간다 — 거더 수 · 간격 · 교폭을 확인하세요</text>' :
        '<text x="' + W / 2 + '" y="' + (H - 12) + '" font-size="11" fill="' + DIM + '" text-anchor="middle">내민 길이 왼쪽 ' + f2(c.over.l) + ' / 오른쪽 ' + f2(c.over.r) + ' m</text>';
      return svg(W, H, g + warn);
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
      var h = '<table class="bb-t"><tr><th>부재</th><th>단면적 (m²)</th><th>길이 (m)</th><th>부피 (m³)</th></tr>', con = 0;
      qtyRows(c).forEach(function (r) { var v = r[1] * r[2]; if (r[0] !== '포장') con += v; h += '<tr><td><b>' + r[0] + '</b></td><td>' + f3(r[1]) + '</td><td>' + f2(r[2]) + '</td><td>' + f2(v) + '</td></tr>'; });
      return h + '</table><div class="bb-sum">콘크리트(포장 빼고) <b>' + f1(con) + ' m³</b></div>';
    }
  };
  function refresh() {   // 목록과, 열려 있는 창의 그림 · 계산값을 다시 채운다 (입력 칸은 건드리지 않는다 — 치던 글자가 안 날아가게)
    var c = calc(); renderSide(c);
    if (editing) { var E = EDIT[editing], fig = el('bbFig'), form = el('bbForm'); if (fig) fig.innerHTML = OUT[E.fig](c); if (form) Array.prototype.forEach.call(form.querySelectorAll('[data-out]'), function (n) { var k = n.getAttribute('data-out'); if (OUT[k]) n.innerHTML = OUT[k](c); }); }
    return c;
  }
  function openEdit(id) {
    var E = EDIT[id], pv = el('bbPv'); if (!E || !pv) return;
    editing = id; el('bbPvTitle').textContent = E.title; el('bbPvSub').textContent = E.sub; el('bbForm').innerHTML = E.form(); el('bbForm').scrollTop = 0;
    pv.style.display = 'flex'; refresh();
    var first = el('bbForm').querySelector('input[type=text]'); if (first) { try { first.focus(); first.select(); } catch (e) {} }
  }
  function closeEdit() { editing = null; var pv = el('bbPv'); if (pv) pv.style.display = 'none'; }
  function closeMenus() { Array.prototype.forEach.call(root.querySelectorAll('.bb-drop.open'), function (d) { d.classList.remove('open'); }); }
  function onInput(ev) {
    var t = ev.target; if (!t || !t.getAttribute) return;
    if (t.hasAttribute('data-layer')) { layers[t.getAttribute('data-layer')] = !!t.checked; draw3d(false); return; }
    var g = t.getAttribute('data-g'), k = t.getAttribute('data-k'); if (!g || !k || !model[g]) return;
    model[g][k] = t.value;
    if (g === 'section' && k === 'preset') { var p = PRESETS[t.value]; if (p) { Object.keys(p).forEach(function (q) { model.section[q] = p[q]; }); el('bbForm').innerHTML = EDIT.section.form(); } }
    else if (g === 'section') { model.section.preset = '직접 입력'; var ps = root.querySelector('[data-g="section"][data-k="preset"]'); if (ps) ps.value = '직접 입력'; }
    save(); draw3d(g === 'align' && (k === 'spans' || k === 'R' || k === 'turn' || k === 'width'), refresh());   // 교량 크기가 바뀌면 화면에 다시 맞춘다
  }
  function act(name) {
    if (name === 'reset' || name === 'example') {
      var src = name === 'reset' ? DEF : EXAMPLE; GROUPS.forEach(function (g) { Object.keys(DEF[g]).forEach(function (k) { model[g][k] = src[g][k] != null ? src[g][k] : DEF[g][k]; }); });
      model.section.preset = name === 'reset' ? DEF.section.preset : 'I 2400'; model.name = src.name; var nm = el('bbName'); if (nm) nm.value = model.name;
      save(); if (editing) openEdit(editing); draw3d(true, refresh());
    } else if (name === 'fit') { draw3d(true); }
    else if (name === 'closeedit') { closeEdit(); }
    else if (name === 'savejson') {
      try { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(model, null, 2)], { type: 'application/json' })); a.download = 'bribim_' + (model.name || 'bridge').replace(/[^0-9A-Za-z가-힣_-]+/g, '_') + '.json'; document.body.appendChild(a); a.click(); document.body.removeChild(a); } catch (e) {}
    } else if (name === 'openjson') { var fi = el('bbFile'); if (fi) { fi.value = ''; fi.click(); } }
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
  //  3D 창 높이 = 폭의 9/16 (창이 낮으면 남는 높이까지) · 왼쪽 목록은 그 높이와 같게 (PLATE3D 와 같은 규칙)
  function fit() {
    var v = el('bbView'), s = el('bbSide'); if (!v || !s || !v.offsetParent) return;
    var top = v.getBoundingClientRect().top + (window.pageYOffset || 0), avail = window.innerHeight - top - 13 - 22,   // 13 = 바깥 틀 아래 안쪽 여백 + 테두리
      stacked = window.innerWidth <= 900, h = Math.round(stacked ? clamp(v.clientWidth * 9 / 16, 300, 560) : Math.max(420, avail));   // 넓은 화면 = 창 아래 끝까지
    v.style.height = h + 'px'; s.style.height = stacked ? '' : h + 'px';
    if (three) { three.renderer.setSize(v.clientWidth, h); three.cam.aspect = v.clientWidth / h; three.cam.updateProjectionMatrix(); three.dirty = true; }
  }
  function init3d() {
    var host = el('bbView'); if (!host || !window.THREE) return;
    var T = window.THREE, w = host.clientWidth || 600, h = host.clientHeight || 420;
    var renderer = new T.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(w, h); renderer.setClearColor(0x15181c);
    host.appendChild(renderer.domElement);
    var scene = new T.Scene(), cam = new T.PerspectiveCamera(40, w / h, 0.1, 20000);
    scene.add(new T.AmbientLight(0xffffff, 0.55)); var dl = new T.DirectionalLight(0xffffff, 0.65); dl.position.set(0.5, 1, 0.7); scene.add(dl);
    var d2 = new T.DirectionalLight(0xffffff, 0.28); d2.position.set(-0.6, 0.3, -0.5); scene.add(d2);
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
    window.addEventListener('resize', fit);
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
    g.fillStyle = 'rgba(21,24,28,0.88)'; var w = g.measureText(text).width + 36; g.fillRect((256 - w) / 2, 14, w, 68);
    g.strokeStyle = color; g.lineWidth = 4; g.strokeRect((256 - w) / 2, 14, w, 68); g.fillStyle = color; g.fillText(text, 128, 50);
    var sp = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: true, depthWrite: false, sizeAttenuation: false })); return sp;   // 깊이를 따른다 — 위에서 보면 교량이 이름표를 가리고, 아래에서 보면 이름표가 앞에 온다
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
  function draw3d(fitView, c) {
    if (!three) return;
    var T = three.T, g = three.grp; c = c || calc();
    while (g.children.length) { var o = g.children.pop(); if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }
    if (!c.L) { three.dirty = true; return; }
    var mat = function (col) { return new T.MeshPhongMaterial({ color: new T.Color(col), side: T.DoubleSide, shininess: 6 }); };
    var add = function (geo, col, edge) { g.add(new T.Mesh(geo, mat(col))); if (edge) g.add(new T.LineSegments(new T.EdgesGeometry(geo, 28), new T.LineBasicMaterial({ color: 0x3f4a59 }))); };
    var line = function (pts, col) { g.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: new T.Color(col) }))); };
    var V = function (p) { return new T.Vector3(p.x, p.y, p.z); };
    var n = clamp(Math.ceil(c.L / (c.R ? 1 : 5)), 2, 800), frames = [], cl = [], minY = Infinity, pts = [];
    for (var i = 0; i <= n; i++) { var p = c.at(c.L * i / n); frames.push({ o: [p.x, p.y, p.z], x: [-Math.sin(p.th), 0, Math.cos(p.th)], y: [0, 1, 0] }); cl.push(new T.Vector3(p.x, p.y + 0.03, p.z)); minY = Math.min(minY, p.y); }
    [-c.W / 2, c.W / 2].forEach(function (o) { for (var k = 0; k <= n; k += Math.max(1, Math.floor(n / 40))) pts.push(V(c.pt(c.L * k / n, o))); pts.push(V(c.pt(c.L, o))); });
    var pr = profiles(c);
    if (layers.slab) add(loft(pr.slab, frames), COL.slab, !c.R);
    if (layers.pave && pr.pave) add(loft(pr.pave, frames), COL.pave, false);
    if (layers.barrier) [pr.bl, pr.br].forEach(function (b) { if (b) add(loft(b, frames), COL.barrier, !c.R); });
    if (layers.girder) c.girders.forEach(function (gd) {
      var hx = Math.sqrt(gd.d[0] * gd.d[0] + gd.d[2] * gd.d[2]) || 1, x = [-gd.d[2] / hx, 0, gd.d[0] / hx];
      add(loft(c.sec.poly, [{ o: [gd.a.x, gd.a.y, gd.a.z], x: x, y: [0, 1, 0] }, { o: [gd.b.x, gd.b.y, gd.b.z], x: x, y: [0, 1, 0] }]), COL.girder, true);
    });
    if (layers.xbeam) {   // 가로보 : 받침 위 + 지간 안 — 이웃한 두 거더의 복부 사이 (복부 높이만큼)
      var s = c.sec, top = -(s.Tt + s.Ht), bot = -(s.H - s.Tb - s.Hb), rect = [[-c.xthk / 2, bot], [c.xthk / 2, bot], [c.xthk / 2, top], [-c.xthk / 2, top]];
      c.spans.forEach(function (len, k) {
        var gs = c.girders.filter(function (q) { return q.span === k; }); if (gs.length < 2) return;
        var ts = [c.bo / gs[0].L, 1 - c.bo / gs[0].L]; for (var q = 1; q <= c.xmid; q++) ts.push(q / (c.xmid + 1));
        ts.forEach(function (t) {
          var fr = gs.map(function (gd) { var hx = Math.sqrt(gd.d[0] * gd.d[0] + gd.d[2] * gd.d[2]) || 1, tt = clamp(t, 0, 1) * gd.L; return { o: [gd.a.x + gd.d[0] * tt, gd.a.y + gd.d[1] * tt, gd.a.z + gd.d[2] * tt], x: [gd.d[0] / hx, 0, gd.d[2] / hx], y: [0, 1, 0] }; });
          add(loft(rect, fr), COL.xbeam, false);
        });
      });
    }
    var ground = minY - c.drop - c.sec.H - Math.max(5, c.L * 0.06);
    if (layers.align) {
      line(cl, COL.cl);
      c.sup.forEach(function (p) {
        var abut = p.name.charAt(0) === 'A', col = abut ? COL.abut : COL.pier, a = c.pt(p.rel, -c.W / 2, 0.03), b = c.pt(p.rel, c.W / 2, 0.03);
        line([V(a), V(b)], col); line([new T.Vector3(p.x, p.y - c.drop - c.sec.H, p.z), new T.Vector3(p.x, ground, p.z)], col);
        // 지점 이름은 구조물 위가 아니라 맨 아래 — 지점 선(교각 · 교대 자리) 아래 끝에 단다
        var sp = label(p.name, col); sp.scale.set(0.128, 0.048, 1); sp.position.set(p.x, ground - Math.max(1.0, c.L * 0.012), p.z); g.add(sp);
      });
    }
    var box = new T.Box3().setFromPoints(pts), ctr = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3()), span = Math.max(size.x, size.z, 10);
    var grid = new T.GridHelper(Math.ceil(span * 1.4 / 10) * 10, Math.ceil(span * 1.4 / 10), 0x475569, 0x262b33); grid.position.set(ctr.x, ground, ctr.z); g.add(grid);
    if (fitView) { three.tgt.set(ctr.x, (ctr.y + ground) / 2, ctr.z); three.dist = span * 1.35 + 12; }
    three.dirty = true;
  }

  // ── 스타일 (이 화면 것만 — 레이아웃 CSS 는 건드리지 않는다. 값은 PLATE3D 의 것을 따랐다) ──
  var CSS = '.bb-root{--dim:#2563eb;--line:#cbd5e1;--hair:#e2e8f0;font-family:"Inter","Pretendard",system-ui,sans-serif;color:#182430;font-size:13px;position:relative;background:#f8fafc;border:1px solid #e3e6ea;border-radius:8px;padding:12px}' +
    '.bb-root *{box-sizing:border-box}' +
    '.bb-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;background:#fff;border:1px solid var(--hair);border-radius:10px;padding:8px 12px}' +
    '.bb-bar .sep{width:1px;height:20px;background:var(--hair);margin:0 2px;flex:0 0 auto}' +
    '.bb-bar button{font:inherit;font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#334155;background:#fff;border:1px solid var(--line);border-radius:6px;padding:5px 12px;cursor:pointer;flex:0 0 auto;transition:background .12s,box-shadow .12s}' +
    '.bb-bar button:hover{background:#f1f5f9;box-shadow:0 2px 6px rgba(15,23,42,.12)}.bb-bar button.accent{background:var(--dim);border-color:var(--dim);color:#fff}.bb-bar .bb-menu>button{min-width:102px;font-size:12px;font-weight:600;text-transform:none;letter-spacing:0}.bb-menu .car{font-size:9px;margin-left:3px;opacity:.85}.bb-bar button.accent:hover{background:#1d4ed8}' +
    '.bb-bar button.guide{text-transform:none;letter-spacing:0;font-size:12px;font-weight:600;min-width:102px}.bb-bar button.guide.ex{color:#047857;border-color:#a7f3d0;background:#ecfdf5}.bb-bar button.guide.ex:hover{background:#d1fae5}' +
    '.bb-bar .chk{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:#475569;cursor:pointer;padding:5px 9px;border:1px solid var(--line);border-radius:6px;background:#fff;flex:0 0 auto}.bb-bar .chk:hover{background:#f1f5f9}' +
    '.bb-bar input[type=checkbox]{accent-color:var(--dim);cursor:pointer;margin:0}' +
    '.bb-name{margin-left:auto;border:1px solid var(--line);border-radius:6px;padding:5px 9px;font:inherit;font-size:12px;width:190px}' +
    '.bb-menu{position:relative;flex:0 0 auto}.bb-drop{display:none;position:absolute;left:0;top:calc(100% + 5px);z-index:30;background:#fff;border:1px solid var(--line);border-radius:8px;box-shadow:0 10px 28px rgba(15,23,42,.18);padding:6px;min-width:200px;flex-direction:column;gap:2px}' +
    '.bb-drop.open{display:flex}.bb-bar .bb-drop button{border:0;background:none;text-align:left;text-transform:none;letter-spacing:.02em;font-size:12.5px;font-weight:600;line-height:1.2;padding:11px 13px;width:100%;min-width:0}.bb-bar .bb-drop button:hover{box-shadow:none;background:#f1f5f9;color:#0f172a}' +
    '.bb-body{display:flex;gap:12px;padding-top:10px;align-items:flex-start}' +
    '.bb-side{width:320px;min-width:320px;height:480px;overflow-y:auto;background:#fff;border:1px solid var(--line);border-radius:10px;padding:11px 12px}.bb-side::-webkit-scrollbar{width:6px}.bb-side::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:4px}' +
    '.bb-result{border:1px solid;border-radius:8px;padding:8px 10px;font-size:11.5px;line-height:1.55;margin-bottom:10px}.bb-result.ok{border-color:#a7f3d0;background:#ecfdf5;color:#047857}.bb-result.warn{border-color:#fde68a;background:#fffbeb;color:#b45309}' +
    '.bb-side table{width:100%;border-collapse:collapse;margin-bottom:10px}.bb-side td{padding:5px 4px;border-bottom:1px solid #f1f5f9;font-size:12px;vertical-align:middle}' +
    '.bb-side tr.ghead td{color:#0f172a;font-size:12px;font-weight:600;border-bottom:1px solid var(--hair);padding:14px 0 6px}.bb-side table:first-of-type tr.ghead td{padding-top:4px}.bb-side tr.ghead td.sechd{cursor:pointer;-webkit-user-select:none;user-select:none}.bb-side tr.ghead td.sechd:hover .sname{color:#1d4ed8}.bb-side tr.ghead td.sechd:hover .fold{opacity:.72}' +
    '.bb-side .sname{color:#0f172a;text-transform:uppercase;letter-spacing:.02em}.bb-side .scount{color:var(--dim);font-weight:500;margin-left:5px}.bb-side .shint{color:var(--dim);font-weight:400;font-size:11px;margin-left:7px}.bb-side .fold{display:inline-block;margin-right:7px;vertical-align:-4px;color:#0f172a;transition:transform .12s}.bb-side .fold svg{display:block}.bb-side .fold.shut{transform:rotate(-90deg)}' +
    '.bb-side table.shut tr:not(.ghead){display:none}.bb-side tr.pick{cursor:pointer}.bb-side tr.pick:hover td{background:#eff6ff}' +
    '.bb-side td.bid{color:#0f172a;font-weight:600;white-space:nowrap}.bb-side td.bid small{color:#94a3b8;font-weight:400}.bb-side td.num{text-align:right;white-space:nowrap;color:#334155;font-variant-numeric:tabular-nums}.bb-side td.mat{text-align:right;color:#94a3b8;font-size:11px;white-space:nowrap}' +
    '.bb-side .sw{display:inline-block;width:15px;height:15px;border:1px solid var(--line);border-radius:3px;vertical-align:-3px;margin-right:7px}.bb-side .sw.none{border-color:transparent}' +
    '.bb-view{flex:1 1 auto;min-width:0;height:480px;position:relative;background:#15181c;border-radius:10px;overflow:hidden;outline:1px solid var(--line)}.bb-view canvas{display:block;touch-action:none;cursor:grab}' +
    '.bb-view-msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#94a3b8;padding:20px;text-align:center}' +
    '.bb-pv{position:fixed;inset:0;z-index:3000;background:rgba(15,23,42,.28);align-items:center;justify-content:center;padding:24px}' +
    '.bb-win{background:#fff;border-radius:12px;box-shadow:0 24px 60px rgba(15,23,42,.35);width:min(1120px,96vw);max-height:min(760px,92vh);display:flex;flex-direction:column;overflow:hidden}' +
    '.bb-win header{display:flex;align-items:center;gap:12px;padding:11px 16px;border-bottom:1px solid var(--hair);flex:0 0 auto}.bb-win header b{font-size:15px;color:#0f172a}.bb-win header span{flex:1;color:#64748b;font-size:12px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.pvbtn{font:inherit;font-size:10.5px;font-weight:700;letter-spacing:.05em;color:#334155;background:#fff;border:1px solid var(--line);border-radius:6px;padding:5px 11px;cursor:pointer}.pvbtn:hover{background:#f1f5f9}' +
    '.bb-win-body{display:flex;gap:14px;padding:14px 16px 16px;min-height:0;flex:1 1 auto}' +
    '.bb-fig{flex:1.25 1 0;min-width:0;background-color:#15181c;background-image:linear-gradient(#262b33 1px,transparent 1px),linear-gradient(90deg,#262b33 1px,transparent 1px);background-size:40px 40px;border:1px solid var(--line);border-radius:8px;overflow:hidden;display:flex;align-items:center;justify-content:center}.bb-fig svg{width:100%;height:100%;max-height:560px;display:block}' +
    '.bb-form{flex:1 1 0;min-width:300px;max-width:430px;overflow-y:auto;padding-right:4px}' +
    '.bb-card{border:1px solid var(--hair);border-radius:8px;padding:10px 12px;margin-bottom:10px}.bb-card h3{font-size:12.5px;margin:0 0 8px;color:#334155}.bb-card h3 small{font-weight:400;color:#94a3b8}' +
    '.bb-f{display:grid;grid-template-columns:128px minmax(0,1fr) 26px;align-items:center;gap:4px 8px;margin-bottom:6px}.bb-f span{color:#334155}.bb-f em{font-style:normal;color:#94a3b8;font-size:12px}' +
    '.bb-f input,.bb-f select{border:1px solid var(--line);border-radius:6px;padding:5px 8px;font:inherit;width:100%;background:#fff}.bb-f input:focus,.bb-f select:focus{outline:2px solid #bfdbfe;border-color:var(--dim)}' +
    '.bb-f small{grid-column:2 / 4;color:#94a3b8;font-size:11px;margin-top:-3px}' +
    '.bb-t{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums}.bb-t th{background:#f1f5f9;padding:5px 6px;text-align:right;font-weight:600;color:#475569;white-space:nowrap;position:sticky;top:0}.bb-t td{padding:4px 6px;text-align:right;border-bottom:1px solid #f1f5f9;white-space:nowrap}' +
    '.bb-t th:first-child,.bb-t td:first-child{text-align:left}.bb-t td small{color:#94a3b8}.bb-sum{margin-top:8px;color:#475569;font-size:12px;line-height:1.5}.bb-scroll{max-height:230px;overflow:auto;border:1px solid #f1f5f9;border-radius:6px}' +
    '.bb-note{color:#94a3b8;font-size:11.5px;line-height:1.5;margin:4px 0 0}' +
    '@media (max-width:900px){.bb-body{flex-direction:column}.bb-side{width:100%;min-width:0}.bb-view{width:100%;flex:0 0 auto}.bb-win-body{flex-direction:column;overflow-y:auto}.bb-fig{flex:0 0 auto;min-height:260px}.bb-form{max-width:none;overflow:visible}}';

  window.BRIBIM = {
    model: model,
    calc: calc,
    mount: function (rootId) {
      root = el(rootId); if (!root) return;
      var st = el('bbStyle'); if (!st) { st = document.createElement('style'); st.id = 'bbStyle'; document.head.appendChild(st); } st.textContent = CSS;
      load(); three = null; editing = null; root.innerHTML = html();
      root.addEventListener('click', function (ev) {
        var t = ev.target, b = t.closest ? t.closest('[data-menu],[data-view],[data-act],[data-fold],[data-edit]') : null;
        if (!b || !b.hasAttribute('data-menu')) closeMenus();
        if (t.id === 'bbPv') { closeEdit(); return; }   // 창 바깥을 누르면 닫는다
        if (!b) return;
        if (b.hasAttribute('data-menu')) { var d = root.querySelector('[data-drop="' + b.getAttribute('data-menu') + '"]'), was = d && d.classList.contains('open'); closeMenus(); if (d && !was) d.classList.add('open'); }
        else if (b.hasAttribute('data-view')) view(b.getAttribute('data-view'));
        else if (b.hasAttribute('data-act')) act(b.getAttribute('data-act'));
        else if (b.hasAttribute('data-fold')) { var k = b.getAttribute('data-fold'); folds[k] = !folds[k]; renderSide(); }
        else if (b.hasAttribute('data-edit')) openEdit(b.getAttribute('data-edit'));
      });
      root.addEventListener('input', function (ev) { if (ev.target && ev.target.id === 'bbName') { model.name = ev.target.value; save(); renderSide(); } else if (ev.target && ev.target.tagName === 'INPUT' && ev.target.type === 'text') onInput(ev); });
      root.addEventListener('change', function (ev) {
        var t = ev.target; if (!t) return;
        if (t.id === 'bbFile') { var f = t.files && t.files[0]; if (!f) return; var rd = new FileReader(); rd.onload = function () { try { if (take(JSON.parse(String(rd.result)))) { var nm = el('bbName'); if (nm) nm.value = model.name; save(); if (editing) openEdit(editing); draw3d(true, refresh()); } } catch (e) { /* 읽을 수 없는 파일은 그대로 둔다 */ } }; rd.readAsText(f); return; }
        if (t.tagName === 'SELECT' || t.type === 'checkbox') onInput(ev);
      });
      root.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && editing) closeEdit(); });
      renderSide(); fit();
      loadThree(function (ok) {
        var msg = el('bbViewMsg');
        if (!ok) { if (msg) msg.textContent = '3D 를 불러오지 못했습니다 (three.js 를 받을 수 없음). 목록과 입력 창 · 그림은 그대로 쓸 수 있습니다.'; return; }
        if (msg) msg.parentNode.removeChild(msg);
        init3d(); fit(); draw3d(true);
      });
    },
    //  다른 화면에 갔다 돌아왔을 때 — 크기를 다시 재고 한 번 그린다
    wake: function () { fit(); }
  };
})();
