/*
    layout_body_test.js — <body> 내부 HTML 레이아웃 (테스트: Circle/Octagon/Track 추가)
    GitHub에서 관리, PHP에서 로드하여 innerHTML로 주입

    ── 동기화 ───────────────────────────────────────────────────────
    이 파일을 layout_body.js 위에 덮지 않는다. 운영은 검증이 끝난 것만
    담는 곳이고, 여기에는 아직 손보는 중인 것이 있다 — Dashboard,
    MacroPLATE3D(Simple connector), PSCBOX, 그리고 도면 카드 스타일.
    옮길 때는 이번에 만든 변경만 옮긴다. 까닭과 목록은 SYNC.md.
    ─────────────────────────────────────────────────────────────────
*/
/* ── MB.confirm — 사이트의 확인 상자 ────────────────────────────────

   브라우저의 confirm() 은 "www.macrobim.com의 메시지" 를 달고 나오고,
   버튼 글자는 브라우저 언어를 따르며, 생김새를 우리가 정할 수 없다.
   묻는 것 자체는 맞았으니 상자만 우리 것으로 바꾼다.

   생김새는 지어내지 않았다. 파란 막대와 회색 머리띠는 이 사이트의
   .table-card 가 이미 쓰는 것이고, 라운드·그림자·글꼴·포커스 링도
   layout_style.css 에서 그대로 가져왔다. 새 모양이 하나 생기는 게 아니라
   있던 모양을 한 번 더 쓰는 것이다.

   여기 있고 layout_style.css 에 없는 까닭: 이 파일은 페이지가 이미
   불러오지만, CSS 는 페이지가 ?v= 를 달고 부를 수 있어서 그 숫자를 올리지
   않으면 새 규칙이 조용히 안 나온다. 상자가 통째로 한 파일에 있으면 그
   어긋남이 생길 자리가 없다. 같은 이유로 강도표(strength-css)도 이렇게 한다.

   쓰는 쪽:

       MB.confirm({ title: '...', body: '...', ok: 'Start over' })
         .then(function (yes) { if (yes) ... });

   Esc 와 바깥 클릭은 취소. 열리면 포커스가 상자 안에 갇히고 먼저 취소에
   앉으므로, 무심코 친 Enter 는 취소가 된다 — 잃는 쪽이 기본이 되면 안 된다.
   닫히면 포커스는 원래 있던 자리로 돌아간다.

   body 는 글자로만 넣는다(HTML 로 안 새긴다). 상자에 표시할 문구가 밖에서
   오는 값일 수 있고, 그때 마크업이 통과하면 그건 구멍이다. */
window.MB = window.MB || {};
(function () {
    var CSS = [
        '.mb-back{position:fixed;left:0;top:0;right:0;bottom:0;z-index:9000;',
        '  background:rgba(15,23,42,.45);display:flex;align-items:center;',
        '  justify-content:center;padding:20px}',
        ".mb-box{background:#fff;border-radius:12px;width:100%;max-width:430px;overflow:hidden;",
        '  box-shadow:0 12px 34px rgba(15,23,42,.16),0 2px 6px rgba(15,23,42,.06);',
        "  font-family:'Inter',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}",
        '.mb-hd{display:flex;align-items:center;padding:13px 20px;',
        '  border-bottom:1px solid #e2e8f0;background:#f1f5f9}',
        '.mb-hd h2{display:flex;align-items:center;margin:0;font-size:15px;font-weight:600;',
        '  color:#0f172a}',
        // .table-card-title 이 쓰는 그 막대
        ".mb-hd h2::before{content:'';display:inline-block;width:4px;height:15px;",
        '  border-radius:2px;background:#2563eb;margin-right:9px;flex-shrink:0}',
        '.mb-bd{padding:18px 20px;font-size:13px;color:#64748b;line-height:1.6}',
        '.mb-ft{display:flex;justify-content:flex-end;gap:8px;padding:0 20px 18px}',
        '.mb-btn{font:inherit;font-size:13px;font-weight:600;padding:8px 16px;',
        '  border-radius:8px;cursor:pointer;border:1px solid #e2e8f0;background:#fff;',
        '  color:#475569;transition:background .13s,border-color .13s,box-shadow .13s}',
        '.mb-btn:hover{background:#f1f5f9}',
        // 사이트가 입력칸에 쓰는 바로 그 포커스 링
        '.mb-btn:focus{outline:none;box-shadow:0 0 0 3px rgba(37,99,235,.1)}',
        '.mb-btn.pri{background:#2563eb;border-color:#2563eb;color:#fff}',
        '.mb-btn.pri:hover{background:#1d4ed8;border-color:#1d4ed8;',
        '  box-shadow:0 2px 8px rgba(37,99,235,.32)}',
        '.mb-btn.pri:focus{box-shadow:0 0 0 3px rgba(37,99,235,.35)}'
    ].join('');

    function ensureCSS() {
        if (document.getElementById('mb-dialog-css')) return;
        var st = document.createElement('style');
        st.id = 'mb-dialog-css';
        st.textContent = CSS;
        document.head.appendChild(st);
    }
    function esc(s) {
        return String(s === undefined || s === null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    var open = null;                       // 한 번에 하나만

    window.MB.confirm = function (o) {
        o = o || {};
        return new Promise(function (resolve) {
            /* 이미 하나 떠 있으면 새로 열지 않는다. 두 장이 겹치면 어느 쪽에
               대답하는지 알 수 없고, 뒤엣것이 앞엣것을 영영 매달아 둔다. */
            if (open) { resolve(false); return; }
            ensureCSS();
            var was = document.activeElement;
            var back = document.createElement('div');
            back.className = 'mb-back';
            back.setAttribute('role', 'dialog');
            back.setAttribute('aria-modal', 'true');
            back.setAttribute('aria-labelledby', 'mb-dlg-t');
            back.innerHTML =
                '<div class="mb-box">' +
                '  <div class="mb-hd"><h2 id="mb-dlg-t">' + esc(o.title || 'Are you sure?') +
                '  </h2></div>' +
                '  <div class="mb-bd">' + esc(o.body || '') + '</div>' +
                '  <div class="mb-ft">' +
                '    <button type="button" class="mb-btn" data-mb="no">' +
                       esc(o.cancel || 'Cancel') + '</button>' +
                '    <button type="button" class="mb-btn pri" data-mb="yes">' +
                       esc(o.ok || 'OK') + '</button>' +
                '  </div></div>';
            document.body.appendChild(back);
            open = back;

            var no = back.querySelector('[data-mb="no"]');
            var yes = back.querySelector('[data-mb="yes"]');

            function done(v) {
                if (!open) return;
                open = null;
                document.removeEventListener('keydown', onKey, true);
                if (back.parentNode) back.parentNode.removeChild(back);
                if (was && was.focus) { try { was.focus(); } catch (e) {} }
                resolve(v);
            }
            function onKey(e) {
                if (e.key === 'Escape') { e.preventDefault(); done(false); return; }
                /* Enter 는 가로채지 않는다. 포커스가 앉은 버튼이 알아서 눌리는
                   것이 맞고, 포커스는 취소에서 시작한다. 여기서 Enter 를 확인
                   으로 처리하면, 취소로 옮겨 놓고 Enter 를 친 사람이 확인을
                   누른 것이 된다 — 안 잃으려고 옮겼는데 잃는다. */
                if (e.key !== 'Tab') return;
                /* 포커스를 상자 안에 가둔다. 안 가두면 Tab 이 뒤에 깔린 화면의
                   버튼으로 넘어가고, 사람은 대답한 줄 알고 그것을 누른다. */
                var f = [no, yes];
                var i = f.indexOf(document.activeElement);
                e.preventDefault();
                f[(i + (e.shiftKey ? f.length - 1 : 1) + f.length) % f.length].focus();
            }
            no.addEventListener('click', function () { done(false); });
            yes.addEventListener('click', function () { done(true); });
            // 바깥은 취소. 상자 위를 눌렀다가 바깥에서 뗀 것까지 취소로 세지 않게
            // mousedown 이 아니라 click 의 target 을 본다.
            back.addEventListener('click', function (e) { if (e.target === back) done(false); });
            document.addEventListener('keydown', onKey, true);
            // 취소에 먼저 앉힌다 — 무심코 누른 Enter 로 잃는 것이 없도록
            no.focus();
        });
    };
})();

/* 머리줄 · 푸터 · 한글 글꼴(Pretendard, 한글에만)은 사이트 공용 /css/site.css. 영문 Inter 는 페이지가 건다.
   페이지 <head> 가 이미 걸어 두었으면(/dev/ 는 /css/dev/site.css) 건드리지 않는다. */
function _ensureSiteCss() {
    function has(part) {
        return Array.prototype.some.call(document.querySelectorAll('link[rel="stylesheet"]'),
            function (l) { return (l.getAttribute('href') || '').indexOf(part) >= 0; });
    }
    function add(href, rel, type) {
        var l = document.createElement('link'); l.rel = rel || 'stylesheet'; l.href = href;
        if (type) l.type = type;
        document.head.appendChild(l);
    }
    if (!has('/site.css')) add('/css/site.css');
    if (!document.querySelector('link[rel="icon"]')) add('/store/assets/img/macrobim-icon.svg', 'icon', 'image/svg+xml');
}

function initLayout(phpData) {
    _ensureSiteCss();
    var visits = phpData && phpData.visits ? Number(phpData.visits).toLocaleString() : '0';
    var totalVisits = phpData && phpData.totalVisits ? Number(phpData.totalVisits).toLocaleString() : '0';

    var html = ''
    /* ══ TOP NAV ══ */
    /* 머리줄 · 푸터 모양은 공용 /css/site.css (스토어와 같은 클래스) · 로고는 스토어 파일 */
    + '<header class="site-head"><div class="wrap">'
    + '  <a href="./" class="brand" aria-label="macroBIM"><img class="brand-logo" src="/store/assets/img/macrobim-logo-h.svg" alt="macroBIM" width="135" height="28"></a>'
    + '  <nav class="head-nav">'
    + '    <a class="topnav-item" href="#" data-page="home" aria-current="page">HOME</a>'
    + '    <a class="topnav-item" href="#" data-page="dari3d">DARI3D</a>'
    + '    <a class="topnav-item" href="#" data-page="draw-plate3d">PLATE3D</a>'
    + '    <a class="topnav-item" href="#" data-page="draw-pier">PIER</a>'
    + '    <a class="topnav-item" href="#" data-page="draw-pscbox">PSCBOX</a>'
    + '    <a class="topnav-item" href="#" data-page="draw-pscboxu">REBAR</a>'
    + '    <a class="topnav-item" href="#" data-page="rebar-para">REBAR PARA</a>'
    + '    <a href="/store/">STORE</a>'
    + '  </nav>'
    + '</div></header>'

    /* ══ MAIN ══ */
    + '<div id="main">'
    + '  <div class="content-wrap">'

    /* ── HOME ── */
    + '    <div class="page-view active" id="page-home">'
    + '      <div class="home-page">'
    + '      <div class="home-main">'
    + '        <div style="padding:48px 0 40px;margin-bottom:32px;text-align:center;">'
    + '          <p style="font-size:13px;font-weight:500;letter-spacing:0.04em;color:#8a8a8a;margin:0 0 12px;">Structural Drawings</p>'
    + '          <h1 style="font-size:42px;font-weight:800;line-height:1.1;color:#1d1d1f;margin:0 0 16px;letter-spacing:-0.025em;">3D BIM &amp; Drawings, faster.</h1>'
    + '          <p style="font-size:15px;color:#86868b;max-width:500px;line-height:1.7;margin:0 auto;">Enter the dimensions, get the drawing.<br>Plans, sections, rebar and quantities, exported to DXF.</p>'
    + '        </div>'
    + '        <div class="home-cards">'
    + '          <a href="#" onclick="event.preventDefault();showPage(\'draw-plate3d\')" class="home-card">'
    + '            <div style="font-size:28px;color:#111;margin-bottom:14px;"><i class="bi bi-stack"></i></div>'
    + '            <h3 style="font-size:18px;font-weight:700;color:#111;margin:0 0 8px;">PLATE 3D</h3>'
    + '            <p style="font-size:13px;color:#8a8a8a;line-height:1.65;margin:0 0 14px;">A spreadsheet that builds a steel structure. Parts become modules, modules become the assembly — change one cell and every copy follows.</p>'
    + '            <div style="display:flex;flex-wrap:wrap;gap:6px;">'
    + '              <span style="font-size:10.5px;font-weight:600;padding:3px 10px;border-radius:20px;background:#f0f0f0;color:#555;">Spreadsheet-driven</span>'
    + '              <span style="font-size:10.5px;font-weight:600;padding:3px 10px;border-radius:20px;background:#f0f0f0;color:#555;">Drawings · STL · IFC</span>'
    + '            </div>'
    + '          </a>'
    + '          <a href="#" onclick="event.preventDefault();showPage(\'draw-pier\')" class="home-card">'
    + '            <div style="font-size:28px;color:#111;margin-bottom:14px;line-height:1;"><svg viewBox="0 0 28 28" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M1 2.5h26v2.5H1z"/><path d="M7 5v1.5M21 5v1.5"/><path d="M3 6.5h22v2l-6 3H9l-6-3z"/><path d="M10.5 11.5h7v10h-7z"/><path d="M5 21.5h18v4H5z"/></svg></div>'
    + '            <h3 style="font-size:18px;font-weight:700;color:#111;margin:0 0 8px;">PIER</h3>'
    + '            <p style="font-size:13px;color:#8a8a8a;line-height:1.65;margin:0 0 14px;">Bridge pier parametric design. Input dimensions, generate multi-view drawings with DXF export.</p>'
    + '            <div style="display:flex;flex-wrap:wrap;gap:6px;">'
    + '              <span style="font-size:10.5px;font-weight:600;padding:3px 10px;border-radius:20px;background:#f0f0f0;color:#555;">Parametric</span>'
    + '              <span style="font-size:10.5px;font-weight:600;padding:3px 10px;border-radius:20px;background:#f0f0f0;color:#555;">DXF Export</span>'
    + '            </div>'
    + '          </a>'
    + '          <a href="/store/" class="home-card">'
    + '            <div style="font-size:28px;color:#111;margin-bottom:14px;"><i class="bi bi-bag"></i></div>'
    + '            <h3 style="font-size:18px;font-weight:700;color:#111;margin:0 0 8px;">Store</h3>'
    + '            <p style="font-size:13px;color:#8a8a8a;line-height:1.65;margin:0 0 14px;">Standard drawings for retaining walls and culverts. Sized to your dimensions, rebar included, delivered as DXF.</p>'
    + '            <div style="display:flex;flex-wrap:wrap;gap:6px;">'
    + '              <span style="font-size:10.5px;font-weight:600;padding:3px 10px;border-radius:20px;background:#f0f0f0;color:#555;">Retaining Wall</span>'
    + '              <span style="font-size:10.5px;font-weight:600;padding:3px 10px;border-radius:20px;background:#f0f0f0;color:#555;">Culvert</span>'
    + '              <span style="font-size:10.5px;font-weight:600;padding:3px 10px;border-radius:20px;background:#f0f0f0;color:#555;">DXF</span>'
    + '            </div>'
    + '          </a>'
    + '        </div>'
    + '      </div>'
    /* 푸터 마크업(클래스)은 스토어 store/index.html 과 같다 · 문구는 영어 · 약관은 스토어 페이지로 */
    + '      <footer class="site-foot"><div class="wrap">'
    + '        <nav class="foot-links" aria-label="Policies"><a href="/store/terms.html">Terms of Service</a><a href="/store/privacy.html"><b>Privacy Policy</b></a><a href="/store/refund.html">Refund Policy</a><a href="/store/support.html">Support</a><a href="/store/guide.html">Guide</a></nav>'
    + '        <div class="foot-in"><span>Copyright © 2026 Macro Engineering. All rights reserved.</span><span class="foot-loc">Republic of Korea</span></div>'
    + '        <div class="foot-biz">Macro Engineering · Representative: Park Youngjin · 201, 27 Pangyogongwon-ro 5-gil, Bundang-gu, Seongnam-si, Gyeonggi-do, Korea · Business Registration No. 688-15-02549 · Mail-order Sales Registration No. 2026-Seongnam Bundang-A-1005 · <a href="mailto:support@macrobim.com">support@macrobim.com</a> · Tel +82-10-4965-3195 · Hosted by Cafe24</div>'
    + '      </div></footer>'
    + '      </div>'
    + '    </div>'

    /* ── DASHBOARD ── */
    + '    <div class="page-view" id="page-dashboard">'
    + '      <h1 class="page-heading">Dashboard</h1>'
    + '      <div class="breadcrumb"><a href="#">Home</a> / <span>Dashboard</span></div>'
    + '      <div class="stat-grid">'
    + '        <div class="stat-card">'
    + '          <div>'
    + '            <div class="stat-value">' + visits + '</div>'
    + '            <div class="stat-label">Today Visits</div>'
    + '          </div>'
    + '          <div class="stat-icon blue"><i class="bi bi-person-check"></i></div>'
    + '        </div>'
    + '        <div class="stat-card">'
    + '          <div>'
    + '            <div class="stat-value">' + totalVisits + '</div>'
    + '            <div class="stat-label">Total Visits</div>'
    + '          </div>'
    + '          <div class="stat-icon green"><i class="bi bi-people"></i></div>'
    + '        </div>'
    + '      </div>'
    + '      <div class="table-card" style="margin-top:24px;">'
    + '        <div class="table-card-header"><div class="table-card-title">Daily Visits (Last 30 Days)</div></div>'
    + '        <div style="padding:20px;"><canvas id="visitChart" height="70"></canvas></div>'
    + '      </div>'
    + '    </div>'

    /* ── REBAR TABLES ── */
    + '    <div class="page-view" id="page-rebar">'
    + '      <h1 class="page-heading">Rebar Specification Tables</h1>'
    + '      <div class="breadcrumb"><a href="#">Home</a> / <a href="#">Tables</a> / <span>Rebar Tables</span></div>'
    + '      <div class="table-card"><div class="table-card-header"><div class="table-card-title">1. KS D 3504 (Korean Standard)</div><div class="table-card-desc">Deformed bars for concrete reinforcement</div></div><table class="ea-table striped rebar"><thead id="rebar-ks-head"></thead><tbody id="rebar-ks-body"><tr><td colspan="7" class="loading-row"><span class="spinner"></span> Loading...</td></tr></tbody></table></div>'
    + '      <div class="table-card"><div class="table-card-header"><div class="table-card-title">2. ASTM A615M (US Standard)</div><div class="table-card-desc">Standard specification for deformed bars</div></div><table class="ea-table striped rebar"><thead id="rebar-astm-head"></thead><tbody id="rebar-astm-body"><tr><td colspan="7" class="loading-row"><span class="spinner"></span> Loading...</td></tr></tbody></table></div>'
    + '      <div class="table-card"><div class="table-card-header"><div class="table-card-title">3. BS 4449 (British Standard)</div><div class="table-card-desc">Steel for the reinforcement of concrete</div></div><table class="ea-table striped rebar"><thead id="rebar-bs-head"></thead><tbody id="rebar-bs-body"><tr><td colspan="7" class="loading-row"><span class="spinner"></span> Loading...</td></tr></tbody></table></div>'
    + '    </div>'

    /* ── STEEL STRENGTH ── */
    + '    <div class="page-view" id="page-strength">'
    + '      <h1 class="page-heading">Steel Strength</h1>'
    + '      <div class="breadcrumb"><a href="#">Home</a> / <a href="#">Tables</a> / <span>Steel Strength</span></div>'
    + '      <div id="strength-mount"><div class="table-card"><div class="loading-row"><span class="spinner"></span> Loading strength data...</div></div></div>'
    + '    </div>'

    /* ── STEEL SECTION TABLES ── */
    + '    <div class="page-view" id="page-steel">'
    + '      <h1 class="page-heading">Section Properties</h1>'
    + '      <div class="breadcrumb"><a href="#">Home</a> / <a href="#">Tables</a> / <span>Steel Section</span></div>'
    + '      <div class="section-selector-row chips">'
    + '        <div class="section-card selected" data-section="hsection" onclick="selectSection(\'hsection\')">'
    + '          <div class="section-card-name">H-Section</div>'
    + '        </div>'
    + '        <div class="section-card" data-section="channel" onclick="selectSection(\'channel\')">'
    + '          <div class="section-card-name">Channel</div>'
    + '        </div>'
    + '        <div class="section-card" data-section="equalangle" onclick="selectSection(\'equalangle\')">'
    + '          <div class="section-card-name">Equal Angle</div>'
    + '        </div>'
    + '        <div class="section-card" data-section="unequalangle" onclick="selectSection(\'unequalangle\')">'
    + '          <div class="section-card-name">Unequal Angle</div>'
    + '        </div>'
    + '        <div class="section-card" data-section="squaretube" onclick="selectSection(\'squaretube\')">'
    + '          <div class="section-card-name">Square Tube</div>'
    + '        </div>'
    + '        <div class="section-card" data-section="pipe" onclick="selectSection(\'pipe\')">'
    + '          <div class="section-card-name">Pipe</div>'
    + '        </div>'
    + '        <div class="section-card" data-section="invertedangle" onclick="selectSection(\'invertedangle\')">'
    + '          <div class="section-card-name">Inverted Angle</div>'
    + '        </div>'
    + '      </div>'
    /* The dimension drawing, above the table it explains, and the only place
       a drawing appears. The cards used to carry a thumbnail each; at 100px
       the letters a heading is read by — D and t on a pipe, A/B/t/r on a tube
       — were unreadable mush, and the same picture then showed twice. The
       cards are names now. This follows the selection, so it is always the
       one being looked at. */
    + '      <div class="steel-fig" id="steel-fig"><img id="steel-fig-img" alt=""></div>'
    + '      <div class="steel-table-wrap">'
    + '        <table class="steel-table">'
    + '          <thead id="steel-thead"></thead>'
    + '          <tbody id="steel-tbody"><tr><td colspan="20" class="loading-row"><span class="spinner"></span> Loading section data...</td></tr></tbody>'
    + '        </table>'
    + '      </div>'
    + '    </div>'

    /* ── TABLES : REBAR BEND RADIUS ── */
    + '    <div class="page-view" id="page-bendradius">'
    + '      <h1 class="page-heading">Rebar Bend Radius</h1>'
    + '      <div class="breadcrumb"><a href="#">Home</a> / <a href="#">Tables</a> / <span>Bend Radius</span></div>'
    + '      <div class="table-card">'
    + '        <div class="table-card-header"><div class="table-card-title">Main Bars (Standard Hooks)</div><div class="table-card-desc">Min. inside bend <b>diameter</b> ( parenthesis = radius )</div></div>'
    + '        <div style="overflow-x:auto;"><table class="ea-table striped rebar">'
    + '          <thead>'
    + '            <tr><th rowspan="2">Bar Size</th><th colspan="2">ACI-based</th><th colspan="2">Eurocode-based (LSD)</th></tr>'
    + '            <tr><th>KDS 14 20 50<br><span style="color:#94a3b8;font-size:11px;font-weight:400;">Concrete Structures (KR)</span></th><th>AASHTO LRFD<br><span style="color:#94a3b8;font-size:11px;font-weight:400;">Highway Bridge (US)</span></th><th>KDS 24 14 21<br><span style="color:#94a3b8;font-size:11px;font-weight:400;">Highway Bridge (KR)</span></th><th>EN 1992-1-1<br><span style="color:#94a3b8;font-size:11px;font-weight:400;">Eurocode 2 (EU)</span></th></tr>'
    + '          </thead>'
    + '          <tbody>'
    + '            <tr><td>D16 &amp; smaller<br><span style="color:#94a3b8;font-size:11px;">#5 / &le;16mm</span></td><td>6d<sub>b</sub> (3d<sub>b</sub>)</td><td>6d<sub>b</sub> (3d<sub>b</sub>)</td><td>4d<sub>b</sub> (2d<sub>b</sub>)</td><td>4d<sub>b</sub> (2d<sub>b</sub>)</td></tr>'
    + '            <tr><td>D19 ~ D25<br><span style="color:#94a3b8;font-size:11px;">#6~8 / 20~25mm</span></td><td>6d<sub>b</sub> (3d<sub>b</sub>)</td><td>6d<sub>b</sub> (3d<sub>b</sub>)</td><td>7d<sub>b</sub> (3.5d<sub>b</sub>)</td><td>7d<sub>b</sub> (3.5d<sub>b</sub>)</td></tr>'
    + '            <tr><td>D29 ~ D35<br><span style="color:#94a3b8;font-size:11px;">#9~11 / 28~32mm</span></td><td>8d<sub>b</sub> (4d<sub>b</sub>)</td><td>8d<sub>b</sub> (4d<sub>b</sub>)</td><td>7d<sub>b</sub> (3.5d<sub>b</sub>)</td><td>7d<sub>b</sub> (3.5d<sub>b</sub>)</td></tr>'
    + '            <tr><td>D38 &amp; larger<br><span style="color:#94a3b8;font-size:11px;">#14~ / 40mm~</span></td><td>10d<sub>b</sub> (5d<sub>b</sub>)</td><td>10d<sub>b</sub> (5d<sub>b</sub>)</td><td>7d<sub>b</sub> (3.5d<sub>b</sub>)</td><td>7d<sub>b</sub> (3.5d<sub>b</sub>)</td></tr>'
    + '          </tbody>'
    + '        </table></div>'
    + '      </div>'
    + '      <div class="table-card">'
    + '        <div class="table-card-header"><div class="table-card-title">Shear Reinforcement (Stirrups / Ties)</div><div class="table-card-desc">Min. inside bend <b>diameter</b> ( parenthesis = radius )</div></div>'
    + '        <div style="overflow-x:auto;"><table class="ea-table striped rebar">'
    + '          <thead>'
    + '            <tr><th rowspan="2">Bar Size</th><th colspan="2">ACI-based</th><th colspan="2">Eurocode-based (LSD)</th></tr>'
    + '            <tr><th>KDS 14 20 50<br><span style="color:#94a3b8;font-size:11px;font-weight:400;">Concrete Structures (KR)</span></th><th>AASHTO LRFD<br><span style="color:#94a3b8;font-size:11px;font-weight:400;">Highway Bridge (US)</span></th><th>KDS 24 14 21<br><span style="color:#94a3b8;font-size:11px;font-weight:400;">Highway Bridge (KR)</span></th><th>EN 1992-1-1<br><span style="color:#94a3b8;font-size:11px;font-weight:400;">Eurocode 2 (EU)</span></th></tr>'
    + '          </thead>'
    + '          <tbody>'
    + '            <tr><td>D16 &amp; smaller<br><span style="color:#94a3b8;font-size:11px;">#5 / &le;16mm</span></td><td>4d<sub>b</sub> (2d<sub>b</sub>)</td><td>4d<sub>b</sub> (2d<sub>b</sub>)</td><td>4d<sub>b</sub> (2d<sub>b</sub>)</td><td>4d<sub>b</sub> (2d<sub>b</sub>)</td></tr>'
    + '            <tr><td>D19 ~ D25<br><span style="color:#94a3b8;font-size:11px;">#6~8 / 20~25mm</span></td><td>6d<sub>b</sub> (3d<sub>b</sub>)</td><td>6d<sub>b</sub> (3d<sub>b</sub>)</td><td>7d<sub>b</sub> (3.5d<sub>b</sub>)</td><td>7d<sub>b</sub> (3.5d<sub>b</sub>)</td></tr>'
    + '          </tbody>'
    + '        </table></div>'
    + '      </div>'
    + '      <div style="font-size:12px;color:#64748b;line-height:1.7;padding:2px 4px;">'
    + '        &bull; Values are the minimum inside bend <b>diameter</b>; the value in parenthesis is the <b>radius</b> (diameter / 2).<br>'
    + '        &bull; ACI-based codes (KDS 14 20 50 &middot; AASHTO) vary by bar size; Eurocode-based codes (KDS 24 14 21 &middot; EN 1992-1-1) use &le;16 / &gt;16 mm diameter.<br>'
    + '        &bull; US (#) and EU (mm) designations are approximate references only.<br>'
    + '        &bull; Eurocode / bridge values are mandrel diameters to avoid bar damage (EN 1992 Table 8.1N); larger mandrels may be required when checking concrete bearing inside the bend.'
    + '      </div>'
    + '    </div>'

    /* ── CODE : REBAR ANCHORAGE / SPLICE ── */
    + '    <div class="page-view" id="page-rebarleng">'
    + '      <style>'
    + '        #mount-rebarleng .rl-row{display:flex;align-items:center;flex-wrap:wrap;gap:6px 16px;padding:9px 0;border-bottom:1px solid #f1f5f9;}'
    + '        #mount-rebarleng .rl-row:last-child{border-bottom:none;}'
    + '        #mount-rebarleng .rl-lbl{font-size:12px;font-weight:600;color:#0f172a;min-width:190px;}'
    + '        #mount-rebarleng .rl-opts{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;}'
    + '        #mount-rebarleng .rl-opts label{display:inline-flex;align-items:center;gap:5px;font-size:13px;font-weight:500;color:#334155;cursor:pointer;margin:0;}'
    + '        #mount-rebarleng .rl-opts input[type=radio]{accent-color:#2563eb;width:15px;height:15px;cursor:pointer;margin:0;}'
    + '        #mount-rebarleng .rl-opts input[type=number],#mount-rebarleng .rl-opts input:not([type]){width:80px;padding:5px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:12.5px;}'
    + '        #mount-rebarleng .rl-sec-title{font-size:12px;font-weight:700;color:#2563eb;margin:16px 0 6px;}'
    + '        #mount-rebarleng .rl-hint{color:#94a3b8;font-size:12px;}'
    + '        #mount-rebarleng .rl-readonly{display:flex;align-items:center;gap:8px;}'
    + '        #mount-rebarleng .fctk-val{font-weight:700;color:#2563eb;font-size:13.5px;}'
    + '      </style>'
    + '      <h1 class="page-heading">Rebar Anchorage / Splice Length</h1>'
    + '      <div class="breadcrumb"><a href="#">Home</a> / <a href="#">Code</a> / <span>Anchorage / Splice</span></div>'
    + '      <div id="mount-rebarleng"></div>'
    + '    </div>'

    /* ── DRAWING PAGES ── */
    + '    <div class="page-view" id="page-draw-hsection"><h1 class="page-heading">H Section Drawing</h1><div class="breadcrumb"><a href="#">Home</a> / <a href="#">Drawings</a> / <span>H Section</span></div><div id="mount-draw-hsection"></div></div>'
    + '    <div class="page-view" id="page-draw-channel"><h1 class="page-heading">Channel Drawing</h1><div class="breadcrumb"><a href="#">Home</a> / <a href="#">Drawings</a> / <span>Channel</span></div><div id="mount-draw-channel"></div></div>'
    + '    <div class="page-view" id="page-draw-ibeam"><h1 class="page-heading">I Beam Drawing</h1><div class="breadcrumb"><a href="#">Home</a> / <a href="#">Drawings</a> / <span>I Beam</span></div><div id="mount-draw-ibeam"></div></div>'
    + '    <div class="page-view" id="page-draw-liftinglug"><h1 class="page-heading">Lifting Lug Drawing</h1><div class="breadcrumb"><a href="#">Home</a> / <a href="#">Drawings</a> / <span>Lifting Lug</span></div><div id="mount-draw-liftinglug"></div></div>'
    + '    <div class="page-view" id="page-draw-rect"><h1 class="page-heading">Rect Section Drawing</h1><div class="breadcrumb"><a href="#">Home</a> / <a href="#">Drawings</a> / <span>Rect</span></div><div id="mount-draw-rect"></div></div>'
    + '    <div class="page-view" id="page-draw-circle"><h1 class="page-heading">Circle Section Drawing</h1><div class="breadcrumb"><a href="#">Home</a> / <a href="#">Drawings</a> / <span>Circle</span></div><div id="mount-draw-circle"></div></div>'
    + '    <div class="page-view" id="page-draw-octagon"><h1 class="page-heading">Octagon Section Drawing</h1><div class="breadcrumb"><a href="#">Home</a> / <a href="#">Drawings</a> / <span>Octagon</span></div><div id="mount-draw-octagon"></div></div>'
    + '    <div class="page-view" id="page-draw-track"><h1 class="page-heading">Track Section Drawing</h1><div class="breadcrumb"><a href="#">Home</a> / <a href="#">Drawings</a> / <span>Track</span></div><div id="mount-draw-track"></div></div>'
    + '    <div class="page-view" id="page-draw-gravitywall"><h1 class="page-heading">Gravity Wall Layout</h1><div class="breadcrumb"><a href="#">Home</a> / <a href="#">Retaining Wall</a> / <span>Gravity Wall</span></div><div id="mount-draw-gravitywall"></div></div>'
    + '    <div class="page-view" id="page-draw-invtwall"><h1 class="page-heading">Inverted-T Wall Layout</h1><div class="breadcrumb"><a href="#">Home</a> / <a href="#">Retaining Wall</a> / <span>Inverted-T Wall</span></div><div id="mount-draw-invtwall"></div></div>'
    + '    <div class="page-view" id="page-draw-lwall"><h1 class="page-heading">L-shaped Wall Layout</h1><div class="breadcrumb"><a href="#">Home</a> / <a href="#">Retaining Wall</a> / <span>L-shaped Wall</span></div><div id="mount-draw-lwall"></div></div>'
    + '    <div class="page-view" id="page-dari3d"><h1 class="page-heading">DARI3D</h1><div class="breadcrumb"><a href="#">Home</a> / <span>DARI3D</span></div><div id="mount-dari3d"></div></div>'
    + '    <div class="page-view" id="page-draw-pier"><h1 class="page-heading">PIER</h1><div class="breadcrumb"><a href="#">Home</a> / <span>PIER</span></div><div id="mount-draw-pier"></div></div>'
    + '    <div class="page-view" id="page-draw-plate3d"><h1 class="page-heading">PLATE3D</h1><div class="breadcrumb"><a href="#">Home</a> / <span>PLATE3D</span></div><div id="mount-draw-plate3d"></div></div>'
    + '    <div class="page-view" id="page-draw-pscbox"><h1 class="page-heading">PSC Box Girder</h1><div class="breadcrumb"><a href="#">Home</a> / <span>PSCBOX</span></div><div id="mount-draw-pscbox"></div></div>'
    + '    <div class="page-view" id="page-draw-pscboxdia"><h1 class="page-heading">PSC Box Girder Diaphragm</h1><div class="breadcrumb"><a href="#">Home</a> / <span>PSCBOX DIAPHRAGM</span></div><div id="mount-draw-pscboxdia"></div></div>'
    + '    <div class="page-view" id="page-draw-pscboxu"><h1 class="page-heading">REBAR</h1><div class="breadcrumb"><a href="#">Home</a> / <span>REBAR</span></div><div id="mount-draw-rebar"></div></div>'
    + '    <div class="page-view" id="page-rebar-para"><h1 class="page-heading">REBAR PARA</h1><div class="breadcrumb"><a href="#">Home</a> / <span>REBAR PARA</span></div><div id="mount-draw-rebarpara"></div></div>'
    + '    <div class="page-view" id="page-draw-psc"><h1 class="page-heading">PSC Box Girder</h1><div class="breadcrumb"><a href="#">Home</a> / <a href="#">Drawings</a> / <span>PSC</span></div><div id="mount-draw-psc"></div></div>'
    + '    <div class="page-view" id="page-quick-simpleconn"><h1 class="page-heading">Simple connector</h1><div class="breadcrumb"><a href="#">Home</a> / <a href="#">MacroPLATE3D</a> / <span>Simple connector</span></div><div id="mount-quick-simpleconn"></div></div>'
    + '    <div class="page-view" id="page-quick-crossbeam"><h1 class="page-heading">Crossbeam</h1><div class="breadcrumb"><a href="#">Home</a> / <a href="#">MacroPLATE3D</a> / <span>Crossbeam</span></div><div id="mount-quick-crossbeam"></div></div>'
    + '    <div class="page-view" id="page-beam-formula"><h1 class="page-heading">SimpleBEAM</h1><div class="breadcrumb"><a href="#">Home</a> / <a href="#">MacroBEAM</a> / <span>SimpleBEAM</span></div><div id="mount-beam-formula"></div></div>'
    + '    <div class="page-view" id="page-beam-multi"><h1 class="page-heading">MultiBEAM</h1><div class="breadcrumb"><a href="#">Home</a> / <a href="#">MacroBEAM</a> / <span>MultiBEAM</span></div><div id="mount-beam-multi"></div></div>'
    + '    <div class="page-view" id="page-qna"><h1 class="page-heading">QnA Board</h1><div class="breadcrumb"><a href="#">Home</a> / <span>QnA</span></div><div id="mount-qna"></div></div>'

    + '  </div>'
    + '</div>';

    var root = document.getElementById('app-root');
    root.style.cssText = 'display:flex;flex-direction:column;flex:1;height:100%;min-height:0;overflow:hidden;';
    root.innerHTML = html;

    _createTemplates();
    _bindNavigation();
    // 방문 그래프는 대시보드를 열 때 그린다(showPage) — 첫 화면에서 페이지를 한 번 더 부르지 않게
    loadRecentUpdates();
}

/* ══ TEMPLATES ══ */
function _createTemplates() {
    var root = document.getElementById('app-root');

    /* ── HSECTION ── */
    _addTemplate(root, 'tpl-draw-hsection',
        '<style>'
      + '.hs-root{--dim:#2563eb;--muted:#64748b;--line:#cbd5e1;--hair:#e2e8f0;--panel:#fff;--chip:#f1f5f9;--ink:#182430;color:var(--ink);font-family:ui-sans-serif,system-ui,-apple-system,\'Segoe UI\',Roboto,sans-serif;}'
      + '.hs-root *{box-sizing:border-box}'
      + '.hs-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:start}'
      + '@media(max-width:900px){.hs-grid{grid-template-columns:1fr}}'
      + '.hs-card{background:var(--panel);border:1px solid var(--line);border-radius:10px;overflow:hidden}'
      + '.hs-hd{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:11px 16px;border-bottom:1px solid var(--hair);background:var(--chip)}'
      + '.hs-ttl{font-size:15px;font-weight:600;color:#0f172a;display:inline-flex;align-items:center}'
      + '.hs-ttl::before{content:"";display:inline-block;width:4px;height:15px;border-radius:2px;background:#2563eb;margin-right:9px;flex-shrink:0}'
      + '.hs-inputs{padding:14px}'
      + '.hs-inrow{display:grid;grid-template-columns:1fr auto;align-items:center;gap:8px;padding:5px 0;border-bottom:1px dashed var(--hair)}'
      + '.hs-inrow:last-child{border-bottom:0}'
      + '.hs-inrow label{font-size:13px;display:flex;align-items:baseline;gap:8px;margin:0}'
      + '.hs-inrow .var{font-weight:600;color:var(--dim);min-width:40px;display:inline-block;font-family:ui-monospace,Menlo,Consolas,monospace}'
      + '.hs-inrow .desc{color:var(--muted);font-size:12px}'
      + '.hs-inrow input{width:120px;text-align:right;padding:5px 8px;border:1px solid var(--line);border-radius:6px;background:var(--panel);color:var(--ink);font-size:13px}'
      + '.hs-inrow input:focus{outline:2px solid var(--dim);outline-offset:1px;border-color:var(--dim)}'
      + '.hs-unit{color:var(--muted);font-size:11px;margin-left:6px}'
      + '.hs-btn{font:inherit;font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#fff;background:var(--dim);border:1px solid var(--dim);border-radius:6px;padding:5px 12px;cursor:pointer}'
      + '.hs-btn:hover{filter:brightness(1.1)}'
      + '.hs-btn,.hs-vbtn{transition:transform .07s ease,filter .07s ease}'
      + '.hs-btn:active,.hs-vbtn:active{transform:scale(.93);filter:brightness(.9)}'
      + '.hs-vbtn{padding:5px 10px;border:1px solid #cbd5e1;background:#eef2f6;color:#475569;cursor:pointer;border-radius:6px;font-size:11px;font-weight:700}'
      + '.hs-batch-wrap{padding:0 0 10px;margin-bottom:8px;border-bottom:1px dashed var(--hair)}'
      + '.hs-batch-lbl{font-size:10px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);margin-bottom:5px}'
      + '.hs-batch-hint{font-weight:400;text-transform:none;letter-spacing:0;color:var(--dim);font-family:ui-monospace,Menlo,Consolas,monospace;font-size:10px}'
      + '.hs-batch{width:100%;resize:none;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;line-height:1.5;padding:6px 8px;border:1px solid var(--line);border-radius:6px;background:var(--panel);color:var(--ink)}'
      + '.hs-plot #hsecplot{width:100%}'
      + '</style>'
      + '<div class="hs-root"><div class="hs-grid">'
      + '  <div class="hs-card">'
      + '    <div class="hs-hd"><span class="hs-ttl">Layout</span>'
      + '      <span id="hsec-viewbar" style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">'
      + '        <button type="button" class="hs-vbtn" data-hview="front" onclick="hsec_setview(\'front\')" style="background:#2563eb;color:#fff;border-color:#2563eb;">Front</button>'
      + '        <button type="button" class="hs-vbtn" data-hview="back" onclick="hsec_setview(\'back\')">Back</button>'
      + '        <button type="button" class="hs-vbtn" data-hview="left" onclick="hsec_setview(\'left\')">Left</button>'
      + '        <button type="button" class="hs-vbtn" data-hview="center" onclick="hsec_setview(\'center\')">Center</button>'
      + '        <button type="button" class="hs-vbtn" data-hview="right" onclick="hsec_setview(\'right\')">Right</button>'
      + '        <button type="button" class="hs-vbtn" data-hview="top" onclick="hsec_setview(\'top\')">Top</button>'
      + '        <button type="button" class="hs-vbtn" data-hview="bottom" onclick="hsec_setview(\'bottom\')">Bottom</button>'
      + '        <button type="button" class="hs-vbtn" data-hview="3d" onclick="hsec_setview(\'3d\')">3D</button>'
      + '        <button type="button" class="hs-btn" onclick="fdraw_hsection()"><i class="bi bi-arrow-repeat"></i> Regen</button>'
      + '      </span></div>'
      + '    <div class="hs-plot"><div id="hsecplot"></div></div>'
      + '  </div>'
      + '  <div class="hs-card">'
      + '    <div class="hs-hd"><span class="hs-ttl">Dimension Input &mdash; live redraw on edit</span>'
      + '      <button type="button" class="hs-btn" onclick="odxf_hsec.download(\'Hsection.dxf\')">DXF out</button></div>'
      + '    <div class="hs-inputs">'
      + '      <div class="hs-batch-wrap"><div class="hs-batch-lbl">Batch Input (CSV) <span class="hs-batch-hint">line1: H,Bt,Bb,tw,tft,tfb,R &nbsp;/&nbsp; line2: L</span></div>'
      + '        <textarea class="hs-batch" id="sUserText" rows="2" spellcheck="false" onchange="putParams_hsection(\'sUserText\'); fdraw_hsection();">300,300,300,10,15,15,19\n500</textarea></div>'
      + '      <div class="hs-inrow"><label><span class="var">H</span><span class="desc">Section height</span></label><span><input type="number" id="dsech" value="300" onchange="fdraw_hsection()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">Bt</span><span class="desc">Top flange width</span></label><span><input type="number" id="dbt" value="300" onchange="fdraw_hsection()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">Bb</span><span class="desc">Bottom flange width</span></label><span><input type="number" id="dbb" value="300" onchange="fdraw_hsection()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">tw</span><span class="desc">Web thickness</span></label><span><input type="number" id="dtw" value="10" onchange="fdraw_hsection()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">tft</span><span class="desc">Top flange thickness</span></label><span><input type="number" id="dttf" value="15" onchange="fdraw_hsection()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">tbf</span><span class="desc">Bottom flange thickness</span></label><span><input type="number" id="dtbf" value="15" onchange="fdraw_hsection()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">R</span><span class="desc">Fillet radius (0 = none)</span></label><span><input type="number" id="dradius" value="19" onchange="fdraw_hsection()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">L</span><span class="desc">Beam length</span></label><span><input type="number" id="dseg_leng" value="500" onchange="fdraw_hsection()"><span class="hs-unit">mm</span></span></div>'
      + '    </div>'
      + '  </div>'
      + '</div></div>'
    );

    /* ── CHANNEL ── */
    _addTemplate(root, 'tpl-draw-channel',
        '<style>'
      + '.hs-root{--dim:#2563eb;--muted:#64748b;--line:#cbd5e1;--hair:#e2e8f0;--panel:#fff;--chip:#f1f5f9;--ink:#182430;color:var(--ink);font-family:ui-sans-serif,system-ui,-apple-system,\'Segoe UI\',Roboto,sans-serif;}'
      + '.hs-root *{box-sizing:border-box}'
      + '.hs-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:start}'
      + '@media(max-width:900px){.hs-grid{grid-template-columns:1fr}}'
      + '.hs-card{background:var(--panel);border:1px solid var(--line);border-radius:10px;overflow:hidden}'
      + '.hs-hd{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:11px 16px;border-bottom:1px solid var(--hair);background:var(--chip)}'
      + '.hs-ttl{font-size:15px;font-weight:600;color:#0f172a;display:inline-flex;align-items:center}'
      + '.hs-ttl::before{content:"";display:inline-block;width:4px;height:15px;border-radius:2px;background:#2563eb;margin-right:9px;flex-shrink:0}'
      + '.hs-inputs{padding:14px}'
      + '.hs-inrow{display:grid;grid-template-columns:1fr auto;align-items:center;gap:8px;padding:5px 0;border-bottom:1px dashed var(--hair)}'
      + '.hs-inrow:last-child{border-bottom:0}'
      + '.hs-inrow label{font-size:13px;display:flex;align-items:baseline;gap:8px;margin:0}'
      + '.hs-inrow .var{font-weight:600;color:var(--dim);min-width:40px;display:inline-block;font-family:ui-monospace,Menlo,Consolas,monospace}'
      + '.hs-inrow .desc{color:var(--muted);font-size:12px}'
      + '.hs-inrow input{width:120px;text-align:right;padding:5px 8px;border:1px solid var(--line);border-radius:6px;background:var(--panel);color:var(--ink);font-size:13px}'
      + '.hs-inrow input:focus{outline:2px solid var(--dim);outline-offset:1px;border-color:var(--dim)}'
      + '.hs-unit{color:var(--muted);font-size:11px;margin-left:6px}'
      + '.hs-btn{font:inherit;font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#fff;background:var(--dim);border:1px solid var(--dim);border-radius:6px;padding:5px 12px;cursor:pointer}'
      + '.hs-btn:hover{filter:brightness(1.1)}'
      + '.hs-btn,.hs-vbtn{transition:transform .07s ease,filter .07s ease}'
      + '.hs-btn:active,.hs-vbtn:active{transform:scale(.93);filter:brightness(.9)}'
      + '.hs-vbtn{padding:5px 10px;border:1px solid #cbd5e1;background:#eef2f6;color:#475569;cursor:pointer;border-radius:6px;font-size:11px;font-weight:700}'
      + '.hs-batch-wrap{padding:0 0 10px;margin-bottom:8px;border-bottom:1px dashed var(--hair)}'
      + '.hs-batch-lbl{font-size:10px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);margin-bottom:5px}'
      + '.hs-batch-hint{font-weight:400;text-transform:none;letter-spacing:0;color:var(--dim);font-family:ui-monospace,Menlo,Consolas,monospace;font-size:10px}'
      + '.hs-batch{width:100%;resize:none;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;line-height:1.5;padding:6px 8px;border:1px solid var(--line);border-radius:6px;background:var(--panel);color:var(--ink)}'
      + '.hs-plot #channelplot{width:100%}'
      + '</style>'
      + '<div class="hs-root"><div class="hs-grid">'
      + '  <div class="hs-card">'
      + '    <div class="hs-hd"><span class="hs-ttl">Layout</span>'
      + '      <span id="chan-viewbar" style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">'
      + '        <button type="button" class="hs-vbtn" data-cview="front" onclick="chan_setview(\'front\')" style="background:#2563eb;color:#fff;border-color:#2563eb;">Front</button>'
      + '        <button type="button" class="hs-vbtn" data-cview="back" onclick="chan_setview(\'back\')">Back</button>'
      + '        <button type="button" class="hs-vbtn" data-cview="left" onclick="chan_setview(\'left\')">Left</button>'
      + '        <button type="button" class="hs-vbtn" data-cview="center" onclick="chan_setview(\'center\')">Center</button>'
      + '        <button type="button" class="hs-vbtn" data-cview="right" onclick="chan_setview(\'right\')">Right</button>'
      + '        <button type="button" class="hs-vbtn" data-cview="top" onclick="chan_setview(\'top\')">Top</button>'
      + '        <button type="button" class="hs-vbtn" data-cview="bottom" onclick="chan_setview(\'bottom\')">Bottom</button>'
      + '        <button type="button" class="hs-vbtn" data-cview="3d" onclick="chan_setview(\'3d\')">3D</button>'
      + '        <button type="button" class="hs-btn" onclick="fdraw_channel()"><i class="bi bi-arrow-repeat"></i> Regen</button>'
      + '      </span></div>'
      + '    <div class="hs-plot"><div id="channelplot"></div></div>'
      + '  </div>'
      + '  <div class="hs-card">'
      + '    <div class="hs-hd"><span class="hs-ttl">Dimension Input &mdash; live redraw on edit</span>'
      + '      <button type="button" class="hs-btn" onclick="odxf_channel.download(\'Channel.dxf\')">DXF out</button></div>'
      + '    <div class="hs-inputs">'
      + '      <div class="hs-batch-wrap"><div class="hs-batch-lbl">Batch Input (CSV) <span class="hs-batch-hint">line1: H,B,tw,tf,Rw,Rf &nbsp;/&nbsp; line2: L</span></div>'
      + '        <textarea class="hs-batch" id="sUserText" rows="2" spellcheck="false" onchange="putParams_channel(\'sUserText\'); fdraw_channel();">300,90,12,16,19,9.5\n500</textarea></div>'
      + '      <div class="hs-inrow"><label><span class="var">H</span><span class="desc">Section height</span></label><span><input type="number" id="dsech" value="300" onchange="fdraw_channel()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">B</span><span class="desc">Flange width</span></label><span><input type="number" id="db" value="90" onchange="fdraw_channel()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">tw</span><span class="desc">Web thickness</span></label><span><input type="number" id="dtw" value="12" onchange="fdraw_channel()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">tf</span><span class="desc">Flange thickness</span></label><span><input type="number" id="dtf" value="16" onchange="fdraw_channel()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">Rw</span><span class="desc">Inner fillet radius (0 = none)</span></label><span><input type="number" id="drw" value="19" onchange="fdraw_channel()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">Rf</span><span class="desc">Flange-tip fillet radius (0 = none)</span></label><span><input type="number" id="drf" value="9.5" onchange="fdraw_channel()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">L</span><span class="desc">Channel length</span></label><span><input type="number" id="dseg_leng" value="500" onchange="fdraw_channel()"><span class="hs-unit">mm</span></span></div>'
      + '    </div>'
      + '  </div>'
      + '</div></div>'
    );

    /* ── IBEAM ── */
    _addTemplate(root, 'tpl-draw-ibeam', _beTpl({
      name: 'ibeam', plot: 'ibeamplot', bar: 'ibeam-viewbar', dxf: 'IBeam.dxf', guide: 'https://macrobim.github.io/macroBIM/ibeam_vars.png',
      hint: 'line1: Begin (13) / line2: End (13) / line3: L', brows: 4,
      bdef: '1500,1235,985,85,45,135,140,160,50,200,100,50,20\n1500,1235,985,85,45,135,140,160,50,200,100,50,20\n500', len: 500,
      rows: [['h', 'Section height', 'dh', 1500, 1500], ['bt', 'Top flange width', 'dbt', 1235, 1235], ['bb', 'Bottom flange width', 'dbb', 985, 985],
        ['ttf', 'Top flange thick', 'dttf', 85, 85], ['ttf1', 'Top flange taper', 'dttf1', 45, 45], ['tbf', 'Bottom flange thick', 'dtbf', 135, 135], ['tbf1', 'Bottom flange taper', 'dtbf1', 140, 140],
        ['tw', 'Web thickness', 'dtw', 160, 160], ['rtf', 'Top fillet R', 'drtf', 50, 50], ['rwt', 'Upper web fillet R', 'drwt', 200, 200], ['rwb', 'Lower web fillet R', 'drwb', 100, 100],
        ['rbf', 'Bottom fillet R', 'drbf', 50, 50], ['chb', 'Chamfer', 'dchb', 20, 20]]
    }));

    /* ── LIFTING LUG ── */
    _addTemplate(root, 'tpl-draw-liftinglug', _HSCSS()
      + '<div class="hs-root"><div class="hs-grid" style="align-items:stretch">'
      + '  <div class="hs-card">'
      + '    <div class="hs-hd"><span class="hs-ttl">Layout</span>'
      + '      <span id="lug-viewbar" style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">'
      + '        <button type="button" class="hs-vbtn" data-sview="front" onclick="lug_setview(\'front\')" style="background:#2563eb;color:#fff;border-color:#2563eb;">Front</button>'
      + '        <button type="button" class="hs-vbtn" data-sview="left" onclick="lug_setview(\'left\')">Side</button>'
      + '        <button type="button" class="hs-vbtn" data-sview="top" onclick="lug_setview(\'top\')">Top</button>'
      + '        <button type="button" class="hs-vbtn" data-sview="3d" onclick="lug_setview(\'3d\')">3D</button>'
      + '        <button type="button" class="hs-btn" onclick="fdraw_liftinglug()"><i class="bi bi-arrow-repeat"></i> Regen</button>'
      + '      </span></div>'
      + '    <div class="hs-plot"><div id="liftinglugplot"></div></div>'
      + '  </div>'
      + '  <div class="hs-card" style="display:flex;flex-direction:column;min-height:0">'
      + '    <div class="hs-hd"><span class="hs-ttl">Dimension Input &mdash; live redraw on edit</span>'
      + '      <button type="button" class="hs-btn" onclick="odxf_lug.download(\'LiftingLug.dxf\')">DXF out</button></div>'
      + '    <div class="hs-inputs" style="flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column">'
      + '      <div class="hs-batch-wrap"><div class="hs-batch-lbl">Batch Input (CSV) <span class="hs-batch-hint">lugW,lugH,baseH,outerR,innerR,padeyeR,lugT,padeyeT,ecc,bpW,bpT,bpL,spBotL,spTopL,spHL,spWL,spInsetL,spBotR,spTopR,spHR,spWR,spInsetR</span></div>'
      + '        <textarea class="hs-batch" id="sUserText" rows="2" spellcheck="false" onchange="putParams_lug_test(\'sUserText\'); fdraw_liftinglug();">120,120,30,40,10,30,20,40,0,0,220,24,90,10,6,8,50,24,80,25,0,50,24,80,25,0</textarea></div>'
      + '      <div style="display:flex;gap:20px;align-items:flex-start;flex:1;min-height:0">'
      + '        <div style="flex:1;min-width:0">'
      + '      <div class="hs-batch-lbl" style="margin-top:2px">Geometry</div>'
      + '      <div class="hs-inrow"><label><span class="var">W</span><span class="desc">Lug width</span></label><span><input type="number" id="lugW" value="120" onchange="fdraw_liftinglug()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">H</span><span class="desc">Lug height</span></label><span><input type="number" id="lugH" value="120" onchange="fdraw_liftinglug()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">baseH</span><span class="desc">Straight body height (sH)</span></label><span><input type="number" id="baseH" value="30" onchange="fdraw_liftinglug()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">R</span><span class="desc">Outer arc radius</span></label><span><input type="number" id="outerR" value="40" onchange="fdraw_liftinglug()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">d</span><span class="desc">Hole radius</span></label><span><input type="number" id="innerR" value="10" onchange="fdraw_liftinglug()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">t</span><span class="desc">Lug plate thickness</span></label><span><input type="number" id="lugT" value="20" onchange="fdraw_liftinglug()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-batch-lbl" style="margin-top:12px;display:flex;align-items:center;gap:8px"><input type="checkbox" id="padOn" checked onchange="fdraw_liftinglug()" style="width:16px;height:16px;margin:0;accent-color:var(--dim)">Padeye</div>'
      + '      <div class="hs-inrow" id="row_padeyeR"><label><span class="var">Rp</span><span class="desc">Padeye radius</span></label><span><input type="number" id="padeyeR" value="30" onchange="fdraw_liftinglug()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow" id="row_padeyeT"><label><span class="var">tp</span><span class="desc">Total thickness over side plates (lug + 2 pads)</span></label><span><input type="number" id="padeyeT" value="40" onchange="fdraw_liftinglug()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-batch-lbl" style="margin-top:12px;display:flex;align-items:center;gap:8px"><input type="checkbox" id="eccOn" checked onchange="fdraw_liftinglug()" style="width:16px;height:16px;margin:0;accent-color:var(--dim)">Eccentricity</div>'
      + '      <div class="hs-inrow" id="row_ecc"><label><span class="var">ecc</span><span class="desc">Hole/padeye eccentricity</span></label><span><input type="number" id="ecc" value="0" onchange="fdraw_liftinglug()"><span class="hs-unit">mm</span></span></div>'
      + '        </div>'
      + '        <div style="flex:1;min-width:0">'
      + '      <div class="hs-batch-lbl" style="margin-top:2px;display:flex;align-items:center;gap:8px"><input type="checkbox" id="bpOn" checked onchange="fdraw_liftinglug()" style="width:16px;height:16px;margin:0;accent-color:var(--dim)">Base plate</div>'
      + '      <div class="hs-inrow" id="row_bpW"><label><span class="var">B</span><span class="desc">Base plate width B (front)</span></label><span><input type="number" id="bpW" value="220" onchange="fdraw_liftinglug()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow" id="row_bpT"><label><span class="var">bpT</span><span class="desc">Base plate thickness</span></label><span><input type="number" id="bpT" value="24" onchange="fdraw_liftinglug()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow" id="row_bpL"><label><span class="var">C</span><span class="desc">Base plate length C (side)</span></label><span><input type="number" id="bpL" value="90" onchange="fdraw_liftinglug()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-batch-lbl" style="margin-top:12px;display:flex;align-items:center;gap:8px"><input type="checkbox" id="spOn" onchange="fdraw_liftinglug()" style="width:16px;height:16px;margin:0;accent-color:#a855f7">Side plates</div>'
      + '      <div id="sp_table" style="padding:8px 0 4px;overflow-x:auto">'
      + '        <table style="border-collapse:collapse;width:100%;font-size:11px;border:1px solid var(--line)">'
      + '          <thead><tr>'
      + '            <th style="border:1px solid var(--line);padding:5px 6px;background:var(--chip);text-align:left;color:var(--muted);font-size:10px;letter-spacing:.05em;text-transform:uppercase">plate</th>'
      + '            <th style="border:1px solid var(--line);padding:5px 4px;background:var(--chip);text-align:center;color:var(--dim);font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:700">spBot</th>'
      + '            <th style="border:1px solid var(--line);padding:5px 4px;background:var(--chip);text-align:center;color:var(--dim);font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:700">spTop</th>'
      + '            <th style="border:1px solid var(--line);padding:5px 4px;background:var(--chip);text-align:center;color:var(--dim);font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:700">spH</th>'
      + '            <th style="border:1px solid var(--line);padding:5px 4px;background:var(--chip);text-align:center;color:var(--dim);font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:700">spW</th>'
      + '            <th style="border:1px solid var(--line);padding:5px 4px;background:var(--chip);text-align:center;color:var(--dim);font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:700">spInset</th></tr></thead>'
      + '          <tbody>'
      + '            <tr><td style="border:1px solid var(--line);padding:4px 6px;white-space:nowrap;color:var(--ink);font-weight:600"><input type="checkbox" id="spOnL" checked onchange="fdraw_liftinglug()" style="margin-right:6px;vertical-align:middle;accent-color:#a855f7">Left</td>'
      + '              <td style="border:1px solid var(--line);padding:0"><input type="number" id="spBotL" value="50" onchange="fdraw_liftinglug()" style="width:100%;box-sizing:border-box;border:none;background:transparent;text-align:center;padding:5px 4px;font-size:12px;color:var(--ink);outline:none"></td>'
      + '              <td style="border:1px solid var(--line);padding:0"><input type="number" id="spTopL" value="24" onchange="fdraw_liftinglug()" style="width:100%;box-sizing:border-box;border:none;background:transparent;text-align:center;padding:5px 4px;font-size:12px;color:var(--ink);outline:none"></td>'
      + '              <td style="border:1px solid var(--line);padding:0"><input type="number" id="spHL" value="80" onchange="fdraw_liftinglug()" style="width:100%;box-sizing:border-box;border:none;background:transparent;text-align:center;padding:5px 4px;font-size:12px;color:var(--ink);outline:none"></td>'
      + '              <td style="border:1px solid var(--line);padding:0"><input type="number" id="spWL" value="25" onchange="fdraw_liftinglug()" style="width:100%;box-sizing:border-box;border:none;background:transparent;text-align:center;padding:5px 4px;font-size:12px;color:var(--ink);outline:none"></td>'
      + '              <td style="border:1px solid var(--line);padding:0"><input type="number" id="spInsetL" value="0" onchange="fdraw_liftinglug()" style="width:100%;box-sizing:border-box;border:none;background:transparent;text-align:center;padding:5px 4px;font-size:12px;color:var(--ink);outline:none"></td></tr>'
      + '            <tr><td style="border:1px solid var(--line);padding:4px 6px;white-space:nowrap;color:var(--ink);font-weight:600"><input type="checkbox" id="spOnR" checked onchange="fdraw_liftinglug()" style="margin-right:6px;vertical-align:middle;accent-color:#a855f7">Right</td>'
      + '              <td style="border:1px solid var(--line);padding:0"><input type="number" id="spBotR" value="50" onchange="fdraw_liftinglug()" style="width:100%;box-sizing:border-box;border:none;background:transparent;text-align:center;padding:5px 4px;font-size:12px;color:var(--ink);outline:none"></td>'
      + '              <td style="border:1px solid var(--line);padding:0"><input type="number" id="spTopR" value="24" onchange="fdraw_liftinglug()" style="width:100%;box-sizing:border-box;border:none;background:transparent;text-align:center;padding:5px 4px;font-size:12px;color:var(--ink);outline:none"></td>'
      + '              <td style="border:1px solid var(--line);padding:0"><input type="number" id="spHR" value="80" onchange="fdraw_liftinglug()" style="width:100%;box-sizing:border-box;border:none;background:transparent;text-align:center;padding:5px 4px;font-size:12px;color:var(--ink);outline:none"></td>'
      + '              <td style="border:1px solid var(--line);padding:0"><input type="number" id="spWR" value="25" onchange="fdraw_liftinglug()" style="width:100%;box-sizing:border-box;border:none;background:transparent;text-align:center;padding:5px 4px;font-size:12px;color:var(--ink);outline:none"></td>'
      + '              <td style="border:1px solid var(--line);padding:0"><input type="number" id="spInsetR" value="0" onchange="fdraw_liftinglug()" style="width:100%;box-sizing:border-box;border:none;background:transparent;text-align:center;padding:5px 4px;font-size:12px;color:var(--ink);outline:none"></td></tr>'
      + '          </tbody></table>'
      + '          <div style="font-size:10px;color:var(--muted);margin-top:5px">mm &middot; check Left / Right to include that plate &middot; spBot/spTop = end-view widths (equal &rarr; rectangle) &middot; spInset: 0=edge, &minus;=into lug, +=out</div>'
      + '        </div>'
      + '        </div>'
      + '      </div>'
      + '    </div>'
      + '  </div>'
      + '</div></div>'
    );

/* ── Cross-section preview builds (bim_xsect_test.js, window.XSECT) ── */
    _addTemplate(root, 'tpl-draw-rect', _xsectTpl({ name: 'rect', rows: [
      ['H', 'Outer height', 800], ['B', 'Outer width', 600],
      ['twl', 'Wall thickness left', 120], ['twr', 'Wall thickness right', 120],
      ['tf1', 'Top flange thickness', 120], ['tf2', 'Bottom flange thickness', 120],
      ['ha', 'Inner haunch (horizontal)', 150], ['hb', 'Inner haunch (vertical)', 150] ] }));

    _addTemplate(root, 'tpl-draw-circle', _xsectTpl({ name: 'circle', rows: [
      ['D', 'Outer diameter', 800], ['tw', 'Wall thickness', 120] ] }));

    _addTemplate(root, 'tpl-draw-octagon', _xsectTpl({ name: 'octagon', rows: [
      ['H', 'Outer height', 800], ['B', 'Outer width', 1000],
      ['a', 'Chamfer width (horiz)', 200], ['b', 'Chamfer height (vert)', 200],
      ['t', 'Wall thickness', 120] ] }));

    _addTemplate(root, 'tpl-draw-track', _xsectTpl({ name: 'track', rows: [
      ['H', 'Outer height', 800], ['B', 'Outer width', 1400],
      ['R', 'Corner radius', 400], ['t', 'Wall thickness', 120] ] }));
}

/* Cross-section preview template (single hollow section on the shared draw core).
   o = { name, rows:[[var,desc,default],...], hollowDefault? } */
function _xsectTpl(o) {
    var fdraw = 'fdraw_' + o.name, plot = 'xs_' + o.name + '_plot';
    var rows = o.rows.map(function (r) {
      return '<div class="hs-inrow"><label><span class="var">' + r[0] + '</span><span class="desc">' + r[1] + '</span></label>'
        + '<span><input type="number" id="xs_' + o.name + '_' + r[0] + '" value="' + r[2] + '" onchange="' + fdraw + '()"><span class="hs-unit">mm</span></span></div>';
    }).join('');
    var bhint = o.rows.map(function (r) { return r[0]; }).join(',') + ',hollow';
    var bdef = o.rows.map(function (r) { return r[2]; }).join(',') + ',1';
    var setview = o.name + '_setview';
    function vb(v, label, active) { return '<button type="button" class="hs-vbtn" data-sview="' + v + '" onclick="' + setview + '(\'' + v + '\')"' + (active ? ' style="background:#2563eb;color:#fff;border-color:#2563eb;"' : '') + '>' + label + '</button>'; }
    var vbar = vb('front', 'Front', true) + vb('back', 'Back') + vb('left', 'Left') + vb('center', 'Center') + vb('right', 'Right') + vb('top', 'Top') + vb('bottom', 'Bottom') + vb('3d', '3D')
      + '<button type="button" class="hs-btn" onclick="' + fdraw + '()"><i class="bi bi-arrow-repeat"></i> Regen</button>';
    return _HSCSS()
      + '<div class="hs-root"><div class="hs-grid">'
      + '  <div class="hs-card">'
      + '    <div class="hs-hd"><span class="hs-ttl">Layout</span>'
      + '      <span id="' + o.name + '-viewbar" style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">' + vbar + '</span></div>'
      + '    <div class="hs-plot"><div id="' + plot + '"></div></div>'
      + '  </div>'
      + '  <div class="hs-card">'
      + '    <div class="hs-hd"><span class="hs-ttl">Dimension Input</span>'
      + '      <button type="button" class="hs-btn" onclick="if(window.XSECT)window.XSECT.dxf(\'' + o.name + '\')">DXF out</button></div>'
      + '    <div class="hs-inputs">'
      + '      <div class="hs-batch-wrap"><div class="hs-batch-lbl">Batch Input (CSV) <span class="hs-batch-hint">' + bhint + '</span></div>'
      + '        <textarea class="hs-batch" id="xs_' + o.name + '_batch" rows="1" spellcheck="false" onchange="if(window.XSECT)window.XSECT.applyBatch(\'' + o.name + '\');">' + bdef + '</textarea></div>'
      + rows
      + '      <div class="hs-inrow"><label><span class="var">L</span><span class="desc">Segment length</span></label><span><input type="number" id="xs_' + o.name + '_L" value="3000" onchange="' + fdraw + '()"><span class="hs-unit">mm</span></span></div>'
      + '      <div class="hs-inrow"><label><span class="var">Hollow</span><span class="desc">Hollow section</span></label><span><input type="checkbox" id="xs_' + o.name + '_hollow" ' + (o.hollowDefault === false ? '' : 'checked') + ' onchange="' + fdraw + '()" style="width:16px;height:16px;accent-color:#2563eb;vertical-align:middle;"></span></div>'
      + '    </div>'
      + '  </div>'
      + '</div></div>';
}

function _HSCSS() {
    return '<style>'
      + '.hs-root{--dim:#2563eb;--muted:#64748b;--line:#cbd5e1;--hair:#e2e8f0;--panel:#fff;--chip:#f1f5f9;--ink:#182430;color:var(--ink);font-family:ui-sans-serif,system-ui,-apple-system,\'Segoe UI\',Roboto,sans-serif;}'
      + '.hs-root *{box-sizing:border-box}'
      + '.hs-grid{display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:start}'
      + '@media(max-width:900px){.hs-grid{grid-template-columns:1fr}}'
      + '.hs-card{background:var(--panel);border:1px solid var(--line);border-radius:10px;overflow:hidden}'
      + '.hs-hd{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:11px 16px;border-bottom:1px solid var(--hair);background:var(--chip)}'
      + '.hs-ttl{font-size:15px;font-weight:600;color:#0f172a;display:inline-flex;align-items:center}'
      + '.hs-ttl::before{content:"";display:inline-block;width:4px;height:15px;border-radius:2px;background:#2563eb;margin-right:9px;flex-shrink:0}'
      + '.hs-inputs{padding:14px}'
      + '.hs-inrow{display:grid;grid-template-columns:1fr auto;align-items:center;gap:8px;padding:5px 0;border-bottom:1px dashed var(--hair)}'
      + '.hs-inrow:last-child{border-bottom:0}'
      + '.hs-inrow label{font-size:13px;display:flex;align-items:baseline;gap:8px;margin:0}'
      + '.hs-inrow .var{font-weight:600;color:var(--dim);min-width:40px;display:inline-block;font-family:ui-monospace,Menlo,Consolas,monospace}'
      + '.hs-inrow .desc{color:var(--muted);font-size:12px}'
      + '.hs-inrow input{width:120px;text-align:right;padding:5px 8px;border:1px solid var(--line);border-radius:6px;background:var(--panel);color:var(--ink);font-size:13px}'
      + '.hs-inrow input:focus{outline:2px solid var(--dim);outline-offset:1px;border-color:var(--dim)}'
      + '.hs-inrow.be{grid-template-columns:1fr 92px 92px}'
      + '.hs-inrow.be input{width:100%}'
      + '.hs-behd{display:grid;grid-template-columns:1fr 92px 92px;gap:8px;padding:2px 0 6px;font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);border-bottom:1px dashed var(--hair);margin-bottom:4px}'
      + '.hs-behd .c{text-align:right}'
      + '.hs-unit{color:var(--muted);font-size:11px;margin-left:6px}'
      + '.hs-btn{font:inherit;font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#fff;background:var(--dim);border:1px solid var(--dim);border-radius:6px;padding:5px 12px;cursor:pointer}'
      + '.hs-btn:hover{filter:brightness(1.1)}'
      + '.hs-btn,.hs-vbtn{transition:transform .07s ease,filter .07s ease}'
      + '.hs-btn:active,.hs-vbtn:active{transform:scale(.93);filter:brightness(.9)}'
      + '.hs-vbtn{padding:5px 10px;border:1px solid #cbd5e1;background:#eef2f6;color:#475569;cursor:pointer;border-radius:6px;font-size:11px;font-weight:700}'
      + '.hs-batch-wrap{padding:0 0 10px;margin-bottom:8px;border-bottom:1px dashed var(--hair)}'
      + '.hs-batch-lbl{font-size:10px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);margin-bottom:5px}'
      + '.hs-batch-hint{font-weight:400;text-transform:none;letter-spacing:0;color:var(--dim);font-family:ui-monospace,Menlo,Consolas,monospace;font-size:10px}'
      + '.hs-batch{width:100%;resize:none;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;line-height:1.5;padding:6px 8px;border:1px solid var(--line);border-radius:6px;background:var(--panel);color:var(--ink)}'
      + '.hs-plot > div{width:100%}'
      + '</style>';
}

// Begin/End drawing template builder (retaining-wall style), used by ibeam.
// o = { name, plot, bar, dxf, hint, brows, bdef, len, rows:[[var,desc,idBase,vFront,vBack],...], guide? }
function _beTpl(o) {
    var setview = o.name + '_setview', fdraw = 'fdraw_' + o.name, odxf = 'odxf_' + o.name, putp = 'putParams_' + o.name;
    function vb(v, label, active) { return '<button type="button" class="hs-vbtn" data-sview="' + v + '" onclick="' + setview + '(\'' + v + '\')"' + (active ? ' style="background:#2563eb;color:#fff;border-color:#2563eb;"' : '') + '>' + label + '</button>'; }
    var buttons = vb('front', 'Front', true) + vb('back', 'Back') + vb('left', 'Left') + vb('center', 'Center') + vb('right', 'Right') + vb('top', 'Top') + vb('bottom', 'Bottom') + vb('3d', '3D')
      + '<button type="button" class="hs-btn" onclick="' + fdraw + '()"><i class="bi bi-arrow-repeat"></i> Regen</button>';
    var rows = o.rows.map(function (r) {
      return '<div class="hs-inrow be"><label><span class="var">' + r[0] + '</span><span class="desc">' + r[1] + '</span></label>'
        + '<input type="number" id="' + r[2] + '_s" value="' + r[3] + '" onchange="' + fdraw + '()">'
        + '<input type="number" id="' + r[2] + '_e" value="' + r[4] + '" onchange="' + fdraw + '()"></div>';
    }).join('');
    return _HSCSS()
      + '<div class="hs-root"><div class="hs-grid">'
      + '  <div class="hs-card">'
      + '    <div class="hs-hd"><span class="hs-ttl">Layout</span>'
      + '      <span id="' + o.bar + '" style="display:flex;gap:4px;flex-wrap:wrap;align-items:center;">' + buttons + '</span></div>'
      + '    <div class="hs-plot"><div id="' + o.plot + '"></div></div>'
      + '  </div>'
      + '  <div class="hs-card">'
      + '    <div class="hs-hd"><span class="hs-ttl">Dimension Input &mdash; Front / Back</span>'
      + '      <span style="display:flex;gap:6px;align-items:center;">'
      + (o.guide ? '<button type="button" class="hs-vbtn" onclick="var g=document.getElementById(\'' + o.name + '_guide_img\');g.style.display=(g.style.display===\'none\'?\'block\':\'none\');"><i class="bi bi-image"></i> Guide</button>' : '')
      + '        <button type="button" class="hs-btn" onclick="' + odxf + '.download(\'' + o.dxf + '\')">DXF out</button></span></div>'
      + (o.guide ? '<div id="' + o.name + '_guide_img" style="display:none;padding:10px;background:#f8f9fa;border-bottom:1px solid var(--hair);text-align:center;"><img src="' + o.guide + '" style="max-width:100%;height:auto;border:1px solid #ddd;border-radius:6px;"></div>' : '')
      + '    <div class="hs-inputs">'
      + '      <div class="hs-batch-wrap"><div class="hs-batch-lbl">Batch Input (CSV) <span class="hs-batch-hint">' + o.hint + '</span></div>'
      + '        <textarea class="hs-batch" id="sUserText" rows="' + o.brows + '" spellcheck="false" onchange="' + putp + '(\'sUserText\'); ' + fdraw + '();">' + o.bdef + '</textarea></div>'
      + '      <div class="hs-behd"><span>Variable</span><span class="c">Front</span><span class="c">Back</span></div>'
      + rows
      + '      <div class="hs-inrow"><label><span class="var">L</span><span class="desc">Segment length</span></label><span><input type="number" id="dseg_leng" value="' + o.len + '" onchange="' + fdraw + '()"><span class="hs-unit">mm</span></span></div>'
      + '    </div>'
      + '  </div>'
      + '</div></div>';
}

function _addTemplate(root, id, html) {
    var tpl = document.createElement('template');
    tpl.id = id;
    tpl.innerHTML = html;
    root.appendChild(tpl);
}

/* ══ VISIT CHART ══ */
function loadVisitChart() {
    var canvas = document.getElementById('visitChart');
    if (!canvas) return;
    var loc = window.location;
    var apiUrl = loc.protocol + '//' + loc.host + loc.pathname;
    fetch(apiUrl + '?action=stats').then(function(r) { return r.json(); }).then(function(data) {
        if (!data.rows || !data.rows.length) return;
        var labels = [];
        var visits = [];
        data.rows.forEach(function(r) {
            var y = String(r.year).slice(-2);
            var m = String(r.month).padStart(2, '0');
            var d = String(r.day).padStart(2, '0');
            labels.push(y + '/' + m + '/' + d);
            visits.push(r.visit);
        });
        if (window._visitChartInstance) window._visitChartInstance.destroy();
        var maxVal = Math.max.apply(null, visits);
        var yMax = Math.ceil(maxVal / 10) * 10;
        if (yMax <= maxVal) yMax += 10;
        window._visitChartInstance = new Chart(canvas, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Daily Visits',
                    data: visits,
                    backgroundColor: 'rgba(37, 99, 235, 0.8)',
                    borderRadius: 4,
                    maxBarThickness: 40
                }]
            },
            options: {
                responsive: true,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, max: yMax, ticks: { stepSize: 5, precision: 0, callback: function(v) { return v % 10 === 0 ? v : ''; } }, grid: { color: function(ctx) { return ctx.tick.value % 10 === 0 ? '#e2e8f0' : '#f1f5f9'; } } },
                    x: { grid: { display: false } }
                }
            }
        });
    }).catch(function() {});
}

/* ══ NAVIGATION ══ */
function _bindNavigation() {

    function showPage(pageId) {
        document.querySelectorAll('.page-view').forEach(function(p) { p.classList.remove('active'); });
        var t = document.getElementById('page-' + pageId);
        if (t) t.classList.add('active');
        document.querySelectorAll('.nav-sub a').forEach(function(s) { s.classList.remove('active'); });
        var sb = document.querySelector('.nav-sub a[data-page="' + pageId + '"]');
        if (sb) sb.classList.add('active');
        document.querySelectorAll('.topnav-item[data-page]').forEach(function(s) { s.removeAttribute('aria-current'); });
        var topItem = document.querySelector('.topnav-item[data-page="' + pageId + '"]');
        if (topItem) topItem.setAttribute('aria-current', 'page');

        if (pageId === 'dashboard') { loadVisitChart(); }
        // PLATE3D runs in an iframe that mountDrawing does not touch, so it has to
        // be dropped by hand on the way out. Leaving the page throws away whatever
        // sheet was loaded; coming back rebuilds the frame on its built-in model.
        if (pageId !== 'draw-plate3d') {
            var pm = document.getElementById('mount-draw-plate3d');
            if (pm && pm.firstElementChild) pm.innerHTML = '';
        }
        // Simple connector carries an iframe of its own, and the same reasoning
        // applies: drop it on the way out so a model does not follow you around.
        if (pageId !== 'quick-simpleconn') {
            var qm = document.getElementById('mount-quick-simpleconn');
            if (qm && qm.firstElementChild) qm.innerHTML = '';
        }
        // Crossbeam 도 같은 이유로 같은 대접을 받는다.
        if (pageId !== 'quick-crossbeam') {
            var cm = document.getElementById('mount-quick-crossbeam');
            if (cm && cm.firstElementChild) cm.innerHTML = '';
        }

        if (pageId === 'rebar' && !window._rebarLoaded) { loadRebarTables(); window._rebarLoaded = true; }
        if (pageId === 'strength' && !window._strengthLoaded) { loadStrengthTables(); window._strengthLoaded = true; }
        if (pageId === 'rebarleng' && !window._rebarLengLoaded) {
            if (typeof mod_rebar_leng !== 'undefined') { mod_rebar_leng.init('mount-rebarleng'); window._rebarLengLoaded = true; }
            else { document.getElementById('mount-rebarleng').innerHTML = '<p style="color:#b91c1c;padding:16px;">mod_rebar_leng.js / mod_rebar.js / mod_concrete.js 스크립트가 로드되지 않았습니다.</p>'; }
        }
        if (pageId === 'steel' && !window._steelLoaded) { selectSection('hsection'); window._steelLoaded = true; }
        if (pageId === 'draw-hsection') { mountDrawing('hsection'); ensureHsectionTest(function(){ if (typeof fdraw_hsection === 'function') fdraw_hsection(); }); }
        if (pageId === 'draw-channel') { mountDrawing('channel'); ensureChannelTest(function(){ if (typeof fdraw_channel === 'function') fdraw_channel(); }); }
        if (pageId === 'draw-ibeam') { mountDrawing('ibeam'); ensureIbeamTest(function(){ if (typeof fdraw_ibeam === 'function') fdraw_ibeam(); }); }
        if (pageId === 'draw-liftinglug') { mountDrawing('liftinglug'); ensureLugTest(function(){ if (typeof fdraw_liftinglug === 'function') fdraw_liftinglug(); }); }
        if (pageId === 'draw-rect') { mountDrawing('rect'); ensureXsect('rect'); }
        if (pageId === 'draw-circle') { mountDrawing('circle'); ensureXsect('circle'); }
        if (pageId === 'draw-octagon') { mountDrawing('octagon'); ensureXsect('octagon'); }
        if (pageId === 'draw-track') { mountDrawing('track'); ensureXsect('track'); }
        if (pageId === 'draw-gravitywall') { mountDrawing('gravitywall'); ensureGravityWall(); }
        if (pageId === 'draw-invtwall') { mountDrawing('invtwall'); ensureInvtWall(); }
        if (pageId === 'draw-lwall') { mountDrawing('lwall'); ensureLWall(); }
        if (pageId === 'dari3d') { ensureDari3d(); }
        if (pageId === 'draw-pier') { mountDrawing('pier'); ensurePier(); }
        if (pageId === 'draw-plate3d') { ensurePlate3d(); }
        //  PSCBOX · REBAR 도 서버 엔진 화면(rebar_srv) — 계산은 비공개 PHP, 브라우저엔 그리기만. 옛 JS 판(ensurePscbox · ensurePscboxUnified)은 남겨 둠
        if (pageId === 'draw-pscbox') { mountDrawing('pscbox'); ensureRebarSrv('mount-draw-pscbox', { mode: 'PSCBOX', opening: false }); }
        if (pageId === 'draw-pscboxdia') { mountDrawing('pscboxdia'); ensurePscboxDia(); }
        if (pageId === 'draw-pscboxu') { mountDrawing('rebar'); ensureRebarSrv('mount-draw-rebar', { mode: 'PSCBOX' }); }
        if (pageId === 'rebar-para') { mountDrawing('rebarpara'); ensureRebarSrv(); }
        if (pageId === 'draw-psc') { mountDrawing('psc'); ensurePsc(); }
        if (pageId === 'quick-simpleconn') { ensureQuickSimpleConn(); }
        if (pageId === 'quick-crossbeam') { ensureQuickCrossbeam(); }
        if (pageId === 'beam-formula') { ensureBeamFormula(); }
        if (pageId === 'beam-multi') { ensureBeamMulti(); }
        if (pageId === 'qna') { ensureQna(); }
    }
    window.showPage = showPage;

    /* 이미 보고 있는 메뉴를 다시 누르면 "이 화면을 처음부터" 라는 뜻이다.
       PLATE3D 에 시트를 하나 올려놓고 처음 화면으로 돌아가려면 지금까지는
       브라우저를 새로 고치는 수밖에 없었다.

       페이지별 초기화 코드는 없다. 여기 있는 페이지는 전부 mount 요소 안에
       지어지고, 그 빌더들은 mount 가 비어 있을 때만(또는 "이미 지었다" 플래그가
       내려가 있을 때만) 짓는다 — showPage 가 페이지를 떠날 때와 들어올 때
       쓰는 그 두 짝이다. 그래서 초기화는 "내용을 버리고, 플래그를 내리고,
       showPage 에게 다시 짓게 한다" 하나면 된다. 나중에 페이지가 늘어도
       "이미 지었다"를 기억하는 제3의 방법을 새로 만들지만 않으면 여기 손댈
       것이 없다. */
    var PAGE_BUILT_FLAG = {
        rebar: '_rebarLoaded', strength: '_strengthLoaded',
        steel: '_steelLoaded', rebarleng: '_rebarLengLoaded'
    };
    function resetPage(pageId) {
        var m = document.getElementById('mount-' + pageId);
        if (m) m.innerHTML = '';
        var f = PAGE_BUILT_FLAG[pageId];
        if (f) window[f] = false;
        delete pageTouched[pageId];
    }

    /* 다시 누르면 화면이 버려진다. 그러니 버릴 게 있을 때만 묻는다.

       어느 페이지에서 물을지를 목록으로 박아두지 않는다. 목록은 페이지가
       늘 때마다 손으로 고쳐야 하고, 고치는 걸 잊으면 새 페이지가 조용히
       아무것도 안 묻는 쪽으로 떨어진다. 대신 규칙 두 개로 본다:

         · 그 페이지 입력칸을 한 번이라도 건드렸다 — 사람이 적어 넣은 것이
           있다는 뜻이다
         · mount 안에 iframe 이 있다 — PLATE3D 와 Simple connector 다.
           안에 무엇이 들어 있는지 밖에서 볼 수 없으므로 있다고 본다

       그래서 표(Rebar·Steel·Strength·Bend Radius)와 Home 은 묻지 않는다.
       읽기만 하는 화면이라 버릴 것이 없다. 물어볼 일이 없는 곳에서 묻는
       상자는 몇 번 만에 그냥 눌러 넘기는 것이 되고, 그러면 정작 물어야 할
       때도 눌러 넘긴다.

       확인은 브라우저의 confirm 이다. 새 대화상자를 그리면 이 사이트에
       없던 모양이 하나 생기고, 그건 물어보고 정할 일이다. */
    var pageTouched = {};
    document.addEventListener('input', markTouched, true);
    document.addEventListener('change', markTouched, true);
    function markTouched(e) {
        var t = e.target;
        var m = t && t.closest ? t.closest('[id^="mount-"]') : null;
        if (m) pageTouched[m.id.slice(6)] = true;      // 'mount-' 는 여섯 글자
    }
    function hasSomethingToLose(pageId) {
        if (pageTouched[pageId]) return true;
        var m = document.getElementById('mount-' + pageId);
        return !!(m && m.querySelector('iframe'));
    }
    /* 메뉴에서 들어오는 길. 대시보드 카드처럼 다른 곳에서 부르는 showPage 는
       그대로 둔다 — 거기서는 지금 보고 있지 않은 페이지로 가므로 초기화할
       것이 없고, 있다 해도 그건 이동이지 다시 누른 게 아니다. */
    function goPage(pageId) {
        var p = document.getElementById('page-' + pageId);
        if (!(p && p.classList.contains('active'))) { showPage(pageId); return; }
        if (!hasSomethingToLose(pageId)) { resetPage(pageId); showPage(pageId); return; }
        /* 물어보는 동안 아무 일도 일어나지 않는다. 대답이 오고 나서 버린다. */
        MB.confirm({
            title: 'Start this page over?',
            body: 'Whatever is loaded or typed on it will be discarded.',
            ok: 'Start over'
        }).then(function (yes) {
            if (!yes) return;
            resetPage(pageId);
            showPage(pageId);
        });
    }

    // Pier input module — /dev/ 는 bim_pier_dev.js (타입 위저드 · 교각 하나, macroBIM 저장소). 운영 · index_claude 는
    // bim_pier_test.js 그대로다. single entry fdraw_pier, load on demand. 버튼 이름 · 아이콘은 여기서만 바꾼다.
    // PIER 는 값이 바뀔 때마다 카드를 새로 그리므로, 그려질 때마다 다시 붙인다.
    var PIER_ICON_BOX = '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M8.186 1.113a.5.5 0 0 0-.372 0L1.846 3.5 8 5.961 14.154 3.5zM15 4.239l-6.5 2.6v7.922l6.5-2.6V4.24zM7.5 14.762V6.838L1 4.239v7.923zM7.443.184a1.5 1.5 0 0 1 1.114 0l7.129 2.852A.5.5 0 0 1 16 3.5v8.662a1 1 0 0 1-.629.928l-7.185 2.874a.5.5 0 0 1-.372 0L.63 13.09a1 1 0 0 1-.63-.928V3.5a.5.5 0 0 1 .314-.464z"/></svg>';
    var PIER_ICON_DOWN = '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M.5 9.9a.5.5 0 0 1 .5.5v2.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2.5a.5.5 0 0 1 1 0v2.5a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2v-2.5a.5.5 0 0 1 .5-.5"/><path d="M7.646 11.854a.5.5 0 0 0 .708 0l3-3a.5.5 0 0 0-.708-.708L8.5 10.293V1.5a.5.5 0 0 0-1 0v8.793L5.354 8.146a.5.5 0 1 0-.708.708z"/></svg>';
    var PIER_ICON_SHEET = '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M2 2.5A1.5 1.5 0 0 1 3.5 1h9A1.5 1.5 0 0 1 14 2.5v11a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 2 13.5zm1.5-.5a.5.5 0 0 0-.5.5v11a.5.5 0 0 0 .5.5h9a.5.5 0 0 0 .5-.5v-11a.5.5 0 0 0-.5-.5zM4 4h8v1H4zm0 2.5h8v1H4zM4 9h5v1H4z"/></svg>';
    var PIER_LABELS = {
        'data-pr-sheet': PIER_ICON_SHEET + 'Drawing Preview',
        'data-pr-3d':    PIER_ICON_BOX + '3D Preview'
    };
    function relabelPier(mount) {
        Object.keys(PIER_LABELS).forEach(function (attr) {
            mount.querySelectorAll('[' + attr + ']').forEach(function (b) {
                if (b.getAttribute('data-mb-label') === '1') return;
                b.innerHTML = PIER_LABELS[attr];
                b.setAttribute('data-mb-label', '1');
            });
        });
    }
    function watchPier() {
        var m = document.getElementById('mount-draw-pier');
        if (!m || m._mbWatch) return;
        m._mbWatch = new MutationObserver(function () { relabelPier(m); });
        m._mbWatch.observe(m, { childList: true, subtree: true });
        relabelPier(m);
    }

    //  DARI3D — 콘크리트 교량 BIM (design/dari3d/dari3d.js · 위 도구줄 · 왼쪽 목록 · 오른쪽 3D). 2026-12-03 BriBIM 으로 시작, 12-06 에 이름을 DARI3D 로.
    //  자기 DOM id(bb…)만 쓰므로 mountDrawing 목록에 넣지 않는다. 한 번 만든 화면은 그대로 두고 돌아오면 깨우기만 한다.
    function ensureDari3d() {
        var m = document.getElementById('mount-dari3d'); if (!m) return;
        var go = function () { if (!window.DARI3D) return; if (!m.firstElementChild) window.DARI3D.mount('mount-dari3d'); else window.DARI3D.wake(); };
        if (window.DARI3D) { go(); return; }
        if (window._dari3dLoading) return;
        window._dari3dLoading = true;
        var sc = document.createElement('script');
        sc.src = 'https://macrobim.github.io/design/dari3d/dari3d.js?v=' + Date.now();
        sc.onload = function () { window._dari3dLoading = false; go(); };
        sc.onerror = function () { window._dari3dLoading = false; m.innerHTML = '<p style="color:#b91c1c;padding:16px;">dari3d.js failed to load.</p>'; };
        document.head.appendChild(sc);
    }
    function ensurePier() {
        watchPier();
        if (typeof fdraw_pier === 'function') { fdraw_pier('mount-draw-pier'); return; }
        if (window._pierLoading) return;
        window._pierLoading = true;
        var sc = document.createElement('script');
        sc.src = 'https://macrobim.github.io/macroBIM/bim_pier_dev.js?v=27';
        sc.onload = function () { window._pierLoading = false; if (typeof fdraw_pier === 'function') fdraw_pier('mount-draw-pier'); };
        sc.onerror = function () { window._pierLoading = false; var m = document.getElementById('mount-draw-pier'); if (m) m.innerHTML = '<p style="color:#b91c1c;padding:16px;">bim_pier_dev.js failed to load.</p>'; };
        document.head.appendChild(sc);
    }

    // PLATE3D (plate3d/plate_builder.js) runs in its own document, not as a module
    // on this page: it wants three.js r147 where the page carries r0.128, and its
    // shell is laid out against 100vw/100vh. An iframe gives it both, and keeps
    // its globals off the host page. showPage drops the frame whenever you
    // navigate away, so a sheet you loaded does not follow you around: come back
    // and PLATE3D is on its built-in model again.
    function ensurePlate3d() {
        var mount = document.getElementById('mount-draw-plate3d');
        if (!mount || mount.firstElementChild) return;
        var fr = document.createElement('iframe');
        // 테스트 빌드는 늘 최신을 봐야 한다. 손으로 적는 ?v= 는 올리는 걸 잊는
        // 순간 조용히 옛 코드를 보여 주고, 그러면 고쳤는지 아닌지를 알 수 없다.
        // 운영(embed.html)은 반대로 고정 버전을 쓴다 — 방문자는 아는 빌드 위에.
        fr.src = 'https://macrobim.github.io/macroBIM/plate3d/embed_test.html?v=' + Date.now();
        fr.title = 'PLATE3D';
        fr.allow = 'fullscreen';
        // 높이를 100vh 에서 상수를 빼서 잡던 방식은 추정이었다. 프레임 위에 무엇이
        // 얼마나 오는지 이 스크립트는 알 수 없으므로, 창 아래까지의 공간을 실측해서
        // 그대로 준다 — 프레임의 실제 위치에서 창 아래까지.
        //
        // 전에는 여기에 PLATE3D 가 postMessage 로 알려 주는 "필요한 높이" 를 받아
        // 둘 중 작은 값을 썼다. 그때는 엔진이 3D 뷰를 16:9 로 못박고 있어서, 그보다
        // 높은 프레임을 주면 뷰 아래가 허옇게 떴기 때문이다. 이제 엔진이 받은 상자를
        // 다 쓰므로(fitRenderer) 그 상한이 필요 없다 — 주는 만큼 채운다.
        fr.style.cssText = 'width:100%;height:520px;min-height:520px;'
                         + 'border:1px solid #e3e6ea;border-radius:8px;display:block;background:#15181c;';
        mount.appendChild(fr);

        function sizeFrame() {
            // 바깥 상자(.content-wrap)의 아래 여백까지 빼야 페이지가 넘치지 않는다
            var wrap = fr.closest('.content-wrap');
            var padB = wrap ? parseFloat(getComputedStyle(wrap).paddingBottom) || 0 : 0;
            var top = fr.getBoundingClientRect().top + (wrap ? wrap.scrollTop : 0);
            var room = Math.floor(window.innerHeight - top - padB - 2);
            fr.style.height = Math.max(520, room) + 'px';
        }
        window.addEventListener('resize', sizeFrame);
        sizeFrame();
    }

    /* MacroPLATE3D — Simple connector. The form and the model live on one page:
       the same PLATE3D iframe as above, driven by values typed here instead of
       a workbook. Loaded on demand like every other module. */
    function ensureQuickSimpleConn() {
        if (typeof fquick_simpleconn === 'function') { fquick_simpleconn('mount-quick-simpleconn'); return; }
        if (window._qscLoading) return;
        window._qscLoading = true;
        var sc = document.createElement('script');
        sc.src = 'https://macrobim.github.io/macroBIM/plate3d/quick_simpleconn_test.js?v=' + Date.now();
        sc.onload = function () { window._qscLoading = false; if (typeof fquick_simpleconn === 'function') fquick_simpleconn('mount-quick-simpleconn'); };
        sc.onerror = function () { window._qscLoading = false; var m = document.getElementById('mount-quick-simpleconn'); if (m) m.innerHTML = '<p style="color:#b91c1c;padding:16px;">quick_simpleconn_test.js failed to load.</p>'; };
        document.head.appendChild(sc);
    }

    /* MacroPLATE3D — Crossbeam. 판형교의 거더 사이 — 가로보와 수직브레이싱,
       그리고 그 위에 얹히는 슬래브·방호벽. Simple connector 와 같은 방식으로
       불러온다.

       모듈은 아직 없다. 메뉴 자리부터 잡아 두는 것이라, 없을 때는 빨간
       오류 대신 「아직 만드는 중」이라고 말한다 — 테스트 빌드는 원래 손보는
       중인 것을 담는 곳이고, 못 만든 것과 고장난 것은 다르다. */
    function ensureQuickCrossbeam() {
        if (typeof fquick_crossbeam === 'function') { fquick_crossbeam('mount-quick-crossbeam'); return; }
        if (window._qcbLoading) return;
        window._qcbLoading = true;
        var sc = document.createElement('script');
        sc.src = 'https://macrobim.github.io/macroBIM/plate3d/quick_crossbeam_test.js?v=' + Date.now();
        sc.onload = function () { window._qcbLoading = false; if (typeof fquick_crossbeam === 'function') fquick_crossbeam('mount-quick-crossbeam'); };
        sc.onerror = function () {
            window._qcbLoading = false;
            var m = document.getElementById('mount-quick-crossbeam');
            if (m) m.innerHTML = '<p style="color:#64748b;padding:16px;">Under construction — the cross-section form is not built yet.</p>';
        };
        document.head.appendChild(sc);
    }

    /* MacroBEAM — SimpleBEAM. 단경간 보를 표준 처짐공식으로 푼다.
       계산은 beam_engine.js 가 하고, beam_formula_test.js 가 그 엔진을 스스로
       불러온다 — 여기서는 모듈 하나만 붙이면 된다. 테스트 빌드라 ?v= 는
       Date.now() 다: 늘 최신을 봐야 고쳤는지 아닌지를 알 수 있다.
       Pages 가 08-28 00:14 UTC 에 되살아나 githack 우회를 걷었다. */
    function ensureBeamFormula() {
        if (typeof fbeam_formula === 'function') { fbeam_formula('mount-beam-formula'); return; }
        if (window._bfLoading) return;
        window._bfLoading = true;
        var sc = document.createElement('script');
        sc.src = 'https://macrobim.github.io/macroBIM/beam_formula_test.js?v=' + Date.now();
        sc.onload = function () { window._bfLoading = false; if (typeof fbeam_formula === 'function') fbeam_formula('mount-beam-formula'); };
        sc.onerror = function () { window._bfLoading = false; var m = document.getElementById('mount-beam-formula'); if (m) m.innerHTML = '<p style="color:#b91c1c;padding:16px;">beam_formula_test.js failed to load.</p>'; };
        document.head.appendChild(sc);
    }

    /* MacroBEAM — MultiBEAM. 연속보(1~5경간)를 모멘트분배법으로 푼다.
       SimpleBEAM 과 같은 방식이다: 모듈이 beam_engine.js 를 스스로 챙기므로
       여기서는 스크립트 하나만 붙인다. Pages 가 되살아나서 이 줄은 우회 없이
       macrobim.github.io 를 본다. */
    function ensureBeamMulti() {
        if (typeof fbeam_multi === 'function') { fbeam_multi('mount-beam-multi'); return; }
        if (window._bmLoading) return;
        window._bmLoading = true;
        var sc = document.createElement('script');
        sc.src = 'https://macrobim.github.io/macroBIM/beam_multi_test.js?v=' + Date.now();
        sc.onload = function () { window._bmLoading = false; if (typeof fbeam_multi === 'function') fbeam_multi('mount-beam-multi'); };
        sc.onerror = function () { window._bmLoading = false; var m = document.getElementById('mount-beam-multi'); if (m) m.innerHTML = '<p style="color:#b91c1c;padding:16px;">beam_multi_test.js failed to load.</p>'; };
        document.head.appendChild(sc);
    }

    // Rebar Physics 그림판(Konva). 페이지 머리의 태그가 실패해도 여기서 다시 건다 —
    // 주소를 차례로 시도하고, AMD(define) 가 있으면 잠시 비켜 전역 Konva 로 붙게 한다.
    var KONVA_URLS = ['https://cdn.jsdelivr.net/npm/konva@9.3.6/konva.min.js', 'https://unpkg.com/konva@9.3.6/konva.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/konva/9.3.6/konva.min.js'];
    function _ensureKonva(cb) {
        if (window.Konva) { cb(); return; }
        (function tryAt(i) {
            if (window.Konva || i >= KONVA_URLS.length) { if (!window.Konva) console.error('[layout] Konva 를 어느 주소에서도 받지 못함'); cb(); return; }
            var amd = window.define, sc = document.createElement('script');
            if (amd && amd.amd) window.define = undefined;
            sc.src = KONVA_URLS[i];
            sc.onload = sc.onerror = function () { if (amd && amd.amd) window.define = amd; tryAt(i + 1); };
            document.head.appendChild(sc);
        })(0);
    }

    // PSC Box (1/2-cell) parametric module (bim_pscbox_test.js) — single entry fdraw_pscbox. Load on demand.
    function ensurePscbox() {
        if (!window.Konva) { _ensureKonva(ensurePscbox); return; }
        if (typeof fdraw_pscbox === 'function') { fdraw_pscbox('mount-draw-pscbox'); return; }
        if (window._pscboxLoading) return;
        window._pscboxLoading = true;
        var sc = document.createElement('script');
        sc.src = 'https://macrobim.github.io/macroBIM/bim_pscbox_test.js?v=' + Date.now();   // 개발 중 캐시 고정 방지 — 항상 최신 로드
        sc.onload = function () { window._pscboxLoading = false; if (typeof fdraw_pscbox === 'function') fdraw_pscbox('mount-draw-pscbox'); };
        sc.onerror = function () { window._pscboxLoading = false; var m = document.getElementById('mount-draw-pscbox'); if (m) m.innerHTML = '<p style="color:#b91c1c;padding:16px;">bim_pscbox_test.js failed to load.</p>'; };
        document.head.appendChild(sc);
    }

    // PSC concrete-section module (bim_psc_test.js) — 철근 없이 콘크리트 단면만. 단일 진입점 fdraw_psc.
    function ensurePsc() {
        if (typeof fdraw_psc === 'function') { fdraw_psc('mount-draw-psc'); return; }
        if (window._pscLoading) return;
        window._pscLoading = true;
        var sc = document.createElement('script');
        sc.src = 'https://macrobim.github.io/macroBIM/bim_psc_test.js?v=' + Date.now();   // 개발 중 캐시 고정 방지 — 항상 최신 로드
        sc.onload = function () { window._pscLoading = false; if (typeof fdraw_psc === 'function') fdraw_psc('mount-draw-psc'); };
        sc.onerror = function () { window._pscLoading = false; var m = document.getElementById('mount-draw-psc'); if (m) m.innerHTML = '<p style="color:#b91c1c;padding:16px;">bim_psc_test.js failed to load.</p>'; };
        document.head.appendChild(sc);
    }

    // PSC Box diaphragm (격벽) — bim_pscbox_test.js 를 복사해 전역만 가른 판. 진입점 fdraw_pscboxdia.
    function ensurePscboxDia() {
        if (!window.Konva) { _ensureKonva(ensurePscboxDia); return; }
        if (typeof fdraw_pscboxdia === 'function') { fdraw_pscboxdia('mount-draw-pscboxdia'); return; }
        if (window._pscboxDiaLoading) return;
        window._pscboxDiaLoading = true;
        var sc = document.createElement('script');
        sc.src = 'https://macrobim.github.io/macroBIM/bim_pscbox_diaphragm_test.js?v=' + Date.now();   // 개발 중 캐시 고정 방지
        sc.onload = function () { window._pscboxDiaLoading = false; if (typeof fdraw_pscboxdia === 'function') fdraw_pscboxdia('mount-draw-pscboxdia'); };
        sc.onerror = function () { window._pscboxDiaLoading = false; var m = document.getElementById('mount-draw-pscboxdia'); if (m) m.innerHTML = '<p style="color:#b91c1c;padding:16px;">bim_pscbox_diaphragm_test.js failed to load.</p>'; };
        document.head.appendChild(sc);
    }

    // REBAR — 데이터 기반 엔진 자동선택 (B).
    // 엑셀을 읽어 'open' 행이 있으면 격벽 모듈(fdraw_pscboxdia), 없으면 거더 모듈
    // (fdraw_pscbox · J-field) 을 그대로 띄우고 파일을 넘긴다. 동결 두 원본을 그대로
    // 재사용 — J-field 이식·커스텀 모듈 없음. 파일은 DataTransfer 로 전달.
    function _rebarHasOpenRow(data) {
        if (!Array.isArray(data)) return false;
        for (var i = 0; i < data.length; i++) {
            var row = data[i]; if (!row) continue;
            var c0 = String(row[0] == null ? '' : row[0]).trim().toLowerCase();
            if (c0 === '' || c0.charAt(0) === '#') continue;   // 주석·빈 행
            if (c0 === 'end') break;
            if (c0 === 'open') {
                var at = 1;
                if (isFinite(Number(row[1])) && String(row[1]).trim() !== '') at++;   // 옛 셀번호 형식
                var sv = String(row[at] == null ? '' : row[at]).trim().toLowerCase();
                return !(sv === 'none' || sv === '-' || sv === '');
            }
        }
        return false;
    }
    function _rebarEnsureMod(global, file, mountId, cb) {
        if (!window.Konva) { _ensureKonva(function () { _rebarEnsureMod(global, file, mountId, cb); }); return; }
        if (typeof window[global] === 'function') { window[global](mountId); if (cb) cb(); return; }
        var flag = '_rebarLd_' + global;
        if (window[flag]) return;
        window[flag] = true;
        var sc = document.createElement('script');
        sc.src = 'https://macrobim.github.io/macroBIM/' + file + '?v=' + Date.now();
        sc.onload = function () { window[flag] = false; if (typeof window[global] === 'function') { window[global](mountId); if (cb) cb(); } };
        sc.onerror = function () { window[flag] = false; var m = document.getElementById(mountId); if (m) m.innerHTML = '<p style="color:#b91c1c;padding:16px;">' + file + ' failed to load.</p>'; };
        document.head.appendChild(sc);
    }
    // 폼(#excelFileInput)이 생길 때까지 기다렸다가 파일을 밀어 넣는다 (deps 비동기 로드 때문).
    function _rebarForwardWhenReady(global, file, sheet, tries) {
        tries = tries || 0;
        var m = window[global], fi = document.getElementById('excelFileInput');
        if (!m || typeof m.loadExcel !== 'function' || !fi) {
            if (tries < 120) return setTimeout(function () { _rebarForwardWhenReady(global, file, sheet, tries + 1); }, 100);
            return;
        }
        var sn = document.getElementById('sheetName'); if (sn) sn.value = sheet;
        var orig = fi.click; fi.click = function () {};          // 파일선택창 억제
        try { m.loadExcel(); } catch (e) {}                      // onchange 핸들러만 세팅
        fi.click = orig;
        try {
            var dt = new DataTransfer(); dt.items.add(file); fi.files = dt.files;
            window._rebarFwd = true;                            // 아래 가로채기(_rebarHook)가 통과시키게
            try { fi.dispatchEvent(new Event('change')); } finally { window._rebarFwd = false; }   // 핸들러 발동 → 내 파일 처리
        } catch (e) { console.error('[REBAR] 파일 전달:', e); }
        window._rebarCur = global;
    }
    //  REBAR PARA — 서버 엔진 화면(rebar_srv/rebar_server.js : REBAR 와 같은 틀 · 엑셀 · 2D · 3D · 철근표 + 표준 I/T 거더 · 검증).
    //  계산은 전부 서버 rebar_api.php(비공개 PHP). 다른 메뉴와 DOM id 가 같아 mountDrawing 목록으로 서로 지운다.
    //  서버 엔진 화면 하나(PXR)를 메뉴마다 다른 자리 · 다른 시작 단면으로 띄운다.
    //  mountDrawing 이 다른 메뉴의 자리를 비우므로 한 번에 한 화면만 있다 (DOM id 충돌 없음).
    function ensureRebarSrv(mountId, opts) {
        mountId = mountId || 'mount-draw-rebarpara';
        var mount = document.getElementById(mountId);
        if (!mount) return;
        window._rebarSrvWant = { id: mountId, opts: opts };   // 받는 도중 메뉴를 바꿔도 마지막 것에 띄운다
        var go = function () {
            var w = window._rebarSrvWant || {}, m = document.getElementById(w.id);
            if (window.PXR && m && !m.firstElementChild) window.PXR.mount(w.id, w.opts);
        };
        if (window.PXR) { go(); return; }
        if (window._rebarSrvLoading) return;
        window._rebarSrvLoading = true;
        var B = 'https://macrobim.github.io/design/rebar_srv/', v = '?v=' + Date.now();
        if (!document.getElementById('rebarSrvCss')) { var ln = document.createElement('link'); ln.id = 'rebarSrvCss'; ln.rel = 'stylesheet'; ln.href = B + 'pscbox-ui.css' + v; document.head.appendChild(ln); }
        var q = [];
        if (!window.XLSX) q.push('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
        if (!window.Konva) q.push(KONVA_URLS[0]);
        if (!window.RWSVG || !window.RWSVG.render3d) q.push(B + 'bim_draw_test_core.js' + v);
        if (!window.pscDrawGuide) q.push(B + 'pscbox.guide.js' + v);
        q.push(B + 'rebar_server.js' + v);
        (function next(i) {
            if (i >= q.length) { window._rebarSrvLoading = false; go(); return; }
            var sc = document.createElement('script'); sc.src = q[i];
            sc.onload = function () { next(i + 1); };
            sc.onerror = function () { if (i === q.length - 1) { window._rebarSrvLoading = false; mount.innerHTML = '<p style="color:#b91c1c">rebar_server.js 를 불러오지 못했습니다.</p>'; } else next(i + 1); };
            document.head.appendChild(sc);
        })(0);
    }
    //  REBAR — 화면 안의 원래 [Load Excel] 하나로 엔진을 고른다 (위쪽 별도 입력줄 없음).
    //  모듈의 파일 입력(#excelFileInput) change 를 **가로채** 시트를 먼저 읽고 open 행 유무로
    //  일반(거더 J-field · PXBOX) / 격벽(PXDIA) 를 정한 뒤, 같은 엔진이면 그대로 넘기고 다르면 모듈을 바꿔 넘긴다.
    function _rebarHook(e) {
        var fi = e.target;
        if (!fi || fi.id !== 'excelFileInput' || window._rebarFwd) return;
        var f = fi.files && fi.files[0]; if (!f) return;
        if (typeof window.loadSheetData !== 'function') return;          // 판별 불가 → 원래대로
        e.stopImmediatePropagation(); e.preventDefault();
        var sheet = String(((document.getElementById('sheetName') || {}).value) || 'input').trim();
        window.loadSheetData(f, sheet).then(function (data) {
            var want = _rebarHasOpenRow(data) ? 'PXDIA' : 'PXBOX';
            if (want === (window._rebarCur || 'PXBOX')) {
                window._rebarFwd = true;
                try { fi.dispatchEvent(new Event('change')); } finally { window._rebarFwd = false; }
            } else if (want === 'PXDIA') {
                _rebarEnsureMod('fdraw_pscboxdia', 'bim_pscbox_diaphragm_test.js', 'mount-rebar-sub', function () { _rebarForwardWhenReady('PXDIA', f, sheet); });
            } else {
                _rebarEnsureMod('fdraw_pscbox', 'bim_pscbox_test.js', 'mount-rebar-sub', function () { _rebarForwardWhenReady('PXBOX', f, sheet); });
            }
        }).catch(function () { window._rebarFwd = true; try { fi.dispatchEvent(new Event('change')); } finally { window._rebarFwd = false; } });
    }
    function ensurePscboxUnified() {
        var mount = document.getElementById('mount-draw-rebar');
        if (!mount) return;
        if (!mount.querySelector('#mount-rebar-sub')) mount.innerHTML = '<div id="mount-rebar-sub"></div>';
        if (!mount._rebarHooked) { mount.addEventListener('change', _rebarHook, true); mount._rebarHooked = true; }
        //  처음 열 때 기본은 일반단면(거더 J-field) 입력 화면
        var sub = document.getElementById('mount-rebar-sub');
        if (sub && !sub.firstElementChild) { window._rebarCur = 'PXBOX'; _rebarEnsureMod('fdraw_pscbox', 'bim_pscbox_test.js', 'mount-rebar-sub'); }
    }

    // Gravity wall module (bim_gravitywall.js) may not be in the page's script list — load on demand.
    function ensureGravityWall() {
        if (typeof fdraw_gravitywall === 'function') { fdraw_gravitywall('mount-draw-gravitywall'); return; }
        if (window._gwLoading) return;
        window._gwLoading = true;
        var sc = document.createElement('script');
        sc.src = 'https://macrobim.github.io/macroBIM/bim_gravitywall.js?v=11';
        sc.onload = function () { window._gwLoading = false; if (typeof fdraw_gravitywall === 'function') fdraw_gravitywall('mount-draw-gravitywall'); };
        sc.onerror = function () { window._gwLoading = false; var m = document.getElementById('mount-draw-gravitywall'); if (m) m.innerHTML = '<p style="color:#b91c1c;padding:16px;">bim_gravitywall.js failed to load.</p>'; };
        document.head.appendChild(sc);
    }

    // Inverted-T wall module (bim_invtwall.js) — load on demand.
    function ensureInvtWall() {
        if (typeof fdraw_invtwall === 'function') { fdraw_invtwall('mount-draw-invtwall'); return; }
        if (window._iwLoading) return;
        window._iwLoading = true;
        var sc = document.createElement('script');
        sc.src = 'https://macrobim.github.io/macroBIM/bim_invtwall_test.js?v=5';
        sc.onload = function () { window._iwLoading = false; if (typeof fdraw_invtwall === 'function') fdraw_invtwall('mount-draw-invtwall'); };
        sc.onerror = function () { window._iwLoading = false; var m = document.getElementById('mount-draw-invtwall'); if (m) m.innerHTML = '<p style="color:#b91c1c;padding:16px;">bim_invtwall.js failed to load.</p>'; };
        document.head.appendChild(sc);
    }

    // L-shaped wall module (bim_lwall.js) — load on demand.
    function ensureLWall() {
        if (typeof fdraw_lwall === 'function') { fdraw_lwall('mount-draw-lwall'); return; }
        if (window._lwLoading) return;
        window._lwLoading = true;
        var sc = document.createElement('script');
        sc.src = 'https://macrobim.github.io/macroBIM/bim_lwall.js?v=2';
        sc.onload = function () { window._lwLoading = false; if (typeof fdraw_lwall === 'function') fdraw_lwall('mount-draw-lwall'); };
        sc.onerror = function () { window._lwLoading = false; var m = document.getElementById('mount-draw-lwall'); if (m) m.innerHTML = '<p style="color:#b91c1c;padding:16px;">bim_lwall.js failed to load.</p>'; };
        document.head.appendChild(sc);
    }

    // H-section TEST build (bim_hsection_test.js) — overrides fdraw_hsection for the header-driven single view.
    function ensureHsectionTest(cb) {
        if (window._hsecTestLoaded) { if (cb) cb(); return; }
        if (window._hsecTestLoading) return;
        window._hsecTestLoading = true;
        var sc = document.createElement('script');
        sc.src = 'https://macrobim.github.io/macroBIM/bim_hsection_test.js?v=6';
        sc.onload = function () { window._hsecTestLoaded = true; window._hsecTestLoading = false; if (cb) cb(); };
        sc.onerror = function () { window._hsecTestLoading = false; if (typeof fdraw_hsection === 'function') fdraw_hsection(); };
        document.head.appendChild(sc);
    }

    // Channel TEST build (bim_channel_test.js) — overrides fdraw_channel for the header-driven single view.
    function ensureChannelTest(cb) {
        if (window._chanTestLoaded) { if (cb) cb(); return; }
        if (window._chanTestLoading) return;
        window._chanTestLoading = true;
        var sc = document.createElement('script');
        sc.src = 'https://macrobim.github.io/macroBIM/bim_channel_test.js?v=2';
        sc.onload = function () { window._chanTestLoaded = true; window._chanTestLoading = false; if (cb) cb(); };
        sc.onerror = function () { window._chanTestLoading = false; if (typeof fdraw_channel === 'function') fdraw_channel(); };
        document.head.appendChild(sc);
    }

    // Tapered Begin/End sections TEST build (bim_section_test.js) — installs
    // window.makeSectionTest, which overrides fdraw_<sec> for the header-driven views.
    function ensureSectionTest(name, cb) {
        function run() { if (typeof window.makeSectionTest === 'function') window.makeSectionTest(name); if (cb) cb(); }
        if (window.makeSectionTest) { run(); return; }
        window._sectCbs = window._sectCbs || [];
        window._sectCbs.push(run);
        if (window._sectLoading) return;
        window._sectLoading = true;
        var sc = document.createElement('script');
        sc.src = 'https://macrobim.github.io/macroBIM/bim_section_test.js?v=2';
        sc.onload = function () { window._sectLoading = false; var q = window._sectCbs; window._sectCbs = []; q.forEach(function (f) { f(); }); };
        sc.onerror = function () { window._sectLoading = false; window._sectCbs = []; if (typeof window['fdraw_' + name] === 'function') window['fdraw_' + name](); };
        document.head.appendChild(sc);
    }

    // Shared draw-test core (bim_draw_test_core.js — window.RWSVG) then a section
    // module (lifting lug / I-beam). Loads the core once, then the module.
    // Uses a per-module load-completion flag (the production fdraw_* already exists,
    // so we must not gate on function existence — the test module OVERRIDES it).
    function ensureRWModule(moduleFile, flag, cb) {
        function afterCore() {
            if (window['_' + flag + 'Done']) { if (cb) cb(); return; }
            if (window['_' + flag + 'ing']) { (window['_' + flag + 'q'] = window['_' + flag + 'q'] || []).push(cb); return; }
            window['_' + flag + 'ing'] = true;
            window['_' + flag + 'q'] = cb ? [cb] : [];
            var sc = document.createElement('script');
            sc.src = 'https://macrobim.github.io/macroBIM/' + moduleFile;
            sc.onload = function () { window['_' + flag + 'Done'] = true; window['_' + flag + 'ing'] = false; var q = window['_' + flag + 'q'] || []; window['_' + flag + 'q'] = []; q.forEach(function (f) { if (f) f(); }); };
            sc.onerror = function () { window['_' + flag + 'ing'] = false; window['_' + flag + 'q'] = []; };
            document.head.appendChild(sc);
        }
        if (window.RWSVG) { afterCore(); return; }
        if (window._rwCoreLoading) { (window._rwCoreCbs = window._rwCoreCbs || []).push(afterCore); return; }
        window._rwCoreLoading = true;
        window._rwCoreCbs = [afterCore];
        var sc0 = document.createElement('script');
        sc0.src = 'https://macrobim.github.io/macroBIM/bim_draw_test_core.js?v=7';
        sc0.onload = function () { window._rwCoreLoading = false; var q = window._rwCoreCbs || []; window._rwCoreCbs = []; q.forEach(function (f) { f(); }); };
        sc0.onerror = function () { window._rwCoreLoading = false; window._rwCoreCbs = []; };
        document.head.appendChild(sc0);
    }
    function ensureLugTest(cb) { ensureRWModule('bim_liftinglug_test.js?v=21', 'lugTest', cb); }
    function ensureIbeamTest(cb) { ensureRWModule('bim_ibeam_test.js?v=2', 'ibeamTest', cb); }
    // Cross-section preview builds (bim_xsect_test.js — window.XSECT) on the shared core.
    function ensureXsect(name) { ensureRWModule('bim_xsect_test.js?v=10', 'xsect', function () { if (window.XSECT) { window.XSECT.install(name); window.XSECT.mount(name); } }); }

    function mountDrawing(kind) {
        ['hsection','channel','ibeam','liftinglug','rect','circle','octagon','track','gravitywall','invtwall','lwall','pier','pscbox','pscboxdia','psc','rebar','rebarpara'].forEach(function(k) {
            if (k !== kind) {
                var other = document.getElementById('mount-draw-' + k);
                if (other) other.innerHTML = '';
            }
        });
        var mount = document.getElementById('mount-draw-' + kind);
        if (mount && !mount.firstElementChild) {
            var tpl = document.getElementById('tpl-draw-' + kind);
            if (tpl) mount.appendChild(tpl.content.cloneNode(true));
        }
    }
    window.mountDrawing = mountDrawing;

    document.querySelectorAll('.topnav-item[data-page]').forEach(function(el) {
        el.addEventListener('click', function(e) { e.preventDefault(); goPage(this.getAttribute('data-page')); });
    });

    function ensureQna() {
        if (typeof QNA !== 'undefined') { QNA.init('mount-qna'); return; }
        if (window._qnaLoading) return;
        window._qnaLoading = true;
        var sc = document.createElement('script');
        sc.src = 'https://macrobim.github.io/design/mod_qna.js?v=9';
        sc.onload = function() { window._qnaLoading = false; if (typeof QNA !== 'undefined') QNA.init('mount-qna'); };
        sc.onerror = function() { window._qnaLoading = false; var m = document.getElementById('mount-qna'); if (m) m.innerHTML = '<p style="color:#b91c1c;padding:16px;">mod_qna.js failed to load.</p>'; };
        document.head.appendChild(sc);
    }
}


/* ══════════════════════════════════════════════════════════════════════
   Tables › Steel Strength

   Everything for the page rides in this file on purpose: the PHP test
   page carries a fixed <script> list, and only layout_body_test.js is
   fetched with ?t=<time()>, so a new file or a layout_style.css edit
   would need a PHP change and a cache-buster bump to show up.

   On merge this splits the way the rebar page already is:
     mod_strength          → mod_strength.js  (+ steel_strength_*.csv)
     loadStrengthTables()  → steelstrength_claude.js
     _STRENGTHCSS()        → four rules in layout_style.css
   ══════════════════════════════════════════════════════════════════════ */

/* The five rules the page adds. Colours are taken from pairs already in
   layout_style.css — .nav-item.active for the divider, .qna-badge-reply
   for the badge — so nothing new enters the palette. */
function _STRENGTHCSS() {
    return '<style id="strength-css">'
      + '.steel-table thead th small{display:block;font-size:10px;font-weight:400;color:#94a3b8;margin-top:2px;}'
      + '.steel-table tbody tr.group-row td{background:#eff6ff !important;color:#2563eb;font-size:11px;font-weight:700;letter-spacing:.8px;text-transform:uppercase;text-align:left;padding:8px 12px;border-right:none;position:static;}'
      + '.eq{display:inline-block;padding:2px 7px;border-radius:4px;background:#e0e7ff;color:#3730a3;font-weight:600;font-size:11.5px;}'
      + '.na{color:#cbd5e1;}'
      + '.sub{color:#94a3b8;font-weight:400;}'
      + '</style>';
}

/* Data module — same shape as mod_rebar.js.
   In a grade cell, a leading '*' marks a grade whose Fy and Fu are
   effectively identical to the KS grade on that row, a leading '-'
   greys the text out, and a bare '-' means the standard does not
   define one. In a KDS/JIS row, fy is the per-thickness-band list and
   fy1 the single value used where the grade takes no reduction. */
var mod_strength = new function () {

    /* ── 1. Grade equivalents ── */
    var equiv = [
        { group: 'Rolled Steel for General Structure &middot; KS D 3503' },
        { ks:'SS235', old:'SS330', jis:'SS330', en:'*S235JR', astm:'A283 Gr.C', gb:'Q235' },
        { ks:'SS275', old:'SS400', jis:'SS400', en:'*S275JR', astm:'*A36', gb:'Q235B' },
        { ks:'SS315', old:'SS490', jis:'SS490', en:'between S275 &amp; S355', astm:'A572 Gr.42', gb:'Q355' },
        { ks:'SS410', old:'SS540', jis:'SS540', en:'S420N', astm:'A572 Gr.60', gb:'Q420' },
        { ks:'SS450', old:'SS590', jis:'SS590', en:'*S450J0', astm:'A572 Gr.65', gb:'Q460' },
        { ks:'SS550', old:'-', jis:'-', en:'S550Q', astm:'A514 (partial)', gb:'-' },

        { group: 'Rolled Steel for Welded Structure &middot; KS D 3515' },
        { ks:'SM275', old:'SM400', jis:'SM400 A/B/C', en:'*S275J0/J2', astm:'A36', gb:'Q235B' },
        { ks:'SM355', old:'SM490', jis:'SM490Y / SM520', en:'*S355J0/J2', astm:'*A572 Gr.50 &middot; A992', gb:'Q355' },
        { ks:'SM420', old:'SM490Y &middot; SM520', jis:'SM520 B/C', en:'*S420N/NL', astm:'A572 Gr.60', gb:'Q420' },
        { ks:'SM460', old:'SM570', jis:'*SM570', en:'*S460N/NL', astm:'A572 Gr.65 &middot; A913 Gr.65', gb:'Q460' },

        { group: 'Atmospheric Corrosion Resisting Steel for Welded Structure &middot; KS D 3529' },
        { ks:'SMA275', old:'SMA400W', jis:'SMA400 AW/BW/CW', en:'*S235J0W/J2W', astm:'A242 &middot; A588', gb:'Q235NH' },
        { ks:'SMA355', old:'SMA490W', jis:'SMA490 AW/BW/CW', en:'*S355J0W/J2W/K2W', astm:'*A588 &middot; A709 Gr.50W', gb:'Q355NH' },
        { ks:'SMA460', old:'SMA570W', jis:'SMA570W', en:'-no equivalent grade', astm:'A709 HPS 70W', gb:'Q460NH' },

        { group: 'High-Performance Steel for Bridges &amp; Buildings &middot; KS D 3868 / KS D 5994' },
        { ks:'HSB380', old:'HSB500', jis:'*SBHS400', en:'S420M &middot; S460M', astm:'A709 Gr.50W &middot; HPS 50W', gb:'-' },
        { ks:'HSB460', old:'HSB600', jis:'*SBHS500', en:'*S500Q', astm:'*A709 HPS 70W', gb:'-' },
        { ks:'HSB690', old:'HSB800', jis:'*SBHS700', en:'*S690Q', astm:'*A709 HPS 100W &middot; A514', gb:'Q690' },
        { ks:'HSA650', old:'HSA800', jis:'-Korea-developed', en:'S620Q ~ S690Q', astm:'A514 (approx.)', gb:'-' },

        { group: 'Thermo-Mechanical Control Process (TMCP)' },
        { ks:'SM275-TMC', old:'SM400-TMC', jis:'SM400-TMC', en:'*S275M/ML', astm:'-', gb:'-' },
        { ks:'SM355-TMC', old:'SM490-TMC', jis:'SM490-TMC', en:'*S355M/ML', astm:'-', gb:'-' },
        { ks:'SM420-TMC', old:'SM520-TMC', jis:'SM520-TMC', en:'*S420M/ML', astm:'-', gb:'-' },
        { ks:'SM460-TMC', old:'SM570-TMC', jis:'SM570-TMC', en:'*S460M/ML', astm:'-', gb:'-' }
    ];

    /* ── 2. KDS 14 31 05 Table 3.4-1 — fy bands [t<=16, 16-40, 40-75, 75-100, t>100] ── */
    var kds = [
        { g:'SS235', fy:[235,225,205,205,195], fu:330 },
        { g:'SS275', fy:[275,265,245,245,235], fu:410 },
        { g:'SM275 &middot; SMA275<sup>1)</sup>', fy:[275,265,255,245,235], fu:410 },
        { g:'SS315', fy:[315,305,295,295,275], fu:490 },
        { g:'SM355 &middot; SMA355<sup>1)</sup>', fy:[355,345,335,325,305], fu:490 },
        { g:'SS410', fy:[410,400,'-','-','-'], fu:540 },
        { g:'SM420', fy:[420,410,400,390,380], fu:520 },
        { g:'SS450', fy:[450,440,'-','-','-'], fu:590 },
        { g:'SM460<sup>2)</sup> &middot; SMA460<sup>3)</sup>', fy:[460,450,430,420,'-'], fu:570 },
        { g:'SS550', fy:[550,540,'-','-','-'], fu:690 },

        { group: 'No thickness reduction — High-Performance &amp; TMCP steels' },
        { g:'HSB380 &middot; HSM380<sup>4)</sup>', fy1:380, note:'(HSB: t &le; 100mm)', fu:500 },
        { g:'HSB460', fy1:460, note:'(t &le; 100mm)', fu:600 },
        { g:'HSB690<sup>5)</sup>', fy1:690, note:'(t &le; 80mm)', fu:800 },
        { g:'HSA650<sup>5)</sup>', fy1:650, note:'(t &le; 80mm)', fu:800 },
        { g:'SM275-TMC<sup>6)</sup>', fy1:275, fu:410 },
        { g:'SM355-TMC<sup>6)</sup>', fy1:355, fu:490 },
        { g:'SM420-TMC<sup>6)</sup>', fy1:420, fu:520 },
        { g:'SM460-TMC<sup>6)</sup>', fy1:460, fu:570 }
    ];

    /* ── 3. EN 1993-1-1 Table 3.1 — fy / fu : [t<=40, 40<t<=80] ── */
    var en = [
        { group: 'EN 10025-2 &nbsp;— Non-alloy structural steels' },
        { g:'S235', fy:[235,215], fu:[360,360], ks:'&#8776; SS235' },
        { g:'S275', fy:[275,255], fu:[430,410], ks:'&#8776; SS275 &middot; SM275' },
        { g:'S355', fy:[355,335], fu:[490,470], ks:'&#8776; SM355' },
        { g:'S450', fy:[440,410], fu:[550,550], ks:'&#8776; SS450' },
        { group: 'EN 10025-3 &nbsp;— Normalized (N / NL)' },
        { g:'S275 N/NL', fy:[275,255], fu:[390,370], ks:'&#8776; SM275' },
        { g:'S355 N/NL', fy:[355,335], fu:[490,470], ks:'&#8776; SM355' },
        { g:'S420 N/NL', fy:[420,390], fu:[520,520], ks:'&#8776; SM420' },
        { g:'S460 N/NL', fy:[460,430], fu:[540,540], ks:'&#8776; SM460' },
        { group: 'EN 10025-4 &nbsp;— Thermomechanical rolled (M / ML) = TMCP' },
        { g:'S275 M/ML', fy:[275,255], fu:[370,360], ks:'&#8776; SM275-TMC' },
        { g:'S355 M/ML', fy:[355,335], fu:[470,450], ks:'&#8776; SM355-TMC' },
        { g:'S420 M/ML', fy:[420,390], fu:[520,500], ks:'&#8776; SM420-TMC' },
        { g:'S460 M/ML', fy:[460,430], fu:[540,530], ks:'&#8776; SM460-TMC' },
        { group: 'EN 10025-5 / -6 &nbsp;— Weathering (W) &middot; Quenched &amp; tempered (Q)' },
        { g:'S235 W', fy:[235,215], fu:[360,340], ks:'&#8776; SMA275' },
        { g:'S355 W', fy:[355,335], fu:[490,490], ks:'&#8776; SMA355' },
        { g:'S460 Q/QL/QL1', fy:[460,440], fu:[570,550], ks:'&#8776; SM460' }
    ];

    /* ── 4. ASTM / AISC 360 ── */
    var astm = [
        { group: 'Buildings &amp; general plate' },
        { g:'A36', fyk:'36', fuk:'58&ndash;80', fym:'250', fum:'400&ndash;550', use:'Plate &amp; shapes, general &nbsp;&#8776; SS275' },
        { g:'A572 Gr.42', fyk:'42', fuk:'60', fym:'290', fum:'415', use:'&#8776; SS315' },
        { g:'A572 Gr.50', fyk:'50', fuk:'65', fym:'345', fum:'450', use:'Most common &nbsp;&#8776; SM355' },
        { g:'A572 Gr.55', fyk:'55', fuk:'70', fym:'380', fum:'485', use:'' },
        { g:'A572 Gr.60', fyk:'60', fuk:'75', fym:'415', fum:'520', use:'t &le; 32mm &nbsp;&#8776; SM420' },
        { g:'A572 Gr.65', fyk:'65', fuk:'80', fym:'450', fum:'550', use:'t &le; 32mm &nbsp;&#8776; SM460' },
        { g:'A992', fyk:'50&ndash;65', fuk:'&ge; 65', fym:'345&ndash;450', fum:'450', use:'W-shapes only &nbsp;&#8776; SM355' },
        { g:'A529 Gr.50 / 55', fyk:'50 / 55', fuk:'65&ndash;100', fym:'345 / 380', fum:'450&ndash;620', use:'' },
        { g:'A913 Gr.50/60/65/70', fyk:'50/60/65/70', fuk:'65/75/80/90', fym:'345/415/450/485', fum:'450/520/550/620', use:'QST shapes' },
        { group: 'Bridges &middot; weathering &middot; quenched and tempered' },
        { g:'A588', fyk:'50', fuk:'70', fym:'345', fum:'485', use:'Weathering &nbsp;&#8776; SMA355' },
        { g:'A709 Gr.50W', fyk:'50', fuk:'70', fym:'345', fum:'485', use:'Bridge weathering &nbsp;&#8776; SMA355' },
        { g:'A709 HPS 70W', fyk:'70', fuk:'85&ndash;110', fym:'485', fum:'585&ndash;760', use:'Bridge high-performance &nbsp;&#8776; HSB460' },
        { g:'A709 HPS 100W', fyk:'100', fuk:'110&ndash;130', fym:'690', fum:'760&ndash;895', use:'Bridge high-performance &nbsp;&#8776; HSB690' },
        { g:'A514', fyk:'100', fuk:'110&ndash;130', fym:'690', fum:'760&ndash;895', use:'t &le; 65mm &nbsp;&#8776; HSB690' }
    ];

    /* ── 5. JIS — fy bands [t<=16, 16-40, 40-75, 75-100] ── */
    var jis = [
        { group: 'JIS G3101 &middot; G3106 — General &amp; welded structure' },
        { g:'SS400', fy:[245,235,215,215], fu:'400&ndash;510', ks:'SS275 <span class="na">(lower F<sub>y</sub>)</span>' },
        { g:'SS490', fy:[285,275,255,245], fu:'490&ndash;610', ks:'SS315 <span class="na">(lower F<sub>y</sub>)</span>' },
        { g:'SM400 A/B/C', fy:[245,235,215,215], fu:'400&ndash;510', ks:'SM275 <span class="na">(lower F<sub>y</sub>)</span>' },
        { g:'SM490 A/B/C', fy:[325,315,295,295], fu:'490&ndash;610', ks:'<span class="na">not SM355</span>' },
        { g:'SM490Y A/B', fy:[365,355,335,325], fu:'490&ndash;610', ks:'*SM355' },
        { g:'SM520 B/C', fy:[365,355,335,325], fu:'520&ndash;640', ks:'*SM355' },
        { g:'SM570', fy:[460,450,430,420], fu:'570&ndash;720', ks:'*SM460' },
        { group: 'JIS G3114 — Weathering' },
        { g:'SMA400 W', fy:[245,235,215,215], fu:'400&ndash;540', ks:'SMA275 <span class="na">(lower F<sub>y</sub>)</span>' },
        { g:'SMA490 W', fy:[365,355,335,325], fu:'490&ndash;610', ks:'*SMA355' },
        { g:'SMA570 W', fy:[460,450,430,420], fu:'570&ndash;720', ks:'*SMA460' },
        { group: 'JIS G3140 — Higher yield strength plates for bridges (SBHS, no thickness reduction)' },
        { g:'SBHS400', fy1:400, note:'(t &le; 100)', fu:'&ge; 490', ks:'HSB380' },
        { g:'SBHS500', fy1:500, note:'(t &le; 100)', fu:'&ge; 570', ks:'HSB460' },
        { g:'SBHS700', fy1:700, note:'(t &le; 75)', fu:'&ge; 780', ks:'*HSB690' }
    ];

    /* ── 6. GB/T 1591 ── */
    var gb = [
        { g:'Q235B', fy:235, fu:'370&ndash;500', ks:'SS235 &middot; SM275', en:'S235' },
        { g:'Q355 <span class="sub">(formerly Q345)</span>', fy:355, fu:'470&ndash;630', ks:'SM355', en:'S355' },
        { g:'Q390', fy:390, fu:'490&ndash;650', ks:'-', en:'-' },
        { g:'Q420', fy:420, fu:'520&ndash;680', ks:'SM420', en:'S420' },
        { g:'Q460', fy:460, fu:'550&ndash;720', ks:'SM460', en:'S460' }
    ];

    /* ── 7. What actually differs between the codes ── */
    var caution = [
        { item:'F<sub>y</sub> thickness bands', kds:'5 bands<br><span class="sub">16 / 40 / 75 / 100 / over</span>', en:'2 bands<br><span class="sub">40 / 80</span>', astm:'no reduction', jis:'5 bands<br><span class="sub">same as KDS</span>' },
        { item:'How F<sub>u</sub> is specified', kds:'single minimum', en:'single design value', astm:'range (min&ndash;max)', jis:'range (min&ndash;max)' },
        { item:'Modulus of elasticity E', kds:'210,000 MPa', en:'210,000 MPa', astm:'200,000 MPa<br><span class="sub">29,000 ksi</span>', jis:'205,000 MPa' },
        { item:'Naming basis', kds:'yield strength<br><span class="sub">revised 2016&ndash;2018</span>', en:'yield strength', astm:'ksi grade', jis:'tensile strength' }
    ];

    this.get_EQUIV   = function () { return equiv; };
    this.get_KDS     = function () { return kds; };
    this.get_EN      = function () { return en; };
    this.get_ASTM    = function () { return astm; };
    this.get_JIS     = function () { return jis; };
    this.get_GB      = function () { return gb; };
    this.get_CAUTION = function () { return caution; };

};

/* Builds every card on the Steel Strength page. Named and shaped after
   loadRebarTables() in rebartable_claude.js; helpers stay local because
   this file shares global scope with every other module the page loads. */
function loadStrengthTables() {

    if (!document.getElementById('strength-css')) {
        document.head.insertAdjacentHTML('beforeend', _STRENGTHCSS());
    }

    function fmt(v) {
        if (v === undefined || v === null || v === '' || v === '-') return '<span class="na">&ndash;</span>';
        v = String(v);
        if (v.charAt(0) === '*') return '<span class="eq">' + v.slice(1) + '</span>';
        if (v.charAt(0) === '-') return '<span class="na">' + v.slice(1) + '</span>';
        return v;
    }
    function tds(vals) {
        var out = '', i;
        for (i = 0; i < vals.length; i++) out += '<td>' + fmt(vals[i]) + '</td>';
        return out;
    }
    function card(title, desc, minw, thead, tbody) {
        return '<div class="table-card">'
             +   '<div class="table-card-header">'
             +     '<div class="table-card-title">' + title + '</div>'
             +     '<div class="table-card-desc">' + desc + '</div>'
             +   '</div>'
             +   '<div class="steel-table-wrap">'
             +     '<table class="steel-table" style="min-width:' + minw + 'px;">'
             +       '<thead>' + thead + '</thead><tbody>' + tbody + '</tbody>'
             +     '</table>'
             +   '</div>'
             + '</div>';
    }
    /* one <tr> per record; a record carrying .group becomes a full-width divider */
    function rows(data, ncol, rowFn) {
        var out = '', i, r;
        for (i = 0; i < data.length; i++) {
            r = data[i];
            if (r.group) out += '<tr class="group-row"><td colspan="' + ncol + '">' + r.group + '</td></tr>';
            else out += '<tr>' + rowFn(r) + '</tr>';
        }
        return out;
    }
    /* banded Fy, or one value spanning every band where the grade takes no reduction */
    function fyCells(r, bands) {
        if (r.fy) return tds(r.fy);
        return '<td colspan="' + bands + '">' + r.fy1
             + (r.note ? ' <span class="sub">' + r.note + '</span>' : '') + '</td>';
    }
    function note(html) { return '<div class="table-note">' + html + '</div>'; }

    var m = mod_strength, h = '';

    h += card('1. Grade Equivalents &mdash; KS &amp; Overseas Standards',
          'Current KS symbols follow the same <b>yield-strength</b> naming as EN', 880,
          '<tr><th style="text-align:left;">KS Grade<small>current</small></th>'
        + '<th>Old Symbol<small>before 2016</small></th><th>JIS<small>Japan</small></th>'
        + '<th>EN 10025<small>Europe</small></th><th>ASTM<small>USA</small></th>'
        + '<th>GB/T<small>China</small></th></tr>',
          rows(m.get_EQUIV(), 6, function (r) {
              return '<td>' + r.ks + '</td>' + tds([r.old, r.jis, r.en, r.astm, r.gb]);
          }));

    h += note('&bull; A <span class="eq">shaded</span> entry has essentially the <b>same</b> yield and tensile strength. All others are approximate &mdash; verify the design values directly.<br>'
        + '&bull; <b>A matching JIS name does not mean a matching value.</b> Current KS SM355 (F<sub>y</sub> 355) corresponds to <b>JIS SM490Y / SM520</b> (F<sub>y</sub> 355), <b>not</b> JIS SM490 (F<sub>y</sub> 325). This is the most common error when substituting legacy material or sourcing overseas.<br>'
        + '&bull; The 2016&ndash;2018 KS revision changed grade naming from <b>tensile strength to yield strength</b> (SS400 &rarr; SS275) &mdash; the same system EN 10025 uses for S355.');

    h += card('2. KDS 14 31 05 (Table 3.4-1) &mdash; Korea',
          '<b>Five</b> thickness bands &middot; MPa', 860,
          '<tr><th rowspan="2" style="text-align:left;">Designation</th>'
        + '<th colspan="5">F<sub>y</sub> &mdash; Yield Strength<small>Plate Thickness (mm)</small></th>'
        + '<th rowspan="2">F<sub>u</sub><small>Tensile Strength</small></th></tr>'
        + '<tr><th>t &le; 16</th><th>16 &lt; t<br>&le; 40</th><th>40 &lt; t<br>&le; 75</th>'
        + '<th>75 &lt; t<br>&le; 100</th><th>t &gt; 100</th></tr>',
          rows(m.get_KDS(), 7, function (r) {
              return '<td>' + r.g + '</td>' + fyCells(r, 5) + '<td>' + r.fu + '</td>';
          }));

    h += note('Note 1) SMA275CW, CP &middot; SMA355CW, CP &mdash; applicable thickness 100mm or less &nbsp;&bull;&nbsp;'
        + 'Note 2) SM460B, C &mdash; plates up to 150mm may be produced by agreement between purchaser and manufacturer &nbsp;&bull;&nbsp;'
        + 'Note 3) SMA460W, P &mdash; applicable thickness 100mm or less<br>'
        + 'Note 4) HSM380 &mdash; applicable thickness 40mm or less &nbsp;&bull;&nbsp;'
        + 'Note 5) HSA650, HSB690 &mdash; applicable thickness 80mm or less &nbsp;&bull;&nbsp;'
        + 'Note 6) For thermo-mechanical controlled (TMC) steel, the base value (yield strength for t &le; 16mm) applies with no reduction for thickness. TMC steel used in steel building structures: applicable thickness 80mm or less.');

    h += card('3. EN 1993-1-1 Table 3.1 &mdash; Eurocode 3',
          'Only <b>two</b> thickness bands defined &middot; MPa', 740,
          '<tr><th rowspan="2" style="text-align:left;">Designation</th>'
        + '<th colspan="2">f<sub>y</sub> &mdash; Yield Strength</th>'
        + '<th colspan="2">f<sub>u</sub> &mdash; Tensile Strength</th>'
        + '<th rowspan="2">KS Equivalent</th></tr>'
        + '<tr><th>t &le; 40</th><th>40 &lt; t &le; 80</th><th>t &le; 40</th><th>40 &lt; t &le; 80</th></tr>',
          rows(m.get_EN(), 6, function (r) {
              return '<td>' + r.g + '</td>' + tds([r.fy[0], r.fy[1], r.fu[0], r.fu[1], r.ks]);
          }));

    h += card('4. ASTM / AISC 360 &mdash; USA',
          '<b>No</b> reduction for thickness &middot; graded in ksi', 820,
          '<tr><th rowspan="2" style="text-align:left;">Designation</th>'
        + '<th colspan="2">Original (ksi)</th><th colspan="2">Converted (MPa)</th>'
        + '<th rowspan="2">Use &amp; KS Equivalent</th></tr>'
        + '<tr><th>F<sub>y</sub></th><th>F<sub>u</sub></th><th>F<sub>y</sub></th><th>F<sub>u</sub></th></tr>',
          rows(m.get_ASTM(), 6, function (r) {
              return '<td>' + r.g + '</td><td>' + r.fyk + '</td><td>' + r.fuk + '</td>'
                   + '<td>' + r.fym + '</td><td>' + r.fum + '</td><td>' + (r.use || '') + '</td>';
          }));

    h += card('5. JIS &mdash; Japan',
          '<b>Tensile-strength</b> naming, same as legacy KS &middot; MPa', 820,
          '<tr><th rowspan="2" style="text-align:left;">Designation</th>'
        + '<th colspan="4">F<sub>y</sub> &mdash; Yield Point<small>Plate Thickness (mm)</small></th>'
        + '<th rowspan="2">F<sub>u</sub><small>Tensile Strength</small></th>'
        + '<th rowspan="2">Current KS Equivalent</th></tr>'
        + '<tr><th>t &le; 16</th><th>16&ndash;40</th><th>40&ndash;75</th><th>75&ndash;100</th></tr>',
          rows(m.get_JIS(), 7, function (r) {
              return '<td>' + r.g + '</td>' + fyCells(r, 4)
                   + '<td>' + r.fu + '</td><td>' + fmt(r.ks) + '</td>';
          }));

    h += card('6. GB/T 1591 &mdash; China (reference)',
          'Follows EN &middot; yield-strength naming &middot; MPa', 600,
          '<tr><th style="text-align:left;">Designation</th>'
        + '<th>F<sub>y</sub><small>t &le; 16</small></th><th>F<sub>u</sub></th>'
        + '<th>KS Equivalent</th><th>EN Equivalent</th></tr>',
          rows(m.get_GB(), 5, function (r) {
              return '<td>' + r.g + '</td>' + tds([r.fy, r.fu, r.ks, r.en]);
          }));

    h += card('Before Substituting Across Standards',
          'A matching grade name is not a matching design value', 720,
          '<tr><th style="text-align:left;">Item</th><th>KDS 14 31 05</th>'
        + '<th>EN 1993-1-1</th><th>AISC 360</th><th>JIS</th></tr>',
          rows(m.get_CAUTION(), 5, function (r) {
              return '<td>' + r.item + '</td><td>' + r.kds + '</td><td>' + r.en + '</td>'
                   + '<td>' + r.astm + '</td><td>' + r.jis + '</td>';
          }));

    h += note('&bull; <b>Equivalence depends on thickness.</b> At t = 60mm, KS SM355 = 335 and EN S355 = 335 happen to agree; at t = 90mm, KS gives 325 while EN Table 3.1 is outside its defined range. Compare <b>design values at the actual member thickness</b>, not grade names.<br>'
        + '&bull; <b>E differs by 5%.</b> AISC (200,000) against KDS/EN (210,000) shows up directly in buckling and deflection checks.<br>'
        + '&bull; For steels whose yield and tensile strengths are not defined in Table 3.4-1, use the material strength values given in the relevant KS standard listed in Table 3.1-1.');

    var mount = document.getElementById('strength-mount');
    if (mount) mount.innerHTML = h;
}

function loadRecentUpdates() {
    var container = document.getElementById('recent-updates');
    if (!container) return;
    var typeColors = { 'new': '#10b981', 'feat': '#2563eb', 'fix': '#f59e0b', 'remove': '#ef4444' };
    var typeLabels = { 'new': 'NEW', 'feat': 'FEATURE', 'fix': 'FIX', 'remove': 'REMOVED' };
    fetch('https://macrobim.github.io/design/updates.json?t=' + Date.now())
        .then(function(r) { return r.json(); })
        .then(function(data) {
            if (!data || !data.length) {
                container.innerHTML = '<p style="font-size:13px;color:#64748b;margin:0;">No updates yet.</p>';
                return;
            }
            var html = '';
            data.forEach(function(item) {
                var color = typeColors[item.type] || '#64748b';
                var label = typeLabels[item.type] || item.type.toUpperCase();
                html += '<div style="display:flex;align-items:flex-start;gap:12px;padding:10px 0;border-bottom:1px solid #e0e7f1;">'
                    + '<span style="font-size:12px;color:#94a3b8;min-width:70px;padding-top:2px;">' + item.date + '</span>'
                    + '<span style="width:8px;height:8px;border-radius:50%;background:' + color + ';margin-top:6px;flex-shrink:0;"></span>'
                    + '<div style="flex:1;">'
                    + '<span style="font-size:13px;font-weight:600;color:#0f172a;">' + item.title + '</span>'
                    + ' <span style="font-size:10px;font-weight:600;padding:2px 8px;border-radius:4px;background:' + color + '18;color:' + color + ';margin-left:6px;">' + label + '</span>'
                    + (item.desc ? '<p style="font-size:12px;color:#64748b;margin:4px 0 0;line-height:1.5;">' + item.desc + '</p>' : '')
                    + '</div></div>';
            });
            container.innerHTML = html;
        })
        .catch(function() {});
}
