/*  dari3d.js — DARI3D (콘크리트 교량 BIM · 처음 이름은 BriBIM, 2026-12-06 에 DARI3D 로 바꿈).  2026-12-03 첫 판 · 12-04 상부 네 단계 · 12-04 화면을 PLATE3D 꼴로 · 12-06 선형을 ALine 방식으로.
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
 *  이 파일은 공개(화면)다. **계산은 여기 없다** — 선형 · 거더 배치 · 받침 · 수량은 모두 서버(비공개 엔진)가 하고,
 *  이 파일은 모델을 보내고 돌아온 숫자 · 점들을 그리기만 한다 (2026-12-06, 사용자 「선형 계산도 다 서버로」).
 *  들머리 : window.DARI3D.mount(rootId)   ·   모델 : window.DARI3D.model
 *  좌표(3D) : x = 진행 방향 · y = 위 · z = 오른쪽(+) / 왼쪽(−).  단위 m.  단면 · 두께 입력은 mm.
 */
(function () {
  'use strict';
  var THREE_URLS = ['https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js', 'https://unpkg.com/three@0.128.0/build/three.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'];
  var STORE_KEY = 'dari3d.model.v3', OLD_KEYS = ['bribim.model.v3', 'bribim.model.v2'];   // 이름을 바꾸기 전에 저장한 값도 읽는다

  // ── 모델 ──────────────────────────────────────────────────────────────────
  //  거더 = 단면 타입 → 세그먼트 → 거더 타입 → 배치 (사용자 2026-12-06).  치수는 **예시값**이다 — 표준도 값이 아니다.
  //    sections  단면 타입 : 이름 + 변수 8개(mm)
  //    segments  세그먼트  : 단면 타입을 부르면서 변수를 지정한다 — v1 = 시작 단면, v2 = 끝 단면 (「Tw=600, H=2200」 꼴. 비우면 그대로)
  //    girders   거더 타입 : 세그먼트를 차례로 부르면서 길이(m)를 지정한다 — 길이를 비운 세그먼트가 남는 길이를 갖는다
  //    girder.type = 놓을 거더 타입
  var SEG4 = function (sec) { return [{ name: 'END', sec: sec, v1: 'Tw=600', v2: '' }, { name: 'TR1', sec: sec, v1: 'Tw=600', v2: 'Tw=220' }, { name: 'MID', sec: sec, v1: '', v2: '' }, { name: 'TR2', sec: sec, v1: 'Tw=220', v2: 'Tw=600' }]; };
  var PARTS5 = function () { return [{ seg: 'END', len: 1.5 }, { seg: 'TR1', len: 1.0 }, { seg: 'MID', len: '' }, { seg: 'TR2', len: 1.0 }, { seg: 'END', len: 1.5 }]; };
  //  교각 타입의 처음 값 — PIER 화면이 형식을 고를 때 넣는 값과 같다 (bim_pier_dev.js 의 newPier · applyType)
  var PT_KEYS = ['name', 'type', 'cope', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'n', 'shape', 'D', 'B', 'Hc', 'fdn', 'F1', 'F2', 'F3', 'F4', 'F5', 'K1', 'K2', 'K3', 'K4', 'K5', 'K6'];
  function PTYPE(name, type) {
    var o = { name: name, type: type, cope: 'haunch', C1: '', C2: '', C3: 3000, C4: 1250, C5: 1250, C6: 3000, C7: 3000, C8: 5000, C9: 5000, n: 1, shape: 'circle', D: 2500, B: 7000, Hc: 2000,
              fdn: 'spread', F1: 2000, F2: 2750, F3: 2750, F4: 2750, F5: 2750, K1: 1000, K2: 12000, K3: 3, K4: 2, K5: 2500, K6: 2500 };
    return ptPreset(o, type);
  }
  function ptPreset(o, type) {   // 형식을 바꾸면 그 형식의 처음 값으로 (기둥 · 헌치 길이)
    o.type = type;
    if (type === 'multi') { o.n = Math.max(2, Math.round(num(o.n, 2))); o.shape = 'circle'; o.D = 2500; o.C6 = o.C7 = 1500; }
    else if (type === 'wall') { o.n = 1; o.shape = 'rect'; o.B = 7000; o.Hc = 2000; o.C6 = o.C7 = 1500; }
    else { o.n = 1; o.shape = 'circle'; o.D = 2500; o.C6 = o.C7 = 3000; }
    return o;
  }
  var DEF = {
    name: '새 교량',
    //  선형 (ALine 방식) : axis = 좌표 읽는 법 ('NE' X=북 · Y=동 / 'EN' X=동 · Y=북) · sta0 = BP 의 Station · bsta = 교량 시점(A1) 측점
    align: { axis: 'NE', sta0: 0, bsta: 40, spans: '30 + 35 + 30', width: 12.0,
             ips: [{ x: 0, y: 0, R: '', A1: '', A2: '' }, { x: 0, y: 200, R: '', A1: '', A2: '' }],
             vips: [{ sta: 0, el: 49.4, L: '' }, { sta: 200, el: 52.4, L: '' }],
             sl: [{ sta: 0, pct: -2 }], sr: [{ sta: 0, pct: -2 }] },
    sections: [{ name: 'I2000', H: 2000, Bt: 900, Tt: 180, Ht: 120, Tw: 220, Bb: 700, Tb: 220, Hb: 200 }],
    segments: SEG4('I2000'),
    girders: [{ name: 'GA', parts: PARTS5() }],
    girder: { type: 'GA', n: 5, spacing: 2.5, offset: 0, gap: 0.05, bearing: 0.35, xmid: 1, xthk: 300 },
    deck: { slab: 240, haunch: 50, pave: 80, lw: 450, lh: 1000, rw: 450, rh: 1000 },
    //  하부 (2026-12-06, PIER 와 잇기) : 교각 타입(치수) → 지점에 배치.  bh = 거더 밑면 ~ 코핑 윗면 (받침 + 받침 콘크리트, mm)
    //    ptypes  교각 타입 : 형식 · 코핑(C1~C9) · 기둥 · 기초(F1~F5) · 말뚝(K1~K6) — 기호와 뜻은 PIER 화면과 같다 (mm)
    //    sups    지점(교대 · 교각)마다 : Station · 쓸 교각 타입 · 기초 윗면 EL — **지간은 여기서 나온다**(측점의 차). 첫 줄 · 끝 줄이 교대, 사이가 교각
    sub: { bh: 300 },
    ptypes: [PTYPE('PT1', 'T')],
    sups: [{ sta: 40, ptype: 'PT1', fel: '' }, { sta: 70, ptype: 'PT1', fel: '' }, { sta: 105, ptype: 'PT1', fel: '' }, { sta: 135, ptype: 'PT1', fel: '' }]
  };
  var EXAMPLE = { name: '예제 — 곡선 3경간 (R 600 · 크로소이드)',
                  align: { axis: 'NE', sta0: 1000, bsta: 1200, spans: '35 + 45 + 35', width: 12.4,
                           ips: [{ x: 0, y: 0, R: '', A1: '', A2: '' }, { x: 0, y: 450, R: 600, A1: 250, A2: 250 }, { x: 344.720, y: 739.255, R: '', A1: '', A2: '' }],
                           vips: [{ sta: 1000, el: 60.0, L: '' }, { sta: 1260, el: 65.2, L: 160 }, { sta: 1863, el: 59.17, L: '' }],
                           sl: [{ sta: 1000, pct: -2 }, { sta: 1118, pct: -2 }, { sta: 1222, pct: -4 }, { sta: 1641, pct: -4 }, { sta: 1746, pct: -2 }, { sta: 1863, pct: -2 }],
                           sr: [{ sta: 1000, pct: -2 }, { sta: 1118, pct: -2 }, { sta: 1222, pct: 4 }, { sta: 1641, pct: 4 }, { sta: 1746, pct: -2 }, { sta: 1863, pct: -2 }] },
                  sections: [{ name: 'I2400', H: 2400, Bt: 1000, Tt: 180, Ht: 120, Tw: 220, Bb: 760, Tb: 240, Hb: 220 }], segments: SEG4('I2400'), girders: [{ name: 'GA', parts: PARTS5() }],
                  girder: { type: 'GA', n: 6, spacing: 2.1, offset: 0, gap: 0.05, bearing: 0.4, xmid: 2, xthk: 300 }, deck: { slab: 240, haunch: 60, pave: 80, lw: 450, lh: 1000, rw: 450, rh: 1000 }, sub: { bh: 300 }, ptypes: [PTYPE('PT1', 'T'), PTYPE('PT2', 'multi')], sups: [{ sta: 1200, ptype: 'PT1', fel: '' }, { sta: 1235, ptype: 'PT1', fel: 52 }, { sta: 1280, ptype: 'PT2', fel: 50 }, { sta: 1315, ptype: 'PT1', fel: '' }] };
  var ALIGN_KEYS = ['ips', 'vips', 'sl', 'sr'], TOPS = ['sections', 'segments', 'girders', 'ptypes', 'sups'];
  var ALIGN_ARR = { ips: ['x', 'y', 'R', 'A1', 'A2'], vips: ['sta', 'el', 'L'], sl: ['sta', 'pct'], sr: ['sta', 'pct'], sections: ['name', 'H', 'Bt', 'Tt', 'Ht', 'Tw', 'Bb', 'Tb', 'Hb'], segments: ['name', 'sec', 'v1', 'v2'], parts: ['seg', 'len'], sups: ['sta', 'ptype', 'fel'] };
  var GROUPS = ['align', 'girder', 'deck', 'sub'];
  var model = JSON.parse(JSON.stringify(DEF));
  var layers = { align: true, girder: true, xbeam: true, slab: true, pave: true, barrier: true, sub: true };
  var LAYER_NAMES = [['align', '선형'], ['girder', '거더'], ['xbeam', '가로보'], ['slab', '바닥판'], ['pave', '포장'], ['barrier', '방호벽'], ['sub', '하부']];
  var COL = { girder: '#eef2f6', xbeam: '#c9d2dd', slab: '#b9c3cf', pave: '#4b5563', barrier: '#dfe5ec', cl: '#f87171', abut: '#2dd4bf', pier: '#60a5fa', sub: '#aeb7c2' };
  var folds = { sup: false, bear: true };
  var root = null, three = null, editing = null, atab = 'plan', gtab = 'sec', stab = 'lay', pcur = 0, gcur = 0, cur = { sections: 0, segments: 0 };   // atab · gtab = 선형 · 거더 창의 탭, gcur = 고치는 거더 타입, cur = 그림에 보이는 줄

  function el(id) { return document.getElementById(id); }
  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function num(v, d) { var x = parseFloat(String(v).replace(/,/g, '')); return isFinite(x) ? x : d; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function f1(v) { return (Math.round(v * 10) / 10).toFixed(1); }
  function f2(v) { return (Math.round(v * 100) / 100).toFixed(2); }
  function f3(v) { return (Math.round(v * 1000) / 1000).toFixed(3); }
  function staTxt(s) { var k = Math.floor(s / 1000), m = s - k * 1000; return k + '+' + (m < 100 ? (m < 10 ? '00' : '0') : '') + f2(m); }
  function save() { try { window.localStorage.setItem(STORE_KEY, JSON.stringify(model)); } catch (e) { /* 저장 못 해도 그대로 쓴다 */ } }
  function copy(v) { return JSON.parse(JSON.stringify(v)); }
  //  12-04 판의 선형(원곡선 하나 · 일정 경사 · 편경사 하나)을 ALine 꼴로 — 교량 시점이 곡선 시점이 되게 앞뒤로 50 m 를 붙인다
  function oldAlign(a) {
    var sp = spansOf(a.spans), L = Math.max(10, sp.reduce(function (t, v) { return t + v; }, 0)), R = Math.abs(num(a.R, 0)), s0 = num(a.sta0, 0), g = num(a.grade, 0) / 100, el0 = num(a.el0, 0), e = num(a.cross, 0), lead = 50, pts, el, er;
    if (R >= 20) { var D = Math.min(L / R, 2.6), T = R * Math.tan(D / 2), sg = a.turn === 'R' ? -1 : 1; pts = [[0, 0, ''], [lead + T, 0, R], [lead + T + (T + lead) * Math.cos(D), sg * (T + lead) * Math.sin(D), '']]; el = sg > 0 ? -e : e; er = -el; }
    else { pts = [[0, 0, ''], [L + 2 * lead, 0, '']]; el = er = -e; }
    return { axis: 'EN', sta0: s0 - lead, bsta: s0, spans: a.spans, width: a.width,
             ips: pts.map(function (q) { return { x: +q[0].toFixed(4), y: +q[1].toFixed(4), R: q[2], A1: '', A2: '' }; }),
             vips: [{ sta: s0 - lead, el: +(el0 - g * lead).toFixed(4), L: '' }, { sta: s0 + L + lead, el: +(el0 + g * (L + lead)).toFixed(4), L: '' }],
             sl: [{ sta: s0 - lead, pct: el }], sr: [{ sta: s0 - lead, pct: er }] };
  }
  function takeAlign(a) {
    if (!a || typeof a !== 'object') return;
    if (!Array.isArray(a.ips) && (a.R != null || a.grade != null || a.el0 != null || a.cross != null)) a = oldAlign(a);
    ['axis', 'sta0', 'bsta', 'spans', 'width'].forEach(function (k) { if (a[k] != null && typeof a[k] !== 'object') model.align[k] = a[k]; });
    ALIGN_KEYS.forEach(function (k) {
      if (!Array.isArray(a[k])) return;
      model.align[k] = a[k].slice(0, 300).filter(function (r) { return r && typeof r === 'object'; }).map(function (r) { var o = {}; ALIGN_ARR[k].forEach(function (f) { o[f] = r[f] != null && typeof r[f] !== 'object' ? r[f] : ''; }); return o; });
    });
  }
  //  지점 = 하부 표에서 Station 이 읽히는 줄, 측점 순. 첫 줄 · 끝 줄 = 교대(A1 · A2), 사이 = 교각(P1 …)
  function supRows() {
    var a = [], o = []; (model.sups || []).forEach(function (r, i) { var st = num(r.sta, NaN); if (isFinite(st)) a.push({ r: r, i: i, sta: st }); });
    a.sort(function (p, q) { return p.sta - q.sta || p.i - q.i; }); a.forEach(function (q) { if (!o.length || q.sta - o[o.length - 1].sta > 1e-6) o.push(q); });
    o.forEach(function (q, k) { q.name = k === 0 ? 'A1' : (k === o.length - 1 ? 'A2' : 'P' + k); q.abut = k === 0 || k === o.length - 1; });
    return o;
  }
  function supAt(i) { var S = supRows(); for (var k = 0; k < S.length; k++) if (S[k].i === i) return S[k]; return null; }
  function bridgeAlign() {   // 서버에 보낼 선형 — 교량 시점과 지간은 지점 표의 측점에서
    var S = supRows(), sp = []; for (var k = 0; k + 1 < S.length; k++) sp.push(Math.round((S[k + 1].sta - S[k].sta) * 1e6) / 1e6);
    if (S.length) { model.align.bsta = S[0].sta; model.align.spans = sp.join(' + '); }
    return model.align;
  }
  function ensure() {   // 단면 · 세그먼트 · 거더 타입이 적어도 하나씩은 있게
    if (!model.sections.length) model.sections = copy(DEF.sections);
    if (!model.segments.length) model.segments = [{ name: 'SEG1', sec: model.sections[0].name, v1: '', v2: '' }];
    if (!model.girders.length) model.girders = [{ name: 'G1', parts: [] }];
    model.girders.forEach(function (g) { if (!g.parts.length) g.parts = [{ seg: model.segments[0].name, len: '' }]; });
    if (!Array.isArray(model.ptypes) || !model.ptypes.length) model.ptypes = [PTYPE('PT1', 'T')];
    if (!Array.isArray(model.sups) || supRows().length < 2) {   // 옛 모델(교량 시점 + 지간 구성) → 지점 표
      var sp = spansOf(model.align.spans), st = num(model.align.bsta, num(model.align.sta0, 0)), old = Array.isArray(model.piers) ? model.piers : [], rows = [{ sta: st, ptype: '', fel: '' }];
      if (!sp.length) sp = [30];
      sp.forEach(function (L, k) { st = Math.round((st + L) * 1e6) / 1e6; var o = (k < sp.length - 1 && old[k]) || {}; rows.push({ sta: st, ptype: o.ptype || '', fel: o.fel != null ? o.fel : '' }); });
      model.sups = rows;
    }
    delete model.piers;
    model.sups.forEach(function (r) { if (r.ptype == null || r.ptype === '') r.ptype = model.ptypes[0].name; });
    pcur = clamp(pcur, 0, model.ptypes.length - 1);
    gcur = clamp(gcur, 0, model.girders.length - 1); cur.sections = clamp(cur.sections, 0, model.sections.length - 1); cur.segments = clamp(cur.segments, 0, model.segments.length - 1);
  }
  function take(m) {   // 바깥에서 온 값(저장 · 파일 · 예제)을 모델에 — 아는 칸만 받는다
    if (!m || typeof m !== 'object') return false;
    GROUPS.forEach(function (g) {
      if (g === 'align') { takeAlign(m.align); return; }
      if (m[g] && typeof m[g] === 'object') Object.keys(DEF[g]).forEach(function (k) { if (m[g][k] != null && typeof m[g][k] !== 'object') model[g][k] = m[g][k]; });
    });
    var prim = function (v) { return v != null && typeof v !== 'object' ? v : ''; }, rowsFrom = function (a, keys) { return (Array.isArray(a) ? a : []).slice(0, 300).filter(function (r) { return r && typeof r === 'object'; }).map(function (r) { var o = {}; keys.forEach(function (f) { o[f] = prim(r[f]); }); return o; }); };
    if (Array.isArray(m.sections) && m.sections.length) {
      model.sections = rowsFrom(m.sections, ALIGN_ARR.sections); model.segments = rowsFrom(m.segments, ALIGN_ARR.segments);
      model.girders = (Array.isArray(m.girders) ? m.girders : []).filter(function (g) { return g && typeof g === 'object'; }).slice(0, 40).map(function (g) { return { name: String(prim(g.name)), parts: rowsFrom(g.parts, ALIGN_ARR.parts) }; });
    } else if (m.section && typeof m.section === 'object') {   // 12-06 이전의 모델 : 단면 하나를 지간 내내 썼다
      var s1 = { name: 'SEC1' }; ALIGN_ARR.sections.slice(1).forEach(function (k) { s1[k] = prim(m.section[k]) === '' ? DEF.sections[0][k] : m.section[k]; });
      model.sections = [s1]; model.segments = [{ name: 'SEG1', sec: 'SEC1', v1: '', v2: '' }]; model.girders = [{ name: 'G1', parts: [{ seg: 'SEG1', len: '' }] }]; model.girder.type = 'G1';
    }
    if (Array.isArray(m.ptypes) && m.ptypes.length) model.ptypes = rowsFrom(m.ptypes, PT_KEYS).slice(0, 40);
    if (Array.isArray(m.sups)) model.sups = rowsFrom(m.sups, ALIGN_ARR.sups); else { model.sups = null; model.piers = Array.isArray(m.piers) ? rowsFrom(m.piers, ['ptype', 'fel']) : null; }   // 지점 표가 없는 옛 모델은 ensure 가 만든다
    ensure();
    if (typeof m.name === 'string') model.name = m.name.slice(0, 80);
    return true;
  }
  function load() { try { var s = window.localStorage.getItem(STORE_KEY) || window.localStorage.getItem(OLD_KEYS[0]) || window.localStorage.getItem(OLD_KEYS[1]); if (s) take(JSON.parse(s)); } catch (e) { /* 깨진 저장값은 버린다 */ } }

  // ── 계산은 서버가 한다 ────────────────────────────────────────────────────
  //  이 파일에는 계산이 없다. 모델을 서버(비공개 엔진)로 보내고, 돌아온 숫자 · 점들을 그리기만 한다.
  //  치는 동안은 잠깐 모았다가 한 번에 묻고, 늦게 온 옛 답은 버린다. 서버에 못 닿아도 화면은 마지막 답으로 그대로 쓴다.
  var API = '/rebar_api.php';   // 절대경로 — /dev/ 처럼 하위 경로에서 열려도 루트의 서버 입구로
  var C = null, askSeq = 0, askTimer = null, askFit = false, askErr = '', askBusy = false;
  function spansOf(txt) { return String(txt).split(/[+,\s]+/).map(function (t) { return num(t, NaN); }).filter(function (v) { return isFinite(v) && v > 0 && v <= 500; }).slice(0, 60); }
  function setStat() { var s = el('bbStat'); if (s) { s.textContent = askErr || (askBusy ? '계산 중…' : ''); s.className = 'bb-stat' + (askErr ? ' err' : ''); } }
  function ask(fitView, now) {
    askFit = askFit || !!fitView; if (askTimer) clearTimeout(askTimer);
    askTimer = setTimeout(send, now ? 0 : 160);
  }
  function send() {
    askTimer = null; var my = ++askSeq, fitNow = askFit; askFit = false; askBusy = true; setStat();
    var done = function (r, why) {
      if (my !== askSeq) return;   // 더 새 물음이 나가 있다
      askBusy = false;
      if (r && r.ok && r.dari3d) { C = r; askErr = ''; } else askErr = why || (r && r.ok ? '서버가 아직 DARI3D 계산을 받지 않았습니다 — 엔진 pull 이 필요합니다' : (r && r.error) || '서버 답을 읽지 못했습니다');
      setStat(); paint(fitNow && !askErr);
    };
    try {
      var x = new XMLHttpRequest(); x.open('POST', API, true); x.setRequestHeader('Content-Type', 'application/json'); x.timeout = 30000;
      x.onload = function () { var r = null; try { r = JSON.parse(x.responseText); } catch (e) {} done(r, r ? '' : '서버 답을 읽지 못했습니다 (HTTP ' + x.status + ')'); };
      x.onerror = function () { done(null, '서버에 닿지 못했습니다'); }; x.ontimeout = function () { done(null, '서버가 제때 답하지 않았습니다'); };
      x.send(JSON.stringify({ mode: 'dari3d', model: { align: bridgeAlign(), sections: model.sections, segments: model.segments, girders: model.girders, girder: model.girder, deck: model.deck } }));
    } catch (e) { done(null, '서버에 물을 수 없습니다'); }
  }
  function paint(fitView) { ensure(); refresh(); draw3d(fitView); askPiers(); }

  // ── 하부 : PIER 엔진(/pier/api.php, 비공개 macroPIER)을 불러 교각을 세운다 — 1단계 ─────────
  //  교각의 치수는 DARI3D 에서 넣는다(교각 타입) — 기호와 뜻은 PIER 화면과 같다. DARI3D 는 그 값을 PIER 엔진이 받는 꼴로 옮겨 3D 를 묻고,
  //  받은 덩어리를 그 지점의 자리 · 방향에 놓는다. 높이(코핑 윗면 · 기초 윗면)와, 비워 둔 코핑 길이는 교량에서 정한다.
  //  PIER 의 좌표 : x = 교축직각(오른쪽 +) · y = 교축 · z = 위, 원점 = 교각 중심의 기초 윗면, 단위 mm.
  var PIER_API = '/pier/api.php', PIER_TYPES = [['T', 'T형'], ['multi', '다주식'], ['wall', '벽식']], COPE_TYPES = [['haunch', '직선 헌치'], ['arc', '곡선 헌치'], ['rect', '사각']], PM = {}, PWAIT = {};
  function pierName(t) { for (var i = 0; i < PIER_TYPES.length; i++) if (PIER_TYPES[i][0] === t) return PIER_TYPES[i][1]; return PIER_TYPES[0][1]; }
  function ptOf(name) { for (var i = 0; i < model.ptypes.length; i++) if (String(model.ptypes[i].name) === String(name)) return model.ptypes[i]; return null; }
  function ptDims(pt, halfAuto) {   // 교각 타입의 값 (mm) — 비웠거나 못 읽는 칸은 처음 값
    var d = PTYPE('', pt.type === 'multi' || pt.type === 'wall' ? pt.type : 'T'), v = function (k, lo, hi) { return clamp(num(pt[k], d[k]), lo, hi); }, rect = pt.cope === 'rect';
    var o = { type: d.type, cope: pt.cope === 'rect' || pt.cope === 'arc' ? pt.cope : 'haunch', TLL: num(pt.C1, NaN) > 0 ? v('C1', 500, 40000) : halfAuto, TLR: num(pt.C2, NaN) > 0 ? v('C2', 500, 40000) : halfAuto,
              TB: v('C3', 500, 20000), THU: v('C4', 300, 10000), THL: rect ? 0 : v('C5', 0, 10000), HLL: rect ? 0 : v('C6', 0, 40000), HLR: rect ? 0 : v('C7', 0, 40000), HRL: pt.cope === 'arc' ? v('C8', 0, 100000) : 0, HRR: pt.cope === 'arc' ? v('C9', 0, 100000) : 0,
              n: d.type === 'multi' ? Math.round(v('n', 2, 8)) : 1, shape: pt.shape === 'rect' ? 'rect' : 'circle', D: v('D', 300, 20000), B: v('B', 300, 40000), Hc: v('Hc', 300, 20000),
              fdn: pt.fdn === 'pile' ? 'pile' : 'spread', BH: v('F1', 300, 10000), BLF: v('F2', 0, 20000), BRF: v('F3', 0, 20000), FF: v('F4', 0, 20000), FB: v('F5', 0, 20000),
              K1: v('K1', 200, 5000), K2: v('K2', 1000, 100000), K3: Math.round(v('K3', 1, 20)), K4: Math.round(v('K4', 1, 20)), K5: v('K5', 300, 20000), K6: v('K6', 300, 20000) };
    o.capH = o.THU + o.THL; o.colW = o.shape === 'rect' ? o.B : o.D; o.colD = o.shape === 'rect' ? o.Hc : o.D; return o;
  }
  function pierModel(q, topEL, fdnEL, ctrEL) {   // PIER 엔진이 받는 꼴 (bim_pier_dev.js 의 newPier 와 같은 열쇠)
    var cp = { TLL: q.TLL, TLR: q.TLR, TB: q.TB, THL: q.THL, THU: q.THU, HLL: q.HLL, HLR: q.HLR, HRL: q.HRL, HRR: q.HRR, HEL: 0, HER: 0, HLU: 0, HRU: 0, CR: 0, HD: 0, HW: 0, HS: 0, IHLA: 0, IHL: 0, IHH: 0, IHR: 0, IHSR: 0 }, cols = [], i;
    var xs = [(q.TLR - q.TLL) / 2]; if (q.n > 1) { var m = Math.min((q.TLL + q.TLR) * 0.2, 3000), lo = -q.TLL + m, hi = q.TLR - m; xs = []; for (i = 0; i < q.n; i++) xs.push(Math.round((lo + (hi - lo) * i / (q.n - 1)) * 10) / 10); }
    xs.forEach(function (x) { cols.push({ shape: q.shape, CH: 8000, CL: x, ang: 0, hollow: false, sect: q.shape === 'rect' ? { B: q.B, H: q.Hc, twl: 300, twr: 300, tf1: 300, tf2: 300, ha: 0, hb: 0 } : { D: q.D, tw: 250 } }); });
    return { name: 'P', el: { ctr: ctrEL, top: topEL, fdn: fdnEL }, coping: cp, colCount: cols.length, cols: cols, type: q.type, copeType: q.cope, noCope: false,
             portal: { n: 2, B: 2000, H: 2000, W: 6000 }, flare: { FH: 3000, BT: 5000 }, fdnType: q.fdn, ped: { on: false, x: [], rows: 1, e: 600, B: 800, L: 800, H: 300 },
             pile: { D: q.K1, L: q.K2, NX: q.K3, NY: q.K4, SX: q.K5, SY: q.K6 }, opt: { tip: false, round: false, groove: false }, _stash: {}, fdnMode: 'combined',
             fdn: { BH: q.BH, BLF: q.BLF, BRF: q.BRF, FF: q.FF, FB: q.FB, EFL: 150, EH: 100 }, bstep: { on: false, steps: [[0, 0], [-160, 0], [-160, 0], [-160, 0]] } };
  }
  function halfAuto(c) { var far = 0; (c ? c.offs : []).forEach(function (o) { far = Math.max(far, Math.abs(o)); }); return Math.round(clamp(far + 0.8, 1.5, 30) * 1000); }   // 비워 둔 코핑 반길이 = 가장 바깥 거더 + 0.8 m
  //  교각 i (P1 = 0) : 놓일 자리와 PIER 에 보낼 모델.  코핑 윗면 = 그 지점 받침 가운데 가장 낮은 것 − bh
  function pierPlan(c, k) {   // k = 지점 번호 (0 = A1). 교대 자리에서는 null
    var S = supRows(), row = S[k] && S[k].r, p = c && c.sup[k]; if (!row || !p || k === 0 || k >= c.sup.length - 1 || p.name.charAt(0) !== 'P') return null;
    var pt = ptOf(row.ptype) || model.ptypes[0], bh = clamp(num(model.sub.bh, 300), 0, 3000) / 1000, low = Infinity, q = ptDims(pt, halfAuto(c)), r3 = function (v) { return Math.round(v * 1000) / 1000; };
    c.bearings.forEach(function (b) { if (b.sup === p.name) low = Math.min(low, b.y); }); if (!isFinite(low)) low = p.y - c.drop - c.sec.H;
    var top = low - bh, fdn = num(row.fel, NaN), minH = q.capH / 1000 + 0.5; if (!isFinite(fdn)) fdn = top - 10; if (fdn > top - minH) fdn = top - minH;   // 코핑보다는 길게
    var dx = p.rp[0] - p.lp[0], dz = p.rp[2] - p.lp[2], d = Math.sqrt(dx * dx + dz * dz) || 1;
    return { name: p.name, pt: String(pt.name), type: q.type, q: q, sta: p.sta, x: p.x, z: p.z, rx: dx / d, rz: dz / d, top: top, fdn: fdn, off: false, model: pierModel(q, r3(top), r3(fdn), r3(p.y)) };
  }
  //  고치고 있는 교각 타입을 그림으로 보려고 — 그 타입을 쓰는 첫 교각의 높이로(없으면 10 m)
  function typePlan(c) {
    var pt = model.ptypes[pcur]; if (!pt || !c) return null;
    var all = pierPlans(c); for (var i = 0; i < all.length; i++) if (all[i].pt === String(pt.name)) return all[i];
    var q = ptDims(pt, halfAuto(c)); return { name: '', pt: String(pt.name), type: q.type, q: q, top: 10, fdn: 0, off: false, model: pierModel(q, 10, 0, 12.5) };
  }
  function pierPlans(c) { var o = []; if (c) for (var k = 1; k + 1 < c.sup.length; k++) { var pl = pierPlan(c, k); if (pl) o.push(pl); } return o; }
  function pierFetch(pl) {
    if (!pl || pl.off) return; var key = JSON.stringify(pl.model); if (PM[key] || PWAIT[key]) return;
    PWAIT[key] = 1;
    var done = function (mesh, err) { delete PWAIT[key]; PM[key] = mesh ? { T: mesh } : { err: err || 'PIER 엔진의 답을 읽지 못했습니다' }; draw3d(false); if (editing === 'sub') refresh(); else renderSide(); };
    try {
      var x = new XMLHttpRequest(); x.open('POST', PIER_API, true); x.setRequestHeader('Content-Type', 'application/json'); x.timeout = 40000;
      x.onload = function () { var r = null; try { r = JSON.parse(x.responseText); } catch (e) {} done(r && r.ok && r.mesh && r.mesh.length ? r.mesh : null, r && r.error ? String(r.error) : (r ? '' : 'PIER 엔진 HTTP ' + x.status)); };
      x.onerror = function () { done(null, 'PIER 엔진에 닿지 못했습니다'); }; x.ontimeout = function () { done(null, 'PIER 엔진이 제때 답하지 않았습니다'); };
      x.send(JSON.stringify({ pier: pl.model, want: ['mesh'], labels: 'own' }));
    } catch (e) { done(null, 'PIER 엔진에 물을 수 없습니다'); }
  }
  var pierT = null;
  function askPiers() {   // 아직 받지 않은 교각 3D 를 PIER 엔진에 묻는다 (같은 값은 한 번만 · 치는 동안은 잠깐 모았다가)
    if (pierT) clearTimeout(pierT);
    pierT = setTimeout(function () { pierT = null; if (!C) return; pierPlans(C).forEach(pierFetch); if (editing === 'sub') pierFetch(typePlan(C)); }, 250);
  }
  function pierGot(pl) { return pl && !pl.off ? PM[JSON.stringify(pl.model)] : null; }

  // ── 그리기용 외곽 ─────────────────────────────────────────────────────────
  //  바닥판 쪽 횡단 외곽들 (o = 중심에서 오른쪽 +, h = 노면 기준 높이). l · r = 그 자리의 왼쪽 · 오른쪽 편경사(서버가 준 값).
  //  어느 자리에서나 꼭짓점 수가 같다(가운데 점을 늘 넣는다) — 그래야 자리마다 다른 외곽을 이어 붙일 수 있다.
  function outlines(c, l, r) {
    var W = c.W, d = c.deck, cy = function (o) { return o < 0 ? -l * o : r * o; }, P = function (o, h) { return [o, cy(o) + h]; };
    var strip = function (o1, o2, top, bot) {   // 노면과 나란한 띠 (가운데에서 꺾인다)
      var t = [P(o1, top)], b = [P(o1, bot)];
      if (o1 < 0 && o2 > 0) { t.push(P(0, top)); b.push(P(0, bot)); }
      t.push(P(o2, top)); b.push(P(o2, bot)); return b.concat(t.reverse());
    };
    var barrier = function (o1, w, h, left) {   // 바깥면은 곧고 안쪽면이 기운 방호벽 (밑변 w · 윗변 w/2 이상 0.2)
      if (w <= 0 || h <= 0) return null; var tw = Math.min(w, Math.max(w * 0.5, 0.2)), base = -d.pave;
      return left ? [P(o1, base), P(o1 + w, base), [o1 + tw, cy(o1 + w) + base + h], [o1, cy(o1) + base + h]]
                  : [P(o1 - w, base), P(o1, base), [o1, cy(o1) + base + h], [o1 - tw, cy(o1 - w) + base + h]];
    };
    return { slab: strip(-W / 2, W / 2, -d.pave, -d.pave - d.slab), pave: d.pave > 0 ? strip(-W / 2 + d.lw, W / 2 - d.rw, 0, -d.pave) : null,
             bl: barrier(-W / 2, d.lw, d.lh, true), br: barrier(W / 2, d.rw, d.rh, false), cy: cy };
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
      '  <span class="bb-stat" id="bbStat"></span>' +
      '  <input class="bb-name" id="bbName" value="' + esc(model.name) + '" spellcheck="false" title="교량 이름">' +
      '  <button type="button" class="guide ex" data-act="example">Example</button>' +
      '  <input type="file" id="bbFile" accept=".json,application/json" style="display:none">' +
      '</div>' +
      '<div class="bb-body"><aside class="bb-side" id="bbSide"></aside>' +
      '<div class="bb-view" id="bbView"><div class="bb-view-msg" id="bbViewMsg">3D 를 불러오는 중…</div></div></div>' +
      '<div class="bb-pv" id="bbPv" style="display:none"><div class="bb-win" role="dialog"><header><b id="bbPvTitle"></b><span id="bbPvSub"></span><button type="button" class="pvbtn" data-act="closeedit" title="닫기 (Esc)">닫기 ✕</button></header><div class="bb-tabs" id="bbTabs"></div>' +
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
  function renderSide() {
    var side = el('bbSide'), c = C; if (!side) return;
    if (!c) { side.innerHTML = '<div class="bb-result ' + (askErr ? 'warn' : 'ok') + '"><b>' + (askErr ? '! 서버' : '계산 중…') + '</b> · ' + esc(model.name) + '<br>' + esc(askErr || '서버에서 계산해 오는 중입니다') + '</div>'; return; }
    var warn = c.L ? ((c.over.l < 0 || c.over.r < 0) ? '바깥 거더가 바닥판 밖으로 나간다' : '') : '지간 구성을 넣으세요'; if (askErr) warn = askErr + ' (아래는 마지막으로 받은 값)';
    var h = '<div class="bb-result ' + (warn ? 'warn' : 'ok') + '"><b>' + (warn ? '! 확인' : '✓ Succeed') + '</b> · ' + esc(model.name) + '<br>PSC 빔교 · 지간 ' + c.spans.length + ' · 길이 ' + f2(c.L) + ' m · 거더 ' + c.girders.length + ' · 받침 ' + c.bearings.length + (warn ? '<br>' + esc(warn) : '') + '</div>';
    h += sect('align', '선형', 1, '줄을 눌러 입력', row('align', sw(COL.cl) + '중심선', f2(c.L) + ' m', c.R ? 'R ' + f1(c.R) : '직선') + row('align', '<i class="sw none"></i>종단 · 교폭', pc(c.g, 2) + ' %', '교폭 ' + f2(c.W)) + row('align', '<i class="sw none"></i>선형', 'IP ' + c.nIP + ' · VIP ' + c.nVIP, staTxt(c.sta0) + ' ~'), 'align');
    var T = c.types, P = c.polys, mm = function (v) { return Math.round(v * 1000); };
    h += sect('gsec', '단면', T.sec.length, '줄을 눌러 입력', T.sec.map(function (q) { return row('girder:sec', sw(COL.girder) + esc(q.name), 'H ' + mm(P[q.i].H), f3(P[q.i].A) + ' m²'); }).join(''));
    h += sect('gseg', '세그먼트', T.seg.length, '단면을 변수와 함께 부른다', T.seg.map(function (q) { var a = P[q.i0], b = P[q.i1]; return row('girder:seg', '<i class="sw none"></i>' + esc(q.name), esc(q.sec), 'Tw ' + mm(a.Tw) + (q.i0 !== q.i1 ? ' → ' + mm(b.Tw) : '')); }).join(''));
    h += sect('ggt', '거더', T.g.length, '세그먼트를 길이와 함께 부른다', T.g.map(function (q) { return row('girder:gt', '<i class="sw none"></i>' + esc(q.name), q.parts.length + ' 조각', q.used ? '배치함' : ''); }).join(''));
    h += sect('girder', '거더 배치', c.girders.length, '줄을 눌러 입력',
      c.offs.map(function (o, j) { var Ls = 0; c.girders.forEach(function (g) { if (g.j === j) Ls += g.L; }); return row('girder:lay', sw(COL.girder) + 'G' + (j + 1), (o >= 0 ? '+' : '') + f2(o), f2(Ls) + ' m'); }).join('') +
      row('girder:lay', sw(COL.xbeam) + '가로보', '지간마다 ' + (c.xmid + 2), Math.round(c.xthk * 1000) + ' mm'), 'girder');
    h += sect('bear', '받침', c.bearings.length, '하부로 넘길 값', c.bearings.slice().sort(function (p, q) { return p.sta - q.sta || p.o - q.o; }).map(function (b) { return row('girder:lay', '<i class="sw none"></i>' + b.sup + (b.side ? ' <small>' + b.side.charAt(0) + '</small>' : '') + ' · ' + b.g, staTxt(b.sta), 'EL ' + f3(b.y)); }).join(''), 'girder');
    h += sect('ptype', '교각 타입', model.ptypes.length, '줄을 눌러 입력', model.ptypes.map(function (pt) { var q = ptDims(pt, halfAuto(c)); return row('sub:pt', sw(COL.sub) + esc(pt.name), pierName(q.type), (q.shape === 'rect' ? Math.round(q.B) + '×' + Math.round(q.Hc) : 'D ' + Math.round(q.D)) + (q.n > 1 ? ' ×' + q.n : '')); }).join(''));
    h += sect('sub', '하부 · 지점', c.sup.length, '측점 · 높이 · 교각 타입', c.sup.map(function (p, k) { var pl = pierPlan(c, k), got = pierGot(pl);
      return row('sub:lay', sw(supCol(p)) + p.name, staTxt(p.sta), pl ? esc(pl.pt) + ' · ' + (got && got.err ? '오류' : (got ? 'H ' + f2(pl.top - pl.fdn) : '받는 중…')) : '교대 (아직 없음)'); }).join(''));
    h += sect('deck', '바닥판 · 부대시설', null, '줄을 눌러 입력',
      row('deck', sw(COL.slab) + '슬래브', Math.round(c.deck.slab * 1000) + ' mm', '헌치 ' + Math.round(c.deck.haunch * 1000)) + row('deck', sw(COL.pave) + '포장', Math.round(c.deck.pave * 1000) + ' mm', '') +
      row('deck', sw(COL.barrier) + '방호벽 (왼쪽)', c.deck.lw ? Math.round(c.deck.lw * 1000) + '×' + Math.round(c.deck.lh * 1000) : '없음', '') + row('deck', sw(COL.barrier) + '방호벽 (오른쪽)', c.deck.rw ? Math.round(c.deck.rw * 1000) + '×' + Math.round(c.deck.rh * 1000) : '없음', ''), 'deck');
    var con = 0;
    h += sect('qty', '개략 수량', null, '단면적 × 길이', c.qty.map(function (r) { var v = r[1] * r[2]; if (r[0] !== '포장') con += v; return row('', sw(COL[r[3]]) + r[0], f2(v) + ' m³', f3(r[1]) + ' m²'); }).join('') + row('', '<i class="sw none"></i><b>콘크리트 합</b>', '<b>' + f1(con) + ' m³</b>', '포장 빼고'));
    side.innerHTML = h;
  }

  // ── 세부 입력 창 ──────────────────────────────────────────────────────────
  function field(grp, key, label, unit, hint) {
    return '<label class="bb-f"><span>' + esc(label) + '</span><input type="text" spellcheck="false" data-g="' + grp + '" data-k="' + key + '" value="' + esc(model[grp][key]) + '">' + '<em>' + esc(unit || '') + '</em>' + (hint ? '<small>' + esc(hint) + '</small>' : '') + '</label>';
  }
  function card(title, body) { return '<div class="bb-card"><h3>' + title + '</h3>' + body + '</div>'; }
  //  표로 넣는 값 — 줄 추가 · 삭제, Enter 로 아래 칸, 엑셀에서 여러 칸을 복사해 붙여 넣을 수 있다
  var GRID = {
    ips: { name: function (i, n) { return i === 0 ? 'BP' : (i === n - 1 ? 'EP' : 'IP' + i); }, cols: [['x', 'X 좌표 (m)'], ['y', 'Y 좌표 (m)'], ['R', '반경 R (m)'], ['A1', '크로 A1'], ['A2', '크로 A2']], off: function (i, n, k) { return (i === 0 || i === n - 1) && k !== 'x' && k !== 'y'; }, min: 2 },
    vips: { name: function (i) { return 'VIP' + (i + 1); }, cols: [['sta', 'Station (m)'], ['el', 'ELEV. (m)'], ['L', '곡선길이 (m)']], off: function (i, n, k) { return (i === 0 || i === n - 1) && k === 'L'; }, min: 2 },
    sl: { name: function (i) { return i + 1; }, cols: [['sta', 'Station (m)'], ['pct', '편경사 (%)']], off: function () { return false; }, min: 1 },
    sr: { name: function (i) { return i + 1; }, cols: [['sta', 'Station (m)'], ['pct', '편경사 (%)']], off: function () { return false; }, min: 1 },
    sections: { name: function (i) { return i + 1; }, cols: [['name', '이름', 'txt'], ['H', '높이 H'], ['Bt', '상부 플랜지 폭 Bt'], ['Tt', '상부 두께 Tt'], ['Ht', '상부 헌치 Ht'], ['Tw', '복부 두께 Tw'], ['Bb', '하부 플랜지 폭 Bb'], ['Tb', '하부 두께 Tb'], ['Hb', '하부 헌치 Hb']], off: function () { return false; }, min: 1 },
    segments: { name: function (i) { return i + 1; }, cols: [['name', '이름', 'txt'], ['sec', '단면 타입', 'sel:sections'], ['v1', '시작 단면의 변수', 'wide'], ['v2', '끝 단면의 변수 (비우면 시작과 같다)', 'wide']], off: function () { return false; }, min: 1 },
    parts: { name: function (i) { return i + 1; }, cols: [['seg', '세그먼트', 'sel:segments'], ['len', '길이 (m)']], off: function () { return false; }, min: 1 },
    sups: { name: function (i) { var q = supAt(i); return q ? q.name : '-'; }, cols: [['sta', 'Station (m)'], ['ptype', '교각 타입', 'sel:ptypes'], ['fel', '기초 윗면 EL (m)']], off: function (i, n, k) { var q = supAt(i); return k !== 'sta' && (!q || q.abut); }, min: 2 }
  };
  function rowsOf(arr) { return arr === 'sups' ? model.sups : arr === 'sections' ? model.sections : arr === 'segments' ? model.segments : arr === 'parts' ? (model.girders[gcur] || model.girders[0]).parts : model.align[arr]; }
  function cellHtml(arr, i, c, r, off) {   // 표의 한 칸 : 숫자 · 글자 · 고르기
    var at = ' data-g="rows" data-arr="' + arr + '" data-i="' + i + '" data-k="' + c[0] + '"', kind = c[2] || '';
    if (kind.indexOf('sel:') === 0) { var names = model[kind.slice(4)].map(function (q) { return String(q.name); }).filter(function (n) { return n !== ''; }), v = String(r[c[0]]); if (names.indexOf(v) < 0) names.unshift(v);
      return '<select' + at + (off ? ' disabled' : '') + '>' + names.map(function (n) { return '<option' + (n === v ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select>'; }
    return '<input type="text" spellcheck="false"' + (kind ? ' class="' + (kind === 'wide' ? 'l w' : 'l') + '"' : '') + at + ' value="' + esc(r[c[0]]) + '"' + (off ? ' disabled' : '') + '>';
  }
  function grid(arr) {
    var G = GRID[arr], rows = rowsOf(arr), n = rows.length, h = '<table class="bb-g" data-grid="' + arr + '"><tr><th></th>' + G.cols.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('') + '<th class="op"></th></tr>';
    rows.forEach(function (r, i) {
      h += '<tr><td class="nm">' + G.name(i, n) + '</td>' + G.cols.map(function (c) { return '<td>' + cellHtml(arr, i, c, r, G.off(i, n, c[0])) + '</td>'; }).join('') +
           (G.fixed ? '<td class="op"></td></tr>' : '') + (G.fixed ? '' : '<td class="op"><button type="button" data-rowadd="' + arr + ':' + i + '" title="아래에 줄 추가">+</button><button type="button" data-rowdel="' + arr + ':' + i + '" title="이 줄 삭제"' + (n <= G.min ? ' disabled' : '') + '>−</button></td></tr>');
    });
    return h + '</table>';
  }
  function blankRow(arr, from) {   // 새 줄 — 단면 · 세그먼트는 그 줄을 베껴 새 이름으로, 거더의 조각은 같은 세그먼트로
    var o = {}; ALIGN_ARR[arr].forEach(function (k) { o[k] = ''; });
    if (from && (arr === 'sections' || arr === 'segments')) { o = copy(from); var base = String(from.name || arr.charAt(0).toUpperCase()), n = 2, has = function (nm) { return model[arr].some(function (q) { return String(q.name) === nm; }); }; while (has(base + '-' + n)) n++; o.name = base + '-' + n; }
    else if (arr === 'parts') o.seg = from ? from.seg : model.segments[0].name;
    else if (arr === 'sups') o.ptype = from ? from.ptype : model.ptypes[0].name;
    return o;
  }
  function rename(arr, old, nw) {   // 이름을 고치면 그 이름을 부르던 곳도 따라간다
    old = String(old); nw = String(nw); if (old === '' || old === nw || model[arr].some(function (q) { return String(q.name) === old; })) return;
    if (arr === 'sections') model.segments.forEach(function (q) { if (String(q.sec) === old) q.sec = nw; });
    else model.girders.forEach(function (g) { g.parts.forEach(function (q) { if (String(q.seg) === old) q.seg = nw; }); });
  }
  function regrid(focus) {   // 표의 줄 수가 바뀌었다 — 입력 칸을 다시 만들고 그림 · 3D 를 고친다
    ensure(); save(); el('bbForm').innerHTML = EDIT[editing].form(); refresh(); ask(true);
    if (focus) { var t = el('bbForm').querySelector('[data-arr="' + focus[0] + '"][data-i="' + focus[1] + '"][data-k="' + focus[2] + '"]'); if (t && !t.disabled) { try { t.focus(); t.select(); } catch (e) {} } }
  }
  function gridPaste(t, text) {   // 엑셀에서 복사한 여러 칸(탭 · 줄바꿈)을 그 칸에서부터 채운다
    var arr = t.getAttribute('data-arr'), i0 = +t.getAttribute('data-i'), keys = ALIGN_ARR[arr], j0 = keys.indexOf(t.getAttribute('data-k')), rows = rowsOf(arr);
    var lines = String(text).replace(/\r/g, '').split('\n'); while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    lines.slice(0, 300).forEach(function (ln, r) { while (rows.length <= i0 + r) rows.push(blankRow(arr, arr === 'parts' ? rows[rows.length - 1] : null)); ln.split('\t').forEach(function (v, k) { if (j0 + k < keys.length) rows[i0 + r][keys[j0 + k]] = v.trim(); }); });
    regrid([arr, i0, keys[j0]]);
  }
  var EDIT = {
    align: { title: '선형', sub: 'Alignment — ALine 방식 : 평면(IP) · 종단(VIP) · 편경사를 표로 넣는다. 상부는 이 선형을 따라 만든다', fig: 'alignfig', stack: true,
      tabs: [['plan', '평면 선형'], ['prof', '종단 계획고'], ['super', '편경사'], ['sup', '교량 평면']], form: function () {
      var a = model.align, cell = function (k, label, unit, wide) { return '<label class="bb-in' + (wide ? ' wide' : '') + '"><span>' + label + '</span><input type="text" spellcheck="false" data-g="align" data-k="' + k + '" value="' + esc(a[k]) + '"><em>' + (unit || '') + '</em></label>'; };
      var bar = '<div class="bb-brbar"><b>교량</b>' + cell('bsta', '시점 측점 (A1)', 'm') + cell('spans', '지간 구성', 'm', true) + cell('width', '교폭', 'm') + '<span class="bb-hint">지간 예 : 30 + 35 + 30</span></div>', col = function (title, body, cls) { return '<div class="bb-col' + (cls ? ' ' + cls : '') + '"><h3>' + title + '</h3>' + body + '</div>'; };
      var copyBtn = function (to, from) { return '<button type="button" class="bb-mini" data-supcopy="' + to + ':same">' + from + '과 동일</button><button type="button" class="bb-mini" data-supcopy="' + to + ':sym">' + from + '과 대칭</button>'; };
      if (atab === 'prof') return '<div class="bb-cols">' + col('종단 계획고 <small>VIP 의 Station · ELEV. · 곡선길이 — BVC · EVC 는 계산한다</small>', grid('vips'), 'in') + col('계산값', '<div data-out="profrep"></div>') + '</div>';
      if (atab === 'super') return '<div class="bb-cols">' + col('좌측 편경사 ' + copyBtn('sl', '우측'), grid('sl'), 'in') + col('우측 편경사 ' + copyBtn('sr', '좌측'), grid('sr'), 'in') + col('지점에서의 값 <small>계산값</small>', '<div data-out="superrep"></div>') + '</div>';
      if (atab === 'sup') return '<div class="bb-cols">' + col('지점 <small>계산값 — 지점의 측점은 「하부 · 지점」 창에서, 교폭은 「바닥판 · 부대시설」 창에서 넣는다</small>', '<div data-out="sup"></div>') + '</div>';
      return '<div class="bb-cols">' + col('평면 선형 <small>BP · IP · EP 의 좌표와 IP 의 반경 R · 크로소이드 A1 · A2</small>',
        '<div class="bb-brbar plain">' + cell('sta0', '선형 시점 Station (BP)', 'm') + '<label class="bb-in"><span>좌표</span><select data-g="align" data-k="axis"><option value="NE"' + (a.axis !== 'EN' ? ' selected' : '') + '>X = 북 · Y = 동 (측량)</option><option value="EN"' + (a.axis === 'EN' ? ' selected' : '') + '>X = 동 · Y = 북 (수학)</option></select></label></div>' + grid('ips'), 'in') +
        col('계산값 <small>선형 계산서</small>', '<div data-out="planrep"></div>') + '</div>';
    } },
    girder: { title: '거더', sub: 'Girder — 단면 타입 → 세그먼트 → 거더 타입 → 배치. 세그먼트는 단면을 변수와 함께 부르고, 거더는 세그먼트를 길이와 함께 부른다', fig: 'girderfig', stack: true,
      tabs: [['sec', '단면'], ['seg', '세그먼트'], ['gt', '거더'], ['lay', '배치']], form: function () {
      var G = model.girder, col = function (title, body, cls) { return '<div class="bb-col' + (cls ? ' ' + cls : '') + '"><h3>' + title + '</h3>' + body + '</div>'; };
      var cell = function (k, label, unit) { return '<label class="bb-in"><span>' + label + '</span><input type="text" spellcheck="false" data-g="girder" data-k="' + k + '" value="' + esc(G[k]) + '"><em>' + (unit || '') + '</em></label>'; };
      var names = function (a, v) { return a.map(function (q) { return '<option' + (String(q.name) === String(v) ? ' selected' : '') + '>' + esc(q.name) + '</option>'; }).join(''); };
      if (gtab === 'seg') return '<div class="bb-cols">' + col('세그먼트 <small>단면 타입을 부르면서 변수를 지정한다 — 예 : Tw=600, H=2200 (mm). 시작과 끝이 다르면 그 사이를 곧게 잇는다</small>', grid('segments'), 'in') + col('계산값', '<div data-out="segrep"></div>') + '</div>';
      if (gtab === 'gt') { var g = model.girders[gcur];
        return '<div class="bb-cols">' + col('거더 타입 <small>세그먼트를 차례로 부르면서 길이를 지정한다 — 길이를 비운 세그먼트가 남는 길이를 갖는다</small>',
          '<div class="bb-brbar plain"><label class="bb-in"><span>고칠 타입</span><select data-gsel>' + names(model.girders, g.name) + '</select></label><label class="bb-in"><span>이름</span><input type="text" spellcheck="false" data-gname value="' + esc(g.name) + '"></label>' +
          '<button type="button" class="bb-mini" data-act="gtadd">타입 추가</button><button type="button" class="bb-mini" data-act="gtdel"' + (model.girders.length < 2 ? ' disabled' : '') + '>이 타입 삭제</button></div>' + grid('parts'), 'in') + col('계산값 <small>첫 거더의 길이에 깔아 본 것</small>', '<div data-out="gtrep"></div>') + '</div>'; }
      if (gtab === 'lay') return '<div class="bb-brbar"><b>배치</b><label class="bb-in"><span>거더 타입</span><select data-g="girder" data-k="type">' + names(model.girders, G.type) + '</select></label>' + cell('n', '거더 수', '개') + cell('spacing', '간격', 'm') + cell('offset', '중심에서 옮김', 'm') + '</div>' +
        '<div class="bb-brbar"><b>거더 끝 · 가로보</b>' + cell('gap', '지점 중심 ~ 거더 끝', 'm') + cell('bearing', '거더 끝 ~ 받침 중심', 'm') + cell('xmid', '지간 안 가로보', '개') + cell('xthk', '가로보 두께', 'mm') + '</div>' +
        '<div class="bb-cols">' + col('거더 <small>계산값 — 지간마다 곧은 단순보</small>', '<div data-out="gsum"></div>') + col('받침표 <small>하부로 넘길 값</small>', '<div data-out="bear"></div>') + '</div>';
      return '<div class="bb-cols">' + col('단면 타입 <small>I형 · T형(상부 플랜지를 넓힌 것). 치수 mm — 예시값이며 표준도 값이 아니다</small>', grid('sections'), 'in') + col('단면 값 <small>계산값</small>', '<div data-out="secrep"></div>') + '</div>';
    } },
    sub: { title: '하부 · 지점', sub: 'Substructure — 지점의 측점 · 높이를 넣고, 교각 타입(치수)을 만들어 배치한다. 3D 는 PIER 엔진이 만든다 · 기호(C · F · K)는 PIER 화면과 같다', fig: 'subfig', stack: true,
      tabs: [['lay', '지점 · 배치'], ['pt', '교각 타입']], form: function () {
      var col = function (title, body, cls) { return '<div class="bb-col' + (cls ? ' ' + cls : '') + '"><h3>' + title + '</h3>' + body + '</div>'; }, names = function (a, v) { return a.map(function (q) { return '<option' + (String(q.name) === String(v) ? ' selected' : '') + '>' + esc(q.name) + '</option>'; }).join(''); };
      if (stab === 'lay') return '<div class="bb-brbar"><b>받침</b><label class="bb-in"><span>거더 밑면 ~ 코핑 윗면</span><input type="text" spellcheck="false" data-g="sub" data-k="bh" value="' + esc(model.sub.bh) + '"><em>mm</em></label><span class="bb-hint">받침 + 받침 콘크리트 높이 — 코핑 윗면 = 그 지점에서 가장 낮은 받침 − 이 값</span></div>' +
        '<div class="bb-cols">' + col('지점 <small>Station 순으로 첫 줄 · 끝 줄이 교대, 사이가 교각. 지간은 측점의 차다. 기초 윗면을 비우면 코핑 윗면에서 10 m 아래</small>', grid('sups'), 'in') + col('계산값', '<div data-out="subrep"></div>') + '</div><p class="bb-note">교대(A1 · A2)는 아직 없다. 받침 자리를 받침 콘크리트로 넘기는 것 · 사각은 다음 단계.</p>';
      var pt = model.ptypes[pcur], rect = pt.cope === 'rect', arc = pt.cope === 'arc', multi = pt.type === 'multi', box = pt.shape === 'rect', pile = pt.fdn === 'pile';
      var f = function (k, label, unit, ph) { return '<label class="bb-pf"><span>' + label + '</span><input type="text" spellcheck="false" data-pt="' + k + '" value="' + esc(pt[k]) + '"' + (ph ? ' placeholder="' + ph + '"' : '') + '><em>' + (unit == null ? 'mm' : unit) + '</em></label>'; };
      var sel = function (k, label, opts) { return '<label class="bb-pf"><span>' + label + '</span><select data-pt="' + k + '">' + opts.map(function (q) { return '<option value="' + q[0] + '"' + (String(pt[k]) === q[0] ? ' selected' : '') + '>' + q[1] + '</option>'; }).join('') + '</select><em></em></label>'; };
      return '<div class="bb-brbar plain"><label class="bb-in"><span>고칠 타입</span><select data-psel>' + names(model.ptypes, pt.name) + '</select></label><label class="bb-in"><span>이름</span><input type="text" spellcheck="false" data-pname value="' + esc(pt.name) + '"></label>' +
        '<button type="button" class="bb-mini" data-act="ptadd">타입 추가</button><button type="button" class="bb-mini" data-act="ptdel"' + (model.ptypes.length < 2 ? ' disabled' : '') + '>이 타입 삭제</button><span class="bb-hint">치수 mm · 처음 값은 PIER 화면의 형식별 값</span></div>' +
        '<div class="bb-cols">' +
        col('형식 · 코핑', sel('type', '형식', PIER_TYPES) + sel('cope', '코핑 모양', COPE_TYPES) + f('C1', 'C1 코핑 반길이 왼쪽', 'mm', '자동') + f('C2', 'C2 코핑 반길이 오른쪽', 'mm', '자동') + f('C3', 'C3 코핑 폭 (교축)') + f('C4', rect ? 'C4 코핑 높이' : 'C4 캔틸레버 끝 두께') +
          (rect ? '' : f('C5', 'C5 헌치 높이') + f('C6', 'C6 왼쪽 헌치 길이') + f('C7', 'C7 오른쪽 헌치 길이')) + (arc ? f('C8', 'C8 왼쪽 헌치 반경') + f('C9', 'C9 오른쪽 헌치 반경') : '')) +
        col('기둥', (multi ? f('n', '기둥 수', '개') : '') + sel('shape', '단면 모양', [['circle', '원형'], ['rect', '사각']]) + (box ? f('B', 'B 폭 (교축직각)') + f('Hc', 'H 두께 (교축)') : f('D', 'D 지름')) + '<p class="bb-note">기둥 높이는 넣지 않는다 — 코핑 윗면(받침에서)과 기초 윗면(배치 탭)에서 정해진다.</p>') +
        col('기초', sel('fdn', '기초 형식', [['spread', '직접 기초'], ['pile', '말뚝 기초']]) + f('F1', 'F1 기초 높이') + f('F2', 'F2 기둥 ~ 가장자리 왼쪽') + f('F3', 'F3 기둥 ~ 가장자리 오른쪽') + f('F4', 'F4 기둥 ~ 가장자리 앞 (교축)') + f('F5', 'F5 기둥 ~ 가장자리 뒤 (교축)')) +
        (pile ? col('말뚝', f('K1', 'K1 말뚝 지름') + f('K2', 'K2 말뚝 길이') + f('K3', 'K3 가로 개수 (교축직각)', '개') + f('K4', 'K4 세로 개수 (교축)', '개') + f('K5', 'K5 가로 간격') + f('K6', 'K6 세로 간격')) : '') + '</div>';
    } },
    deck: { title: '바닥판 · 부대시설', sub: 'Deck · barriers — 선형을 따라간다. 계획고는 포장 윗면(중심선)', fig: 'xsec', form: function () {
      return card('바닥판', field('align', 'width', '교폭', 'm') + field('deck', 'slab', '슬래브 두께', 'mm') + field('deck', 'haunch', '거더 위 헌치', 'mm', '슬래브 밑면 ~ 거더 윗면 (거더 끝에서)') + field('deck', 'pave', '포장 두께', 'mm')) +
        card('왼쪽 방호벽 · 연석', field('deck', 'lw', '밑변 폭', 'mm', '0 = 없음') + field('deck', 'lh', '높이', 'mm', '연석이면 250 쯤')) +
        card('오른쪽 방호벽 · 연석', field('deck', 'rw', '밑변 폭', 'mm', '0 = 없음') + field('deck', 'rh', '높이', 'mm')) +
        card('개략 수량 <small>(계산값)</small>', '<div data-out="qty"></div>') + '<p class="bb-note">수량은 단면적 × 길이로 낸 개략값이다(가로보 · 거더 끝 블록 · 헌치는 뺐다).</p>';
    } }
  };
  //  그림 (어두운 바탕 — PLATE3D 의 미리보기 창과 같은 느낌)
  var INK = '#e2c9a0', FILL = 'rgba(226,201,160,0.16)', DIM = '#94a3b8', TXT = '#cbd5e1';
  function svg(W, H, body) { return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '">' + body + '</svg>'; }
  //  그림은 그림 칸의 실제 크기(W × H px)에 맞춰 그린다. 점 · 값은 모두 서버가 준 것이다.
  //  확대 · 이동 : 휠 = 확대(커서 자리 기준) · 끌기 = 옮기기 · Reset / 두 번 누르기 = 처음으로. 글자 크기는 그대로 두고 그림만 다시 그린다.
  var ELCOL = { L: '#e2c9a0', S: '#fbbf24', C: '#38bdf8' }, FZ = {};
  function tabOf(id) { return id === 'align' ? atab : (id === 'girder' ? gtab : (id === 'sub' ? stab : '')); }
  function figKey() { return editing ? editing + ':' + tabOf(editing) : ''; }
  function zv() { return FZ[figKey()] || { z: 1, tx: 0, ty: 0 }; }
  function zmap(W, H) { var v = zv(); return { z: v.z, X: function (x) { return (x - W / 2) * v.z + W / 2 + v.tx; }, Y: function (y) { return (y - H / 2) * v.z + H / 2 + v.ty; } }; }
  function nice(span, n) { var raw = Math.max(span, 1e-9) / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
  function niceUp(x) { var p = Math.pow(10, Math.floor(Math.log(Math.max(x, 1e-9)) / Math.LN10 + 1e-9)), m = x / p; return (m <= 1.000001 ? 1 : m <= 2.000001 ? 2 : m <= 5.000001 ? 5 : 10) * p; }
  function sT(x, y, t, o) { o = o || {}; return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" fill="' + (o.c || TXT) + '" font-size="' + (o.s || 11) + '"' + (o.a ? ' text-anchor="' + o.a + '"' : '') + (o.b ? ' font-weight="700"' : '') + '>' + t + '</text>'; }
  function sL(x1, y1, x2, y2, col, w, dash) { return '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + col + '" stroke-width="' + (w || 1) + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>'; }
  function sP(pts, col, w, dash, fill) { if (pts.length < 2) return ''; return '<path d="' + pts.map(function (q, k) { return (k ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' ') + (fill ? ' Z' : '') + '" fill="' + (fill || 'none') + '" stroke="' + col + '" stroke-width="' + (w || 1) + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + ' stroke-linejoin="round"/>'; }
  function sDot(x, y, r, col) { return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '" fill="#15181c" stroke="' + col + '" stroke-width="1.2"/>'; }
  function sBox(x, y) { return '<rect x="' + (x - 3.5).toFixed(1) + '" y="' + (y - 3.5).toFixed(1) + '" width="7" height="7" fill="#15181c" stroke="#f1f5f9" stroke-width="1.3"/>'; }
  function supCol(p) { return p.name.charAt(0) === 'A' ? COL.abut : COL.pier; }
  function pc(v, d) { return (v >= 0 ? '+' : '') + (v * 100).toFixed(d == null ? 3 : d); }
  function figPlan(c, W, H, zoom) {
    var F = c.fig.plan, br = F.br, pad = 56, all = [], g = '', Z = zmap(W, H);
    if (zoom && c.L) all = br.lf.concat(br.rt); else { F.els.forEach(function (e) { all = all.concat(e.pts); }); F.P.forEach(function (p) { all.push([p.E, p.N]); }); all = all.concat(br.lf, br.rt); }
    var E0 = Infinity, E1 = -Infinity, N0 = Infinity, N1 = -Infinity;
    all.forEach(function (p) { E0 = Math.min(E0, p[0]); E1 = Math.max(E1, p[0]); N0 = Math.min(N0, p[1]); N1 = Math.max(N1, p[1]); });
    if (zoom) { var mg = Math.max(c.L * 0.08, c.W); E0 -= mg; E1 += mg; N0 -= mg; N1 += mg; }
    var K = Math.min((W - 2 * pad) / Math.max(E1 - E0, 1), (H - 2 * pad) / Math.max(N1 - N0, 1)), Kz = K * Z.z;
    var X = function (e) { return Z.X(pad + ((W - 2 * pad) - (E1 - E0) * K) / 2 + (e - E0) * K); }, Y = function (n) { return Z.Y(H - pad - ((H - 2 * pad) - (N1 - N0) * K) / 2 - (n - N0) * K); };
    var xy = function (q) { return [X(q[0]), Y(q[1])]; }, inView = function (x, y) { return x > 4 && x < W - 4 && y > 4 && y < H - 4; };
    g += sP(F.P.map(function (p) { return [X(p.E), Y(p.N)]; }), '#64748b', 1, '5 4');   // 접선 다각형 (BP – IP – EP)
    if (c.L) g += sP(br.lf.concat(br.rt.slice().reverse()).map(xy), INK, 1.2, null, FILL);
    F.els.forEach(function (e) { g += sP(e.pts.map(xy), ELCOL[e.t], 2); });
    //  측점 눈금 — 확대한 만큼 촘촘하게 (서버가 준 눈금 가운데에서 고른다)
    var st = niceUp(Math.max(F.tick, 95 / Kz));
    F.ticks.forEach(function (t) { if (Math.abs(t[0] / st - Math.round(t[0] / st)) > 1e-6) return; var x = X(t[1]), y = Y(t[2]); if (!inView(x, y)) return; var nx = -Math.sin(t[3]), ny = -Math.cos(t[3]);
      g += sL(x - nx * 4, y - ny * 4, x + nx * 4, y + ny * 4, DIM, 1) + sT(x + nx * 16, y + ny * 16 + 3.5, staTxt(t[0]), { c: DIM, s: 10, a: 'middle' }); });
    //  곡선의 주요점 (BTC · BC · EC · ETC)
    c.rep.forEach(function (r) { r.mp.forEach(function (q) { var x = X(q[1]), y = Y(q[2]); if (!inView(x, y)) return; g += sDot(x, y, 2.6, TXT) + sT(x + Math.sin(q[3]) * 15, y + Math.cos(q[3]) * 15 + 3.5, q[0], { s: 10, a: 'middle' }); }); });
    //  BP · IP · EP — BP · EP 이름은 선형이 끝나는 쪽 바깥에
    F.P.forEach(function (p, j) {
      var x = X(p.E), y = Y(p.N); if (!inView(x, y)) return;
      var end = j === 0 || j === F.P.length - 1, hh = j === 0 ? F.h0 : F.h1, ux = end ? Math.cos(hh) * (j === 0 ? -1 : 1) : 0, uy = end ? -Math.sin(hh) * (j === 0 ? -1 : 1) : 0, r = end ? null : c.rep[j - 1];
      g += sBox(x, y) + (end ? sT(x + ux * 14, y + uy * 14 + 4, p.name, { c: '#f1f5f9', s: 12, b: 1, a: ux > 0.3 ? 'start' : (ux < -0.3 ? 'end' : 'middle') }) : sT(x + 9, y - 8, p.name, { c: '#f1f5f9', s: 12, b: 1 }));
      if (r && r.R > 0) g += sT(x + 9, y + 6, 'R = ' + f2(r.R) + (p.A1 || p.A2 ? ' · A = ' + f2(p.A1) + ' / ' + f2(p.A2) : ''), { c: DIM, s: 10.5 });
    });
    //  교량
    if (c.L) {
      g += sP(br.cl.map(xy), COL.cl, 1.4, '7 4');
      var names = zoom || Z.z > 2.5;   // 전체 그림에서는 교량을 한 번만 가리키고, 키우면 지점 이름을 적는다
      c.sup.forEach(function (p) { var a = xy(p.le), b = xy(p.re), col = supCol(p), dx = a[0] - b[0], dy = a[1] - b[1], d = Math.sqrt(dx * dx + dy * dy) || 1;
        g += sL(a[0], a[1], b[0], b[1], col, 2) + (names ? sT(a[0] + dx / d * 12, a[1] + dy / d * 12 + 4, p.name, { c: col, s: 12, b: 1, a: 'middle' }) : ''); });
      if (!names && br.mid) { var off = c.W / 2 * Kz + 32; g += sT(X(br.mid[0]) + Math.sin(br.mid[2]) * off, Y(br.mid[1]) + Math.cos(br.mid[2]) * off + 4, '교량 ' + staTxt(c.bsta) + ' ~ ' + staTxt(c.bsta + c.L), { c: INK, s: 11, b: 1, a: 'middle' }); }
    }
    //  범례 · 방위 (제자리)
    g += sT(14, 20, zoom ? '교량 평면 (위 = 북)' : '평면 선형 (위 = 북 · 오른쪽 = 동)', { c: DIM });
    [['직선', ELCOL.L], ['크로소이드', ELCOL.S], ['원곡선', ELCOL.C]].forEach(function (q, j) { g += sL(14 + j * 92, 36, 38 + j * 92, 36, q[1], 2.5) + sT(43 + j * 92, 39.5, q[0], { c: DIM, s: 10.5 }); });
    g += sL(W - 26, 44, W - 26, 16, TXT, 1.2) + sP([[W - 30, 23], [W - 26, 14], [W - 22, 23]], TXT, 1.2) + sT(W - 26, 58, 'N', { s: 11, a: 'middle', b: 1 });
    return svg(W, H, g);
  }
  //  종단 · 편경사 그림이 같이 쓰는 틀 : 가로 = 측점, 세로 = 값. 확대 · 이동은 보이는 범위를 바꾼다(틀과 눈금은 제자리).
  function staFrame(c, W, H, lo, hi, fmt, unit) {
    var sA = c.fig.sA, sB = c.fig.sB, l = 70, r = 34, t = 50, b = 44, PW = W - l - r, PH = H - t - b, v = zv(), g = '', i;
    var ux = function (X) { return ((X - W / 2 - v.tx) / v.z + W / 2 - l) / PW; }, uy = function (Y) { return ((Y - H / 2 - v.ty) / v.z + H / 2 - t) / PH; };
    var a0 = sA + ux(l) * (sB - sA), a1 = sA + ux(l + PW) * (sB - sA), h1 = hi - uy(t) * (hi - lo), h0 = hi - uy(t + PH) * (hi - lo);
    var X = function (s) { return l + (s - a0) / (a1 - a0) * PW; }, Y = function (val) { return t + (h1 - val) / (h1 - h0) * PH; };
    var ys = nice(h1 - h0, 5), xs = nice(a1 - a0, Math.max(4, Math.floor(PW / 110)));
    for (i = Math.ceil(h0 / ys - 1e-9); i * ys <= h1 + 1e-9; i++) g += sL(l, Y(i * ys), W - r, Y(i * ys), '#313846', 1) + sT(l - 8, Y(i * ys) + 3.5, fmt(i * ys), { c: DIM, s: 10.5, a: 'end' });
    for (i = Math.ceil(a0 / xs - 1e-9); i * xs <= a1 + 1e-9; i++) g += sL(X(i * xs), t, X(i * xs), H - b, '#313846', 1) + sT(X(i * xs), H - b + 16, staTxt(i * xs), { c: DIM, s: 10.5, a: 'middle' });
    g += '<rect x="' + l + '" y="' + t + '" width="' + PW.toFixed(1) + '" height="' + PH.toFixed(1) + '" fill="none" stroke="#475569" stroke-width="1"/>' + sT(l - 8, t - 10, unit, { c: DIM, s: 10.5, a: 'end' });
    g += '<clipPath id="bbClip"><rect x="' + l + '" y="' + t + '" width="' + PW.toFixed(1) + '" height="' + PH.toFixed(1) + '"/></clipPath><g clip-path="url(#bbClip)">';   // 값은 틀 안에서만 보인다
    if (c.L) g += '<rect x="' + X(c.bsta).toFixed(1) + '" y="' + t + '" width="' + Math.max(1, X(c.bsta + c.L) - X(c.bsta)).toFixed(1) + '" height="' + PH.toFixed(1) + '" fill="rgba(226,201,160,0.10)" stroke="none"/>';
    return { g: g, X: X, Y: Y, a0: a0, a1: a1, l: l, r: r, t: t, b: b };
  }
  function figProf(c, W, H) {
    var P = c.fig.prof, V = P.V, lo = Infinity, hi = -Infinity;
    V.forEach(function (v) { lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }); P.pts.forEach(function (q) { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); });
    if (hi - lo < 0.5) { lo -= 0.5; hi += 0.5; } var mg = (hi - lo) * 0.16; lo -= mg; hi += mg;
    var F = staFrame(c, W, H, lo, hi, f2, 'EL (m)'), X = F.X, Y = F.Y, g = F.g, xy = function (q) { return [X(q[0]), Y(q[1])]; };
    g += sP(V.map(function (v) { return [X(v.s), Y(v.y)]; }), '#64748b', 1, '5 4');   // VIP 를 이은 꺾은선
    g += sP(P.pts.map(xy), INK, 2);
    V.forEach(function (v, j) {
      if (v.cv.length) { g += sP(v.cv.map(xy), ELCOL.C, 2.6); [['BVC', v.cv[0]], ['EVC', v.cv[v.cv.length - 1]]].forEach(function (q) { g += sDot(X(q[1][0]), Y(q[1][1]), 2.6, TXT) + sT(X(q[1][0]), Y(q[1][1]) + 16, q[0], { s: 10, a: 'middle', c: DIM }); }); }
      var up = v.g1 == null || v.g2 == null || v.g2 <= v.g1, an = j === 0 ? 'start' : (j === V.length - 1 ? 'end' : 'middle'), dx = j === 0 ? 8 : (j === V.length - 1 ? -8 : 0);   // 볼록이면 이름을 위에, 오목이면 아래에
      g += sBox(X(v.s), Y(v.y)) + sT(X(v.s) + dx, Y(v.y) + (up ? -22 : 20), v.name + (v.L ? ' · L = ' + f2(v.L) : ''), { c: '#f1f5f9', s: 11.5, b: 1, a: an }) + sT(X(v.s) + dx, Y(v.y) + (up ? -9 : 33), staTxt(v.s) + ' · EL ' + f3(v.y), { c: DIM, s: 10.5, a: an });
      if (v.g2 != null) { var w = V[j + 1]; g += sT((X(v.s) + X(w.s)) / 2 + 10, (Y(v.y) + Y(w.y)) / 2 + 20, pc(v.g2) + ' %', { c: ELCOL.L, s: 11, a: 'start' }); }
    });
    if (c.L) c.sup.forEach(function (p) { var col = supCol(p), x = X(p.sta), y = Y(p.y); g += sL(x, y, x, H - F.b, col, 1, '3 3') + '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.2" fill="' + col + '"/>' + sT(x, F.t + 14, p.name, { c: col, s: 11, b: 1, a: 'middle' }); });
    g += '</g>' + sT(14, 20, '종단 계획고 (세로를 키워 그림) · 옅은 띠 = 교량 구간', { c: DIM }) + sL(W - 210, 17, W - 186, 17, INK, 2.5) + sT(W - 181, 20.5, '직선 경사', { c: DIM, s: 10.5 }) + sL(W - 116, 17, W - 92, 17, ELCOL.C, 2.5) + sT(W - 87, 20.5, '종단곡선', { c: DIM, s: 10.5 });
    return svg(W, H, g);
  }
  function figSuper(c, W, H) {
    var S = c.fig.sup, lo = -1, hi = 1, CL = '#38bdf8', CR = '#fbbf24';
    [S.l, S.r].forEach(function (A) { A.forEach(function (q) { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); }); });
    var mg = (hi - lo) * 0.2; lo -= mg; hi += mg;
    var F = staFrame(c, W, H, lo, hi, function (v) { return (v > 0 ? '+' : '') + f1(v); }, '편경사 (%)'), X = F.X, Y = F.Y, g = F.g;
    g += sL(F.l, Y(0), W - F.r, Y(0), '#94a3b8', 1, '2 3');
    [[S.l, CL, -1, S.lA, S.lB], [S.r, CR, 1, S.rA, S.rB]].forEach(function (q) {
      var pts = [[X(c.fig.sA), Y(q[3])]]; q[0].forEach(function (p) { if (p[0] >= c.fig.sA && p[0] <= c.fig.sB) pts.push([X(p[0]), Y(p[1])]); }); pts.push([X(c.fig.sB), Y(q[4])]);
      g += sP(pts, q[1], 2);
      q[0].forEach(function (p) { g += sDot(X(p[0]), Y(p[1]), 3, q[1]) + sT(X(p[0]), Y(p[1]) + (q[2] < 0 ? 15 : -8), (p[1] > 0 ? '+' : '') + f2(p[1]), { c: q[1], s: 10, a: 'middle' }); });
    });
    if (c.L) c.sup.forEach(function (p) { var col = supCol(p), x = X(p.sta); g += sL(x, F.t, x, H - F.b, col, 1, '3 3') + sT(x, F.t + 14, p.name, { c: col, s: 11, b: 1, a: 'middle' }); });
    g += '</g>' + sT(14, 20, '편경사 — 중심에서 바깥으로 갈 때 오르면 +, 내리면 − · 옅은 띠 = 교량 구간', { c: DIM }) + sL(W - 176, 17, W - 152, 17, CL, 2.5) + sT(W - 147, 20.5, '왼쪽', { c: DIM, s: 10.5 }) + sL(W - 104, 17, W - 80, 17, CR, 2.5) + sT(W - 75, 20.5, '오른쪽', { c: DIM, s: 10.5 });
    return svg(W, H, g);
  }
  var OUT = {
    sup: function (c) {
      var h = '<table class="bb-t"><tr><th>지점</th><th>측점</th><th>지간 (m)</th><th>계획고 (m)</th><th>종단경사 (%)</th><th>편경사 좌 / 우 (%)</th><th>X (m)</th><th>Y (m)</th></tr>';
      c.sup.forEach(function (p, i) { h += '<tr><td><b>' + p.name + '</b></td><td>' + staTxt(p.sta) + '</td><td>' + (i < c.spans.length ? f2(c.spans[i]) : '-') + '</td><td>' + f3(p.y) + '</td><td>' + pc(p.g) + '</td><td>' + pc(p.el, 2) + ' / ' + pc(p.er, 2) + '</td><td>' + f3(p.X) + '</td><td>' + f3(p.Y) + '</td></tr>'; });
      return h + '</table><div class="bb-sum">교량 길이 <b>' + f2(c.L) + ' m</b> · 지간 ' + c.spans.length + '개 · 교각 ' + Math.max(0, c.spans.length - 1) + '기' + (c.R ? ' · 구간 안 가장 작은 반경 R = ' + f2(c.R) + ' m' : ' · 평면 직선') + ' · 좌표는 넣은 좌표계 그대로</div>';
    },
    planrep: function (c) {   // 선형 계산서 — 제원 표와 주요점 측점 표 (옆으로 잘리지 않게 둘로 나눴다)
      var deg = function (r) { var d = Math.abs(r.D) * 180 / Math.PI; return d.toFixed(4) + '° ' + (r.D > 0 ? '좌' : '우'); }, tail = '선형 길이 <b>' + f3(c.len) + ' m</b> · ' + staTxt(c.sta0) + ' ~ ' + staTxt(c.end) + ' · 교량 ' + staTxt(c.bsta) + ' ~ ' + staTxt(c.bsta + c.L);
      var h1 = '<table class="bb-t"><tr><th>IP</th><th>교각</th><th>TL1 (m)</th><th>TL2 (m)</th><th>Ls1 (m)</th><th>Lc (m)</th><th>Ls2 (m)</th></tr>', h2 = '<table class="bb-t" style="margin-top:8px"><tr><th>IP</th><th>BTC</th><th>BC</th><th>EC</th><th>ETC</th></tr>', note = '', none = '<td colspan="6" style="text-align:center;color:#94a3b8">반경 없음 — 꺾인 채로 잇는다</td>';
      c.rep.forEach(function (r) {
        h1 += '<tr><td><b>' + r.name + '</b></td>' + (r.R > 0 ? '<td>' + deg(r) + '</td><td>' + f3(r.T1) + '</td><td>' + f3(r.T2) + '</td><td>' + f3(r.L1) + '</td><td>' + f3(r.Lc) + '</td><td>' + f3(r.L2) + '</td>' : none) + '</tr>';
        h2 += '<tr><td><b>' + r.name + '</b></td><td>' + (r.L1 > 1e-6 ? staTxt(r.TS) : '-') + '</td><td>' + staTxt(r.SC) + '</td><td>' + staTxt(r.CS) + '</td><td>' + (r.L2 > 1e-6 ? staTxt(r.ST) : '-') + '</td></tr>';
        if (r.cut) note += ' · ' + r.name + ' : 크로소이드가 교각보다 길어 줄여 넣음'; if (r.over) note += ' · ' + r.name + ' : 앞 곡선과 겹쳐 직선 없이 이음';
      });
      if (!c.rep.length) return '<div class="bb-sum" style="margin-top:0">IP 없음 — BP 에서 EP 까지 직선.<br>' + tail + '</div>';
      return h1 + '</table>' + h2 + '</table><div class="bb-sum">' + tail + note + '</div>';
    },
    profrep: function (c) {
      var V = c.fig.prof.V, h = '<div class="bb-scroll"><table class="bb-t"><tr><th>VIP</th><th>Station</th><th>ELEV. (m)</th><th>앞 경사 (%)</th><th>뒤 경사 (%)</th><th>곡선길이</th><th>BVC</th><th>EVC</th></tr>';
      V.forEach(function (v) { h += '<tr><td><b>' + v.name + '</b></td><td>' + staTxt(v.s) + '</td><td>' + f3(v.y) + '</td><td>' + (v.g1 == null ? '-' : pc(v.g1)) + '</td><td>' + (v.g2 == null ? '-' : pc(v.g2)) + '</td><td>' + (v.L ? f2(v.L) : '-') + '</td><td>' + (v.L ? staTxt(v.bvc) : '-') + '</td><td>' + (v.L ? staTxt(v.evc) : '-') + '</td></tr>'; });
      if (!V.length) h += '<tr><td colspan="8" style="text-align:center;color:#94a3b8">VIP 없음 — 계획고 0 으로 둔다</td></tr>';
      return h + '</table></div><div class="bb-sum">교량 구간 계획고 ' + c.sup.map(function (p) { return p.name + ' <b>' + f3(p.y) + '</b>'; }).join(' · ') + '</div>';
    },
    superrep: function (c) {
      var h = '<table class="bb-t"><tr><th>지점</th><th>측점</th><th>좌 (%)</th><th>우 (%)</th></tr>';
      c.sup.forEach(function (p) { h += '<tr><td><b>' + p.name + '</b></td><td>' + staTxt(p.sta) + '</td><td>' + pc(p.el, 3) + '</td><td>' + pc(p.er, 3) + '</td></tr>'; });
      return h + '</table><div class="bb-sum">값 = 중심에서 바깥으로 갈 때의 기울기 (오르면 +, 내리면 −). 표 사이는 곧게 잇고, 표 밖은 끝 값을 그대로 쓴다.</div>';
    },
    secrep: function (c) {
      var h = '<table class="bb-t"><tr><th>단면 타입</th><th>H (mm)</th><th>단면적 (m²)</th><th>도심 높이 (m)</th><th>단위 무게 (kN/m)</th></tr>';
      c.types.sec.forEach(function (q) { var s = c.polys[q.i]; h += '<tr><td><b>' + esc(q.name) + '</b></td><td>' + Math.round(s.H * 1000) + '</td><td>' + f3(s.A) + '</td><td>' + f3(s.yc) + '</td><td>' + f1(s.A * 24.5) + '</td></tr>'; });
      return h + '</table><div class="bb-sum">도심 높이 = 밑면에서 · 단위 무게 = 24.5 kN/m³ 로. 그림은 커서가 있는 줄의 단면이다.</div>';
    },
    segrep: function (c) {
      var h = '<table class="bb-t"><tr><th>세그먼트</th><th>단면 타입</th><th>시작 H · Tw (mm)</th><th>시작 A (m²)</th><th>끝 H · Tw (mm)</th><th>끝 A (m²)</th></tr>', mm = function (v) { return Math.round(v * 1000); };
      c.types.seg.forEach(function (q) { var a = c.polys[q.i0], b = c.polys[q.i1]; h += '<tr><td><b>' + esc(q.name) + '</b></td><td>' + esc(q.sec) + '</td><td>' + mm(a.H) + ' · ' + mm(a.Tw) + '</td><td>' + f3(a.A) + '</td><td>' + (q.i0 === q.i1 ? '같음' : mm(b.H) + ' · ' + mm(b.Tw)) + '</td><td>' + (q.i0 === q.i1 ? '-' : f3(b.A)) + '</td></tr>'; });
      return h + '</table><div class="bb-sum">이름이 비었거나 겹친 줄은 쓰지 않는다. 없는 단면 타입을 부르면 첫 단면으로 둔다.</div>';
    },
    gtrep: function (c) {
      var g = gtNow(c); if (!g) return '<div class="bb-sum" style="margin-top:0">이름을 넣으면 계산값이 나온다.</div>';
      var h = '<table class="bb-t"><tr><th>#</th><th>세그먼트</th><th>시작 (m)</th><th>끝 (m)</th><th>길이 (m)</th><th>Tw (mm)</th></tr>', mm = function (v) { return Math.round(v * 1000); };
      g.parts.forEach(function (q, i) { h += '<tr><td>' + (i + 1) + '</td><td><b>' + esc(q[4]) + '</b></td><td>' + f3(q[0]) + '</td><td>' + f3(q[1]) + '</td><td>' + f3(q[1] - q[0]) + '</td><td>' + mm(c.polys[q[2]].Tw) + (q[2] !== q[3] ? ' → ' + mm(c.polys[q[3]].Tw) : '') + '</td></tr>'; });
      return h + '</table><div class="bb-sum">거더 길이 <b>' + f3(g.L) + ' m</b> 에 깔았다' + (g.used ? ' · <b>지금 배치에 쓰는 타입</b>' : ' · 배치에는 쓰지 않는 타입 (「배치」 탭에서 고른다)') + (g.fit ? ' · 적은 길이의 합이 거더 길이와 맞지 않아 비율대로 맞췄다' : '') + '</div>';
    },
    alignfig: function (c, W, H) {   // 고른 탭의 그림
      return atab === 'prof' ? figProf(c, W, H) : atab === 'super' ? figSuper(c, W, H) : figPlan(c, W, H, atab === 'sup');
    },
    girderfig: function (c, W, H) {   // 고른 탭의 그림
      if (gtab === 'lay') return OUT.xsec(c, W, H);
      var Z = zmap(W, H), g = '', find = function (list, nm) { for (var i = 0; i < list.length; i++) if (list[i].name === String(nm)) return list[i]; return null; };
      if (gtab === 'seg') {   // 시작 단면 · 끝 단면을 나란히
        var m = model.segments[cur.segments] || model.segments[0], q = find(c.types.seg, m.name) || c.types.seg[0], a = c.polys[q.i0], b = c.polys[q.i1];
        var K = Math.min((W / 2 - 150) / Math.max(a.Bt, a.Bb, b.Bt, b.Bb), (H - 150) / Math.max(a.H, b.H));
        g += drawSec(a, W * 0.27, H / 2 + 22, K, Z, true) + drawSec(b, W * 0.73, H / 2 + 22, K, Z, true);
        g += sT(Z.X(W * 0.27), Z.Y(24), '시작 단면', { s: 12, b: 1, a: 'middle', c: '#f1f5f9' }) + sT(Z.X(W * 0.73), Z.Y(24), q.i0 === q.i1 ? '끝 단면 (시작과 같음)' : '끝 단면', { s: 12, b: 1, a: 'middle', c: '#f1f5f9' });
        g += sL(Z.X(W * 0.46), Z.Y(H / 2), Z.X(W * 0.54), Z.Y(H / 2), DIM, 1.2) + sP([[Z.X(W * 0.54) - 7, Z.Y(H / 2) - 4], [Z.X(W * 0.54), Z.Y(H / 2)], [Z.X(W * 0.54) - 7, Z.Y(H / 2) + 4]], DIM, 1.2);
        return svg(W, H, g + sT(14, 20, '세그먼트 ' + esc(q.name) + ' — 단면 타입 ' + esc(q.sec), { c: DIM }));
      }
      if (gtab === 'gt') return figGirder(c, W, H);
      var ms = model.sections[cur.sections] || model.sections[0], qs = find(c.types.sec, ms.name) || c.types.sec[0], s = c.polys[qs.i];
      return svg(W, H, drawSec(s, W / 2, H / 2, Math.min((W - 300) / Math.max(s.Bt, s.Bb), (H - 100) / s.H), Z, true) + sT(14, 20, '단면 타입 ' + esc(qs.name), { c: DIM }));
    },
    subrep: function (c) {
      var h = '<div class="bb-scroll"><table class="bb-t"><tr><th>지점</th><th>측점</th><th>지간 (m)</th><th>계획고 (m)</th><th>교각 타입</th><th>코핑 윗면 EL</th><th>기초 윗면 EL</th><th>높이 (m)</th><th>3D</th></tr>';
      c.sup.forEach(function (p, k) { var pl = pierPlan(c, k), got = pierGot(pl);
        h += '<tr><td><b>' + p.name + '</b></td><td>' + staTxt(p.sta) + '</td><td>' + (k < c.spans.length ? f2(c.spans[k]) : '-') + '</td><td>' + f3(p.y) + '</td>' +
             (pl ? '<td>' + esc(pl.pt) + ' · ' + pierName(pl.type) + '</td><td>' + f3(pl.top) + '</td><td>' + f3(pl.fdn) + '</td><td>' + f3(pl.top - pl.fdn) + '</td><td>' + (got ? (got.err ? esc(got.err) : '받음') : '받는 중…') + '</td>' : '<td colspan="5" style="text-align:center;color:#94a3b8">교대 — 아직 없음</td>') + '</tr>'; });
      return h + '</table></div><div class="bb-sum">교량 길이 <b>' + f2(c.L) + ' m</b> · 지간 ' + c.spans.length + '개. 높이 = 기초 윗면 ~ 코핑 윗면. 기초 윗면이 너무 높으면 코핑 아래로 0.5 m 는 남긴다.</div>';
    },
    subfig: function (c, W, H) {
      if (stab !== 'lay') return figPier(c, W, H);
      //  옆에서 본 교량 — 상부와 교각 (같은 축척)
      var Z = zmap(W, H), plans = [], y1 = -Infinity, y0 = Infinity, g = '';
      plans = pierPlans(c);
      if (!c.L) return svg(W, H, sT(W / 2, H / 2, '지간 구성을 넣으세요', { a: 'middle', s: 13 }));
      c.sup.forEach(function (p) { y1 = Math.max(y1, p.y); y0 = Math.min(y0, p.y - c.drop - c.sec.H); }); plans.forEach(function (pl) { y0 = Math.min(y0, pl.fdn - pl.q.BH / 1000 - 0.1); });
      y1 += 1.6; y0 -= 1.2;
      var s0 = c.bsta - 5, s1 = c.bsta + c.L + 5, K = Math.min((W - 120) / (s1 - s0), (H - 96) / (y1 - y0));
      var X = function (st) { return Z.X(60 + ((W - 120) - (s1 - s0) * K) / 2 + (st - s0) * K); }, Y = function (y) { return Z.Y(54 + ((H - 96) - (y1 - y0) * K) / 2 + (y1 - y) * K); };
      var top = c.sup.map(function (p) { return [X(p.sta), Y(p.y)]; }), mid = c.sup.map(function (p) { return [X(p.sta), Y(p.y - c.drop)]; }), bot = c.sup.map(function (p) { return [X(p.sta), Y(p.y - c.drop - c.sec.H)]; });
      g += sP(mid.concat(bot.slice().reverse()), INK, 1.2, null, FILL) + sP(top.concat(mid.slice().reverse()), INK, 1.2, null, 'rgba(185,195,207,0.30)');   // 거더 · 바닥판
      plans.forEach(function (pl) {
        var x = pl.sta, col = COL.pier, q = pl.q, cd = q.colD / 1000, ch = q.capH / 1000, box = function (a, b, ya, yb, fill) { return sP([[X(x - a), Y(ya)], [X(x + b), Y(ya)], [X(x + b), Y(yb)], [X(x - a), Y(yb)]], '#cbd5e1', 1.2, null, fill); };
        g += box(q.FF / 1000 + cd / 2, q.FB / 1000 + cd / 2, pl.fdn, pl.fdn - q.BH / 1000, 'rgba(148,163,184,0.22)') + box(cd / 2, cd / 2, pl.top - ch, pl.fdn, 'rgba(148,163,184,0.30)') + box(q.TB / 2000, q.TB / 2000, pl.top, pl.top - ch, 'rgba(148,163,184,0.38)');
        g += sT(X(x), Y(pl.fdn - q.BH / 1000) + 16, pl.name + ' · ' + esc(pl.pt), { c: col, s: 11.5, b: 1, a: 'middle' }) + sT(X(x + q.TB / 2000) + 6, Y(pl.top) + 12, 'EL ' + f2(pl.top), { s: 10.5, c: DIM }) + sT(X(x + q.FB / 1000 + cd / 2) + 6, Y(pl.fdn) + 4, 'EL ' + f2(pl.fdn), { s: 10.5, c: DIM }) +
             sL(X(x - cd / 2) - 12, Y(pl.top), X(x - cd / 2) - 12, Y(pl.fdn), DIM, 1) + sT(X(x - cd / 2) - 16, (Y(pl.top) + Y(pl.fdn)) / 2 + 4, f2(pl.top - pl.fdn), { s: 10.5, a: 'end' });
      });
      [c.sup[0], c.sup[c.sup.length - 1]].forEach(function (p) { g += sL(X(p.sta), Y(p.y - c.drop - c.sec.H), X(p.sta), Y(y0 + 1.2), COL.abut, 1, '4 4') + sT(X(p.sta), Y(y0 + 1.2) + 14, p.name + ' — 교대는 아직 없음', { c: COL.abut, s: 11, a: 'middle' }); });
      c.sup.forEach(function (p) { g += sT(X(p.sta), Y(p.y) - 8, staTxt(p.sta), { s: 10, c: DIM, a: 'middle' }); });
      return svg(W, H, g + sT(14, 20, '옆에서 본 교량 (가로 · 세로 같은 축척)', { c: DIM }));
    },
    xsec: function (c, W, H) {   // 횡단면 (바닥판 · 포장 · 방호벽 · 거더) — 교량 시점(A1)의 편경사로
      var pr = outlines(c, c.sup[0].el, c.sup[0].er), s = c.sec, Wd = c.W, Z = zmap(W, H), top = Math.max(c.deck.lh, c.deck.rh) + 0.25, bot = c.drop + s.H + Math.abs(pr.cy(Wd / 2)) + 0.45, K = Math.min((W - 60) / Wd, (H - 70) / (top + bot));
      var X = function (o) { return Z.X(W / 2 + o * K); }, y00 = (H - 30 - (top + bot) * K) / 2, Y = function (h) { return Z.Y(y00 + (top - h) * K); }, path = function (p, col, w, fill) { return sP(p.map(function (q) { return [X(q[0]), Y(q[1])]; }), col, w, null, fill); };
      var g = path(pr.slab, INK, 1.2, 'rgba(185,195,207,0.30)');
      if (pr.pave) g += path(pr.pave, '#9ca3af', 0.8, 'rgba(75,85,99,0.9)');
      [pr.bl, pr.br].forEach(function (b) { if (b) g += path(b, INK, 1.2, FILL); });
      c.offs.forEach(function (o, j) { var yg = pr.cy(o) - c.drop; g += path(s.poly.map(function (p) { return [o + p[0], yg + p[1]]; }), INK, 1.2, FILL) + sT(X(o), Y(yg - s.H) + 15, 'G' + (j + 1), { a: 'middle' }); });
      for (var j = 0; j + 1 < c.offs.length; j++) { var ya = Y(pr.cy(c.offs[j]) - c.drop - s.H) + 30; g += sL(X(c.offs[j]), ya, X(c.offs[j + 1]), ya, DIM, 1) + (j === 0 ? sT((X(c.offs[0]) + X(c.offs[1])) / 2, ya + 14, '@ ' + f2(c.spc), { a: 'middle' }) : ''); }
      g += sL(X(0), 6, X(0), H - 6, COL.cl, 1, '6 4');
      g += sL(X(-Wd / 2), Y(top) - 4, X(Wd / 2), Y(top) - 4, DIM, 1) + sT(X(0), Y(top) - 10, '교폭 ' + f2(Wd) + ' m', { s: 12, a: 'middle' });
      g += (c.over.l < 0 || c.over.r < 0) ? sT(W / 2, H - 12, '바깥 거더가 바닥판 밖으로 나간다 — 거더 수 · 간격 · 교폭을 확인하세요', { s: 12, c: '#fbbf24', a: 'middle' }) : sT(W / 2, H - 12, '내민 길이 왼쪽 ' + f2(c.over.l) + ' / 오른쪽 ' + f2(c.over.r) + ' m', { c: DIM, a: 'middle' });
      return svg(W, H, g);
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
      c.qty.forEach(function (r) { var v = r[1] * r[2]; if (r[0] !== '포장') con += v; h += '<tr><td><b>' + r[0] + '</b></td><td>' + f3(r[1]) + '</td><td>' + f2(r[2]) + '</td><td>' + f2(v) + '</td></tr>'; });
      return h + '</table><div class="bb-sum">콘크리트(포장 빼고) <b>' + f1(con) + ' m³</b></div>';
    }
  };
  function gtNow(c) { var nm = String((model.girders[gcur] || {}).name), a = c.types.g; for (var i = 0; i < a.length; i++) if (a[i].name === nm) return a[i]; return null; }
  //  단면 하나를 (cx, cy) 를 가운데로 그린다. K = px / m
  function drawSec(s, cx, cy, K, Z, dims) {
    var w = Math.max(s.Bt, s.Bb), X = function (x) { return Z.X(cx + x * K); }, Y = function (y) { return Z.Y(cy - s.H * K / 2 - y * K); }, mmv = function (v) { return Math.round(v * 1000); };
    var dim = function (x1, y1, x2, y2, t, dx, dy, anc) { return sL(x1, y1, x2, y2, DIM, 1) + sT((x1 + x2) / 2 + (dx || 0), (y1 + y2) / 2 + (dy || 0), t, { s: 12, a: anc || 'middle' }); };
    var g = sP(s.poly.map(function (p) { return [X(p[0]), Y(p[1])]; }), INK, 1.6, null, FILL);
    if (dims) g += dim(X(-s.Bt / 2), Y(0) - 14, X(s.Bt / 2), Y(0) - 14, 'Bt ' + mmv(s.Bt), 0, -6) + dim(X(-s.Bb / 2), Y(-s.H) + 16, X(s.Bb / 2), Y(-s.H) + 16, 'Bb ' + mmv(s.Bb), 0, 16) +
      dim(X(w / 2) + 26, Y(0), X(w / 2) + 26, Y(-s.H), 'H ' + mmv(s.H), 8, 4, 'start') + dim(X(-w / 2) - 22, Y(0), X(-w / 2) - 22, Y(-s.Tt), 'Tt ' + mmv(s.Tt), -6, 4, 'end') + dim(X(-w / 2) - 22, Y(-(s.H - s.Tb)), X(-w / 2) - 22, Y(-s.H), 'Tb ' + mmv(s.Tb), -6, 4, 'end') +
      sT(X(s.Tw / 2) + 8, Y(-s.H / 2), 'Tw ' + mmv(s.Tw), { s: 12 }) + '<circle cx="' + X(0).toFixed(1) + '" cy="' + Y(-(s.H - s.yc)).toFixed(1) + '" r="3" fill="' + COL.cl + '"/>' + sT(X(0) - 8, Y(-(s.H - s.yc)) + 4, '도심', { s: 11, c: COL.cl, a: 'end' });
    return g;
  }
  //  거더 타입 : 옆에서 본 모습(세그먼트 · 높이)과 위에서 본 복부(두께)
  function figGirder(c, W, H) {
    var gt = gtNow(c), Z = zmap(W, H), g = sT(14, 20, '거더 타입 ' + esc((model.girders[gcur] || {}).name) + ' — 위 : 옆에서 본 모습 · 아래 : 위에서 본 복부와 하부 플랜지 (세로를 키워 그림)', { c: DIM });
    if (!gt) return svg(W, H, g + sT(W / 2, H / 2, '이름을 넣으면 그림이 나온다', { a: 'middle', s: 13 }));
    var P = c.polys, L = gt.L, Hm = 0, Bm = 0; gt.parts.forEach(function (q) { Hm = Math.max(Hm, P[q[2]].H, P[q[3]].H); Bm = Math.max(Bm, P[q[2]].Bb, P[q[3]].Bb, P[q[2]].Tw, P[q[3]].Tw); });
    var l = 60, Kx = (W - 2 * l) / L, eh = Math.min(H * 0.34, 150), Ky = eh / Hm, y0 = 62, ph = Math.min(H * 0.16, 56), Kp = ph / Bm, yp = y0 + eh + 64 + ph / 2, mm = function (v) { return Math.round(v * 1000); };
    var X = function (t) { return Z.X(l + t * Kx); }, Ye = function (h) { return Z.Y(y0 + h * Ky); }, Yp = function (o) { return Z.Y(yp + o * Kp); }, tones = ['rgba(226,201,160,0.26)', 'rgba(56,189,248,0.20)', 'rgba(251,191,36,0.20)', 'rgba(167,139,250,0.22)', 'rgba(52,211,153,0.20)'], tone = {}, nt = 0;
    gt.parts.forEach(function (q) {
      var a = P[q[2]], b = P[q[3]], x0 = X(q[0]), x1 = X(q[1]); if (tone[q[4]] == null) tone[q[4]] = tones[nt++ % tones.length];
      g += sP([[x0, Ye(0)], [x1, Ye(0)], [x1, Ye(b.H)], [x0, Ye(a.H)]], INK, 1.3, null, tone[q[4]]);   // 옆모습
      g += sL(x0, Ye(a.Tt + a.Ht), x1, Ye(b.Tt + b.Ht), '#64748b', 1, '4 3') + sL(x0, Ye(a.H - a.Tb - a.Hb), x1, Ye(b.H - b.Tb - b.Hb), '#64748b', 1, '4 3');   // 복부의 위 · 아래 끝
      g += sP([[x0, Yp(-a.Bb / 2)], [x1, Yp(-b.Bb / 2)], [x1, Yp(b.Bb / 2)], [x0, Yp(a.Bb / 2)]], '#64748b', 1, null, 'rgba(100,116,139,0.10)');   // 하부 플랜지
      g += sP([[x0, Yp(-a.Tw / 2)], [x1, Yp(-b.Tw / 2)], [x1, Yp(b.Tw / 2)], [x0, Yp(a.Tw / 2)]], INK, 1.3, null, tone[q[4]]);   // 복부
      if (x1 - x0 > 26) g += sT((x0 + x1) / 2, (Ye(0) + Ye(Math.min(a.H, b.H))) / 2 + 4, esc(q[4]), { s: 11.5, b: 1, a: 'middle', c: '#f1f5f9' });
      var yd = Z.Y(y0 + eh + 18); g += sL(x0, yd, x1, yd, DIM, 1) + sL(x0, yd - 4, x0, yd + 4, DIM, 1) + sL(x1, yd - 4, x1, yd + 4, DIM, 1) + (x1 - x0 > 34 ? sT((x0 + x1) / 2, yd + 14, f3(q[1] - q[0]), { s: 10.5, a: 'middle' }) : '');
      if (x1 - x0 > 60 || q[2] !== q[3]) g += sT(x0 + 3, Yp(-a.Tw / 2) - 5, String(mm(a.Tw)), { s: 10, c: DIM });
    });
    var last = gt.parts[gt.parts.length - 1], e = P[last[3]]; g += sT(X(L) - 3, Yp(-e.Tw / 2) - 5, String(mm(e.Tw)), { s: 10, c: DIM, a: 'end' });
    g += sL(X(0), Yp(0), X(L), Yp(0), COL.cl, 1, '6 4') + sT(X(0) - 8, Ye(Hm / 2) + 4, 'H ' + mm(P[gt.parts[0][2]].H), { s: 10.5, a: 'end' }) + sT(X(0) - 8, Yp(0) + 4, 'Tw', { s: 10.5, a: 'end' });
    g += sT(X(L / 2), Z.Y(yp + ph / 2 + 30), '거더 길이 ' + f3(L) + ' m' + (gt.fit ? ' — 적은 길이의 합과 달라 비율대로 맞춤' : ''), { a: 'middle', c: DIM });
    return svg(W, H, g);
  }
  //  삼각형 덩어리 → 모서리 (꺾인 모서리 · 가장자리, 그리고 보는 방향마다 윤곽이 되는 모서리)
  function meshEdges(M) {
    if (M.edges) return M.edges;
    var E = {}, key = function (i) { return Math.round(M.T[i]) + ',' + Math.round(M.T[i + 1]) + ',' + Math.round(M.T[i + 2]); }, T = M.T, out = [], t, k;
    for (t = 0; t < T.length; t += 9) {
      var ax = T[t + 3] - T[t], ay = T[t + 4] - T[t + 1], az = T[t + 5] - T[t + 2], bx = T[t + 6] - T[t], by = T[t + 7] - T[t + 1], bz = T[t + 8] - T[t + 2], nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      for (k = 0; k < 3; k++) { var i0 = t + k * 3, i1 = t + ((k + 1) % 3) * 3, a = key(i0), b = key(i1), id = a < b ? a + '|' + b : b + '|' + a; (E[id] = E[id] || { p: [T[i0], T[i0 + 1], T[i0 + 2], T[i1], T[i1 + 1], T[i1 + 2]], n: [] }).n.push([nx / nl, ny / nl, nz / nl]); }
    }
    Object.keys(E).forEach(function (id) { var e = E[id]; if (e.n.length !== 2) { e.sharp = true; } else { var d = e.n[0][0] * e.n[1][0] + e.n[0][1] * e.n[1][1] + e.n[0][2] * e.n[1][2]; e.sharp = d < 0.9; } out.push(e); });
    M.edges = out; return out;
  }
  //  교각 타입 : 정면(교축직각으로 본 것) · 측면(교축으로 본 것) — PIER 엔진이 준 실제 덩어리에서 그린다
  function figPier(c, W, H) {
    var pl = typePlan(c), got = pierGot(pl), Z = zmap(W, H), g = sT(14, 20, '교각 타입 ' + esc(pl ? pl.pt : '') + ' — 왼쪽 : 정면 (교축직각) · 오른쪽 : 측면 (교축). PIER 엔진이 만든 덩어리', { c: DIM });
    if (!got || !got.T) return svg(W, H, g + sT(W / 2, H / 2, got && got.err ? esc(got.err) : 'PIER 엔진에서 받는 중…', { a: 'middle', s: 13 }));
    var E = meshEdges(got), mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (var i = 0; i < got.T.length; i += 3) for (var k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], got.T[i + k]); mx[k] = Math.max(mx[k], got.T[i + k]); }
    var wF = mx[0] - mn[0], wS = mx[1] - mn[1], hh = mx[2] - mn[2], gap = 110, K = Math.min((W - 150 - gap) / (wF + wS), (H - 110) / hh), tot = (wF + wS) * K + gap, x0 = (W - tot) / 2, yb = H - 46 - ((H - 110) - hh * K) / 2;
    var view = function (ax, ox, vdir, title) {   // ax = 가로로 놓을 축(0 = x, 1 = y), vdir = 보는 방향의 축
      E.forEach(function (e) {
        var show = e.sharp; if (!show && e.n.length === 2) show = (e.n[0][vdir] > 1e-6) !== (e.n[1][vdir] > 1e-6);   // 둥근 면의 윤곽
        if (show) g += sL(Z.X(ox + (e.p[ax] - mn[ax]) * K), Z.Y(yb - (e.p[2] - mn[2]) * K), Z.X(ox + (e.p[3 + ax] - mn[ax]) * K), Z.Y(yb - (e.p[5] - mn[2]) * K), INK, 1);
      });
      g += sT(Z.X(ox + (mx[ax] - mn[ax]) * K / 2), Z.Y(yb + 30), title + ' ' + f2((mx[ax] - mn[ax]) / 1000) + ' m', { a: 'middle', c: DIM });
    };
    view(0, x0, 1, '정면 · 폭'); view(1, x0 + wF * K + gap, 0, '측면 · 폭');
    var q = pl.q, zt = Z.Y(yb - (mx[2] - mn[2]) * K), zf = Z.Y(yb - (0 - mn[2]) * K), xd = Z.X(x0 - 26);
    g += sL(xd, zt, xd, zf, DIM, 1) + sL(xd - 4, zt, xd + 4, zt, DIM, 1) + sL(xd - 4, zf, xd + 4, zf, DIM, 1) + sT(xd - 6, (zt + zf) / 2 + 4, f2(mx[2] / 1000) + ' m', { s: 10.5, a: 'end' });   // 기초 윗면 ~ 코핑 윗면
    g += sT(Z.X(x0 + wF * K / 2), Z.Y(yb - hh * K - 12), '코핑 ' + f2((q.TLL + q.TLR) / 1000) + ' × ' + f2(q.TB / 1000) + ' m · 높이 ' + f2(q.capH / 1000), { a: 'middle', s: 10.5 });
    return svg(W, H, g + sT(14, 38, '높이는 이 타입을 쓰는 첫 교각의 것' + (pl.name ? ' (' + pl.name + ')' : ' — 아직 쓰는 교각이 없어 10 m 로'), { c: DIM, s: 10.5 }));
  }
  var FIGBAR = '<div class="bb-figbar"><span>휠 = 확대 · 끌기 = 옮기기</span><button type="button" data-act="figreset" title="처음 크기로 (그림을 두 번 눌러도 된다)">Reset</button></div>';
  function drawFig() {   // 열려 있는 창의 그림만 다시 그린다 (확대 · 이동 때마다)
    var fig = el('bbFig'); if (!editing || !fig) return;
    var W = Math.max(360, fig.clientWidth), H = Math.max(220, fig.clientHeight);
    fig.innerHTML = C ? OUT[EDIT[editing].fig](C, W, H) + FIGBAR : '<div class="bb-view-msg">' + esc(askErr || '서버에서 계산해 오는 중입니다…') + '</div>';
  }
  function syncSups() {
    var tb = el('bbForm') && el('bbForm').querySelector('.bb-g[data-grid="sups"]'); if (!tb) return;
    Array.prototype.forEach.call(tb.querySelectorAll('tr'), function (tr, n) { if (!n) return; var q = supAt(n - 1), nm = tr.querySelector('td.nm'); if (nm) nm.textContent = q ? q.name : '-';
      Array.prototype.forEach.call(tr.querySelectorAll('[data-k="ptype"],[data-k="fel"]'), function (x) { x.disabled = !q || q.abut; }); });
  }
  function refresh() {   // 목록과, 열려 있는 창의 그림 · 계산값을 다시 채운다 (입력 칸은 건드리지 않는다 — 치던 글자가 안 날아가게)
    renderSide();
    if (editing) {
      var form = el('bbForm');
      if (form && C) Array.prototype.forEach.call(form.querySelectorAll('[data-out]'), function (n) { var k = n.getAttribute('data-out'); if (OUT[k]) n.innerHTML = OUT[k](C); });
      syncSups(); drawFig();   // 계산표를 채운 다음에 — 그림 칸 크기가 그때 정해진다
    }
  }
  function openEdit(id, tab) {
    var E = EDIT[id], pv = el('bbPv'); if (!E || !pv) return;
    if (tab) { if (id === 'girder') gtab = tab; else if (id === 'align') atab = tab; else if (id === 'sub') stab = tab; } ensure();
    editing = id; el('bbPvTitle').textContent = E.title; el('bbPvSub').textContent = E.sub;
    var win = pv.querySelector('.bb-win'), tabs = el('bbTabs'); win.classList.toggle('stack', !!E.stack);
    tabs.innerHTML = E.tabs ? E.tabs.map(function (t) { return '<button type="button" data-atab="' + t[0] + '"' + (tabOf(id) === t[0] ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') : '';
    el('bbForm').innerHTML = E.form(); el('bbForm').scrollTop = 0; el('bbFig').innerHTML = '';
    pv.style.display = 'flex'; refresh();
    var first = el('bbForm').querySelector('input[type=text]:not([disabled])'); if (first) { try { first.focus(); first.select(); } catch (e) {} }
  }
  function closeEdit() { editing = null; var pv = el('bbPv'); if (pv) pv.style.display = 'none'; }
  function closeMenus() { Array.prototype.forEach.call(root.querySelectorAll('.bb-drop.open'), function (d) { d.classList.remove('open'); }); }
  function onInput(ev) {
    var t = ev.target; if (!t || !t.getAttribute) return;
    if (t.hasAttribute('data-layer')) { layers[t.getAttribute('data-layer')] = !!t.checked; draw3d(false); return; }
    if (t.hasAttribute('data-pname')) { var pp = model.ptypes[pcur], op = String(pp.name); pp.name = t.value; if (op !== '' && !model.ptypes.some(function (q) { return String(q.name) === op; })) model.sups.forEach(function (r) { if (String(r.ptype) === op) r.ptype = t.value; }); save(); paint(false); return; }   // 교각 타입의 이름
    if (t.hasAttribute('data-pt')) {   // 교각 타입의 한 칸 — DARI3D 서버에 물을 것은 없고 PIER 엔진에만 다시 묻는다
      var pk = t.getAttribute('data-pt'), po = model.ptypes[pcur]; if (pk === 'type') ptPreset(po, t.value); else po[pk] = t.value;
      save(); if (t.tagName === 'SELECT') { el('bbForm').innerHTML = EDIT.sub.form(); } paint(false); return;
    }
    if (t.hasAttribute('data-gname')) { var gg = model.girders[gcur], og = gg.name; gg.name = t.value; if (String(model.girder.type) === String(og)) model.girder.type = t.value; save(); ask(false); return; }   // 거더 타입의 이름
    var g = t.getAttribute('data-g'), k = t.getAttribute('data-k'), arr = t.getAttribute('data-arr'); if (!k) return;
    if (arr) {   // 표의 한 칸
      var rows = rowsOf(arr), rw = rows && rows[+t.getAttribute('data-i')]; if (!rw) return; var old = rw[k]; rw[k] = t.value;
      if (k === 'name' && (arr === 'sections' || arr === 'segments')) rename(arr, old, t.value);
      save(); ask(arr === 'ips' || (arr === 'sups' && k === 'sta')); return;
    }
    if (!g || !model[g]) return;
    model[g][k] = t.value;
    save(); ask(g === 'align');   // 교량 크기가 바뀌면 화면에 다시 맞춘다
  }
  function act(name) {
    if (name === 'reset' || name === 'example') {
      var src = name === 'reset' ? DEF : EXAMPLE; GROUPS.forEach(function (g) { Object.keys(DEF[g]).forEach(function (k) { model[g][k] = copy(src[g][k] != null ? src[g][k] : DEF[g][k]); }); });
      TOPS.forEach(function (k) { model[k] = copy(src[k]); }); gcur = 0; pcur = 0; cur = { sections: 0, segments: 0 }; model.name = src.name; var nm = el('bbName'); if (nm) nm.value = model.name;
      save(); FZ = {}; if (editing) openEdit(editing); ask(true, true);
    } else if (name === 'fit') { draw3d(true); }
    else if (name === 'figreset') { delete FZ[figKey()]; drawFig(); }
    else if (name.indexOf('atab:') === 0) { openEdit(editing, name.slice(5)); }
    else if (name === 'ptadd') { var pn = 2, hasP = function (nm) { return model.ptypes.some(function (q) { return String(q.name) === nm; }); }; while (hasP('PT' + pn)) pn++; var np2 = copy(model.ptypes[pcur]); np2.name = 'PT' + pn; model.ptypes.push(np2); pcur = model.ptypes.length - 1; regrid(); }
    else if (name === 'ptdel') { if (model.ptypes.length > 1) { var dp = model.ptypes.splice(pcur, 1)[0]; pcur = Math.max(0, pcur - 1); model.sups.forEach(function (r) { if (String(r.ptype) === String(dp.name)) r.ptype = model.ptypes[pcur].name; }); regrid(); } }
    else if (name === 'gtadd') { var nn = 2, hasG = function (nm) { return model.girders.some(function (q) { return String(q.name) === nm; }); }; while (hasG('G' + nn)) nn++; model.girders.push({ name: 'G' + nn, parts: copy(model.girders[gcur].parts) }); gcur = model.girders.length - 1; regrid(); }
    else if (name === 'gtdel') { if (model.girders.length > 1) { var del = model.girders.splice(gcur, 1)[0]; gcur = Math.max(0, gcur - 1); if (String(model.girder.type) === String(del.name)) model.girder.type = model.girders[gcur].name; regrid(); } }
    else if (name.indexOf('rowadd:') === 0 || name.indexOf('rowdel:') === 0) {
      var q = name.split(':'), rows = rowsOf(q[1]), i = +q[2]; if (!rows) return;
      if (q[0] === 'rowadd') { rows.splice(i + 1, 0, blankRow(q[1], rows[i])); if (cur[q[1]] != null) cur[q[1]] = i + 1; regrid([q[1], i + 1, ALIGN_ARR[q[1]][0]]); }
      else if (rows.length > GRID[q[1]].min) { rows.splice(i, 1); regrid(); }
    } else if (name.indexOf('supcopy:') === 0) {   // 편경사 : 반대쪽과 같게 · 대칭으로 (ALine 의 「우측과 동일 · 대칭」)
      var u = name.split(':'), from = u[1] === 'sl' ? 'sr' : 'sl';
      model.align[u[1]] = model.align[from].map(function (r) { var v = num(r.pct, NaN); return { sta: r.sta, pct: u[2] === 'sym' && isFinite(v) ? -v : r.pct }; }); regrid();
    }
    else if (name === 'closeedit') { closeEdit(); }
    else if (name === 'savejson') {
      try { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(model, null, 2)], { type: 'application/json' })); a.download = 'dari3d_' + (model.name || 'bridge').replace(/[^0-9A-Za-z가-힣_-]+/g, '_') + '.json'; document.body.appendChild(a); a.click(); document.body.removeChild(a); } catch (e) {}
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
    if (editing) drawFig();   // 그림은 칸 크기를 따라간다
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
  //  poly 가 함수면 틀마다 다른 외곽을 쓴다(편경사가 바뀌는 바닥판) — 꼭짓점 수는 같아야 한다.
  function loft(poly, frames) {
    var T = three.T, fn = typeof poly === 'function' ? poly : function () { return poly; }, p0 = fn(0), m = p0.length, pos = [], idx = [], f, i, j;
    for (f = 0; f < frames.length; f++) { var F = frames[f], pf = fn(f); for (i = 0; i < m; i++) pos.push(F.o[0] + F.x[0] * pf[i][0] + F.y[0] * pf[i][1], F.o[1] + F.x[1] * pf[i][0] + F.y[1] * pf[i][1], F.o[2] + F.x[2] * pf[i][0] + F.y[2] * pf[i][1]); }
    for (f = 0; f + 1 < frames.length; f++) for (i = 0; i < m; i++) { j = (i + 1) % m; var a = f * m + i, b = f * m + j, c2 = (f + 1) * m + i, d = (f + 1) * m + j; idx.push(a, b, c2, b, d, c2); }
    var tri = T.ShapeUtils.triangulateShape(p0.map(function (p) { return new T.Vector2(p[0], p[1]); }), []), last = (frames.length - 1) * m;
    tri.forEach(function (t) { idx.push(t[0], t[1], t[2], last + t[0], last + t[2], last + t[1]); });
    var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    geo = geo.toNonIndexed(); geo.computeVertexNormals(); return geo;   // 면마다 따로 — 모서리가 또렷하게
  }
  function draw3d(fitView) {
    if (!three) return;
    var T = three.T, g = three.grp, c = C;
    if (!c) return;   // 아직 서버 답이 없다 — 있던 그림을 그대로 둔다
    while (g.children.length) { var o = g.children.pop(); if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }
    if (!c.L || !c.frames.length) { three.dirty = true; return; }
    var mat = function (col) { return new T.MeshPhongMaterial({ color: new T.Color(col), side: T.DoubleSide, shininess: 6 }); };
    var add = function (geo, col, edge) { g.add(new T.Mesh(geo, mat(col))); if (edge) g.add(new T.LineSegments(new T.EdgesGeometry(geo, 28), new T.LineBasicMaterial({ color: 0x3f4a59 }))); };
    var line = function (pts, col) { g.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: new T.Color(col) }))); };
    var V = function (p) { return new T.Vector3(p[0], p[1], p[2]); };
    //  서버가 준 틀 [x, y, z, 방향각, 왼쪽 편경사, 오른쪽 편경사] — 틀마다 횡단 외곽을 세워 이어 붙인다
    var frames = [], prs = [], cl = [], minY = Infinity, pts = [];
    c.frames.forEach(function (f) {
      var sn = Math.sin(f[3]), cs = Math.cos(f[3]), pr = outlines(c, f[4], f[5]);
      frames.push({ o: [f[0], f[1], f[2]], x: [-sn, 0, cs], y: [0, 1, 0] }); prs.push(pr); cl.push(new T.Vector3(f[0], f[1] + 0.03, f[2])); minY = Math.min(minY, f[1]);
      [-c.W / 2, c.W / 2].forEach(function (o) { pts.push(new T.Vector3(f[0] - sn * o, f[1] + pr.cy(o), f[2] + cs * o)); });
    });
    var along = function (k) { return function (f) { return prs[f][k]; }; };
    if (layers.slab) add(loft(along('slab'), frames), COL.slab, !c.curved);
    if (layers.pave && prs[0].pave) add(loft(along('pave'), frames), COL.pave, false);
    if (layers.barrier) ['bl', 'br'].forEach(function (k) { if (prs[0][k]) add(loft(along(k), frames), COL.barrier, !c.curved); });
    if (layers.girder) c.girders.forEach(function (gd) {
      var hx = Math.sqrt(gd.d[0] * gd.d[0] + gd.d[2] * gd.d[2]) || 1, x = [-gd.d[2] / hx, 0, gd.d[0] / hx];
      gd.parts.forEach(function (q) {   // 세그먼트마다 : 시작 단면 → 끝 단면
        var at = function (t) { return { o: [gd.a[0] + gd.d[0] * t, gd.a[1] + gd.d[1] * t, gd.a[2] + gd.d[2] * t], x: x, y: [0, 1, 0] }; }, p0 = c.polys[q[2]].poly, p1 = c.polys[q[3]].poly;
        add(loft(function (f) { return f ? p1 : p0; }, [at(q[0]), at(q[1])]), COL.girder, true);
      });
    });
    if (layers.xbeam) {   // 가로보 : 받침 위 + 지간 안 — 이웃한 두 거더의 복부 사이 (복부 높이만큼)
      var s = c.sec, top = -(s.Tt + s.Ht), bot = -(s.H - s.Tb - s.Hb), rect = [[-c.xthk / 2, bot], [c.xthk / 2, bot], [c.xthk / 2, top], [-c.xthk / 2, top]];
      c.spans.forEach(function (len, k) {
        var gs = c.girders.filter(function (q) { return q.span === k; }); if (gs.length < 2) return;
        var ts = [c.bo / gs[0].L, 1 - c.bo / gs[0].L]; for (var q = 1; q <= c.xmid; q++) ts.push(q / (c.xmid + 1));
        ts.forEach(function (t) {
          var fr = gs.map(function (gd) { var hx = Math.sqrt(gd.d[0] * gd.d[0] + gd.d[2] * gd.d[2]) || 1, tt = clamp(t, 0, 1) * gd.L; return { o: [gd.a[0] + gd.d[0] * tt, gd.a[1] + gd.d[1] * tt, gd.a[2] + gd.d[2] * tt], x: [gd.d[0] / hx, 0, gd.d[2] / hx], y: [0, 1, 0] }; });
          add(loft(rect, fr), COL.xbeam, false);
        });
      });
    }
    //  하부 : PIER 엔진이 준 삼각형(mm, 교각 중심 · 기초 윗면이 원점)을 그 지점의 자리 · 방향에 놓는다
    var subs = [], subMin = Infinity;
    if (layers.sub) pierPlans(c).forEach(function (pl) {
      var got = pierGot(pl); if (!got || !got.T) return;
      var M = got.T, pos = new Float32Array(M.length);
      for (var k = 0; k < M.length; k += 3) { var mx = M[k] / 1000, my = M[k + 1] / 1000; pos[k] = pl.x + pl.rx * mx + pl.rz * my; pos[k + 1] = pl.fdn + M[k + 2] / 1000; pos[k + 2] = pl.z + pl.rz * mx - pl.rx * my; subMin = Math.min(subMin, pos[k + 1]); }
      subs.push(pos);
    });
    var ground = minY - c.drop - c.sec.H - Math.max(5, c.L * 0.06); if (isFinite(subMin)) ground = Math.min(ground, subMin - 1);
    subs.forEach(function (pos) { var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.computeVertexNormals(); add(geo, COL.sub, true); });
    if (layers.align) {
      line(cl, COL.cl);
      c.sup.forEach(function (p) {
        var col = supCol(p);
        line([V(p.lp), V(p.rp)], col); line([new T.Vector3(p.x, p.y - c.drop - c.sec.H, p.z), new T.Vector3(p.x, ground, p.z)], col);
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
    '.bb-fig{flex:1.25 1 0;min-width:0;background-color:#15181c;background-image:linear-gradient(#262b33 1px,transparent 1px),linear-gradient(90deg,#262b33 1px,transparent 1px);background-size:40px 40px;border:1px solid var(--line);border-radius:8px;overflow:hidden;display:flex;align-items:center;justify-content:center;position:relative;cursor:grab;touch-action:none;-webkit-user-select:none;user-select:none}.bb-fig.drag{cursor:grabbing}.bb-fig svg{display:block;flex:0 0 auto}' +
    '.bb-form{flex:1 1 0;min-width:300px;max-width:430px;overflow-y:auto;padding-right:4px}' +
    '.bb-card{border:1px solid var(--hair);border-radius:8px;padding:10px 12px;margin-bottom:10px}.bb-card h3{font-size:12.5px;margin:0 0 8px;color:#334155}.bb-card h3 small{font-weight:400;color:#94a3b8}' +
    '.bb-f{display:grid;grid-template-columns:128px minmax(0,1fr) 26px;align-items:center;gap:4px 8px;margin-bottom:6px}.bb-f span{color:#334155}.bb-f em{font-style:normal;color:#94a3b8;font-size:12px}' +
    '.bb-f input,.bb-f select{border:1px solid var(--line);border-radius:6px;padding:5px 8px;font:inherit;width:100%;background:#fff}.bb-f input:focus,.bb-f select:focus{outline:2px solid #bfdbfe;border-color:var(--dim)}' +
    '.bb-f small{grid-column:2 / 4;color:#94a3b8;font-size:11px;margin-top:-3px}' +
    '.bb-t{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums}.bb-t th{background:#f1f5f9;padding:5px 6px;text-align:right;font-weight:600;color:#475569;white-space:nowrap;position:sticky;top:0}.bb-t td{padding:4px 6px;text-align:right;border-bottom:1px solid #f1f5f9;white-space:nowrap}' +
    '.bb-t th:first-child,.bb-t td:first-child{text-align:left}.bb-t td small{color:#94a3b8}.bb-sum{margin-top:8px;color:#475569;font-size:12px;line-height:1.5}.bb-scroll{max-height:230px;overflow:auto;border:1px solid #f1f5f9;border-radius:6px}' +
    '.bb-note{color:#94a3b8;font-size:11.5px;line-height:1.5;margin:4px 0 0}' +
    '.bb-figbar{position:absolute;right:8px;bottom:8px;display:flex;align-items:center;gap:8px;cursor:default}.bb-figbar span{color:#64748b;font-size:10.5px}.bb-figbar button{font:inherit;font-size:11px;font-weight:600;color:#cbd5e1;background:rgba(30,36,44,.9);border:1px solid #475569;border-radius:6px;padding:4px 12px;cursor:pointer}.bb-figbar button:hover{background:#334155;color:#fff}' +
    '.bb-stat{font-size:11.5px;color:#64748b;margin-left:4px;max-width:420px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bb-stat.err{color:#b45309;font-weight:600}' +
    // 선형 창 : 그림이 위에 꽉 차고 그 밑에 입력 표 (ALine 방식)
    '.bb-tabs{display:none;gap:6px;padding:10px 16px 0;flex:0 0 auto}.bb-win.stack .bb-tabs{display:flex}' +
    '.bb-tabs button{font:inherit;font-size:12px;font-weight:600;color:#475569;background:#fff;border:1px solid var(--line);border-radius:6px;padding:6px 16px;cursor:pointer}.bb-tabs button:hover{background:#f1f5f9}.bb-tabs button.on{background:var(--dim);border-color:var(--dim);color:#fff}' +
    '.bb-win.stack{width:min(1320px,97vw);height:min(860px,95vh);max-height:none}.bb-win.stack .bb-win-body{flex-direction:column;gap:10px;padding-top:10px}' +
    '.bb-win.stack .bb-fig{order:1;flex:0 0 auto;height:clamp(250px,42vh,400px)}.bb-win.stack .bb-form{order:2;flex:1 1 0;max-width:none;min-width:0;min-height:0;padding-right:2px}' +
    '.bb-brbar{display:flex;flex-wrap:wrap;align-items:center;gap:7px 18px;border:1px solid var(--hair);border-radius:8px;padding:7px 12px;margin-bottom:8px;background:#f8fafc}.bb-brbar.plain{border:0;background:none;padding:0 0 2px}.bb-brbar b{color:#0f172a}.bb-hint{color:#94a3b8;font-size:11px}' +
    '.bb-in{display:inline-flex;align-items:center;gap:6px;color:#334155}.bb-in input,.bb-in select{border:1px solid var(--line);border-radius:6px;padding:4px 8px;font:inherit;width:104px;background:#fff}.bb-in select{width:auto}.bb-in.wide input{width:210px}.bb-in input:focus,.bb-in select:focus{outline:2px solid #bfdbfe;border-color:var(--dim)}.bb-in em{font-style:normal;color:#94a3b8;font-size:12px}' +
    '.bb-cols{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap}.bb-col{flex:1 1 300px;min-width:0;border:1px solid var(--hair);border-radius:8px;padding:9px 11px}.bb-col.in{flex:0 1 auto}' +
    '.bb-col h3{font-size:12.5px;margin:0 0 7px;color:#334155;display:flex;align-items:center;gap:6px;flex-wrap:wrap}.bb-col h3 small{font-weight:400;color:#94a3b8}' +
    '.bb-g{border-collapse:collapse;font-size:12px}.bb-g th{background:#f1f5f9;padding:5px 8px;font-weight:600;color:#475569;white-space:nowrap;text-align:center;border:1px solid var(--hair)}.bb-g th.op,.bb-g td.op{border:0;background:none}' +
    '.bb-g td{border:1px solid var(--hair);padding:0}.bb-g td.nm{padding:0 9px;font-weight:600;color:#0f172a;background:#f8fafc;white-space:nowrap;text-align:center}' +
    '.bb-g input{border:0;width:108px;padding:5px 8px;font:inherit;font-size:12.5px;text-align:right;background:#fff;font-variant-numeric:tabular-nums;display:block}.bb-g input:focus{outline:2px solid #93c5fd;outline-offset:-2px}.bb-g input:disabled{background:#f1f5f9}.bb-g input.l{text-align:left;width:92px}.bb-g input.l.w{width:230px}.bb-g select{border:0;padding:4px 6px;font:inherit;font-size:12.5px;background:#fff;min-width:96px;display:block;width:100%}.bb-g select:focus{outline:2px solid #93c5fd;outline-offset:-2px}.bb-g[data-grid=sections] input{width:86px}.bb-mini:disabled{opacity:.4;cursor:default}.bb-pf{display:grid;grid-template-columns:minmax(0,1fr) 96px 22px;align-items:center;gap:3px 8px;margin-bottom:5px;color:#334155;font-size:12.5px}.bb-pf input,.bb-pf select{border:1px solid var(--line);border-radius:6px;padding:4px 7px;font:inherit;width:100%;background:#fff;text-align:right}.bb-pf select{text-align:left;padding:4px 4px}.bb-pf input:focus,.bb-pf select:focus{outline:2px solid #bfdbfe;border-color:var(--dim)}.bb-pf em{font-style:normal;color:#94a3b8;font-size:11.5px}' +
    '.bb-g td.op{white-space:nowrap;padding:0 0 0 5px}.bb-g td.op button{font:inherit;font-size:13px;line-height:1;border:1px solid var(--line);background:#fff;border-radius:5px;width:22px;height:22px;cursor:pointer;margin-right:3px;color:#334155;padding:0}.bb-g td.op button:hover{background:#eff6ff}.bb-g td.op button:disabled{opacity:.35;cursor:default}' +
    '.bb-mini{font:inherit;font-size:11px;font-weight:500;border:1px solid var(--line);background:#fff;border-radius:5px;padding:2px 8px;cursor:pointer;color:#334155}.bb-mini:hover{background:#eff6ff}' +
    '@media (max-width:900px){.bb-body{flex-direction:column}.bb-side{width:100%;min-width:0}.bb-view{width:100%;flex:0 0 auto}.bb-win-body{flex-direction:column;overflow-y:auto}.bb-fig{flex:0 0 auto;min-height:260px}.bb-form{max-width:none;overflow:visible}}';

  window.DARI3D = {
    model: model,
    result: function () { return C; },   // 서버가 마지막으로 준 계산 결과
    mount: function (rootId) {
      root = el(rootId); if (!root) return;
      var st = el('bbStyle'); if (!st) { st = document.createElement('style'); st.id = 'bbStyle'; document.head.appendChild(st); } st.textContent = CSS;
      load(); three = null; editing = null; root.innerHTML = html();
      root.addEventListener('click', function (ev) {
        var t = ev.target, b = t.closest ? t.closest('[data-menu],[data-view],[data-act],[data-fold],[data-edit],[data-atab],[data-rowadd],[data-rowdel],[data-supcopy]') : null;
        if (!b || !b.hasAttribute('data-menu')) closeMenus();
        if (t.id === 'bbPv') { closeEdit(); return; }   // 창 바깥을 누르면 닫는다
        if (!b) return;
        if (b.hasAttribute('data-menu')) { var d = root.querySelector('[data-drop="' + b.getAttribute('data-menu') + '"]'), was = d && d.classList.contains('open'); closeMenus(); if (d && !was) d.classList.add('open'); }
        else if (b.hasAttribute('data-view')) view(b.getAttribute('data-view'));
        else if (b.hasAttribute('data-act')) act(b.getAttribute('data-act'));
        else if (b.hasAttribute('data-atab')) act('atab:' + b.getAttribute('data-atab'));
        else if (b.hasAttribute('data-rowadd')) act('rowadd:' + b.getAttribute('data-rowadd'));
        else if (b.hasAttribute('data-rowdel')) act('rowdel:' + b.getAttribute('data-rowdel'));
        else if (b.hasAttribute('data-supcopy')) act('supcopy:' + b.getAttribute('data-supcopy'));
        else if (b.hasAttribute('data-fold')) { var k = b.getAttribute('data-fold'); folds[k] = !folds[k]; renderSide(); }
        else if (b.hasAttribute('data-edit')) { var ed = b.getAttribute('data-edit').split(':'); openEdit(ed[0], ed[1]); }
      });
      root.addEventListener('input', function (ev) { if (ev.target && ev.target.id === 'bbName') { model.name = ev.target.value; save(); renderSide(); } else if (ev.target && ev.target.tagName === 'INPUT' && ev.target.type === 'text') onInput(ev); });
      root.addEventListener('change', function (ev) {
        var t = ev.target; if (!t) return;
        if (t.id === 'bbFile') { var f = t.files && t.files[0]; if (!f) return; var rd = new FileReader(); rd.onload = function () { try { if (take(JSON.parse(String(rd.result)))) { var nm = el('bbName'); if (nm) nm.value = model.name; save(); FZ = {}; if (editing) openEdit(editing); ask(true, true); } } catch (e) { /* 읽을 수 없는 파일은 그대로 둔다 */ } }; rd.readAsText(f); return; }
        if (t.hasAttribute && t.hasAttribute('data-gsel')) { gcur = t.selectedIndex; regrid(); return; }   // 고칠 거더 타입
        if (t.hasAttribute && t.hasAttribute('data-psel')) { pcur = t.selectedIndex; regrid(); return; }   // 고칠 교각 타입
        if (t.tagName === 'SELECT' || t.type === 'checkbox') onInput(ev);
      });
      root.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape' && editing) { closeEdit(); return; }
        var t = ev.target;
        if (ev.key === 'Enter' && t && t.getAttribute && t.getAttribute('data-arr')) {   // 표 : Enter = 아래 칸, 마지막 줄이면 줄을 하나 붙인다
          ev.preventDefault(); var arr = t.getAttribute('data-arr'), i = +t.getAttribute('data-i'), k = t.getAttribute('data-k'), rows = rowsOf(arr);
          if (i + 1 >= rows.length) { if (GRID[arr].fixed) return; rows.push(blankRow(arr, rows[i])); regrid([arr, i + 1, ALIGN_ARR[arr][0]]); }
          else { var nx = el('bbForm').querySelector('[data-arr="' + arr + '"][data-i="' + (i + 1) + '"][data-k="' + k + '"]'); if (nx && !nx.disabled) { nx.focus(); nx.select(); } }
        }
      });
      //  표의 어느 줄에 있는가 — 단면 · 세그먼트 그림은 그 줄을 보여 준다
      root.addEventListener('focusin', function (ev) { var t = ev.target, a = t && t.getAttribute ? t.getAttribute('data-arr') : null; if (a && cur[a] != null) { var i = +t.getAttribute('data-i'); if (cur[a] !== i) { cur[a] = i; drawFig(); } } });
      root.addEventListener('paste', function (ev) {
        var t = ev.target; if (!t || !t.getAttribute || !t.getAttribute('data-arr')) return;
        var tx = (ev.clipboardData || window.clipboardData).getData('text'); if (!/[\t\n]/.test(String(tx).replace(/[\r\n]+$/, ''))) return;   // 한 칸짜리는 보통 붙여 넣기 그대로
        ev.preventDefault(); gridPaste(t, tx);
      });
      //  그림 : 휠 = 확대(커서 자리 기준) · 끌기 = 옮기기 · 두 번 누르기 = 처음으로
      var figDrag = null, figRaf = 0, figDraw = function () { if (figRaf) return; figRaf = window.requestAnimationFrame(function () { figRaf = 0; drawFig(); }); };
      var inFig = function (ev) { var f = el('bbFig'); return editing && C && f && f.contains(ev.target) && !(ev.target.closest && ev.target.closest('.bb-figbar')) ? f : null; };
      root.addEventListener('wheel', function (ev) {
        var f = inFig(ev); if (!f) return; ev.preventDefault();
        var r = f.getBoundingClientRect(), mx = ev.clientX - r.left - f.clientWidth / 2, my = ev.clientY - r.top - f.clientHeight / 2, v = zv(), z2 = clamp(v.z * (ev.deltaY > 0 ? 1 / 1.2 : 1.2), 1, 80), k = z2 / v.z;
        FZ[figKey()] = { z: z2, tx: mx - (mx - v.tx) * k, ty: my - (my - v.ty) * k }; figDraw();
      }, { passive: false });
      root.addEventListener('pointerdown', function (ev) { var f = inFig(ev); if (!f || ev.button > 1) return; figDrag = { x: ev.clientX, y: ev.clientY }; f.classList.add('drag'); try { f.setPointerCapture(ev.pointerId); } catch (e) {} });
      root.addEventListener('pointermove', function (ev) { if (!figDrag) return; var v = zv(); FZ[figKey()] = { z: v.z, tx: v.tx + ev.clientX - figDrag.x, ty: v.ty + ev.clientY - figDrag.y }; figDrag.x = ev.clientX; figDrag.y = ev.clientY; figDraw(); });
      var figUp = function () { if (!figDrag) return; figDrag = null; var f = el('bbFig'); if (f) f.classList.remove('drag'); };
      root.addEventListener('pointerup', figUp); root.addEventListener('pointercancel', figUp);
      root.addEventListener('dblclick', function (ev) { if (inFig(ev)) { delete FZ[figKey()]; drawFig(); } });
      C = null; askErr = ''; renderSide(); fit(); ask(true, true);
      loadThree(function (ok) {
        var msg = el('bbViewMsg');
        if (!ok) { if (msg) msg.textContent = '3D 를 불러오지 못했습니다 (three.js 를 받을 수 없음). 목록과 입력 창 · 그림은 그대로 쓸 수 있습니다.'; return; }
        if (msg) msg.parentNode.removeChild(msg);
        init3d(); fit(); draw3d(true);   // 서버 답이 먼저 와 있으면 바로 그린다
      });
    },
    //  다른 화면에 갔다 돌아왔을 때 — 크기를 다시 재고 한 번 그린다
    wake: function () { fit(); }
  };
})();
