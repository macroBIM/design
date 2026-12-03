/*  bribim.js — BriBIM (콘크리트 교량 BIM) 화면 틀.  2026-12-03 첫 판.
 *
 *  화면 = 왼쪽 단계 메뉴 · 가운데 입력 칸 · 오른쪽 3D.
 *  상부 : 선형 → 단면 → 거더 배치 → 바닥판 · 부대시설  (선형이 첫 단계이자 바탕 — 상부는 선형을 따라 만든다)
 *  하부 : PIER 화면에서 따로 만든다. 합칠 때 측점 · 사각 · 높이만 넘긴다 (사용자 결정 2026-12-03).
 *
 *  이 파일은 공개(화면)다. 계산 엔진은 여기 없다 — 지금 들어 있는 선형 좌표 계산은 그리기용 기하일 뿐.
 *  들머리 : window.BRIBIM.mount(rootId)   ·   모델 : window.BRIBIM.model  (단계 사이에 이어지는 값)
 *  좌표(3D) : x = 진행 방향 · y = 위 · z = 오른쪽(+) / 왼쪽(−).  단위 m.
 */
(function () {
  'use strict';
  var THREE_URLS = ['https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js', 'https://unpkg.com/three@0.128.0/build/three.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js'];

  // ── 단계 ──────────────────────────────────────────────────────────────────
  //  state : on = 지금 됨 · soon = 준비 중 · link = 다른 화면으로
  var STEPS = [
    { group: '상부 (Superstructure)' },
    { id: 'align', no: 1, name: '선형', en: 'Alignment', state: 'on' },
    { id: 'section', no: 2, name: '단면', en: 'Section', state: 'soon', plan: ['거더 단면 고르기 — I형 · T형 · 박스 (지금 PSCBOX · REBAR 화면의 단면을 가져온다)', '구간별 단면 변화 (지점부 · 지간 중앙)', '단면을 선형을 따라 밀어 3D 로'] },
    { id: 'girder', no: 3, name: '거더 배치', en: 'Girder layout', state: 'soon', plan: ['거더 수 · 간격 · 좌우 내민 길이', '받침 위치 (측점 · 거더 번호) — 하부로 넘길 값', '가로보 위치'] },
    { id: 'deck', no: 4, name: '바닥판 · 부대시설', en: 'Deck · barriers', state: 'soon', plan: ['슬래브 두께 · 헌치', '포장 두께 · 편경사', '연석 · 방호벽 · 중앙분리대'] },
    { group: '하부 (Substructure)' },
    { id: 'sub', no: 5, name: '교대 · 교각', en: 'Abutment · pier', state: 'link', page: 'draw-pier', note: '하부는 선형 없이도 모양이 정해진다 — PIER 화면에서 따로 만든다. 합칠 때 이 화면이 「어느 측점에 · 어느 방향으로 · 몇 m 높이로」만 넘겨준다.' },
    { group: '공통' },
    { id: 'rebar', no: 6, name: '철근', en: 'Rebar', state: 'link', page: 'draw-pscboxu', note: '철근 자동 배치는 지금 REBAR 화면에 있다. 단면 단계가 되면 여기로 잇는다.' },
    { id: 'out', no: 7, name: '수량 · 내보내기', en: 'Quantities · export', state: 'soon', plan: ['콘크리트 · 철근 수량표', '도면 (DXF)', 'IFC'] }
  ];

  // ── 모델 (단계 사이에 이어지는 값) ────────────────────────────────────────
  var model = {
    name: '새 교량',
    align: { sta0: 0, spans: '30 + 35 + 30', R: 0, turn: 'L', grade: 1.5, el0: 50, cross: 2.0, width: 12.0, skew: 0 }
  };
  var cur = 'align', root = null, three = null;

  function el(id) { return document.getElementById(id); }
  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function num(v, d) { var x = parseFloat(String(v).replace(/,/g, '')); return isFinite(x) ? x : d; }
  function f2(v) { return (Math.round(v * 100) / 100).toFixed(2); }
  function f3(v) { return (Math.round(v * 1000) / 1000).toFixed(3); }
  function staTxt(s) { var k = Math.floor(s / 1000), m = s - k * 1000; return k + '+' + (m < 100 ? (m < 10 ? '00' : '0') : '') + f2(m); }

  // ── 선형 기하 (그리기용) ──────────────────────────────────────────────────
  //  평면 : 직선 또는 원곡선 하나(반지름 R) · 종단 : 일정 경사.  완화곡선 · 종단곡선은 다음 판.
  function spansOf(txt) { var a = String(txt).split(/[+,\s]+/).map(function (t) { return num(t, NaN); }).filter(function (v) { return isFinite(v) && v > 0 && v <= 500; }); return a.slice(0, 60); }
  function alignCalc() {
    var a = model.align, sp = spansOf(a.spans), L = sp.reduce(function (s, v) { return s + v; }, 0);
    var R = Math.abs(num(a.R, 0)), sgn = a.turn === 'R' ? 1 : -1, g = num(a.grade, 0) / 100, el0 = num(a.el0, 0);
    if (R > 0 && R < 20) R = 20;
    var at = function (s) {   // 시점에서 s(m) 떨어진 곳의 중심선 좌표 · 방향각
      var x, z, th;
      if (R > 0) { th = s / R; x = R * Math.sin(th); z = sgn * R * (1 - Math.cos(th)); th = sgn * th; }
      else { x = s; z = 0; th = 0; }
      return { s: s, x: x, y: el0 + g * s, z: z, th: th };   // th : +x 에서 +z(오른쪽) 쪽으로 돈 각
    };
    var sup = [], acc = 0;
    for (var i = 0; i <= sp.length; i++) { var p = at(acc); p.name = i === 0 ? 'A1' : (i === sp.length ? 'A2' : 'P' + i); p.sta = num(a.sta0, 0) + acc; sup.push(p); if (i < sp.length) acc += sp[i]; }
    return { spans: sp, L: L, R: R, at: at, sup: sup };
  }

  // ── 화면 ──────────────────────────────────────────────────────────────────
  function html() {
    var left = '';
    STEPS.forEach(function (s) {
      if (s.group) { left += '<div class="bb-group">' + esc(s.group) + '</div>'; return; }
      left += '<button type="button" class="bb-step" data-step="' + s.id + '"><span class="bb-no">' + s.no + '</span><span class="bb-nm">' + esc(s.name) + '<small>' + esc(s.en) + '</small></span>' +
              '<span class="bb-st bb-st-' + s.state + '">' + (s.state === 'on' ? '' : s.state === 'link' ? '따로' : '준비 중') + '</span></button>';
    });
    return '<div class="bb-root">' +
      '<div class="bb-bar"><b class="bb-logo">BriBIM</b><span class="bb-sub">콘크리트 교량 BIM — 선형 · 상부 · 하부</span>' +
      '<input class="bb-name" id="bbName" value="' + esc(model.name) + '" spellcheck="false" title="교량 이름"></div>' +
      '<div class="bb-grid"><nav class="bb-left">' + left + '</nav>' +
      '<section class="bb-mid" id="bbMid"></section>' +
      '<section class="bb-right"><div class="bb-view-bar"><span id="bbViewCap">3D</span><span class="bb-vbtns">' +
      ['ISO', 'TOP', 'SIDE', 'FRONT'].map(function (v) { return '<button type="button" data-view="' + v + '">' + v + '</button>'; }).join('') + '</span></div>' +
      '<div class="bb-view" id="bbView"><div class="bb-view-msg" id="bbViewMsg">3D 를 불러오는 중…</div></div>' +
      '<div class="bb-hint">끌기 = 돌리기 · 오른쪽 끌기(또는 Shift) = 옮기기 · 휠 = 확대</div></section></div></div>';
  }
  function field(key, label, unit, hint) {
    return '<label class="bb-f"><span>' + esc(label) + '</span><input type="text" spellcheck="false" data-k="' + key + '" value="' + esc(model.align[key]) + '">' + (unit ? '<em>' + esc(unit) + '</em>' : '<em></em>') + (hint ? '<small>' + esc(hint) + '</small>' : '') + '</label>';
  }
  function midAlign() {
    var a = model.align;
    return '<h2>1 · 선형 <small>Alignment</small></h2>' +
      '<p class="bb-desc">상부는 선형을 따라 만든다. 여기서 넣은 측점 · 지간이 뒤 단계(단면 · 거더 배치 · 바닥판)와 하부 자리의 바탕이 된다.</p>' +
      '<div class="bb-card"><h3>지간</h3>' + field('sta0', '시점 측점', 'm') + field('spans', '지간 구성', 'm', '예 : 30 + 35 + 30') + '</div>' +
      '<div class="bb-card"><h3>평면선형</h3>' + field('R', '곡선 반지름 R', 'm', '0 = 직선') +
      '<label class="bb-f"><span>곡선 방향</span><select data-k="turn"><option value="L"' + (a.turn === 'L' ? ' selected' : '') + '>왼쪽</option><option value="R"' + (a.turn === 'R' ? ' selected' : '') + '>오른쪽</option></select><em></em></label></div>' +
      '<div class="bb-card"><h3>종단선형</h3>' + field('el0', '시점 계획고', 'm') + field('grade', '종단경사', '%', '+ = 오르막') + '</div>' +
      '<div class="bb-card"><h3>횡단</h3>' + field('width', '교폭', 'm') + field('cross', '편경사', '%', '직선 = 양쪽으로 내림 · 곡선 = 한쪽으로') + '</div>' +
      '<div class="bb-card"><h3>지점 <small>(계산값)</small></h3><div id="bbSup"></div></div>' +
      '<p class="bb-note">이번 판 : 직선 또는 원곡선 하나 · 일정한 종단경사. 완화곡선 · 종단곡선 · 선형 파일 읽기는 다음에 넣는다.</p>';
  }
  function midSoon(s) {
    return '<h2>' + s.no + ' · ' + esc(s.name) + ' <small>' + esc(s.en) + '</small></h2><div class="bb-soon"><b>준비 중</b><p>이 단계에 들어갈 것 :</p><ul>' + (s.plan || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>';
  }
  function midLink(s) {
    return '<h2>' + s.no + ' · ' + esc(s.name) + ' <small>' + esc(s.en) + '</small></h2><div class="bb-soon"><b>따로 만든다</b><p>' + esc(s.note) + '</p>' +
      '<button type="button" class="bb-btn" data-go="' + s.page + '">' + (s.id === 'sub' ? 'PIER' : 'REBAR') + ' 화면 열기 →</button></div>' +
      (s.id === 'sub' ? '<div class="bb-card"><h3>하부로 넘길 자리 <small>(선형에서 나온 값)</small></h3><div id="bbSup"></div></div>' : '');
  }
  function supTable() {
    var c = alignCalc(), h = '<table class="bb-t"><tr><th>지점</th><th>측점</th><th>지간 (m)</th><th>계획고 (m)</th><th>x (m)</th><th>z (m)</th></tr>';
    c.sup.forEach(function (p, i) { h += '<tr><td><b>' + p.name + '</b></td><td>' + staTxt(p.sta) + '</td><td>' + (i < c.spans.length ? f2(c.spans[i]) : '-') + '</td><td>' + f3(p.y) + '</td><td>' + f3(p.x) + '</td><td>' + f3(p.z) + '</td></tr>'; });
    return h + '</table><div class="bb-sum">교량 길이 <b>' + f2(c.L) + ' m</b> · 지간 ' + c.spans.length + '개 · 교각 ' + Math.max(0, c.spans.length - 1) + '기' + (c.R ? ' · R = ' + f2(c.R) + ' m' : ' · 직선') + '</div>';
  }
  function show(id) {
    cur = id;
    var s = STEPS.filter(function (x) { return x.id === id; })[0], mid = el('bbMid'); if (!s || !mid) return;
    Array.prototype.forEach.call(root.querySelectorAll('.bb-step'), function (b) { b.classList.toggle('active', b.getAttribute('data-step') === id); });
    mid.innerHTML = s.state === 'on' ? midAlign() : (s.state === 'link' ? midLink(s) : midSoon(s));
    var sp = el('bbSup'); if (sp) sp.innerHTML = supTable();
    var cap = el('bbViewCap'); if (cap) cap.textContent = '3D — ' + s.name + (s.state === 'on' ? '' : ' (지금은 선형만 그린다)');
  }
  function onInput(ev) {
    var t = ev.target, k = t && t.getAttribute && t.getAttribute('data-k'); if (!k) return;
    model.align[k] = t.value;
    var sp = el('bbSup'); if (sp) sp.innerHTML = supTable();
    draw3d(false);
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
    scene.add(new T.AmbientLight(0xffffff, 0.75)); var dl = new T.DirectionalLight(0xffffff, 0.55); dl.position.set(0.4, 1, 0.6); scene.add(dl);
    var grp = new T.Group(); scene.add(grp);
    three = { T: T, renderer: renderer, scene: scene, cam: cam, grp: grp, host: host, tgt: new T.Vector3(), az: -0.9, pol: 1.05, dist: 120, dirty: true };
    //  궤도 조작 (끌기 = 돌리기 · 오른쪽/Shift 끌기 = 옮기기 · 휠 = 확대) — 따로 받는 파일 없이
    var drag = null, dom = renderer.domElement;
    dom.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    dom.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey }; try { dom.setPointerCapture(e.pointerId); } catch (x) {} });
    dom.addEventListener('pointerup', function () { drag = null; });
    dom.addEventListener('pointermove', function (e) {
      if (!drag) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      if (drag.pan) {
        var k = three.dist * 0.0016, right = new T.Vector3(), up = new T.Vector3(); cam.matrixWorld.extractBasis(right, up, new T.Vector3());
        three.tgt.addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
      } else { three.az -= dx * 0.006; three.pol = Math.max(0.05, Math.min(Math.PI - 0.05, three.pol - dy * 0.006)); }
      three.dirty = true;
    });
    dom.addEventListener('wheel', function (e) { e.preventDefault(); three.dist = Math.max(2, Math.min(8000, three.dist * (e.deltaY > 0 ? 1.12 : 0.89))); three.dirty = true; }, { passive: false });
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
  function draw3d(fit) {
    if (!three) return;
    var T = three.T, g = three.grp, c = alignCalc(), a = model.align;
    while (g.children.length) { var o = g.children.pop(); if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }
    if (!c.L) { three.dirty = true; return; }
    var B = Math.max(0.5, Math.min(60, num(a.width, 12))), e = num(a.cross, 0) / 100, n = Math.max(2, Math.min(800, Math.ceil(c.L / 1)));
    var cl = [], Lp = [], Rp = [], minY = Infinity;
    for (var i = 0; i <= n; i++) {
      var p = c.at(c.L * i / n), nx = -Math.sin(p.th), nz = Math.cos(p.th);        // 오른쪽 방향 단위벡터 (수평)
      //  편경사 : 직선 = 가운데가 높고 양쪽으로 내림 · 곡선 = 바깥쪽이 높다 (왼쪽 곡선이면 오른쪽이 높다)
      var yl = c.R ? (a.turn === 'R' ? 1 : -1) * e * B / 2 : -e * B / 2, yr = c.R ? (a.turn === 'R' ? -1 : 1) * e * B / 2 : -e * B / 2;
      cl.push(new T.Vector3(p.x, p.y, p.z));
      Lp.push(new T.Vector3(p.x - nx * B / 2, p.y + yl, p.z - nz * B / 2)); Rp.push(new T.Vector3(p.x + nx * B / 2, p.y + yr, p.z + nz * B / 2));
      minY = Math.min(minY, p.y);
    }
    //  노면 (선형을 따라 교폭만큼) — 단면 단계가 되면 실제 단면으로 바뀐다
    var pos = [], idx = [];
    for (i = 0; i <= n; i++) { pos.push(Lp[i].x, Lp[i].y, Lp[i].z, cl[i].x, cl[i].y, cl[i].z, Rp[i].x, Rp[i].y, Rp[i].z); if (i < n) { var k = i * 3; idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5); } }
    var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    g.add(new T.Mesh(geo, new T.MeshLambertMaterial({ color: 0xa9b8cb, side: T.DoubleSide, transparent: true, opacity: 0.9 })));
    var line = function (pts, col) { g.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: col }))); };
    line(Lp, 0x64748b); line(Rp, 0x64748b); line(cl, 0xdc2626);
    //  지점 : 가로선 + 이름표 + 땅까지 내린 선(하부가 설 자리)
    var ground = minY - Math.max(6, c.L * 0.08);
    c.sup.forEach(function (p) {
      var nx = -Math.sin(p.th), nz = Math.cos(p.th), abut = p.name.charAt(0) === 'A', col = abut ? 0x0f766e : 0x1d4ed8;
      line([new T.Vector3(p.x - nx * B / 2, p.y, p.z - nz * B / 2), new T.Vector3(p.x + nx * B / 2, p.y, p.z + nz * B / 2)], col);
      line([new T.Vector3(p.x, p.y, p.z), new T.Vector3(p.x, ground, p.z)], col);
      var sp = label(p.name, abut ? '#0f766e' : '#1d4ed8'), up = Math.max(1.5, c.L * 0.02); sp.scale.set(0.128, 0.048, 1); sp.position.set(p.x, p.y + up, p.z); g.add(sp);   // 이름표는 화면에서 늘 같은 크기
    });
    //  바닥 격자
    var box = new T.Box3().setFromPoints(Lp.concat(Rp)), ctr = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3()), span = Math.max(size.x, size.z, 10);
    var grid = new T.GridHelper(Math.ceil(span * 1.4 / 10) * 10, Math.ceil(span * 1.4 / 10), 0x94a3b8, 0xdbe2ea); grid.position.set(ctr.x, ground, ctr.z); g.add(grid);
    if (fit) { three.tgt.set(ctr.x, (ctr.y + ground) / 2, ctr.z); three.dist = span * 1.55 + 10; }
    three.dirty = true;
  }

  // ── 스타일 (이 화면 것만 — 레이아웃 CSS 는 건드리지 않는다) ─────────────────
  var CSS = '.bb-root{font-family:"Inter","Pretendard",system-ui,sans-serif;color:#0f172a;font-size:13px}' +
    '.bb-bar{display:flex;align-items:center;gap:12px;padding:10px 14px;border:1px solid #e2e8f0;border-radius:10px;background:#fff;margin-bottom:10px}' +
    '.bb-logo{font-size:17px;letter-spacing:-.2px}.bb-sub{color:#64748b;font-size:12.5px;flex:1}' +
    '.bb-name{border:1px solid #cbd5e1;border-radius:6px;padding:5px 9px;font:inherit;width:220px}' +
    '.bb-grid{display:grid;grid-template-columns:210px minmax(300px,380px) minmax(0,1fr);gap:10px;align-items:start}' +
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
    '.bb-f{display:grid;grid-template-columns:110px minmax(0,1fr) 22px;align-items:center;gap:4px 8px;margin-bottom:6px}.bb-f span{color:#334155}.bb-f em{font-style:normal;color:#94a3b8;font-size:12px}' +
    '.bb-f input,.bb-f select{border:1px solid #cbd5e1;border-radius:6px;padding:5px 8px;font:inherit;width:100%;box-sizing:border-box;background:#fff}.bb-f input:focus,.bb-f select:focus{outline:2px solid #bfdbfe;border-color:#2563eb}' +
    '.bb-f small{grid-column:2 / 4;color:#94a3b8;font-size:11px;margin-top:-3px}' +
    '.bb-t{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums}.bb-t th{background:#f1f5f9;padding:5px 6px;text-align:right;font-weight:600;color:#475569;white-space:nowrap}.bb-t td{padding:4px 6px;text-align:right;border-bottom:1px solid #f1f5f9}' +
    '.bb-t th:first-child,.bb-t td:first-child{text-align:left}.bb-sum{margin-top:8px;color:#475569;font-size:12px}' +
    '.bb-note{color:#94a3b8;font-size:11.5px;line-height:1.5;margin:4px 0 0}.bb-soon{border:1px dashed #cbd5e1;border-radius:8px;padding:14px;color:#475569;line-height:1.6;margin:10px 0}.bb-soon b{color:#0f172a}.bb-soon ul{margin:6px 0 0;padding-left:18px}' +
    '.bb-btn{margin-top:8px;border:1px solid #2563eb;background:#2563eb;color:#fff;border-radius:6px;padding:6px 12px;font:inherit;font-weight:600;cursor:pointer}' +
    '.bb-right{padding:0;overflow:hidden}.bb-view-bar{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-bottom:1px solid #e2e8f0;font-weight:600;font-size:12.5px;color:#334155}' +
    '.bb-vbtns button{border:1px solid #cbd5e1;background:#fff;border-radius:5px;padding:3px 8px;font:inherit;font-size:11px;font-weight:600;color:#475569;cursor:pointer;margin-left:4px}.bb-vbtns button:hover{background:#f1f5f9}' +
    '.bb-view{position:relative;height:calc(100vh - 250px);min-height:420px;background:#f4f6f9}.bb-view canvas{display:block;touch-action:none;cursor:grab}' +
    '.bb-view-msg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#94a3b8}.bb-hint{padding:6px 12px;border-top:1px solid #e2e8f0;color:#94a3b8;font-size:11px}' +
    '@media (max-width:1000px){.bb-grid{grid-template-columns:1fr}.bb-mid{max-height:none;min-height:0}.bb-view{height:420px}}';

  window.BRIBIM = {
    model: model,
    mount: function (rootId) {
      root = el(rootId); if (!root) return;
      if (!el('bbStyle')) { var st = document.createElement('style'); st.id = 'bbStyle'; st.textContent = CSS; document.head.appendChild(st); }
      three = null; root.innerHTML = html();
      root.addEventListener('click', function (ev) {
        var b = ev.target.closest ? ev.target.closest('[data-step],[data-view],[data-go]') : null; if (!b) return;
        if (b.hasAttribute('data-step')) show(b.getAttribute('data-step'));
        else if (b.hasAttribute('data-view')) view(b.getAttribute('data-view'));
        else if (b.hasAttribute('data-go') && typeof window.showPage === 'function') window.showPage(b.getAttribute('data-go'));
      });
      root.addEventListener('input', function (ev) { if (ev.target && ev.target.id === 'bbName') model.name = ev.target.value; else onInput(ev); });
      root.addEventListener('change', onInput);
      show(cur);
      loadThree(function (ok) {
        var msg = el('bbViewMsg');
        if (!ok) { if (msg) msg.textContent = '3D 를 불러오지 못했습니다 (three.js 를 받을 수 없음). 입력과 지점표는 그대로 쓸 수 있습니다.'; return; }
        if (msg) msg.parentNode.removeChild(msg);
        init3d(); draw3d(true);
      });
    },
    //  다른 화면에 갔다 돌아왔을 때 — 크기를 다시 재고 한 번 그린다
    wake: function () { if (three && three.resize) three.resize(); }
  };
})();
