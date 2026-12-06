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
 *  이 파일은 공개(화면)다. 계산 엔진은 여기 없다 — 들어 있는 것은 그리기용 기하와 개략 수량뿐.
 *  들머리 : window.DARI3D.mount(rootId)   ·   모델 : window.DARI3D.model
 *  좌표(3D) : x = 진행 방향 · y = 위 · z = 오른쪽(+) / 왼쪽(−).  단위 m.  단면 · 두께 입력은 mm.
 */
(function () {
  'use strict';
  var THREE_URLS = ['https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js', 'https://unpkg.com/three@0.128.0/build/three.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'];
  var STORE_KEY = 'dari3d.model.v3', OLD_KEYS = ['bribim.model.v3', 'bribim.model.v2'];   // 이름을 바꾸기 전에 저장한 값도 읽는다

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
    //  선형 (ALine 방식) : axis = 좌표 읽는 법 ('NE' X=북 · Y=동 / 'EN' X=동 · Y=북) · sta0 = BP 의 Station · bsta = 교량 시점(A1) 측점
    align: { axis: 'NE', sta0: 0, bsta: 40, spans: '30 + 35 + 30', width: 12.0,
             ips: [{ x: 0, y: 0, R: '', A1: '', A2: '' }, { x: 0, y: 200, R: '', A1: '', A2: '' }],
             vips: [{ sta: 0, el: 49.4, L: '' }, { sta: 200, el: 52.4, L: '' }],
             sl: [{ sta: 0, pct: -2 }], sr: [{ sta: 0, pct: -2 }] },
    section: { preset: 'I 2000', H: 2000, Bt: 900, Tt: 180, Ht: 120, Tw: 220, Bb: 700, Tb: 220, Hb: 200 },
    girder: { n: 5, spacing: 2.5, offset: 0, gap: 0.05, bearing: 0.35, xmid: 1, xthk: 300 },
    deck: { slab: 240, haunch: 50, pave: 80, lw: 450, lh: 1000, rw: 450, rh: 1000 }
  };
  var EXAMPLE = { name: '예제 — 곡선 3경간 (R 600 · 크로소이드)',
                  align: { axis: 'NE', sta0: 1000, bsta: 1200, spans: '35 + 45 + 35', width: 12.4,
                           ips: [{ x: 0, y: 0, R: '', A1: '', A2: '' }, { x: 0, y: 450, R: 600, A1: 250, A2: 250 }, { x: 344.720, y: 739.255, R: '', A1: '', A2: '' }],
                           vips: [{ sta: 1000, el: 60.0, L: '' }, { sta: 1260, el: 65.2, L: 160 }, { sta: 1863, el: 59.17, L: '' }],
                           sl: [{ sta: 1000, pct: -2 }, { sta: 1118, pct: -2 }, { sta: 1222, pct: -4 }, { sta: 1641, pct: -4 }, { sta: 1746, pct: -2 }, { sta: 1863, pct: -2 }],
                           sr: [{ sta: 1000, pct: -2 }, { sta: 1118, pct: -2 }, { sta: 1222, pct: 4 }, { sta: 1641, pct: 4 }, { sta: 1746, pct: -2 }, { sta: 1863, pct: -2 }] },
                  section: PRESETS['I 2400'], girder: { n: 6, spacing: 2.1, offset: 0, gap: 0.05, bearing: 0.4, xmid: 2, xthk: 300 }, deck: { slab: 240, haunch: 60, pave: 80, lw: 450, lh: 1000, rw: 450, rh: 1000 } };
  var ALIGN_ARR = { ips: ['x', 'y', 'R', 'A1', 'A2'], vips: ['sta', 'el', 'L'], sl: ['sta', 'pct'], sr: ['sta', 'pct'] };
  var GROUPS = ['align', 'section', 'girder', 'deck'];
  var model = JSON.parse(JSON.stringify(DEF));
  var layers = { align: true, girder: true, xbeam: true, slab: true, pave: true, barrier: true };
  var LAYER_NAMES = [['align', '선형'], ['girder', '거더'], ['xbeam', '가로보'], ['slab', '바닥판'], ['pave', '포장'], ['barrier', '방호벽']];
  var COL = { girder: '#eef2f6', xbeam: '#c9d2dd', slab: '#b9c3cf', pave: '#4b5563', barrier: '#dfe5ec', cl: '#f87171', abut: '#2dd4bf', pier: '#60a5fa' };
  var folds = { sup: false, bear: true };
  var root = null, three = null, editing = null, atab = 'plan';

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
    Object.keys(ALIGN_ARR).forEach(function (k) {
      if (!Array.isArray(a[k])) return;
      model.align[k] = a[k].slice(0, 300).filter(function (r) { return r && typeof r === 'object'; }).map(function (r) { var o = {}; ALIGN_ARR[k].forEach(function (f) { o[f] = r[f] != null && typeof r[f] !== 'object' ? r[f] : ''; }); return o; });
    });
  }
  function take(m) {   // 바깥에서 온 값(저장 · 파일 · 예제)을 모델에 — 아는 칸만 받는다
    if (!m || typeof m !== 'object') return false;
    GROUPS.forEach(function (g) {
      if (g === 'align') { takeAlign(m.align); return; }
      if (m[g] && typeof m[g] === 'object') Object.keys(DEF[g]).forEach(function (k) { if (m[g][k] != null && typeof m[g][k] !== 'object') model[g][k] = m[g][k]; });
    });
    if (typeof m.name === 'string') model.name = m.name.slice(0, 80);
    return true;
  }
  function load() { try { var s = window.localStorage.getItem(STORE_KEY) || window.localStorage.getItem(OLD_KEYS[0]) || window.localStorage.getItem(OLD_KEYS[1]); if (s) take(JSON.parse(s)); } catch (e) { /* 깨진 저장값은 버린다 */ } }

  // ── 선형 (ALine 방식 — 사용자 2026-12-06) ─────────────────────────────────
  //  평면 : BP · IP… · EP 좌표와 IP 마다 반경 R · 크로소이드 A1(들어가는 쪽) · A2(나가는 쪽).
  //         요소(직선 · 크로소이드 · 원)를 차례로 잇는다. 요소 안에서 곡률은 길이를 따라 곧게 변한다(k0 → k1) — 세 가지가 한 식이다.
  //  종단 : VIP 마다 Station · ELEV. · 곡선길이 (BVC · EVC 는 계산한다).
  //  편경사 : 왼쪽 · 오른쪽 따로, Station 마다 값(%). 중심에서 바깥으로 갈 때 오르면 +, 내리면 −. 사이는 곧게 잇는다.
  //  넣은 값이 서로 안 맞아도(겹치는 곡선 · 빈 칸 · 선형 밖의 교량) 멈추지 않는다 — 읽히는 값만 써서 이어 그린다.
  function hyp(a, b) { return Math.sqrt(a * a + b * b); }
  function wrapPi(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function elAt(e, t) {   // 요소 e 의 시작에서 t 만큼 간 점 (E 동 · N 북 · h 방향각(동에서 왼쪽으로) · k 곡률)
    var dk = e.k1 - e.k0, hh = e.h + e.k0 * t + (e.L > 0 ? dk * t * t / (2 * e.L) : 0), k = e.k0 + (e.L > 0 ? dk * t / e.L : 0), E, N;
    if (Math.abs(dk) < 1e-15) {
      if (Math.abs(e.k0) < 1e-12) { E = e.E + Math.cos(e.h) * t; N = e.N + Math.sin(e.h) * t; }
      else { E = e.E + (Math.sin(hh) - Math.sin(e.h)) / e.k0; N = e.N - (Math.cos(hh) - Math.cos(e.h)) / e.k0; }
    } else {   // 크로소이드 — 심프슨 적분
      var n = 24, st = t / n, sx = 0, sy = 0, i, w, a;
      for (i = 0; i <= n; i++) { a = i * st; w = (i === 0 || i === n) ? 1 : (i % 2 ? 4 : 2); a = e.h + e.k0 * a + dk * a * a / (2 * e.L); sx += w * Math.cos(a); sy += w * Math.sin(a); }
      E = e.E + sx * st / 3; N = e.N + sy * st / 3;
    }
    return { E: E, N: N, h: hh, k: k };
  }
  function spiralPK(R, L) {   // 크로소이드 끝의 이정량 p · 접선 쪽 옮김 k
    if (!(L > 0)) return { p: 0, k: 0 };
    var q = elAt({ E: 0, N: 0, h: 0, k0: 0, k1: 1 / R, L: L }, L), th = L / (2 * R);
    return { p: q.N - R * (1 - Math.cos(th)), k: q.E - R * Math.sin(th) };
  }
  function buildPlan(a) {
    var en = a.axis === 'EN', P = [];
    (a.ips || []).forEach(function (r) {
      var x = num(r.x, NaN), y = num(r.y, NaN); if (!isFinite(x) || !isFinite(y)) return;
      var p = { E: en ? x : y, N: en ? y : x, R: Math.abs(num(r.R, 0)), A1: Math.abs(num(r.A1, 0)), A2: Math.abs(num(r.A2, 0)) }, q = P[P.length - 1];
      if (!q || hyp(p.E - q.E, p.N - q.N) > 1e-6) P.push(p);
    });
    if (P.length < 2) P = [{ E: 0, N: 0, R: 0, A1: 0, A2: 0 }, { E: 100, N: 0, R: 0, A1: 0, A2: 0 }];   // 좌표가 모자라면 곧은 100 m 로 둔다
    P.forEach(function (p, i) { p.name = i === 0 ? 'BP' : (i === P.length - 1 ? 'EP' : 'IP' + i); });
    var els = [], rep = [], cE = P[0].E, cN = P[0].N, s = 0, h = Math.atan2(P[1].N - P[0].N, P[1].E - P[0].E);
    var push = function (type, L, k0, k1) {
      if (!(L > 1e-9)) return;
      var e = { type: type, s0: s, L: L, E: cE, N: cN, h: h, k0: k0, k1: k1 }, q = elAt(e, L);
      els.push(e); cE = q.E; cN = q.N; h = q.h; s += L;
    };
    for (var i = 1; i < P.length; i++) {
      var din = Math.atan2(P[i].N - P[i - 1].N, P[i].E - P[i - 1].E), cd = Math.cos(din), sd = Math.sin(din);
      if (i === P.length - 1) { push('L', (P[i].E - cE) * cd + (P[i].N - cN) * sd, 0, 0); break; }
      var D = wrapPi(Math.atan2(P[i + 1].N - P[i].N, P[i + 1].E - P[i].E) - din), sg = D < 0 ? -1 : 1, aD = Math.abs(D), R = P[i].R;
      var inf = { name: P[i].name, D: D, R: R, L1: 0, L2: 0, Lc: 0, T1: 0, T2: 0 };
      if (R > 0 && aD > 1e-7 && aD < Math.PI - 0.02) {
        var L1 = P[i].A1 * P[i].A1 / R, L2 = P[i].A2 * P[i].A2 / R, t1 = L1 / (2 * R), t2 = L2 / (2 * R);
        if (t1 + t2 > aD) { var f = aD / (t1 + t2); L1 *= f; L2 *= f; t1 *= f; t2 *= f; inf.cut = true; }   // 크로소이드가 교각보다 길면 줄여서 넣는다
        var c1 = spiralPK(R, L1), c2 = spiralPK(R, L2), sn = Math.sin(aD), cs = Math.cos(aD);
        inf.T1 = c1.k + ((R + c2.p) - (R + c1.p) * cs) / sn; inf.T2 = c2.k + ((R + c1.p) - (R + c2.p) * cs) / sn;
        inf.L1 = L1; inf.L2 = L2; inf.Lc = R * (aD - t1 - t2);
        var lead = (P[i].E - inf.T1 * cd - cE) * cd + (P[i].N - inf.T1 * sd - cN) * sd;
        if (lead < -1e-6) inf.over = true;   // 앞 곡선과 겹친다 — 직선 없이 바로 잇는다
        push('L', lead, 0, 0);
        inf.TS = s; push('S', L1, 0, sg / R); inf.SC = s; push('C', inf.Lc, sg / R, sg / R); inf.CS = s; push('S', L2, sg / R, 0); inf.ST = s;
        if (inf.Lc <= 1e-9 && L1 <= 1e-9 && L2 <= 1e-9) h += D;
      } else {   // 반경이 없으면 꺾인 채로 둔다
        push('L', (P[i].E - cE) * cd + (P[i].N - cN) * sd, 0, 0); inf.TS = inf.SC = inf.CS = inf.ST = s; h += D;
      }
      rep.push(inf);
    }
    if (!els.length) push('L', 1, 0, 0);
    var len = s, eE = cE, eN = cN, eh = h;
    var at = function (sv) {
      var f = els[0];
      if (sv <= 0) return { E: f.E + Math.cos(f.h) * sv, N: f.N + Math.sin(f.h) * sv, h: f.h, k: 0 };
      if (sv >= len) return { E: eE + Math.cos(eh) * (sv - len), N: eN + Math.sin(eh) * (sv - len), h: eh, k: 0 };
      var lo = 0, hi = els.length - 1; while (lo < hi) { var m = (lo + hi + 1) >> 1; if (els[m].s0 <= sv) lo = m; else hi = m - 1; }
      return elAt(els[lo], Math.min(sv - els[lo].s0, els[lo].L));
    };
    return { P: P, els: els, rep: rep, len: len, at: at };
  }
  function buildProf(a) {
    var V = [], seen = {};
    (a.vips || []).forEach(function (r) { var s = num(r.sta, NaN), y = num(r.el, NaN); if (isFinite(s) && isFinite(y) && !seen[s]) { seen[s] = 1; V.push({ s: s, y: y, L: Math.abs(num(r.L, 0)) }); } });
    V.sort(function (p, q) { return p.s - q.s; });
    var n = V.length, g = [], i;
    for (i = 0; i + 1 < n; i++) g.push((V[i + 1].y - V[i].y) / (V[i + 1].s - V[i].s));
    for (i = 0; i < n; i++) { var v = V[i]; v.name = 'VIP' + (i + 1); v.g1 = i > 0 ? g[i - 1] : null; v.g2 = i < n - 1 ? g[i] : null; if (i === 0 || i === n - 1) v.L = 0; v.bvc = v.s - v.L / 2; v.evc = v.s + v.L / 2; }
    var at = function (S) {
      if (!n) return { y: 0, g: 0 };
      if (n === 1) return { y: V[0].y, g: 0 };
      for (var i = 1; i < n - 1; i++) { var v = V[i]; if (v.L > 0 && S > v.bvc && S < v.evc) { var x = S - v.bvc, r = (v.g2 - v.g1) / v.L; return { y: v.y - v.g1 * v.L / 2 + v.g1 * x + r * x * x / 2, g: v.g1 + r * x }; } }
      var j = 0; while (j < n - 2 && S > V[j + 1].s) j++;
      return { y: V[j].y + g[j] * (S - V[j].s), g: g[j] };
    };
    return { V: V, at: at };
  }
  function buildSuper(rows) {
    var A = [];
    (rows || []).forEach(function (r) { var s = num(r.sta, NaN), v = num(r.pct, NaN); if (isFinite(s) && isFinite(v)) A.push({ s: s, v: v }); });
    A.sort(function (p, q) { return p.s - q.s; });
    var at = function (S) {
      var n = A.length; if (!n) return 0;
      if (S <= A[0].s) return A[0].v / 100; if (S >= A[n - 1].s) return A[n - 1].v / 100;
      var j = 0; while (S > A[j + 1].s) j++;
      var d = A[j + 1].s - A[j].s; return (d > 0 ? A[j].v + (A[j + 1].v - A[j].v) * (S - A[j].s) / d : A[j + 1].v) / 100;
    };
    return { A: A, at: at };
  }
  function buildAlign(a) {
    var pl = buildPlan(a), pf = buildProf(a), sl = buildSuper(a.sl), sr = buildSuper(a.sr), s0 = num(a.sta0, 0);
    return { sta0: s0, end: s0 + pl.len, plan: pl, prof: pf, sl: sl, sr: sr,
             at: function (sta) { return pl.at(sta - s0); }, elev: pf.at, sup: function (sta) { return { l: sl.at(sta), r: sr.at(sta) }; } };
  }

  // ── 기하 (그리기용) ───────────────────────────────────────────────────────
  //  3D 는 교량 시점(A1)을 원점으로, 거기서의 진행 방향을 +x 로 돌려 놓고 그린다 (측점 · 좌표 표는 넣은 좌표 그대로).
  function spansOf(txt) { return String(txt).split(/[+,\s]+/).map(function (t) { return num(t, NaN); }).filter(function (v) { return isFinite(v) && v > 0 && v <= 500; }).slice(0, 60); }
  function calc() {
    var a = model.align, AL = buildAlign(a), sp = spansOf(a.spans), L = sp.reduce(function (s, v) { return s + v; }, 0), bsta = num(a.bsta, AL.sta0);
    var W = clamp(num(a.width, 12), 1, 60), O = AL.at(bsta), ch = Math.cos(O.h), sh = Math.sin(O.h), en = a.axis === 'EN';
    var at = function (s) {   // 교량 시점에서 s(m) : 3D 좌표 · 방향각 th(+x 에서 오른쪽으로 돈 각) · 실제 좌표 E · N · 종단경사 g · 곡률 k
      var sta = bsta + s, p = AL.at(sta), dE = p.E - O.E, dN = p.N - O.N, v = AL.elev(sta);
      return { s: s, sta: sta, x: dE * ch + dN * sh, y: v.y, z: dE * sh - dN * ch, th: -(p.h - O.h), E: p.E, N: p.N, X: en ? p.E : p.N, Y: en ? p.N : p.E, g: v.g, k: p.k };
    };
    //  노면 높이 차 : 중심에서 o 만큼 옆 (오른쪽 +). 그 측점의 왼쪽 · 오른쪽 편경사를 쓴다
    var crossY = function (o, s) { var e = AL.sup(bsta + (s || 0)); return o < 0 ? -e.l * o : e.r * o; };
    var pt = function (s, o, dy) { var p = at(s); return { x: p.x - Math.sin(p.th) * o, y: p.y + crossY(o, s) + (dy || 0), z: p.z + Math.cos(p.th) * o, th: p.th }; };
    var enAt = function (s, o) { var p = AL.at(bsta + s); return { E: p.E + Math.sin(p.h) * o, N: p.N - Math.cos(p.h) * o }; };   // 실제 좌표에서 중심선 옆 o (오른쪽 +)
    var sup = [], acc = 0, i;
    for (i = 0; i <= sp.length; i++) { var p = at(acc); p.name = i === 0 ? 'A1' : (i === sp.length ? 'A2' : 'P' + i); p.rel = acc; var ev = AL.sup(p.sta); p.el = ev.l; p.er = ev.r; sup.push(p); if (i < sp.length) acc += sp[i]; }
    //  교량 구간이 휘는가(평면 · 종단 · 편경사 어느 것이든) — 휘면 3D 를 촘촘히 나눈다. R = 구간 안에서 가장 작은 반경
    var kmax = 0, curved = false, q0 = at(0), e0 = AL.sup(bsta);
    for (i = 0; i <= 40 && L; i++) { var q = at(L * i / 40), eq = AL.sup(q.sta); kmax = Math.max(kmax, Math.abs(q.k)); if (Math.abs(q.th) > 1e-9 || Math.abs(q.g - q0.g) > 1e-9 || Math.abs(eq.l - e0.l) > 1e-9 || Math.abs(eq.r - e0.r) > 1e-9) curved = true; }
    var R = kmax > 1e-9 ? 1 / kmax : 0, g = q0.g, e = e0.r;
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
          bearings.push({ sup: q[2].name, side: k === 0 && q[0] === 0 ? '' : (k === sp.length - 1 && q[0] === 1 ? '' : q[3]), g: 'G' + (j + 1), sta: bsta + (q[0] === 0 ? s0 + bo : s1 - bo), o: o,
                          x: a0.x + gd.d[0] * t, y: a0.y + gd.d[1] * t - H, z: a0.z + gd.d[2] * t });
        });
      });
    });
    var LgSum = 0; girders.forEach(function (g2) { LgSum += g2.L; });
    var over = { l: W / 2 + offs[0] - Bt / 2, r: W / 2 - offs[n - 1] - Bt / 2 };   // 바닥판 끝에서 바깥 거더 플랜지 끝까지 (내민 길이)
    return { AL: AL, bsta: bsta, curved: curved, en: enAt, spans: sp, L: L, R: R, W: W, e: e, g: g, at: at, pt: pt, crossY: crossY, sup: sup, sec: sec, deck: deck, drop: drop, n: n, spc: spc, offs: offs, gap: gap, bo: bo, xmid: xmid, xthk: xthk, girders: girders, bearings: bearings, Lg: LgSum, over: over };
  }
  //  바닥판 쪽 횡단 외곽들 (o = 중심에서 오른쪽 +, h = 노면 기준 높이) — 교량 시점에서 s 인 곳의 편경사를 접어 넣는다.
  //  어느 측점에서나 꼭짓점 수가 같다(가운데 점을 늘 넣는다) — 그래야 측점마다 다른 외곽을 이어 붙일 수 있다.
  function profiles(c, s) {
    var W = c.W, d = c.deck, cy = function (o) { return c.crossY(o, s); }, P = function (o, h) { return [o, cy(o) + h]; };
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
  function renderSide(c) {
    var side = el('bbSide'); if (!side) return; c = c || calc();
    var warn = c.L ? ((c.over.l < 0 || c.over.r < 0) ? '바깥 거더가 바닥판 밖으로 나간다' : '') : '지간 구성을 넣으세요';
    var h = '<div class="bb-result ' + (warn ? 'warn' : 'ok') + '"><b>' + (warn ? '! 확인' : '✓ Succeed') + '</b> · ' + esc(model.name) + '<br>PSC 빔교 · 지간 ' + c.spans.length + ' · 길이 ' + f2(c.L) + ' m · 거더 ' + c.girders.length + ' · 받침 ' + c.bearings.length + (warn ? '<br>' + warn : '') + '</div>';
    h += sect('align', '선형', 1, '줄을 눌러 입력', row('align', sw(COL.cl) + '중심선', f2(c.L) + ' m', c.R ? 'R ' + f1(c.R) : '직선') + row('align', '<i class="sw none"></i>종단 · 교폭', pc(c.g, 2) + ' %', '교폭 ' + f2(c.W)) + row('align', '<i class="sw none"></i>선형', 'IP ' + Math.max(0, c.AL.plan.P.length - 2) + ' · VIP ' + c.AL.prof.V.length, staTxt(c.AL.sta0) + ' ~'), 'align');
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
  //  표로 넣는 값 — 줄 추가 · 삭제, Enter 로 아래 칸, 엑셀에서 여러 칸을 복사해 붙여 넣을 수 있다
  var GRID = {
    ips: { name: function (i, n) { return i === 0 ? 'BP' : (i === n - 1 ? 'EP' : 'IP' + i); }, cols: [['x', 'X 좌표 (m)'], ['y', 'Y 좌표 (m)'], ['R', '반경 R (m)'], ['A1', '크로 A1'], ['A2', '크로 A2']], off: function (i, n, k) { return (i === 0 || i === n - 1) && k !== 'x' && k !== 'y'; }, min: 2 },
    vips: { name: function (i) { return 'VIP' + (i + 1); }, cols: [['sta', 'Station (m)'], ['el', 'ELEV. (m)'], ['L', '곡선길이 (m)']], off: function (i, n, k) { return (i === 0 || i === n - 1) && k === 'L'; }, min: 2 },
    sl: { name: function (i) { return i + 1; }, cols: [['sta', 'Station (m)'], ['pct', '편경사 (%)']], off: function () { return false; }, min: 1 },
    sr: { name: function (i) { return i + 1; }, cols: [['sta', 'Station (m)'], ['pct', '편경사 (%)']], off: function () { return false; }, min: 1 }
  };
  function grid(arr) {
    var G = GRID[arr], rows = model.align[arr], n = rows.length, h = '<table class="bb-g" data-grid="' + arr + '"><tr><th></th>' + G.cols.map(function (c) { return '<th>' + c[1] + '</th>'; }).join('') + '<th class="op"></th></tr>';
    rows.forEach(function (r, i) {
      h += '<tr><td class="nm">' + G.name(i, n) + '</td>' + G.cols.map(function (c) { return '<td><input type="text" spellcheck="false" data-g="align" data-arr="' + arr + '" data-i="' + i + '" data-k="' + c[0] + '" value="' + esc(r[c[0]]) + '"' + (G.off(i, n, c[0]) ? ' disabled' : '') + '></td>'; }).join('') +
           '<td class="op"><button type="button" data-rowadd="' + arr + ':' + i + '" title="아래에 줄 추가">+</button><button type="button" data-rowdel="' + arr + ':' + i + '" title="이 줄 삭제"' + (n <= G.min ? ' disabled' : '') + '>−</button></td></tr>';
    });
    return h + '</table>';
  }
  function blankRow(arr) { var o = {}; ALIGN_ARR[arr].forEach(function (k) { o[k] = ''; }); return o; }
  function regrid(focus) {   // 표의 줄 수가 바뀌었다 — 입력 칸을 다시 만들고 그림 · 3D 를 고친다
    save(); el('bbForm').innerHTML = EDIT.align.form(); draw3d(true, refresh());
    if (focus) { var t = el('bbForm').querySelector('[data-arr="' + focus[0] + '"][data-i="' + focus[1] + '"][data-k="' + focus[2] + '"]'); if (t && !t.disabled) { try { t.focus(); t.select(); } catch (e) {} } }
  }
  function gridPaste(t, text) {   // 엑셀에서 복사한 여러 칸(탭 · 줄바꿈)을 그 칸에서부터 채운다
    var arr = t.getAttribute('data-arr'), i0 = +t.getAttribute('data-i'), keys = ALIGN_ARR[arr], j0 = keys.indexOf(t.getAttribute('data-k')), rows = model.align[arr];
    var lines = String(text).replace(/\r/g, '').split('\n'); while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    lines.slice(0, 300).forEach(function (ln, r) { while (rows.length <= i0 + r) rows.push(blankRow(arr)); ln.split('\t').forEach(function (v, k) { if (j0 + k < keys.length) rows[i0 + r][keys[j0 + k]] = v.trim(); }); });
    regrid([arr, i0, keys[j0]]);
  }
  var EDIT = {
    align: { title: '선형', sub: 'Alignment — ALine 방식 : 평면(IP) · 종단(VIP) · 편경사를 표로 넣는다. 상부는 이 선형을 따라 만든다', fig: 'alignfig', stack: true,
      tabs: [['plan', '평면 선형'], ['prof', '종단 계획고'], ['super', '편경사'], ['sup', '교량 · 지점']], form: function () {
      var a = model.align, cell = function (k, label, unit, wide) { return '<label class="bb-in' + (wide ? ' wide' : '') + '"><span>' + label + '</span><input type="text" spellcheck="false" data-g="align" data-k="' + k + '" value="' + esc(a[k]) + '"><em>' + (unit || '') + '</em></label>'; };
      var bar = '<div class="bb-brbar"><b>교량</b>' + cell('bsta', '시점 측점 (A1)', 'm') + cell('spans', '지간 구성', 'm', true) + cell('width', '교폭', 'm') + '<span class="bb-hint">지간 예 : 30 + 35 + 30</span></div>', col = function (title, body, cls) { return '<div class="bb-col' + (cls ? ' ' + cls : '') + '"><h3>' + title + '</h3>' + body + '</div>'; };
      var copyBtn = function (to, from) { return '<button type="button" class="bb-mini" data-supcopy="' + to + ':same">' + from + '과 동일</button><button type="button" class="bb-mini" data-supcopy="' + to + ':sym">' + from + '과 대칭</button>'; };
      if (atab === 'prof') return bar + '<div class="bb-cols">' + col('종단 계획고 <small>VIP 의 Station · ELEV. · 곡선길이 — BVC · EVC 는 계산한다</small>', grid('vips'), 'in') + col('계산값', '<div data-out="profrep"></div>') + '</div>';
      if (atab === 'super') return bar + '<div class="bb-cols">' + col('좌측 편경사 ' + copyBtn('sl', '우측'), grid('sl'), 'in') + col('우측 편경사 ' + copyBtn('sr', '좌측'), grid('sr'), 'in') + col('지점에서의 값 <small>계산값</small>', '<div data-out="superrep"></div>') + '</div>';
      if (atab === 'sup') return bar + '<div class="bb-cols">' + col('지점 <small>계산값 — 하부로 넘길 값</small>', '<div data-out="sup"></div>') + '</div>';
      return bar + '<div class="bb-cols">' + col('평면 선형 <small>BP · IP · EP 의 좌표와 IP 의 반경 R · 크로소이드 A1 · A2</small>',
        '<div class="bb-brbar plain">' + cell('sta0', '선형 시점 Station (BP)', 'm') + '<label class="bb-in"><span>좌표</span><select data-g="align" data-k="axis"><option value="NE"' + (a.axis !== 'EN' ? ' selected' : '') + '>X = 북 · Y = 동 (측량)</option><option value="EN"' + (a.axis === 'EN' ? ' selected' : '') + '>X = 동 · Y = 북 (수학)</option></select></label></div>' + grid('ips'), 'in') +
        col('계산값 <small>선형 계산서</small>', '<div data-out="planrep"></div>') + '</div>';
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
  //  선형 그림 세 가지 — 그림 칸의 실제 크기(W × H px)에 맞춰 그린다 (창을 꽉 채운다)
  var ELCOL = { L: '#e2c9a0', S: '#fbbf24', C: '#38bdf8' };
  function nice(span, n) { var raw = Math.max(span, 1e-9) / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
  function sT(x, y, t, o) { o = o || {}; return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" fill="' + (o.c || TXT) + '" font-size="' + (o.s || 11) + '"' + (o.a ? ' text-anchor="' + o.a + '"' : '') + (o.b ? ' font-weight="700"' : '') + '>' + t + '</text>'; }
  function sL(x1, y1, x2, y2, col, w, dash) { return '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + col + '" stroke-width="' + (w || 1) + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>'; }
  function sP(pts, col, w, dash, fill) { if (pts.length < 2) return ''; return '<path d="' + pts.map(function (q, k) { return (k ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' ') + (fill ? ' Z' : '') + '" fill="' + (fill || 'none') + '" stroke="' + col + '" stroke-width="' + (w || 1) + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + ' stroke-linejoin="round"/>'; }
  function supCol(p) { return p.name.charAt(0) === 'A' ? COL.abut : COL.pier; }
  function pc(v, d) { return (v >= 0 ? '+' : '') + (v * 100).toFixed(d == null ? 3 : d); }
  function figPlan(c, W, H, zoom) {
    var AL = c.AL, pl = AL.plan, pad = 56, i, nb = 48, cl = [], lf = [], rt = [], all = [], g = '';
    if (c.L) for (i = 0; i <= nb; i++) { var s = c.L * i / nb; cl.push(c.en(s, 0)); lf.push(c.en(s, -c.W / 2)); rt.push(c.en(s, c.W / 2)); }
    if (zoom && c.L) all = lf.concat(rt); else { for (i = 0; i <= 160; i++) all.push(pl.at(pl.len * i / 160)); all = all.concat(pl.P, lf, rt); }
    var E0 = Infinity, E1 = -Infinity, N0 = Infinity, N1 = -Infinity;
    all.forEach(function (p) { E0 = Math.min(E0, p.E); E1 = Math.max(E1, p.E); N0 = Math.min(N0, p.N); N1 = Math.max(N1, p.N); });
    if (zoom) { var mg = Math.max(c.L * 0.08, c.W); E0 -= mg; E1 += mg; N0 -= mg; N1 += mg; }
    var K = Math.min((W - 2 * pad) / Math.max(E1 - E0, 1), (H - 2 * pad) / Math.max(N1 - N0, 1));
    var X = function (p) { return pad + ((W - 2 * pad) - (E1 - E0) * K) / 2 + (p.E - E0) * K; }, Y = function (p) { return H - pad - ((H - 2 * pad) - (N1 - N0) * K) / 2 - (p.N - N0) * K; };
    var xy = function (p) { return [X(p), Y(p)]; }, inView = function (p) { var x = X(p), y = Y(p); return x > 4 && x < W - 4 && y > 4 && y < H - 4; };
    g += sP(pl.P.map(xy), '#64748b', 1, '5 4');   // 접선 다각형 (BP – IP – EP)
    if (c.L) g += sP(lf.concat(rt.slice().reverse()).map(xy), INK, 1.2, null, FILL);
    pl.els.forEach(function (e) { var m = clamp(Math.ceil(e.L * K / 5), 1, 90), pts = []; for (var j = 0; j <= m; j++) pts.push(xy(elAt(e, e.L * j / m))); g += sP(pts, ELCOL[e.type], 2); });
    //  측점 눈금
    var vis = zoom ? (c.L || 100) * 1.3 : pl.len, st = nice(vis, 10), k0 = Math.ceil(AL.sta0 / st - 1e-9), k1 = Math.floor(AL.end / st + 1e-9);
    for (i = k0; i <= k1 && i - k0 < 400; i++) { var p = AL.at(i * st); if (!inView(p)) continue; var nx = -Math.sin(p.h), ny = -Math.cos(p.h), x = X(p), y = Y(p);
      g += sL(x - nx * 4, y - ny * 4, x + nx * 4, y + ny * 4, DIM, 1) + sT(x + nx * 16, y + ny * 16 + 3.5, staTxt(i * st), { c: DIM, s: 10, a: 'middle' }); }
    //  곡선의 주요점
    pl.rep.forEach(function (r) {
      if (!(r.R > 0) || r.ST - r.TS < 1e-6) return;
      [[r.L1 > 1e-6 ? 'BTC' : 'BC', r.TS], [r.L1 > 1e-6 ? 'BC' : '', r.SC], [r.L2 > 1e-6 ? 'EC' : '', r.CS], [r.L2 > 1e-6 ? 'ETC' : 'EC', r.ST]].forEach(function (q) {
        if (!q[0]) return; var p = pl.at(q[1]); if (!inView(p)) return; var nx = Math.sin(p.h), ny = Math.cos(p.h), x = X(p), y = Y(p);
        g += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="2.6" fill="#15181c" stroke="' + TXT + '" stroke-width="1.2"/>' + sT(x + nx * 15, y + ny * 15 + 3.5, q[0], { s: 10, a: 'middle' });
      });
    });
    //  BP · IP · EP
    pl.P.forEach(function (p, j) {
      if (!inView(p)) return; var x = X(p), y = Y(p), r = j > 0 && j < pl.P.length - 1 ? pl.rep[j - 1] : null;
      var end = j === 0 || j === pl.P.length - 1, q2 = end ? pl.at(j === 0 ? 0 : pl.len) : null, ux = end ? Math.cos(q2.h) * (j === 0 ? -1 : 1) : 0, uy = end ? -Math.sin(q2.h) * (j === 0 ? -1 : 1) : 0;   // BP · EP 이름은 선형이 끝나는 쪽 바깥에
      g += '<rect x="' + (x - 3.5).toFixed(1) + '" y="' + (y - 3.5).toFixed(1) + '" width="7" height="7" fill="#15181c" stroke="#f1f5f9" stroke-width="1.3"/>' +
           (end ? sT(x + ux * 14, y + uy * 14 + 4, p.name, { c: '#f1f5f9', s: 12, b: 1, a: ux > 0.3 ? 'start' : (ux < -0.3 ? 'end' : 'middle') }) : sT(x + 9, y - 8, p.name, { c: '#f1f5f9', s: 12, b: 1 }));
      if (r && r.R > 0) g += sT(x + 9, y + 6, 'R = ' + f2(r.R) + (p.A1 || p.A2 ? ' · A = ' + f2(p.A1) + ' / ' + f2(p.A2) : ''), { c: DIM, s: 10.5 });
    });
    //  교량
    if (c.L) {
      g += sP(cl.map(xy), COL.cl, 1.4, '7 4');
      c.sup.forEach(function (p) { var a = xy(c.en(p.rel, -c.W / 2)), b = xy(c.en(p.rel, c.W / 2)), col = supCol(p), dx = a[0] - b[0], dy = a[1] - b[1], d = hyp(dx, dy) || 1;
        g += sL(a[0], a[1], b[0], b[1], col, 2) + (zoom ? sT(a[0] + dx / d * 12, a[1] + dy / d * 12 + 4, p.name, { c: col, s: 12, b: 1, a: 'middle' }) : ''); });
      if (!zoom) { var mp = AL.at(c.bsta + c.L / 2), off = c.W / 2 * K + 18, bx = X(mp) + Math.sin(mp.h) * off, by = Y(mp) + Math.cos(mp.h) * off; g += sT(bx, by + 4, '교량 ' + staTxt(c.bsta) + ' ~ ' + staTxt(c.bsta + c.L), { c: INK, s: 11, b: 1, a: 'middle' }); }
    }
    //  범례 · 방위
    g += sT(14, 20, zoom ? '교량 평면 (위 = 북)' : '평면 선형 (위 = 북 · 오른쪽 = 동)', { c: DIM });
    [['직선', ELCOL.L], ['크로소이드', ELCOL.S], ['원곡선', ELCOL.C]].forEach(function (q, j) { g += sL(14 + j * 92, 36, 38 + j * 92, 36, q[1], 2.5) + sT(43 + j * 92, 39.5, q[0], { c: DIM, s: 10.5 }); });
    g += sL(W - 26, 44, W - 26, 16, TXT, 1.2) + sP([[W - 30, 23], [W - 26, 14], [W - 22, 23]], TXT, 1.2) + sT(W - 26, 58, 'N', { s: 11, a: 'middle', b: 1 });
    return svg(W, H, g);
  }
  //  종단 · 편경사 그림이 같이 쓰는 틀 : 가로 = 측점, 세로 = 값
  function staFrame(c, W, H, lo, hi, fmt, unit) {
    var AL = c.AL, sA = Math.min(AL.sta0, c.bsta), sB = Math.max(AL.end, c.bsta + c.L);
    AL.prof.V.forEach(function (v) { sA = Math.min(sA, v.s); sB = Math.max(sB, v.s); });
    if (sB - sA < 1) sB = sA + 1;
    var l = 70, r = 34, t = 50, b = 44, PW = W - l - r, PH = H - t - b, X = function (s) { return l + (s - sA) / (sB - sA) * PW; }, Y = function (v) { return t + (1 - (v - lo) / (hi - lo)) * PH; }, g = '', i;
    var ys = nice(hi - lo, 5), xs = nice(sB - sA, Math.max(4, Math.floor(PW / 110)));
    for (i = Math.ceil(lo / ys - 1e-9); i * ys <= hi + 1e-9; i++) g += sL(l, Y(i * ys), W - r, Y(i * ys), '#313846', 1) + sT(l - 8, Y(i * ys) + 3.5, fmt(i * ys), { c: DIM, s: 10.5, a: 'end' });
    for (i = Math.ceil(sA / xs - 1e-9); i * xs <= sB + 1e-9; i++) g += sL(X(i * xs), t, X(i * xs), H - b, '#313846', 1) + sT(X(i * xs), H - b + 16, staTxt(i * xs), { c: DIM, s: 10.5, a: 'middle' });
    g += '<rect x="' + l + '" y="' + t + '" width="' + PW.toFixed(1) + '" height="' + PH.toFixed(1) + '" fill="none" stroke="#475569" stroke-width="1"/>' + sT(l - 8, t - 10, unit, { c: DIM, s: 10.5, a: 'end' });
    if (c.L) g += '<rect x="' + X(c.bsta).toFixed(1) + '" y="' + t + '" width="' + Math.max(1, X(c.bsta + c.L) - X(c.bsta)).toFixed(1) + '" height="' + PH.toFixed(1) + '" fill="rgba(226,201,160,0.10)" stroke="none"/>';
    return { g: g, X: X, Y: Y, sA: sA, sB: sB, l: l, r: r, t: t, b: b };
  }
  function figProf(c, W, H) {
    var AL = c.AL, V = AL.prof.V, sA = Math.min(AL.sta0, c.bsta), sB = Math.max(AL.end, c.bsta + c.L), lo = Infinity, hi = -Infinity, i, n = 260, pts = [];
    V.forEach(function (v) { sA = Math.min(sA, v.s); sB = Math.max(sB, v.s); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); });
    if (sB - sA < 1) sB = sA + 1;
    for (i = 0; i <= n; i++) { var s = sA + (sB - sA) * i / n, y = AL.elev(s).y; pts.push([s, y]); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    if (hi - lo < 0.5) { lo -= 0.5; hi += 0.5; } var mg = (hi - lo) * 0.16; lo -= mg; hi += mg;
    var F = staFrame(c, W, H, lo, hi, f2, 'EL (m)'), X = F.X, Y = F.Y, g = F.g;
    g += sP(V.map(function (v) { return [X(v.s), Y(v.y)]; }), '#64748b', 1, '5 4');   // VIP 를 이은 꺾은선
    g += sP(pts.map(function (q) { return [X(q[0]), Y(q[1])]; }), INK, 2);
    V.forEach(function (v, j) {
      if (v.L > 0) { var cv = [], m = 30; for (i = 0; i <= m; i++) { var sv = v.bvc + v.L * i / m; cv.push([X(sv), Y(AL.elev(sv).y)]); } g += sP(cv, ELCOL.C, 2.6);
        [['BVC', v.bvc], ['EVC', v.evc]].forEach(function (q) { var yy = AL.elev(q[1]).y; g += '<circle cx="' + X(q[1]).toFixed(1) + '" cy="' + Y(yy).toFixed(1) + '" r="2.6" fill="#15181c" stroke="' + TXT + '" stroke-width="1.2"/>' + sT(X(q[1]), Y(yy) + 16, q[0], { s: 10, a: 'middle', c: DIM }); }); }
      var up = v.g1 == null || v.g2 == null || v.g2 <= v.g1;   // 볼록이면 이름을 위에, 오목이면 아래에
      g += '<rect x="' + (X(v.s) - 3.5).toFixed(1) + '" y="' + (Y(v.y) - 3.5).toFixed(1) + '" width="7" height="7" fill="#15181c" stroke="#f1f5f9" stroke-width="1.3"/>' +
           sT(X(v.s) + (j === 0 ? 8 : (j === V.length - 1 ? -8 : 0)), Y(v.y) + (up ? -22 : 20), v.name + (v.L ? ' · L = ' + f2(v.L) : ''), { c: '#f1f5f9', s: 11.5, b: 1, a: j === 0 ? 'start' : (j === V.length - 1 ? 'end' : 'middle') }) +
           sT(X(v.s) + (j === 0 ? 8 : (j === V.length - 1 ? -8 : 0)), Y(v.y) + (up ? -9 : 33), staTxt(v.s) + ' · EL ' + f3(v.y), { c: DIM, s: 10.5, a: j === 0 ? 'start' : (j === V.length - 1 ? 'end' : 'middle') });
      if (v.g2 != null) { var w = V[j + 1], mx = (X(v.s) + X(w.s)) / 2, my = (Y(v.y) + Y(w.y)) / 2; g += sT(mx + 10, my + 20, pc(v.g2) + ' %', { c: ELCOL.L, s: 11, a: 'start' }); }
    });
    if (c.L) c.sup.forEach(function (p) { var col = supCol(p), x = X(p.sta), y = Y(p.y);
      g += sL(x, y, x, H - F.b, col, 1, '3 3') + '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3.2" fill="' + col + '"/>' + sT(x, F.t + 14, p.name, { c: col, s: 11, b: 1, a: 'middle' }); });
    g += sT(14, 20, '종단 계획고 (세로를 키워 그림) · 옅은 띠 = 교량 구간', { c: DIM }) + sL(W - 210, 17, W - 186, 17, INK, 2.5) + sT(W - 181, 20.5, '직선 경사', { c: DIM, s: 10.5 }) + sL(W - 116, 17, W - 92, 17, ELCOL.C, 2.5) + sT(W - 87, 20.5, '종단곡선', { c: DIM, s: 10.5 });
    return svg(W, H, g);
  }
  function figSuper(c, W, H) {
    var AL = c.AL, lo = -1, hi = 1, CL = '#38bdf8', CR = '#fbbf24';
    [AL.sl.A, AL.sr.A].forEach(function (A) { A.forEach(function (q) { lo = Math.min(lo, q.v); hi = Math.max(hi, q.v); }); });
    var mg = (hi - lo) * 0.2; lo -= mg; hi += mg;
    var F = staFrame(c, W, H, lo, hi, function (v) { return (v > 0 ? '+' : '') + f1(v); }, '편경사 (%)'), X = F.X, Y = F.Y, g = F.g;
    g += sL(F.l, Y(0), W - F.r, Y(0), '#94a3b8', 1, '2 3');
    [[AL.sl, CL, -1], [AL.sr, CR, 1]].forEach(function (q) {
      var A = q[0].A, pts = [[X(F.sA), Y(q[0].at(F.sA) * 100)]]; A.forEach(function (p) { if (p.s >= F.sA && p.s <= F.sB) pts.push([X(p.s), Y(p.v)]); }); pts.push([X(F.sB), Y(q[0].at(F.sB) * 100)]);
      g += sP(pts, q[1], 2);
      A.forEach(function (p) { g += '<circle cx="' + X(p.s).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="3" fill="#15181c" stroke="' + q[1] + '" stroke-width="1.4"/>' + sT(X(p.s), Y(p.v) + (q[2] < 0 ? 15 : -8), (p.v > 0 ? '+' : '') + f2(p.v), { c: q[1], s: 10, a: 'middle' }); });
    });
    if (c.L) c.sup.forEach(function (p) { var col = supCol(p), x = X(p.sta); g += sL(x, F.t, x, H - F.b, col, 1, '3 3') + sT(x, F.t + 14, p.name, { c: col, s: 11, b: 1, a: 'middle' }); });
    g += sT(14, 20, '편경사 — 중심에서 바깥으로 갈 때 오르면 +, 내리면 − · 옅은 띠 = 교량 구간', { c: DIM }) + sL(W - 176, 17, W - 152, 17, CL, 2.5) + sT(W - 147, 20.5, '왼쪽', { c: DIM, s: 10.5 }) + sL(W - 104, 17, W - 80, 17, CR, 2.5) + sT(W - 75, 20.5, '오른쪽', { c: DIM, s: 10.5 });
    return svg(W, H, g);
  }
  var OUT = {
    sup: function (c) {
      var h = '<table class="bb-t"><tr><th>지점</th><th>측점</th><th>지간 (m)</th><th>계획고 (m)</th><th>종단경사 (%)</th><th>편경사 좌 / 우 (%)</th><th>X (m)</th><th>Y (m)</th></tr>';
      c.sup.forEach(function (p, i) { h += '<tr><td><b>' + p.name + '</b></td><td>' + staTxt(p.sta) + '</td><td>' + (i < c.spans.length ? f2(c.spans[i]) : '-') + '</td><td>' + f3(p.y) + '</td><td>' + pc(p.g) + '</td><td>' + pc(p.el, 2) + ' / ' + pc(p.er, 2) + '</td><td>' + f3(p.X) + '</td><td>' + f3(p.Y) + '</td></tr>'; });
      return h + '</table><div class="bb-sum">교량 길이 <b>' + f2(c.L) + ' m</b> · 지간 ' + c.spans.length + '개 · 교각 ' + Math.max(0, c.spans.length - 1) + '기' + (c.R ? ' · 구간 안 가장 작은 반경 R = ' + f2(c.R) + ' m' : ' · 평면 직선') + ' · 좌표는 넣은 좌표계 그대로</div>';
    },
    planrep: function (c) {   // 선형 계산서 — 제원 표와 주요점 측점 표 (옆으로 잘리지 않게 둘로 나눴다)
      var AL = c.AL, pl = AL.plan, S = function (v) { return staTxt(AL.sta0 + v); }, deg = function (r) { var d = Math.abs(r.D) * 180 / Math.PI; return d.toFixed(4) + '° ' + (r.D > 0 ? '좌' : '우'); };
      var h1 = '<table class="bb-t"><tr><th>IP</th><th>교각</th><th>TL1 (m)</th><th>TL2 (m)</th><th>Ls1 (m)</th><th>Lc (m)</th><th>Ls2 (m)</th></tr>', h2 = '<table class="bb-t" style="margin-top:8px"><tr><th>IP</th><th>BTC</th><th>BC</th><th>EC</th><th>ETC</th></tr>', note = '', none = '<td colspan="6" style="text-align:center;color:#94a3b8">반경 없음 — 꺾인 채로 잇는다</td>';
      pl.rep.forEach(function (r) {
        h1 += '<tr><td><b>' + r.name + '</b></td>' + (r.R > 0 ? '<td>' + deg(r) + '</td><td>' + f3(r.T1) + '</td><td>' + f3(r.T2) + '</td><td>' + f3(r.L1) + '</td><td>' + f3(r.Lc) + '</td><td>' + f3(r.L2) + '</td>' : none) + '</tr>';
        h2 += '<tr><td><b>' + r.name + '</b></td><td>' + (r.L1 > 1e-6 ? S(r.TS) : '-') + '</td><td>' + S(r.SC) + '</td><td>' + S(r.CS) + '</td><td>' + (r.L2 > 1e-6 ? S(r.ST) : '-') + '</td></tr>';
        if (r.cut) note += ' · ' + r.name + ' : 크로소이드가 교각보다 길어 줄여 넣음'; if (r.over) note += ' · ' + r.name + ' : 앞 곡선과 겹쳐 직선 없이 이음';
      });
      if (!pl.rep.length) return '<div class="bb-sum" style="margin-top:0">IP 없음 — BP 에서 EP 까지 직선.<br>선형 길이 <b>' + f3(pl.len) + ' m</b> · ' + staTxt(AL.sta0) + ' ~ ' + staTxt(AL.end) + ' · 교량 ' + staTxt(c.bsta) + ' ~ ' + staTxt(c.bsta + c.L) + '</div>';
      return h1 + '</table>' + h2 + '</table><div class="bb-sum">선형 길이 <b>' + f3(pl.len) + ' m</b> · ' + staTxt(AL.sta0) + ' ~ ' + staTxt(AL.end) + ' · 교량 ' + staTxt(c.bsta) + ' ~ ' + staTxt(c.bsta + c.L) + note + '</div>';
    },
    profrep: function (c) {
      var V = c.AL.prof.V, h = '<div class="bb-scroll"><table class="bb-t"><tr><th>VIP</th><th>Station</th><th>ELEV. (m)</th><th>앞 경사 (%)</th><th>뒤 경사 (%)</th><th>곡선길이</th><th>BVC</th><th>EVC</th></tr>';
      V.forEach(function (v) { h += '<tr><td><b>' + v.name + '</b></td><td>' + staTxt(v.s) + '</td><td>' + f3(v.y) + '</td><td>' + (v.g1 == null ? '-' : pc(v.g1)) + '</td><td>' + (v.g2 == null ? '-' : pc(v.g2)) + '</td><td>' + (v.L ? f2(v.L) : '-') + '</td><td>' + (v.L ? staTxt(v.bvc) : '-') + '</td><td>' + (v.L ? staTxt(v.evc) : '-') + '</td></tr>'; });
      if (!V.length) h += '<tr><td colspan="8" style="text-align:center;color:#94a3b8">VIP 없음 — 계획고 0 으로 둔다</td></tr>';
      return h + '</table></div><div class="bb-sum">교량 구간 계획고 ' + c.sup.map(function (p) { return p.name + ' <b>' + f3(p.y) + '</b>'; }).join(' · ') + '</div>';
    },
    superrep: function (c) {
      var h = '<table class="bb-t"><tr><th>지점</th><th>측점</th><th>좌 (%)</th><th>우 (%)</th></tr>';
      c.sup.forEach(function (p) { h += '<tr><td><b>' + p.name + '</b></td><td>' + staTxt(p.sta) + '</td><td>' + pc(p.el, 3) + '</td><td>' + pc(p.er, 3) + '</td></tr>'; });
      return h + '</table><div class="bb-sum">값 = 중심에서 바깥으로 갈 때의 기울기 (오르면 +, 내리면 −). 표 사이는 곧게 잇고, 표 밖은 끝 값을 그대로 쓴다.</div>';
    },
    secval: function (c) { var s = c.sec; return '<div class="bb-sum">단면적 <b>' + f3(s.A) + ' m²</b> · 도심 높이(밑면에서) ' + f3(s.yc) + ' m · 단위 무게(24.5 kN/m³) ' + f1(s.A * 24.5) + ' kN/m</div>'; },
    alignfig: function (c, W, H) {   // 고른 탭의 그림 — 그림 칸 크기에 맞춘다
      W = Math.max(480, W || 960); H = Math.max(220, H || 420);
      return atab === 'prof' ? figProf(c, W, H) : atab === 'super' ? figSuper(c, W, H) : figPlan(c, W, H, atab === 'sup');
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
    if (editing) {
      var E = EDIT[editing], fig = el('bbFig'), form = el('bbForm');
      if (form) Array.prototype.forEach.call(form.querySelectorAll('[data-out]'), function (n) { var k = n.getAttribute('data-out'); if (OUT[k]) n.innerHTML = OUT[k](c); });
      if (fig) fig.innerHTML = OUT[E.fig](c, fig.clientWidth, fig.clientHeight);   // 계산표를 채운 다음에 잰다 — 그림 칸 크기가 그때 정해진다
    }
    return c;
  }
  function openEdit(id) {
    var E = EDIT[id], pv = el('bbPv'); if (!E || !pv) return;
    editing = id; el('bbPvTitle').textContent = E.title; el('bbPvSub').textContent = E.sub;
    var win = pv.querySelector('.bb-win'), tabs = el('bbTabs'); win.classList.toggle('stack', !!E.stack);
    tabs.innerHTML = E.tabs ? E.tabs.map(function (t) { return '<button type="button" data-atab="' + t[0] + '"' + (atab === t[0] ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') : '';
    el('bbForm').innerHTML = E.form(); el('bbForm').scrollTop = 0; el('bbFig').innerHTML = '';
    pv.style.display = 'flex'; refresh();
    var first = el('bbForm').querySelector(E.stack ? '.bb-g input:not([disabled])' : 'input[type=text]'); if (first) { try { first.focus(); first.select(); } catch (e) {} }
  }
  function closeEdit() { editing = null; var pv = el('bbPv'); if (pv) pv.style.display = 'none'; }
  function closeMenus() { Array.prototype.forEach.call(root.querySelectorAll('.bb-drop.open'), function (d) { d.classList.remove('open'); }); }
  function onInput(ev) {
    var t = ev.target; if (!t || !t.getAttribute) return;
    if (t.hasAttribute('data-layer')) { layers[t.getAttribute('data-layer')] = !!t.checked; draw3d(false); return; }
    var g = t.getAttribute('data-g'), k = t.getAttribute('data-k'), arr = t.getAttribute('data-arr'); if (!g || !k || !model[g]) return;
    if (arr) { var rw = model.align[arr] && model.align[arr][+t.getAttribute('data-i')]; if (!rw) return; rw[k] = t.value; save(); draw3d(arr === 'ips', refresh()); return; }   // 표의 한 칸
    model[g][k] = t.value;
    if (g === 'section' && k === 'preset') { var p = PRESETS[t.value]; if (p) { Object.keys(p).forEach(function (q) { model.section[q] = p[q]; }); el('bbForm').innerHTML = EDIT.section.form(); } }
    else if (g === 'section') { model.section.preset = '직접 입력'; var ps = root.querySelector('[data-g="section"][data-k="preset"]'); if (ps) ps.value = '직접 입력'; }
    save(); draw3d(g === 'align', refresh());   // 교량 크기가 바뀌면 화면에 다시 맞춘다
  }
  function act(name) {
    if (name === 'reset' || name === 'example') {
      var src = name === 'reset' ? DEF : EXAMPLE; GROUPS.forEach(function (g) { Object.keys(DEF[g]).forEach(function (k) { model[g][k] = copy(src[g][k] != null ? src[g][k] : DEF[g][k]); }); });
      model.section.preset = name === 'reset' ? DEF.section.preset : 'I 2400'; model.name = src.name; var nm = el('bbName'); if (nm) nm.value = model.name;
      save(); if (editing) openEdit(editing); draw3d(true, refresh());
    } else if (name === 'fit') { draw3d(true); }
    else if (name.indexOf('atab:') === 0) { atab = name.slice(5); openEdit('align'); }
    else if (name.indexOf('rowadd:') === 0 || name.indexOf('rowdel:') === 0) {
      var q = name.split(':'), rows = model.align[q[1]], i = +q[2]; if (!rows) return;
      if (q[0] === 'rowadd') { rows.splice(i + 1, 0, blankRow(q[1])); regrid([q[1], i + 1, ALIGN_ARR[q[1]][0]]); }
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
    if (editing && EDIT[editing].stack) refresh();   // 그림이 칸 크기를 따라가는 창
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
  function draw3d(fitView, c) {
    if (!three) return;
    var T = three.T, g = three.grp; c = c || calc();
    while (g.children.length) { var o = g.children.pop(); if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }
    if (!c.L) { three.dirty = true; return; }
    var mat = function (col) { return new T.MeshPhongMaterial({ color: new T.Color(col), side: T.DoubleSide, shininess: 6 }); };
    var add = function (geo, col, edge) { g.add(new T.Mesh(geo, mat(col))); if (edge) g.add(new T.LineSegments(new T.EdgesGeometry(geo, 28), new T.LineBasicMaterial({ color: 0x3f4a59 }))); };
    var line = function (pts, col) { g.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: new T.Color(col) }))); };
    var V = function (p) { return new T.Vector3(p.x, p.y, p.z); };
    var n = clamp(Math.ceil(c.L / (c.curved ? 1 : 5)), 2, 800), frames = [], prs = [], cl = [], minY = Infinity, pts = [];
    for (var i = 0; i <= n; i++) { var p = c.at(c.L * i / n); prs.push(profiles(c, c.L * i / n)); frames.push({ o: [p.x, p.y, p.z], x: [-Math.sin(p.th), 0, Math.cos(p.th)], y: [0, 1, 0] }); cl.push(new T.Vector3(p.x, p.y + 0.03, p.z)); minY = Math.min(minY, p.y); }
    [-c.W / 2, c.W / 2].forEach(function (o) { for (var k = 0; k <= n; k += Math.max(1, Math.floor(n / 40))) pts.push(V(c.pt(c.L * k / n, o))); pts.push(V(c.pt(c.L, o))); });
    var along = function (k) { return function (f) { return prs[f][k]; }; };   // 측점마다의 횡단 외곽
    if (layers.slab) add(loft(along('slab'), frames), COL.slab, !c.curved);
    if (layers.pave && prs[0].pave) add(loft(along('pave'), frames), COL.pave, false);
    if (layers.barrier) ['bl', 'br'].forEach(function (k) { if (prs[0][k]) add(loft(along(k), frames), COL.barrier, !c.curved); });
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
    // 선형 창 : 그림이 위에 꽉 차고 그 밑에 입력 표 (ALine 방식)
    '.bb-tabs{display:none;gap:6px;padding:10px 16px 0;flex:0 0 auto}.bb-win.stack .bb-tabs{display:flex}' +
    '.bb-tabs button{font:inherit;font-size:12px;font-weight:600;color:#475569;background:#fff;border:1px solid var(--line);border-radius:6px;padding:6px 16px;cursor:pointer}.bb-tabs button:hover{background:#f1f5f9}.bb-tabs button.on{background:var(--dim);border-color:var(--dim);color:#fff}' +
    '.bb-win.stack{width:min(1320px,97vw);height:min(860px,95vh);max-height:none}.bb-win.stack .bb-win-body{flex-direction:column;gap:10px;padding-top:10px}' +
    '.bb-win.stack .bb-fig{order:1;flex:0 0 auto;height:clamp(250px,42vh,400px)}.bb-win.stack .bb-fig svg{max-height:none}.bb-win.stack .bb-form{order:2;flex:1 1 0;max-width:none;min-width:0;min-height:0;padding-right:2px}' +
    '.bb-brbar{display:flex;flex-wrap:wrap;align-items:center;gap:7px 18px;border:1px solid var(--hair);border-radius:8px;padding:7px 12px;margin-bottom:8px;background:#f8fafc}.bb-brbar.plain{border:0;background:none;padding:0 0 2px}.bb-brbar b{color:#0f172a}.bb-hint{color:#94a3b8;font-size:11px}' +
    '.bb-in{display:inline-flex;align-items:center;gap:6px;color:#334155}.bb-in input,.bb-in select{border:1px solid var(--line);border-radius:6px;padding:4px 8px;font:inherit;width:104px;background:#fff}.bb-in select{width:auto}.bb-in.wide input{width:210px}.bb-in input:focus,.bb-in select:focus{outline:2px solid #bfdbfe;border-color:var(--dim)}.bb-in em{font-style:normal;color:#94a3b8;font-size:12px}' +
    '.bb-cols{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap}.bb-col{flex:1 1 300px;min-width:0;border:1px solid var(--hair);border-radius:8px;padding:9px 11px}.bb-col.in{flex:0 1 auto}' +
    '.bb-col h3{font-size:12.5px;margin:0 0 7px;color:#334155;display:flex;align-items:center;gap:6px;flex-wrap:wrap}.bb-col h3 small{font-weight:400;color:#94a3b8}' +
    '.bb-g{border-collapse:collapse;font-size:12px}.bb-g th{background:#f1f5f9;padding:5px 8px;font-weight:600;color:#475569;white-space:nowrap;text-align:center;border:1px solid var(--hair)}.bb-g th.op,.bb-g td.op{border:0;background:none}' +
    '.bb-g td{border:1px solid var(--hair);padding:0}.bb-g td.nm{padding:0 9px;font-weight:600;color:#0f172a;background:#f8fafc;white-space:nowrap;text-align:center}' +
    '.bb-g input{border:0;width:108px;padding:5px 8px;font:inherit;font-size:12.5px;text-align:right;background:#fff;font-variant-numeric:tabular-nums;display:block}.bb-g input:focus{outline:2px solid #93c5fd;outline-offset:-2px}.bb-g input:disabled{background:#f1f5f9}' +
    '.bb-g td.op{white-space:nowrap;padding:0 0 0 5px}.bb-g td.op button{font:inherit;font-size:13px;line-height:1;border:1px solid var(--line);background:#fff;border-radius:5px;width:22px;height:22px;cursor:pointer;margin-right:3px;color:#334155;padding:0}.bb-g td.op button:hover{background:#eff6ff}.bb-g td.op button:disabled{opacity:.35;cursor:default}' +
    '.bb-mini{font:inherit;font-size:11px;font-weight:500;border:1px solid var(--line);background:#fff;border-radius:5px;padding:2px 8px;cursor:pointer;color:#334155}.bb-mini:hover{background:#eff6ff}' +
    '@media (max-width:900px){.bb-body{flex-direction:column}.bb-side{width:100%;min-width:0}.bb-view{width:100%;flex:0 0 auto}.bb-win-body{flex-direction:column;overflow-y:auto}.bb-fig{flex:0 0 auto;min-height:260px}.bb-form{max-width:none;overflow:visible}}';

  window.DARI3D = {
    model: model,
    calc: calc,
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
        else if (b.hasAttribute('data-edit')) openEdit(b.getAttribute('data-edit'));
      });
      root.addEventListener('input', function (ev) { if (ev.target && ev.target.id === 'bbName') { model.name = ev.target.value; save(); renderSide(); } else if (ev.target && ev.target.tagName === 'INPUT' && ev.target.type === 'text') onInput(ev); });
      root.addEventListener('change', function (ev) {
        var t = ev.target; if (!t) return;
        if (t.id === 'bbFile') { var f = t.files && t.files[0]; if (!f) return; var rd = new FileReader(); rd.onload = function () { try { if (take(JSON.parse(String(rd.result)))) { var nm = el('bbName'); if (nm) nm.value = model.name; save(); if (editing) openEdit(editing); draw3d(true, refresh()); } } catch (e) { /* 읽을 수 없는 파일은 그대로 둔다 */ } }; rd.readAsText(f); return; }
        if (t.tagName === 'SELECT' || t.type === 'checkbox') onInput(ev);
      });
      root.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape' && editing) { closeEdit(); return; }
        var t = ev.target;
        if (ev.key === 'Enter' && t && t.getAttribute && t.getAttribute('data-arr')) {   // 표 : Enter = 아래 칸, 마지막 줄이면 줄을 하나 붙인다
          ev.preventDefault(); var arr = t.getAttribute('data-arr'), i = +t.getAttribute('data-i'), k = t.getAttribute('data-k'), rows = model.align[arr];
          if (i + 1 >= rows.length) { rows.push(blankRow(arr)); regrid([arr, i + 1, ALIGN_ARR[arr][0]]); }
          else { var nx = el('bbForm').querySelector('[data-arr="' + arr + '"][data-i="' + (i + 1) + '"][data-k="' + k + '"]'); if (nx && !nx.disabled) { nx.focus(); nx.select(); } }
        }
      });
      root.addEventListener('paste', function (ev) {
        var t = ev.target; if (!t || !t.getAttribute || !t.getAttribute('data-arr')) return;
        var tx = (ev.clipboardData || window.clipboardData).getData('text'); if (!/[\t\n]/.test(String(tx).replace(/[\r\n]+$/, ''))) return;   // 한 칸짜리는 보통 붙여 넣기 그대로
        ev.preventDefault(); gridPaste(t, tx);
      });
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
