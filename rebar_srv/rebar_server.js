/*  rebar_server.js — REBAR (서버 엔진) 공개 UI. macroRebar/web/app.js(PSCBOX 격벽 서버판)를 바탕으로
 *  **표준 I/T 거더**(AASHTO III·IV, PCI BT-54·63·72 · 엑셀 poly 다각형)를 같은 창(엑셀 · 2D · 3D · 철근표)에서 다룬다.
 *  계산은 전부 서버(rebar_api.php — 비공개 PHP: J-field seat1 · J 종방향 절곡부 주머니). 이 파일은 그리기만.
 *  I/T 시트 행 : section | KEY · poly | x,y;… · cover · auto | corner | d_s | d_l | ctc · verify | N | ±xy | ±rot | seed
 *
 *  (아래는 원본 app.js 머리말)
 *  app.js — PSCBOX DIAPHRAGM 공개 UI (원본 입력 화면 + 숨은 서버 엔진).
 *
 *  원본 bim_pscbox_diaphragm_test.js 의 입력 UI(치수칸·커버·단면타입·개구부 카드·
 *  철근 표)를 그대로 재현하되, 계산(단면 기하·철근 배치)은 하지 않는다 —
 *  입력을 모아 시트 행으로 만들어 rebar_api.php(서버 /config 숨은 엔진)로 보내고,
 *  돌려받은 좌표만 Konva 로 그린다. 알고리즘은 브라우저에 한 줄도 없다.
 *
 *  서버 contract :  POST rebar_api.php  { sheet:[[cell,...],...] }
 *    → { ok, section:{outer,cells,openings,ducts,dims}, bars2d, lbars2d, hoops, mesh2d, anim, hoopAnim, log }
 */
(function () {
  'use strict';
  var API = '/rebar_api.php';   // 절대경로 — /dev/ 처럼 하위 경로에서 열려도 루트의 서버 입구로

  // ── 치수 스키마 (adefs_box12cell: key, 기본값, 라벨?) · 공개 UI 데이터 (알고리즘 아님) ──
  var ADEFS = [
    ['TH', 3000], ['SLL', 2, 'SLL (%)'], ['SLR', -2, 'SLR (%)'], ['SLB', 0, 'SLB (%)'],
    ['WL', 6800], ['WTL', 4500], ['WCAL1', 1000], ['WCAL2', 1000], ['WR', 6800], ['WTR', 4500], ['WCAR1', 1000], ['WCAR2', 1000],
    ['TCAL', 250], ['TCAL1', 600], ['TCAL2', 350], ['TCAR', 250], ['TCAR1', 600], ['TCAR2', 350],
    ['TTS', 280], ['WTHUL1', 600], ['WTHUL2', 600], ['TTHL1', 800], ['TTHL2', 480],
    ['WTCHUL1', 500], ['WTCHUL2', 500], ['TTHCL1', 700], ['TTHCL2', 450], ['WTCHUR1', 500], ['WTCHUR2', 500], ['TTHCR1', 700], ['TTHCR2', 450],
    ['WTHUR1', 600], ['WTHUR2', 600], ['TTHR1', 800], ['TTHR2', 480],
    ['TWEBL', 450], ['TWEBC', 350], ['TWEBR', 450],
    ['WBL', 3800], ['WBR', 3800], ['TBEL', 600], ['TBER', 600], ['TBS', 300],
    ['WBHUL1', 500], ['WBHUL2', 500], ['TBHL1', 750], ['TBHL2', 450],
    ['WBCHUL1', 400], ['WBCHUL2', 400], ['TBHCL1', 650], ['TBHCL2', 420], ['WBCHUR1', 400], ['WBCHUR2', 400], ['TBHCR1', 650], ['TBHCR2', 420],
    ['WBHUR1', 500], ['WBHUR2', 500], ['TBHR1', 750], ['TBHR2', 450],
    ['R_WTL', 300, 'R_WTL (0, if not necessary)'], ['R_WTR', 300, 'R_WTR (0, if not necessary)'],
    ['R_WTIL', 300, 'R_WTIL (0, if not necessary)'], ['R_WTIR', 300, 'R_WTIR (0, if not necessary)'],
    ['R_WBL', 300, 'R_WBL (0, if not necessary)'], ['R_WBR', 300, 'R_WBR (0, if not necessary)']
  ];
  var DIM_LAYOUT = [
    { t: 'single', l: 'TH' }, { t: 'free', l: 'SLL', r: 'SLR' }, { t: 'single', l: 'SLB' },
    { t: 'single', l: 'TTS' }, { t: 'single', l: 'TBS' },
    { t: 'sym', l: 'WL', r: 'WR' }, { t: 'sym', l: 'WTL', r: 'WTR' }, { t: 'sym', l: 'WBL', r: 'WBR' },
    { t: 'sym', l: 'WCAL1', r: 'WCAR1' }, { t: 'sym', l: 'WCAL2', r: 'WCAR2' },
    { t: 'sym', l: 'WTHUL1', r: 'WTHUR1' }, { t: 'sym', l: 'WTHUL2', r: 'WTHUR2' },
    { t: 'sym', l: 'WBHUL1', r: 'WBHUR1' }, { t: 'sym', l: 'WBHUL2', r: 'WBHUR2' },
    { t: 'sym', l: 'TCAL', r: 'TCAR' }, { t: 'sym', l: 'TCAL1', r: 'TCAR1' }, { t: 'sym', l: 'TCAL2', r: 'TCAR2' },
    { t: 'sym', l: 'TTHL1', r: 'TTHR1' }, { t: 'sym', l: 'TTHL2', r: 'TTHR2' },
    { t: 'sym', l: 'TBHL1', r: 'TBHR1' }, { t: 'sym', l: 'TBHL2', r: 'TBHR2' },
    { t: 'sym', l: 'TBEL', r: 'TBER' }, { t: 'sym', l: 'TWEBL', r: 'TWEBR' },
    { t: 'sym', l: 'R_WTL', r: 'R_WTR' }, { t: 'sym', l: 'R_WTIL', r: 'R_WTIR' }, { t: 'sym', l: 'R_WBL', r: 'R_WBR' },
    { t: 'group', label: '2 Cell only' },
    { t: 'sym', l: 'WTCHUL1', r: 'WTCHUR1' }, { t: 'sym', l: 'WTCHUL2', r: 'WTCHUR2' },
    { t: 'sym', l: 'WBCHUL1', r: 'WBCHUR1' }, { t: 'sym', l: 'WBCHUL2', r: 'WBCHUR2' },
    { t: 'sym', l: 'TTHCL1', r: 'TTHCR1' }, { t: 'sym', l: 'TTHCL2', r: 'TTHCR2' },
    { t: 'sym', l: 'TBHCL1', r: 'TBHCR1' }, { t: 'sym', l: 'TBHCL2', r: 'TBHCR2' },
    { t: 'single', l: 'TWEBC' }
  ];
  var OPEN_DEF = { shape: 'HEX', B: 800, H: 1000, CTTX: 150, CTTY: 200, CTBX: 150, CTBY: 150, X: 0, Y: 500 };
  var SEG_DEF = 20000, DIA_DEF = 2000;
  //  3D 뷰 모듈(공개, 엔진 없음 — 서버 2D 결과를 교축 z 로 편다). jsDelivr 로 받는다.
  //  호스트 페이지가 window.PSC_BASE(= 커밋 고정 jsDelivr 베이스)를 주면 3D 모듈도 같은 버전으로.
  var MOD3D = 'https://macrobim.github.io/design/rebar_srv/bim_pscboxdia_3d.js?v=20261209';   // 모듈을 고치면 올린다 (Pages 캐시 10분)
  //  I/T 표준 단면 (서버 카탈로그 키) — 그리기용 이름표만
  var GIRDERS = [['AASHTO_IV', 'AASHTO Type IV (I)'], ['AASHTO_III', 'AASHTO Type III (I)'],
                 ['FDOT_FIB36', 'FDOT FIB-36 (T 벌브, 표준도)'], ['FDOT_FIB54', 'FDOT FIB-54 (T 벌브, 표준도)'], ['FDOT_FIB72', 'FDOT FIB-72 (T 벌브, 표준도)'], ['FDOT_FIB96', 'FDOT FIB-96 (T 벌브, 표준도)']];
  var _secMode = 'AASHTO_IV', _polyRow = null;   // 'PSCBOX' | 카탈로그 키 | 'POLY' | 'EX_T' · 'EX_I' · 'EX_B'
  //  예제 — **같은 철근 행**을 단면 형식 세 가지에 그대로 (높이 2500 만 같다). 입력 데이터일 뿐, 계산은 서버.
  var EX_SECS = {
    EX_T: ['예제 · T형보 (복부 500)', '-1025,2500 ; -1025,2250 ; -250,2250 ; -250,0 ; 250,0 ; 250,2250 ; 1025,2250 ; 1025,2500'],
    EX_I: ['예제 · I거더 (복부 300)', '-700,2500 ; -700,2300 ; -150,2150 ; -150,450 ; -400,250 ; -400,0 ; 400,0 ; 400,250 ; 150,450 ; 150,2150 ; 700,2300 ; 700,2500'],
    EX_B: ['예제 · 박스 복부 한 개 (복부 450 · 기울기 6 %)', '-1025,2500 ; -1025,2250 ; -351,2100 ; -225,0 ; 1025,0 ; 1025,250 ; 525,250 ; 201,400 ; 96,2150 ; 396,2250 ; 1025,2250 ; 1025,2500']
  };
  //  덕트 사이 헌치 철근 — 보고서 「강연선 위치별 헌치 철근의 변화」 Type A ~ F 를 본뜸 (박스 하부 모서리 · 기운 복부 · 덕트 2열 × 3줄).
  //  보고서에 치수가 없어 덕트 좌표는 가정값. 헌치 철근 H1 의 수평 다리는 면에 붙지 않는다(nors 0) : 덕트가 미는 장만으로 틈을 찾는다.
  //  형식마다 다른 입력 = 덕트 줄 높이 + 수평 다리의 어림값 둘(시작 높이 y0 · 길이 a). 정확한 높이는 넣지 않는다.
  var EX_OWN = {}, EX_DESC = {};
  var EX_DT = {
    A: { rows: [250, 370, 540], y0: 420, a: 590, note: '아래 두 줄이 붙고 그 위로 지남' },
    B: { rows: [290, 410, 580], y0: 450, a: 510, note: 'A 에서 강연선이 40 올라감' },
    C: { rows: [250, 370, 600], y0: 560, a: 410, note: '틈이 넓고 윗줄 바로 아래로 지남' },
    D: { rows: [290, 410, 640], y0: 600, a: 500, note: 'C 에서 강연선이 40 올라감' },
    E: { rows: [250, 420, 540], y0: 380, a: 770, note: '위 두 줄이 붙고 그 아래로 지남' },
    F: { rows: [290, 460, 580], y0: 400, a: 690, note: 'E 에서 강연선이 40 올라감' }
  };
  Object.keys(EX_DT).forEach(function (t) {
    var d = EX_DT[t], k = 'EX_D' + t, rows = [['seat1', 'off']];
    d.rows.forEach(function (y, i) { [-70, 70].forEach(function (dx, j) { rows.push(['duct', 'T' + (i * 2 + j + 1), 'circ', '100', '', String(Math.round((582.5 - 0.3 * y) / 2 + dx)), String(y), 'abs', '10', '']); }); });
    rows.push(['trebar', 'OL', '11', '16', '60,60,0', '', 'a:1300,b:1500', '', '', '', '', '', '0']);
    rows.push(['trebar', 'H1', '23', '16', '460,' + (d.y0 + 350) + ',90', '', 'a:' + d.a + ',b:700,c:600', 'a:-26.565,b:26.565', 'a:0,b:-1', '', '', '', '1']);
    rows.push(['lrebar', 'LW', '16', '6', '0,800,90', '-600,600', '1', '200', '400', '100', '0', '']);
    rows.push(['lrebar', 'LI', '16', '4', '380,1050,90', '-400,400', '-1', '200', '400', '100', '0', '']);
    rows.push(['lrebar', 'LS', '16', '8', '1000,90,0', '-800,800', '-1', '200', '400', '100', '0', '']);
    EX_SECS[k] = ['예제 · 덕트 사이 헌치 철근 Type ' + t + ' (' + d.note + ')', '-225,1500 ; 0,0 ; 2000,0 ; 2000,250 ; 1100,250 ; 500,550 ; 357.5,1500'];
    EX_OWN[k] = rows;
    EX_DESC[k] = '예제 — 덕트 사이 헌치 철근 Type ' + t + '. 헌치 철근 H1 의 수평 다리는 높이 ' + d.y0 + ' 에서 덕트에 걸친 채 시작한다(점선). [계산] 뒤 과정을 보면 덕트 줄 사이 틈으로 들어가 선다. Type 을 바꾸면 덕트 줄 높이가 바뀐다';
  });
  //  절곡부(갈고리) 안 종방향 철근 — 복부 상단 · 하부 헌치부만 잘라 확대한 상세 단면.
  //  종방향 줄은 간격대로 놓인 어림 자리에서 시작하고, 절곡부 가까이 있는 철근이 꺾임 안쪽으로 끌려 들어간다.
  EX_SECS.EX_PT = ['예제 · 절곡부 안 종방향 철근 — 복부 상단 상세', '-500,600 ; -500,380 ; -250,280 ; -250,0 ; 250,0 ; 250,280 ; 500,380 ; 500,600'];
  EX_OWN.EX_PT = [
    ['seat1', 'off'],
    ['trebar', 'T1', '1', '16', '0,560,0', '', 'a:850', '', '', '', '', '', '0'],
    ['trebar', 'CAP', '21', '16', '0,540,180', '', 'a:300,b:380,c:300', '', '', '', '', '', '1'],
    ['lrebar', 'LT', '25', '5', '0,490,0', '-200,200', '1', '60', '90', '30', '0', ''],
    ['lrebar', 'LO', '25', '2', '-150,150,90', '-100,100', '1', '120', '240', '60', '0', ''],
    ['lrebar', 'LI', '25', '2', '150,150,90', '-100,100', '-1', '120', '240', '60', '0', '']
  ];
  EX_SECS.EX_PB = ['예제 · 절곡부 안 종방향 철근 — 하부 헌치부 상세', '0,600 ; 0,0 ; 900,0 ; 900,220 ; 700,220 ; 500,340 ; 500,600'];
  EX_OWN.EX_PB = [
    ['seat1', 'off'],
    ['trebar', 'OL', '11', '16', '60,60,0', '', 'a:500,b:750', '', '', '', '', '', '0'],
    ['trebar', 'U', '21', '16', '250,60,0', '', 'a:450,b:400,c:350', '', '', '', '', '', '1'],
    ['lrebar', 'LS', '25', '6', '450,110,0', '-400,400', '-1', '130', '260', '65', '0', ''],
    ['lrebar', 'LW', '25', '2', '110,350,90', '-150,150', '1', '150', '300', '75', '0', '']
  ];
  //  슬래브 · 기초 — 슬래브를 위아래로 꿰뚫는 매입물(관 · 슬리브 — 단면에서는 세로 띠)을 먼저 놓는다 (사용자 2026-12-09).
  //  점철근 두 줄은 **슬래브 가운데 높이**에서 150 간격으로 시작해, 한 줄은 하연으로 · 한 줄은 상연으로 끌려가 앉고, 매입물과 겹치는 철근은 옆으로 밀려난다.
  //  **매입물과 겹치는 철근만 움직인다** (줄마다 13개 가운데 3개) — 최소 간격을 50 으로 두어 이웃은 제자리에 남는다 (사용자 「간섭되는 부분만 이동해야지」).
  //  최소 간격을 간격(150)에 가깝게 주면(예 135) 이웃들도 차례로 물러난다.  줄마다 : 13개 · 간격 150 · 최소 50 · 최대 300.
  //  매입물 셋(폭 100 · 160 · 80, 순간격 10)의 자리 · 폭은 가정값이다.  사각 매입물을 철근이 피하는 것은 서버 엔진 2026-12-09 판부터다.
  EX_SECS.EX_SE = ['예제 · 슬래브를 꿰뚫는 매입물 — 점철근이 가운데에서 상 · 하연으로 가며 비켜남', '0,350 ; 0,0 ; 2100,0 ; 2100,350'];
  EX_OWN.EX_SE = [
    ['seat1', 'off'],
    ['duct', 'E1', 'rect', '100', '450', '756', '175', 'abs', '10', ''], ['duct', 'E2', 'rect', '160', '450', '1362', '175', 'abs', '10', ''], ['duct', 'E3', 'rect', '80', '450', '1806', '175', 'abs', '10', ''],
    ['lrebar', 'LB', '16', '13', '1050,175,0', '-900,900', '-1', '150', '200', '100', '0', ''],
    ['lrebar', 'LT', '16', '13', '1050,175,180', '-900,900', '-1', '150', '200', '100', '0', '']
  ];
  EX_DESC.EX_SE = '예제 — 슬래브를 위아래로 꿰뚫는 매입물(세로 띠 셋)을 먼저 놓았다. 점철근 두 줄은 슬래브 가운데 높이에서 150 간격으로 시작한다. [계산] 뒤 [과정] 을 보면 한 줄은 하연으로, 한 줄은 상연으로 끌려가 앉고, 매입물과 겹치는 철근 셋이 옆으로 밀려난다(750 → 688 · 1350 → 1264 · 1800 → 1748). 간격은 150 · 최소 100 · 최대 200 이다 — 밀려난 철근 때문에 이웃과의 간격이 최소보다 좁아진 쪽은 최소가 될 만큼만 물러나고(600 → 588), 최대보다 벌어진 쪽은 최대가 될 만큼만 따라온다(900 → 888). 그 밖의 철근은 제자리다. 방법을 「파라메트릭」으로 바꾸면 그 셋이 매입물과 겹친 채로 남는다';
  EX_DESC.EX_PT = '예제 — 절곡부 안 종방향 철근 (복부 상단만 확대). 윗줄 종방향 5개는 60 간격으로 놓인 자리에서 시작한다. [계산] 뒤 과정을 보면 양 끝 철근이 ∩ 철근의 꺾임 안쪽으로 끌려 들어간다(±120 → ±162). 간격은 60 · 최소 30 · 최대 90 이다 — 끝 철근이 끌려가 이웃과의 간격이 102 로 벌어지므로, 이웃은 최대(90)가 될 만큼만 따라간다(±60 → ±72). 가운데 철근은 제자리다';
  EX_DESC.EX_PB = '예제 — 절곡부 안 종방향 철근 (하부 헌치부만 확대). 밑줄 종방향 6개는 130 간격으로 놓인 자리에서 시작한다. [계산] 뒤 과정을 보면 꺾임 가까이 있는 철근 둘이 바깥 L · U 철근의 꺾임 안쪽으로 끌려 들어간다';
  var EX_ROWS = [
    ['seat1', 'off'],
    ['duct', 'P1', 'circ', '90', '', '0', '500', 'abs', '20', ''],
    ['duct', 'P2', 'circ', '90', '', '0', '700', 'abs', '20', ''],
    ['duct', 'P3', 'circ', '90', '', '0', '900', 'abs', '20', ''],
    ['trebar', 'T1', '1', '13', '0,2350,0', '', 'a:1200', '', '', '', '', '', '0'],
    ['trebar', 'CAP', '21', '13', '0,2440,180', '', 'a:1500,b:250,c:1500', '', '', '', '', '', '1'],
    ['trebar', 'U', '21', '13', '0,300,0', '', 'a:1300,b:250,c:1300', '', '', '', '', '', '2'],
    ['lrebar', 'LB', '16', '3', '0,350,0', '-100,100', '-1', '80', '160', '40', '0', ''],
    ['lrebar', 'LT', '16', '3', '0,2410,0', '-100,100', '1', '80', '160', '40', '0', ''],
    ['lrebar', 'LO', '16', '8', '-90,1250,90', '-800,800', '1', '200', '400', '100', '0', ''],
    ['lrebar', 'LI', '16', '8', '90,1250,90', '-800,800', '-1', '200', '400', '100', '0', '']
  ];
  //  파라메트릭 전용 입력 — 조각마다 놓이는 면 번호(면 k = 외곽 꼭짓점 k → k+1). **단면 형식마다 다시 지정해야 한다.**
  var EX_PARAM = {
    EX_T: { T1: '7', CAP: '4;7;2', U: '2;3;4', LB: '3', LT: '7', LO: '2', LI: '4' },
    EX_I: { T1: '11', CAP: '8;11;2', U: '2;5;8', LB: '5', LT: '11', LO: '2', LI: '8' },
    EX_B: { T1: '11', CAP: '7;11;2', U: '2;3;7', LB: '3', LT: '11', LO: '2', LI: '7' }
  };
  EX_PARAM.EX_PT = { T1: '7', CAP: '4;7;2', LT: '7', LO: '2', LI: '4' };
  EX_PARAM.EX_PB = { OL: '0;1', U: '0;1;5', LS: '1', LW: '0' };
  EX_PARAM.EX_SE = { LB: '1', LT: '3' };   // 아랫줄 = 밑면, 윗줄 = 윗면 — 면 → 교점 식에는 매입물이 없다(겹친 채 등간격)
  Object.keys(EX_DT).forEach(function (t) { EX_PARAM['EX_D' + t] = { OL: '0;1', LW: '0', LI: '5', LS: '1' }; });   // H1 은 수평 다리가 놓일 면이 없다 — 면 → 교점 식으로는 정할 수 없다
  function exRows() { var pm = EX_PARAM[_secMode] || {}; return (EX_OWN[_secMode] || EX_ROWS).concat(Object.keys(pm).map(function (id) { return ['param', id, pm[id]]; })); }
  var _exData = false;                           // _excelData 가 예제 행인가 (사용자가 올린 엑셀이 아님)
  var _paraPage = false;                         // REBAR PARA 메뉴 = 파라메트릭 화면 (교점을 계산해 잇는다 — 움직임 없음)
  function method() { var m = el('g_method'); return m ? m.value : (_paraPage ? 'param' : 'j'); }
  function isEx() { return !!EX_SECS[_secMode]; }
  function isPoly() { return _secMode === 'POLY' || isEx(); }
  var OP_SHAPES = [['RECT', 'Rectangle'], ['HEX', 'Hexagon'], ['OCT', 'Octagon']];

  // ── 상태 ──
  var stage, layer, barLayer, elevStage, elevLayer, animTimer = null, elevTimer = null;
  var _excelData = null, _last = null, _busy = false, _queued = null, _curT = null;
  //  2D 뷰(줌/팬) — 스테이지를 스케일하지 않고 **다시 그린다**. 그래서 선 두께가
  //  같이 커지지 않고(외곽선은 크리스프 2px 유지) 간격·철근만 커진다 = CAD 식 줌.
  var _view = { k: 1, dx: 0, dy: 0 };

  function el(id) { return document.getElementById(id); }
  function val(id) { var e = el(id); return e ? e.value : ''; }
  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  // ── UI 조립 ───────────────────────────────────────────────────────────────
  var defByKey = {}, lblByKey = {};
  ADEFS.forEach(function (d) {
    defByKey[d[0]] = String(d[1]);
    lblByKey[d[0]] = ((d.length > 2) ? d[2] : d[0]).replace('(0, if not necessary)', '<small>(0=X)</small>');
  });
  function dimInput(key, extra) {
    return '<input type="text" spellcheck="false" class="form-input" id="' + key + '_s" value="' + esc(defByKey[key]) + '" onchange="PXR.redraw()"' + (extra || '') + '>';
  }
  function dimRowsHTML() {
    return DIM_LAYOUT.map(function (it) {
      if (it.t === 'group') return '<tr class="px-2cell-hdr"><td colspan="5">' + it.label + '</td></tr>';
      if (it.t === 'single') return '<tr><td class="px-dim">' + lblByKey[it.l] + '</td><td>' + dimInput(it.l) + '</td><td class="px-symc"></td><td class="px-dim"></td><td></td></tr>';
      if (it.t === 'free') return '<tr><td class="px-dim">' + lblByKey[it.l] + '</td><td>' + dimInput(it.l) + '</td><td class="px-symc"></td>' +
        '<td class="px-dim">' + lblByKey[it.r] + '</td><td>' + dimInput(it.r) + '</td></tr>';
      return '<tr><td class="px-dim">' + lblByKey[it.l] + '</td>' +
        '<td><input type="text" spellcheck="false" class="form-input" id="' + it.l + '_s" value="' + esc(defByKey[it.l]) + '" ' +
        'oninput="PXR.onSymLeft(\'' + it.l + '\',\'' + it.r + '\')" onchange="PXR.redraw()"></td>' +
        '<td class="px-symc"><input type="checkbox" id="asym_' + it.r + '" title="Check to enter the right side independently (asymmetric)" ' +
        'onchange="PXR.onAsymToggle(\'' + it.l + '\',\'' + it.r + '\',this.checked)"></td>' +
        '<td class="px-dim">' + lblByKey[it.r] + '</td>' +
        '<td><input type="text" spellcheck="false" class="form-input" id="' + it.r + '_s" value="' + esc(defByKey[it.l]) + '" disabled onchange="PXR.redraw()"></td></tr>';
    }).join('');
  }
  //  Opening 입력칸 (오른쪽 열 — 치수표 아래) : shape·B·H·코너컷·위치
  function openingInputsHTML() {
    function orow(k, label, hint, v) {
      return '<div class="op-row"><span>' + label + (hint ? ' <i>' + hint + '</i>' : '') + '</span>' +
        '<input type="text" spellcheck="false" id="op1_' + k + '" value="' + v + '" onchange="PXR.redraw()"></div>';
    }
    var opts = OP_SHAPES.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === OPEN_DEF.shape ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('');
    return '<div class="op-fields">' +
      '<div class="op-row"><span>Shape</span><select id="op1_shape" onchange="PXR.redraw()">' + opts + '</select></div>' +
      orow('B', 'B', 'width', OPEN_DEF.B) + orow('H', 'H', 'height at centre', OPEN_DEF.H) +
      '<div class="op-sub">Corner cut</div>' +
      orow('CTTX', 'Cttx', '', OPEN_DEF.CTTX) + orow('CTTY', 'Ctty', '', OPEN_DEF.CTTY) +
      orow('CTBX', 'Ctbx', '', OPEN_DEF.CTBX) + orow('CTBY', 'Ctby', '', OPEN_DEF.CTBY) +
      '<div class="op-sub">Position</div>' +
      orow('X', 'X', 'from centre', OPEN_DEF.X) + orow('Y', 'Y', 'from slab top', OPEN_DEF.Y) +
      '</div>';
  }
  //  Dimension 카드 안 Opening 섹션 : 제목+고려 체크박스 → (체크 시) 3칸: 구멍상세 · 단면내 위치 · 입력태그
  function openingSectionHTML() {
    //  원본 pscbox-ui.css 의 기존 클래스 그대로 — op-wrap + 3칸(op-view, 각 1/3) 동일 너비.
    //  그림칸은 16:9, 세 칸 모두 같은 폭.
    var box169 = 'aspect-ratio:16/9;display:flex;align-items:center;justify-content:center;overflow:hidden;';
    var box169col = 'aspect-ratio:16/9;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:6px;overflow:hidden;';
    return '      <div style="margin-top:16px;border-top:1px dashed var(--hair,#e2e8f0);padding-top:12px;">' +
      '        <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:10px;">' +
      '          <span class="draw-card-title">OPENING</span>' +
      '          <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;color:#334155;cursor:pointer;font-weight:500;"><input type="checkbox" id="opConsider" checked onchange="PXR.onOpConsider()"> 고려 (consider)</label>' +
      '          <span class="draw-card-desc" style="margin:0;">셀당 하나 · 2 Cell 은 중심에서 &#8723;X 로 양쪽에. RECT/HEX/OCT · Y 는 하부슬래브 상단 기준.</span>' +
      '        </div>' +
      '        <div class="op-wrap" id="openingBody">' +
      '          <div class="op-view"><h4>구멍상세 (hole detail)</h4><div id="op_detail" style="' + box169col + '"></div></div>' +
      '          <div class="op-view"><h4>단면내 위치 (diaphragm face)</h4><div id="op_face" style="' + box169 + '"></div></div>' +
      '          <div class="op-view"><h4>입력태그 (inputs)</h4><div style="padding:11px 12px;">' + openingInputsHTML() + '</div></div>' +
      '        </div>' +
      '      </div>';
  }
  //  I/T 거더 입력 (표준 단면) — 서버로 section · cover · auto · verify 행을 보낸다
  function girderPanelHTML() {
    var inp = function (id, v, w) { return '<input type="text" spellcheck="false" class="form-input" id="' + id + '" value="' + v + '" onchange="PXR.redraw()" style="width:' + (w || 70) + 'px">'; };
    return '<div id="girderPanel" class="px-radio px-optrow" style="flex-wrap:wrap;gap:8px 18px;">' +
      '  <div class="px-opthalf" style="flex:0 0 auto;white-space:nowrap;"><b>Cover (mm) :</b> ' + inp('g_cover', 40) + '</div>' +
      '  <div class="px-opthalf" style="flex:0 0 auto;white-space:nowrap;"><b>자동 철근 :</b>' +
      '    <label><input type="checkbox" id="g_auto" checked onchange="PXR.redraw()"> 모서리 횡방향 + 면마다 종방향</label>' +
      '    d<sub>s</sub> ' + inp('g_ds', 13, 50) + ' d<sub>l</sub> ' + inp('g_dl', 16, 50) + ' ctc ' + inp('g_ctc', 150, 60) + '</div>' +
      '  <div class="px-opthalf" style="flex:0 0 auto;white-space:nowrap;"><b>검증 :</b>' +
      '    <label><input type="checkbox" id="g_verify" checked onchange="PXR.redraw()"> 파라메트릭 정답 비교</label>' +
      '    N ' + inp('g_n', 20, 46) + ' ±xy ' + inp('g_jxy', 25, 46) + ' ±° ' + inp('g_jr', 5, 40) + '</div>' +
      '  <div class="px-opthalf" style="flex:0 0 auto;white-space:nowrap;"><b>방법 :</b> ' +
      '    <select id="g_method" onchange="PXR.setMethod()" style="font:inherit;font-size:13px;padding:3px 6px;border:1px solid #cbd5e1;border-radius:6px;">' +
      '      <option value="param"' + (_paraPage ? ' selected' : '') + '>파라메트릭 (면 지정 → 교점 계산)</option>' +
      '      <option value="j"' + (_paraPage ? '' : ' selected') + '>CAF (시작 자리 → 스스로 자리 잡음)</option>' +
      '      <option value="both">둘 겹쳐 보기</option></select></div>' +
      '  <div class="px-opthalf" style="flex:0 0 auto;white-space:nowrap;"><b>덕트 :</b>' +
      '    <label><input type="checkbox" id="g_duct" checked onchange="PXR.redraw()"> duct 행을 넣는다 (끄면 덕트 없이)</label></div>' +
      '  <div class="draw-card-desc" style="flex:1 1 100%;margin:0;">엑셀에 <b>trebar · lrebar</b> 행이 있으면 자동 철근 대신 그 행을 서버 J 엔진으로 푼다. <b>section | KEY</b> · <b>poly | x,y;…</b> 행으로 단면을 바꿀 수 있다. Section 의 <b>예제</b> 세 가지는 아래 REBAR 표의 <b>같은 행</b>을 단면만 바꿔 푼다.</div>' +
      '</div>';
  }
  function isGirder() { return _secMode !== 'PSCBOX'; }
  function syncSectionUI() {
    var g = isGirder();
    var gp = el('girderPanel'), bp = el('boxPanel'), dd = el('pxDimDesc'), ss = el('pxSecSel');
    if (gp) gp.style.display = g ? '' : 'none';
    if (bp) bp.style.display = g ? 'none' : '';
    if (ss) {
      //  목록에 없는 단면(REBAR PARA 에서 엑셀을 올렸을 때)은 그때만 한 줄 넣는다
      if (!ss.querySelector('option[value="' + _secMode + '"]')) { var op = document.createElement('option'); op.value = _secMode; op.textContent = _secMode === 'POLY' ? '엑셀 poly (올린 파일의 단면)' : _secMode === 'PSCBOX' ? '엑셀 PSCBOX (올린 파일)' : '엑셀 : ' + _secMode; ss.appendChild(op); }
      ss.value = _secMode;
    }
    if (dd) dd.textContent = (isEx() && EX_DESC[_secMode] && !(_paraPage && method() === 'param')) ? EX_DESC[_secMode] : (isEx() && _paraPage) ? '파라메트릭 — 조각마다 놓일 면을 지정(REBAR 표의 param 행)하면 그 면을 안으로 민 선의 교점을 이어 그린다. 단면 형식이 바뀌면 param 행을 다시 지정' : isEx() ? '예제 — 같은 철근 행(아래 REBAR 표)을 T형보 · I거더 · 박스 복부에 그대로. Section 만 바꿔 [계산]' : g ? '표준 I/T 거더 — 서버 엔진(J-field · J 종방향 절곡부 주머니)이 철근을 앉힌다' : 'PSC box girder — 1 / 2 cell · 서버 엔진이 단면·철근을 계산';
    var vc = el('verifyCard'); if (vc && !g) vc.style.display = 'none';
    var c3 = el('cap3d'); if (c3) c3.innerHTML = g ? '3D &mdash; GIRDER' : '3D &mdash; DIAPHRAGM';
  }
  function f2(v) { return (v == null || !isFinite(v)) ? '-' : (Math.round(v * 100) / 100).toFixed(2); }
  function f1(v) { return (v == null || !isFinite(v)) ? '-' : (Math.round(v * 10) / 10).toFixed(1); }
  function renderVerify(data) {
    var card = el('verifyCard'), body = el('verifyBody'); if (!card || !body) return;
    var v = data && data.verify;
    var ttl = card.querySelector('.draw-card-title'), dsc = card.querySelector('.draw-card-desc');
    if (!v && data && data.pcmp) { card.style.display = ''; if (ttl) ttl.textContent = 'PARAMETRIC'; if (dsc) dsc.textContent = '파라메트릭 (면 지정 → 교점) 과 CAF (면 지정 없음) 의 좌표 차이'; body.innerHTML = pcmpHTML(data.pcmp, noParamIds(data)); return; }
    if (!v) { card.style.display = 'none'; return; }
    card.style.display = '';
    if (ttl) ttl.textContent = 'VERIFY'; if (dsc) dsc.textContent = '(a) 파라메트릭 정답 vs (c) J — 서버가 같은 단면을 세 방법으로 (APF 는 정답을 목표점으로 받음)';
    var errs = (v.J && v.J.err) || {}, nB = 0, okB = 0;
    Object.keys(errs).forEach(function (k) { if (errs[k] == null) return; nB++; if (errs[k] <= 1) okB++; });
    var le = (v.J && v.J.longErr) || {}, t = v.trials || {};
    var ok = function (b) { return b ? 'color:#15803d' : 'color:#b91c1c'; };
    var kpi = function (val, lab, good) { return '<div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px 10px;background:#f8fafc;min-width:150px"><b style="display:block;font-size:18px;' + (good == null ? '' : ok(good)) + '">' + val + '</b><span style="font-size:11.5px;color:#64748b">' + lab + '</span></div>'; };
    var nVert = (data.section && data.section.outer || []).length;
    var h = '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px">' +
      kpi(okB + ' / ' + nB, 'J 횡방향 꺾임점 ≤ 1 mm (max ' + f2(v.J.errMax) + ')', okB === nB) +
      kpi((le.pocketHit || 0) + ' / ' + (le.pocketN || 0), 'J 종방향 절곡부 ≤ 1 mm (max ' + f2(le.pocketMax) + ')', le.pocketHit === le.pocketN) +
      kpi(t.jBarN ? Math.round(100 * t.jBarOk / t.jBarN) + '%' : '-', '임의배치 N=' + t.n + ' (±' + (t.jitter ? t.jitter[0] + 'mm ±' + t.jitter[2] + '°' : '') + ')', t.jBarN ? t.jBarOk === t.jBarN : null) +
      kpi((t.apfOk != null ? t.apfOk : '-') + ' / ' + (t.n || 0), 'APF 도달 (목표점 = 정답)', null) +
      (/^FDOT/.test(data.sectionKey || '') ? kpi(v.param.nDerived, '표준도에서 유도하는 값 수', null) : kpi(4 + 11 * nVert, '파라메트릭 유도값 수 (엑셀 기준)', null)) +
      kpi(f1(v.props_in.A) + ' in²', '단면적 (공표 ' + v.pub.A + ')', Math.abs(v.props_in.A - v.pub.A) < 1) + '</div>';
    var th = 'style="background:#f1f5f9;padding:5px 6px;text-align:right;white-space:nowrap"', td = 'style="padding:4px 6px;text-align:right;border-bottom:1px solid #f1f5f9;font-variant-numeric:tabular-nums"';
    h += '<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px"><div><div class="draw-card-title" style="margin-bottom:6px">횡방향 꺾임점</div><table style="width:100%;border-collapse:collapse;font-size:12px"><tr><th ' + th + '>철근</th><th ' + th + '>코드</th><th ' + th + '>φ°</th><th ' + th + '>정답 x</th><th ' + th + '>정답 y</th><th ' + th + '>J 오차</th></tr>';
    (v.param.bars || []).forEach(function (b) {
      var e = errs[b.id], q = b.vtx || b.pts[1] || b.pts[0];
      if (b.straight && e != null) { h += '<tr><td ' + td + '>' + b.id + '</td><td ' + td + '>' + b.code + '</td><td ' + td + '>직선</td><td ' + td + '>' + f1(b.pts[0][0]) + '~' + f1(b.pts[1][0]) + '</td><td ' + td + '>' + f1(b.pts[0][1]) + '</td><td ' + td + '><b style="' + ok(e <= 1) + '">' + f2(e) + '</b></td></tr>'; return; }
      h += '<tr><td ' + td + '>' + b.id + '</td><td ' + td + '>' + b.code + '</td><td ' + td + '>' + (b.straight ? '직선' : f1(b.ang)) + '</td><td ' + td + '>' + f1(q[0]) + '</td><td ' + td + '>' + f1(q[1]) + '</td><td ' + td + '>' +
           (b.straight ? '<span style="color:#94a3b8">— (꺾임 없음)</span>' : '<b style="' + ok(e != null && e <= 1) + '">' + f2(e) + '</b>') + '</td></tr>';
    });
    h += '</table></div><div><div class="draw-card-title" style="margin-bottom:6px">종방향 절곡부</div><table style="width:100%;border-collapse:collapse;font-size:12px"><tr><th ' + th + '>모서리</th><th ' + th + '>종류</th><th ' + th + '>정답 x</th><th ' + th + '>정답 y</th><th ' + th + '>J 오차</th></tr>';
    var each = le.each || {};
    (v.param.long || []).forEach(function (l) { var e = each[l.at] || {}, pk = l.kind === 'pocket' || l.kind === 'under'; h += '<tr><td ' + td + '>' + l.at + '</td><td ' + td + '>' + (l.kind === 'under' ? '4M 아래' : (pk ? '절곡부' : '오목(제외)')) + '</td><td ' + td + '>' + f1(l.p[0]) + '</td><td ' + td + '>' + f1(l.p[1]) + '</td><td ' + td + '>' + (pk ? '<b style="' + ok(e.err != null && e.err <= 1) + '">' + f2(e.err) + '</b>' : f2(e.err)) + '</td></tr>'; });
    h += '</table></div></div>';
    if (v.param.warn && v.param.warn.length) h += '<div style="font-size:12px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:6px 9px;margin-top:10px">' + v.param.warn.map(esc).join('<br>') + '</div>';
    h += '<div style="font-size:12px;color:#64748b;margin-top:8px">2D 그림의 <b style="color:#cbd5e1">흰 점선</b> = 파라메트릭 정답 · <b style="color:#f87171">빨간 원</b> = 종방향 정답 · 보라 = J 횡방향 · 금색 = J 종방향 · 서버 ' + v.ms + ' ms</div>';
    body.innerHTML = h;
  }
  //  J 값 표기 — 큰 값은 자릿수 쉼표, 작은 값은 지수
  function fJ(v) { if (v == null || !isFinite(v)) return '-'; var a = Math.abs(v); if (a >= 1000) return Math.round(v).toLocaleString('en-US'); if (a >= 1) return v.toFixed(2); if (a >= 0.001) return v.toFixed(4); if (a === 0) return '0'; return v.toExponential(1); }
  function stagesOf(J, S) {   // 단계마다 [시작 J, 끝 J, 걸음 수]
    var out = [], cur = null; (J || []).forEach(function (v, i) { var st = (S && S[i]) || 1; if (!cur || cur.s !== st) { cur = { s: st, a: v, b: v, n: 0 }; out.push(cur); } else { cur.b = v; cur.n++; } });
    return out;
  }
  function sparkJ(J, S) {      // log 눈금 꺾은선 — 단계가 바뀌는 곳은 끊는다
    var v = (J || []).map(function (x) { return Math.log10(Math.max(x == null ? 0 : x, 0) + 1e-6); }); if (v.length < 2) return '';
    var lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), W = 150, H = 34, X = function (i) { return 4 + i * (W - 8) / (v.length - 1); }, Y = function (y) { return H - 4 - (hi > lo ? (y - lo) / (hi - lo) : 0.5) * (H - 8); };
    var d = '', dots = ''; v.forEach(function (y, i) { var brk = i > 0 && S && S[i] !== S[i - 1]; d += (i && !brk ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(y).toFixed(1) + ' '; dots += '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(y).toFixed(1) + '" r="2" fill="#7c3aed"/>'; });
    return '<svg width="' + W + '" height="' + H + '" style="vertical-align:middle"><path d="' + d + '" fill="none" stroke="#7c3aed" stroke-width="1.5"/>' + dots + '</svg>';
  }
  // ── J 표 (그림 오른쪽 칸) — 철근 조각 · 줄마다 지금의 J. [과정] 재생 중에는 움직이는 철근의 값이 따라 변한다 ──
  //  값 : 서버가 걸음마다 적은 J(proc.*.J) + 눈에 보이는 걸음 사이를 곧게 이은 자리의 J(proc.*.M). 화면은 그 사이만 잇는다.
  function jRowsOf(data) {
    var rows = [];
    ((data.proc && data.proc.bars) || []).forEach(function (b, bi) { (b.segs || []).forEach(function (sg, k) { rows.push({ key: 's' + bi + '_' + k, id: b.id, part: '조각 ' + (sg.label || (k + 1)), J: sg.J || [], S: sg.S || [], M: sg.M || [], P: sg.P || null }); }); });
    ((data.proc && data.proc.long) || []).forEach(function (g, gi) { rows.push({ key: 'l' + gi, id: g.id, part: '종방향 ' + ((g.path && g.path[0]) ? g.path[0].length : (g.from || []).length) + '개 한 줄', J: g.J || [], S: g.S || [], M: g.M || [], P: g.P || null }); });
    return rows;
  }
  //  단계 번호 → 필드 이름 (서버가 proc.*.P 로 준다 : CAF · HAF · APF · APF · escape … · 간격 맞추기). 없으면(엔진을 올리기 전 서버) 「n단계」
  //  CAF = concrete attraction field (콘크리트 면으로 끌려가 피복 자리에 앉기) · HAF = hook attraction field (갈고리가 걸 종방향 철근으로)
  //  APF = artificial potential field (다른 철근 · 덕트는 밀고 절곡부 주머니는 당겨 자리 잡기)
  function phName(P, s) { var p = P && s != null ? P[s] : null; return p ? p : (s || 1) + '단계'; }
  var lg = function (q) { return Math.log(Math.max(q == null || !isFinite(q) ? 0 : q, 0) + 1e-6) / Math.LN10; };
  //  걸음 a → b 사이 진행 ff(0~1) 에서의 J : 사이 값(M)이 있으면 그 값들을 잇고, 단계가 바뀌는 자리(식의 항이 달라진다)는 닿은 뒤에 바꾼다
  function jBetween(r, a, b, ff) {
    var J = r.J; if (!J.length) return null;
    a = Math.max(0, Math.min(J.length - 1, a)); b = Math.max(0, Math.min(J.length - 1, b));
    if (a === b || ff <= 0) return J[a];
    if (ff >= 0.999) return J[b];
    var m = (b === a + 1 && r.M && r.M[b]) ? r.M[b] : null;
    if (!m && r.S[a] !== r.S[b]) return J[a];
    var v = [J[a]].concat(m || [], [J[b]]), x = ff * (v.length - 1), i = Math.min(v.length - 2, Math.floor(x)), u = x - i;
    if (v[i] == null || v[i + 1] == null) return v[i] != null ? v[i] : J[a];
    //  log 눈금으로 잇는다 — 그래프의 선(log 눈금 위의 곧은 선) 위에 점이 오게. 0 이하가 섞이면 그냥 잇는다
    if (v[i] > 0 && v[i + 1] > 0) return v[i] * Math.pow(v[i + 1] / v[i], u);
    return v[i] + (v[i + 1] - v[i]) * u;
  }
  //  한 줄의 J 를 촘촘히 편 것(걸음 + 사이 값) — 그래프용. at[k] = 걸음 k 가 놓인 번호
  function jDense(r) {
    if (r._d) return r._d;
    var v = [], at = [], st = [];
    r.J.forEach(function (q, k) { var m = (k > 0 && r.M && r.M[k]) ? r.M[k] : null; if (m) m.forEach(function (x) { v.push(x); st.push(r.S[k]); }); at.push(v.length); v.push(q); st.push(r.S[k]); });
    return (r._d = { v: v, at: at, st: st });
  }
  var _jl = null;   // { rows, cells:{key:{tr,st,j,bar}}, lo, hi, graph }
  function jPaneMsg(t) { var box = el('jLive'); if (box) box.innerHTML = '<div style="color:#94a3b8;line-height:1.7;padding-top:6px">' + t + '</div>'; _jl = null; }
  function jPaneBuild(data) {
    jRowStop();
    var box = el('jLive'); if (!box) return null;
    if (!hasProc(data)) { jPaneMsg(data && data.kind === 'girder' ? '이 풀이에는 J 기록이 없습니다.' : '상자 단면 경로에는 J 기록이 없습니다 — I/T · 사용자 단면에서 볼 수 있습니다.'); return null; }
    if (method() === 'param') { jPaneMsg('파라메트릭은 교점을 계산해 바로 그립니다 — J 가 없습니다.<br>「방법」을 CAF 로 바꾸면 철근마다 J 가 보입니다.'); return null; }
    var rows = jRowsOf(data), lo = Infinity, hi = -Infinity;
    rows.forEach(function (r) { jDense(r).v.forEach(function (q) { if (q == null) return; var y = lg(q); if (y < lo) lo = y; if (y > hi) hi = y; }); });
    if (!(hi > lo)) { lo -= 1; hi += 1; }
    var hasMid = rows.some(function (r) { return (r.M || []).some(function (m) { return m && m.length; }); });
    var thS = 'font-weight:600;color:#94a3b8;padding:3px 6px;border-bottom:1px solid rgba(255,255,255,0.18);white-space:nowrap;';
    var th = function (t, w, al) { return '<th style="' + thS + 'width:' + w + ';text-align:' + (al || 'left') + '">' + t + '</th>'; };
    // 칸 너비를 고정한다 — 재생 중에 「움직이는 중 n단계」로 글자가 길어져도 표가 흔들리지 않게
    var h = '<table style="width:100%;border-collapse:collapse;table-layout:fixed;font-variant-numeric:tabular-nums"><tr>' + th('철근', '10%') + th('조각 / 줄', '23%') + th('상태', '23%') + th('J (지금)', '16%', 'right') + th('크기 (log)', '19%') + th('다시', '9%', 'center') + '</tr>';
    rows.forEach(function (r) {
      h += '<tr data-k="' + r.key + '"><td style="padding:4px 6px;font-weight:700">' + esc(r.id) + '</td><td style="padding:4px 6px;color:#cbd5e1;white-space:nowrap">' + esc(r.part) + '</td><td class="jl-st" style="padding:4px 6px;white-space:nowrap"></td>' +
           '<td class="jl-j" style="padding:4px 6px;text-align:right;font-weight:700;white-space:nowrap"></td><td style="padding:4px 6px"><div style="height:8px;background:rgba(255,255,255,0.10);border-radius:4px;overflow:hidden"><div class="jl-bar" style="height:100%;width:0;border-radius:4px"></div></div></td>' +
           '<td style="padding:2px 4px;text-align:center">' + (r.J.length > 1 ? '<button type="button" class="jl-re" title="이 철근만 시작 자리에서 끝까지 다시 보기" style="cursor:pointer;border:1px solid rgba(255,255,255,0.28);background:rgba(255,255,255,0.08);color:#e2e8f0;border-radius:4px;font-size:12px;line-height:1;padding:3px 7px">&#9654;</button>' : '') + '</td></tr>';
    });
    h += '</table><div id="jLiveGraph" style="margin-top:10px"></div>' +
         '<div style="margin-top:8px;color:#94a3b8;font-size:11.5px;line-height:1.6">J = 어긋난 양의 제곱을 더한 값. ' +
         (hasMid ? '철근이 움직이는 동안의 값은 걸음 사이를 곧게 이은 자리에서 서버가 계산한 J 다.'
                 : '<span style="color:#fbbf24">이 서버는 걸음 사이의 J 를 주지 않는다 — 움직이는 동안의 값은 앞뒤 두 걸음의 J 를 이은 것이고 계산한 값이 아니다 (서버 엔진을 올리면 계산한 값이 나온다).</span>') +
         ' 필드가 바뀌면(CAF · HAF → APF) J 에 들어가는 항이 달라져(장애물 · 절곡부 자리 항이 켜진다) 값이 뛸 수 있다.</div>';
    box.innerHTML = h;
    var cells = {};
    var byKey = {}; rows.forEach(function (r) { byKey[r.key] = r; });
    Array.prototype.forEach.call(box.querySelectorAll('tr[data-k]'), function (tr) {
      var key = tr.getAttribute('data-k'); cells[key] = { tr: tr, st: tr.querySelector('.jl-st'), j: tr.querySelector('.jl-j'), bar: tr.querySelector('.jl-bar') };
      tr.style.cursor = 'pointer'; tr.title = '누르면 이 철근의 J 그래프';
      var re = tr.querySelector('.jl-re'); if (re) re.onclick = function (e) { e.stopPropagation(); if (_jl) jRowPlay(byKey[key]); };   // 이 철근만 처음부터 다시
      tr.onclick = function () { if (animTimer || !_jl) return; var r = byKey[key], d = jDense(r); if (!r.J.length) return; _jl.gk = null; jPaneGraph(r, d.v.length - 1, r.J[r.J.length - 1]); };   // 재생 중이 아닐 때만
    });
    _jl = { rows: rows, cells: cells, lo: lo, hi: hi, graph: el('jLiveGraph'), gk: null };
    return _jl;
  }
  //  한 줄 고쳐 쓰기 — st : 'wait' 기다림 · 'run' 움직이는 중 · 'done' 끝
  function jPaneSet(r, st, Jv, stage, pos) {
    if (!_jl) return; var c = _jl.cells[r.key]; if (!c) return;
    var sig = st + '|' + (Jv == null ? '' : Jv.toPrecision(5)) + '|' + stage;
    if (c._sig !== sig) {
      c._sig = sig;
      c.st.innerHTML = st === 'run' ? '<b style="color:#fde047">움직이는 중</b> <span style="color:#94a3b8">' + esc(phName(r.P, stage)) + '</span>' : (st === 'done' ? '<span style="color:#86efac">끝</span>' : '<span style="color:#64748b">기다림</span>');
      c.j.textContent = fJ(Jv); c.j.style.color = st === 'run' ? '#fde047' : (st === 'done' ? '#e2e8f0' : '#64748b');
      var w = Jv == null ? 0 : Math.max(0, Math.min(1, (lg(Jv) - _jl.lo) / (_jl.hi - _jl.lo)));
      c.bar.style.width = (w * 100).toFixed(1) + '%'; c.bar.style.background = st === 'run' ? '#fde047' : (st === 'done' ? '#86efac' : '#475569');
      c.tr.style.background = st === 'run' ? 'rgba(253,224,71,0.10)' : '';
      if (st === 'run' && c.tr.scrollIntoView && _jl.gk !== r.key) { var bx = el('jLive'); if (bx) { var top = c.tr.offsetTop; if (top < bx.scrollTop + 30 || top > bx.scrollTop + bx.clientHeight - 190) bx.scrollTop = Math.max(0, top - 60); } }
    }
    if (st === 'run') jPaneGraph(r, pos, Jv);
  }
  function fTick(e) { if (Math.abs(e - Math.round(e)) > 1e-9) return fJ(Math.pow(10, e)); e = Math.round(e); if (e >= 0) return Math.pow(10, e).toLocaleString('en-US'); if (e >= -3) return Math.pow(10, e).toFixed(-e); return '1e' + e; }
  //  움직이는 줄의 J 그래프 (log) — 단계마다 차트 하나 (제목 · 가로축 「풀이 걸음」 · 세로축 「J (log 눈금)」).
  //  세로축 범위는 한 줄 안에서 같다 — 단계끼리 높이를 그대로 견준다. pos = 촘촘히 편 번호 위의 지금 자리
  function jPaneGraph(r, pos, Jv) {
    if (!_jl || !_jl.graph) return;
    var d = jDense(r), n = d.v.length; if (n < 1) { _jl.graph.innerHTML = ''; _jl.gk = null; return; }
    var ys = d.v.map(lg), lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys); if (!(hi > lo)) { lo -= 1; hi += 1; }
    var H = 128, pl = 60, pr = 10, pt = 8, pb = 34;   // 왼쪽 = 세로 눈금값 + 세로축 제목, 아래 = 가로 눈금값 + 가로축 제목
    var Y = function (y) { return pt + (H - pt - pb) * (1 - (y - lo) / (hi - lo)); };
    if (_jl.gk !== r.key) {
      //  단계 묶음 : 촘촘히 편 번호 [i0, i1] 이 같은 단계
      var gs = [];
      d.st.forEach(function (s, i) { var nm = phName(r.P, s), g = gs[gs.length - 1]; if (!g || g.s !== nm) gs.push({ s: nm, i0: i, i1: i }); else g.i1 = i; });   // 같은 필드가 잇달으면(배정이 바뀌어 다시 내려감) 한 차트
      var tot = (_jl.graph.clientWidth || 300), per = Math.floor((tot - 8 * (gs.length - 1)) / gs.length) - 2, W = Math.max(150, per);
      //  세로 눈금 : 10 의 거듭제곱 자리 (많으면 솎는다), 없으면 위 · 아래 끝 값
      var tk = []; for (var e = Math.ceil(lo - 1e-9); e <= Math.floor(hi + 1e-9); e++) tk.push(e);
      while (tk.length > 4) tk = tk.filter(function (v, i) { return i % 2 === 0; });
      if (tk.length < 2) tk = [lo, hi];
      var html = '<div style="color:#cbd5e1;font-size:11.5px;margin-bottom:4px"><b>' + esc(r.id) + '</b> · ' + esc(r.part) + ' — 필드마다 J 변화 (CAF = 콘크리트 면으로 끌림 · HAF = 갈고리가 걸 종방향으로 끌림 · APF = 장애물은 밀고 절곡부 자리는 당김 · 큰 점 = 풀이의 걸음 · 작은 점 = 걸음 사이에서 서버가 계산한 J · 그 밖은 곧게 이은 선 · 세로축 범위는 차트끼리 같다)<br><span style="color:#94a3b8">차트를 누르거나 누른 채 끌면 왼쪽 그림이 그 자리의 철근 위치로 바뀝니다.</span> <a href="#" class="jl-reset" style="color:#93c5fd">끝 그림으로</a></div><div style="display:flex;flex-wrap:wrap;gap:8px">';
      gs.forEach(function (g, gi) {
        var m = g.i1 - g.i0, X = function (i) { return m ? pl + (i - g.i0) * (W - pl - pr) / m : (pl + W - pr) / 2; };
        g.X = X;
        var path = ''; for (var i = g.i0; i <= g.i1; i++) path += (i === g.i0 ? 'M' : 'L') + X(i).toFixed(1) + ' ' + Y(ys[i]).toFixed(1) + ' ';
        var steps = []; d.at.forEach(function (ix, k) { if (ix >= g.i0 && ix <= g.i1) steps.push({ ix: ix, k: k }); });
        var dots = '', xt = '';
        var lab = steps.length <= 6 ? steps : [steps[0], steps[steps.length - 1]];
        var isStep = {}; steps.forEach(function (s) { isStep[s.ix] = 1; });
        for (var q = g.i0; q <= g.i1; q++) if (!isStep[q] && d.v[q] != null) dots += '<circle cx="' + X(q).toFixed(1) + '" cy="' + Y(ys[q]).toFixed(1) + '" r="1.3" fill="#c4b5fd" opacity="0.8"/>';   // 걸음 사이 — 서버가 계산한 값
        steps.forEach(function (s) { dots += '<circle cx="' + X(s.ix).toFixed(1) + '" cy="' + Y(ys[s.ix]).toFixed(1) + '" r="2.4" fill="#a78bfa"/>'; });
        lab.forEach(function (s) { xt += '<text x="' + X(s.ix).toFixed(1) + '" y="' + (H - pb + 12) + '" fill="#94a3b8" font-size="9.5" text-anchor="middle">' + (s.k + 1) + '</text>'; });
        var grid = '';
        tk.forEach(function (v) { var yy = Y(v).toFixed(1); grid += '<line x1="' + pl + '" y1="' + yy + '" x2="' + (W - pr) + '" y2="' + yy + '" stroke="rgba(255,255,255,0.08)"/><text x="' + (pl - 4) + '" y="' + (+yy + 3) + '" fill="#94a3b8" font-size="9.5" text-anchor="end">' + esc(fTick(v)) + '</text>'; });
        var axes = '<line x1="' + pl + '" y1="' + pt + '" x2="' + pl + '" y2="' + (H - pb) + '" stroke="rgba(255,255,255,0.35)"/><line x1="' + pl + '" y1="' + (H - pb) + '" x2="' + (W - pr) + '" y2="' + (H - pb) + '" stroke="rgba(255,255,255,0.35)"/>';
        var ttl = '<text x="' + ((pl + W - pr) / 2).toFixed(1) + '" y="' + (H - 4) + '" fill="#cbd5e1" font-size="10" text-anchor="middle">풀이 걸음</text>' +
                  '<text transform="translate(10 ' + ((pt + H - pb) / 2).toFixed(1) + ') rotate(-90)" fill="#cbd5e1" font-size="10" text-anchor="middle">J (log 눈금)</text>';
        var a = steps.length ? steps[0].k + 1 : 0, b = steps.length ? steps[steps.length - 1].k + 1 : 0;
        var head = '<b style="color:#e2e8f0">' + esc(g.s) + '</b> <span style="color:#94a3b8">· 걸음 ' + (a === b ? a : a + '–' + b) + '</span><br><span style="color:#94a3b8">J ' + esc(fJ(d.v[g.i0])) + ' → ' + esc(fJ(d.v[g.i1])) + '</span>';
        html += '<div style="width:' + W + 'px"><div style="font-size:11px;line-height:1.35;margin-bottom:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + head + '</div>' +
          '<svg class="jl-svg" data-g="' + gi + '" width="' + W + '" height="' + H + '" style="display:block;background:rgba(255,255,255,0.05);border-radius:6px;cursor:crosshair;touch-action:none">' + grid + axes + ttl + xt +
          '<path d="' + path + '" fill="none" stroke="#a78bfa" stroke-width="1.6"/>' + dots + '<circle class="jl-now" data-g="' + gi + '" r="5" fill="#fde047" stroke="#0f1b2d" stroke-width="1.5" style="display:none"/></svg></div>';
      });
      _jl.graph.innerHTML = html + '</div>';
      _jl.gs = gs; _jl.gk = r.key;
      jScrubBind(r, W, pl, pr);
    }
    if (Jv == null || !_jl.gs) return;
    var p = Math.max(0, Math.min(n - 1, pos)), pi = Math.round(p), cur = 0;
    _jl.gs.forEach(function (g, gi) { if (pi >= g.i0 && pi <= g.i1) cur = gi; });
    Array.prototype.forEach.call(_jl.graph.querySelectorAll('.jl-now'), function (c) {
      var gi = +c.getAttribute('data-g'), g = _jl.gs[gi];
      if (gi !== cur) { c.style.display = 'none'; return; }
      c.style.display = ''; c.setAttribute('cx', g.X(Math.max(g.i0, Math.min(g.i1, p))).toFixed(1)); c.setAttribute('cy', Y(lg(Jv)).toFixed(1));
    });
  }
  //  J 차트를 누르거나 끌면 — 그 자리(촘촘한 번호 i)의 철근 위치를 왼쪽 그림에 (재생 중이면 재생을 멈춘다)
  function jScrubBind(r, W, pl, pr) {
    var g0 = _jl.graph, rs = g0.querySelector('.jl-reset');
    if (rs) rs.onclick = function (e) { e.preventDefault(); if (_last) draw(_last, true); };
    Array.prototype.forEach.call(g0.querySelectorAll('.jl-svg'), function (svg) {
      var g = _jl.gs[+svg.getAttribute('data-g')], down = false;
      var go = function (e) {
        var bx = svg.getBoundingClientRect(), m = g.i1 - g.i0, x = e.clientX - bx.left;
        var i = m ? g.i0 + Math.max(0, Math.min(1, (x - pl) / (W - pl - pr))) * m : g.i0;
        jScrubTo(r, i);
      };
      svg.addEventListener('pointerdown', function (e) { down = true; try { svg.setPointerCapture(e.pointerId); } catch (er) {} go(e); });
      svg.addEventListener('pointermove', function (e) { if (down) go(e); });
      svg.addEventListener('pointerup', function () { down = false; });
      svg.addEventListener('pointercancel', function () { down = false; });
    });
  }
  //  한 철근만 처음부터 다시 보기 (표의 ▶ · 2026-12-19) — 그 줄의 기록을 시작 자리부터 끝까지 jScrubTo 로 차례로 보여 준다.
  //  다른 철근은 끝 자리에 그대로 둔다. 차트를 누르거나 · 다른 줄의 ▶ · [과정] · 다시 풀기가 오면 멈춘다.
  var _rowPlay = null;
  function jRowStop() { if (_rowPlay) { clearInterval(_rowPlay.id); _rowPlay = null; } }
  function jRowPlay(r) {
    jRowStop(); if (!r || !r.J.length) return;
    var d = jDense(r), n = d.v.length, me = { id: null, own: false }, t0 = Date.now(), dur = Math.max(1800, Math.min(7000, d.at.length * 380));
    var show = function (i) { me.own = true; try { jScrubTo(r, i); } finally { me.own = false; } };
    _rowPlay = me; show(0);
    if (n < 2) { _rowPlay = null; return; }
    me.id = setInterval(function () {
      if (_rowPlay !== me) { clearInterval(me.id); return; }
      var f = Math.min(1, (Date.now() - t0 - 350) / dur); if (f < 0) f = 0;   // 시작 자리에서 잠깐 머문다
      show(f * (n - 1));
      if (f >= 1) { clearInterval(me.id); if (_rowPlay === me) _rowPlay = null; }
    }, 40);
  }
  function jScrubTo(r, i) {
    if (_rowPlay && !_rowPlay.own) jRowStop();   // 사람이 차트를 눌렀다 — 다시 보기를 멈춘다
    var data = _last, T = _curT; if (!data || !T || !barLayer || !_jl) return;
    if (animTimer) stopAnim();
    //  누른 자리는 가장 가까운 「서버가 J 를 계산한 점」(걸음 · 걸음 사이 7 곳)에 맞춘다 — 그 점의 철근 자리와 J 가 서버 값 그대로다
    //  (걸음 사이 값 M 은 두 걸음을 곧게 이은 선의 1/8 · 2/8 … 자리에서 계산했다 = 아래 ff 로 그리는 자리와 같다)
    var d = jDense(r), n = d.v.length; i = Math.round(Math.max(0, Math.min(n - 1, i)));
    //  걸음 a (d.at[a] <= i) 와 다음 걸음까지의 비율 ff — 같은 단계 안에서만 잇는다
    var a = 0; while (a + 1 < d.at.length && d.at[a + 1] <= i + 1e-9) a++;
    var b = Math.min(d.at.length - 1, a + 1), span = d.at[b] - d.at[a], ff = (b > a && span > 0 && r.S[a] === r.S[b]) ? (i - d.at[a]) / span : 0;
    if (ff < 0) ff = 0; if (ff > 1) ff = 1;
    var Jv = d.v[i]; if (Jv == null) Jv = d.v[d.at[a]];
    //  끝 그림을 깔고, 고른 줄만 그 자리로 바꿔 그린다
    barLayer.destroyChildren();
    var isL = r.key.charAt(0) === 'l', gi = isL ? +r.key.slice(1) : -1, g = isL ? (data.proc.long || [])[gi] : null;
    if (data.kind === 'girder') drawParam(data, T);
    if (data.kind === 'girder' && data.prims && data.prims.length) drawPrims(data, T); else drawBarsFinal(data.bars2d || [], T);
    drawTiesFinal(data.ties2d || [], T);
    drawLbarsFinal((data.lbars2d || []).filter(function (lb) { return !g || lb.id !== g.id; }), T);
    var cap = r.id + ' · ' + r.part + ' — ' + phName(r.P, r.S[a]) + ' · 걸음 ' + (a + 1) + (ff > 0.001 && ff < 0.999 ? '→' + (b + 1) : '') + ' / ' + d.at.length + ' · J ' + fJ(Jv);
    if (isL && g && g.path && g.path.length === r.J.length) {
      var A = g.path[a], B = g.path[b], rr = Math.max(1.2, T.s * (g.dia || 13) / 2);
      var cur = A.map(function (q, k) { return [q[0] + (B[k][0] - q[0]) * ff, q[1] + (B[k][1] - q[1]) * ff]; });
      g.path[0].forEach(function (q) { var c0 = T(q); barLayer.add(new Konva.Circle({ x: c0[0], y: c0[1], radius: rr, stroke: 'rgba(255,255,255,0.6)', strokeWidth: 1, dash: [3, 3] })); });   // 시작 자리 (점선)
      cur.forEach(function (q, k) {   // 지나온 길 (주황 선)
        var pts = []; for (var m = 0; m <= a; m++) { var c1 = T(g.path[m][k]); pts.push(c1[0], c1[1]); }
        var c2 = T(q); pts.push(c2[0], c2[1]);
        if (pts.length >= 4) barLayer.add(new Konva.Line({ points: pts, stroke: 'rgba(255,176,32,0.85)', strokeWidth: Math.max(1.6, rr * 0.38), lineCap: 'round', lineJoin: 'round' }));
      });
      cur.forEach(function (q) { var c = T(q);   // 지금 자리 (주황 + 빛무리)
        barLayer.add(new Konva.Circle({ x: c[0], y: c[1], radius: rr * 1.9 + 3, fill: 'rgba(255,176,32,0.30)' }));
        barLayer.add(new Konva.Circle({ x: c[0], y: c[1], radius: rr, fill: '#FFB020', stroke: '#7c4a03', strokeWidth: Math.max(0.8, rr * 0.2) })); });
      cap += ' · x = ' + cur.map(function (q) { return Math.round(q[0] * 10) / 10; }).join(' ');
    } else if (!isL) {
      var mm = r.key.match(/^s(\d+)_(\d+)$/), sb = mm ? (data.proc.bars || [])[+mm[1]] : null, sg = sb ? (sb.segs || [])[+mm[2]] : null;
      if (sg && sg.path && sg.path.length === r.J.length) {
        var P0 = sg.path[a], P1 = sg.path[b], q4 = P0.map(function (x, k) { return x + (P1[k] - x) * ff; });
        var s0 = sg.path[0], ga = T([s0[0], s0[1]]), gb = T([s0[2], s0[3]]);
        barLayer.add(new Konva.Line({ points: [ga[0], ga[1], gb[0], gb[1]], stroke: 'rgba(255,255,255,0.55)', strokeWidth: 1, dash: [6, 5] }));   // 시작 자리 (점선)
        var qa = T([q4[0], q4[1]]), qb = T([q4[2], q4[3]]);
        addBar([qa[0], qa[1], qb[0], qb[1]], sb.dia, T, '#FFB020', 0.35);
      } else cap += ' (이 조각은 자리 기록이 없습니다)';
    } else cap += ' (이 줄은 자리 기록이 없습니다)';
    barLayer.add(new Konva.Text({ x: 12, y: stage.height() - 28, text: 'J 그래프 · ' + cap, fontSize: 13, fill: '#ffffff', fontFamily: 'inherit' }));
    barLayer.draw();
    //  표 : 다른 줄은 끝 값, 고른 줄은 「보는 중 n단계」 와 그 자리의 J (재생을 멈췄어도 표가 멈춘 순간에 남지 않게)
    _jl.rows.forEach(function (q) {
      var c = _jl.cells[q.key]; if (!c) return;
      if (q.key !== r.key) { jPaneSet(q, 'done', q.J.length ? q.J[q.J.length - 1] : null, q.S.length ? q.S[q.S.length - 1] : 1); return; }
      c._sig = 'scrub';
      c.st.innerHTML = '<b style="color:#93c5fd">보는 중</b> <span style="color:#94a3b8">' + esc(phName(r.P, r.S[a])) + ' · 걸음 ' + (a + 1) + '</span>';
      c.j.textContent = fJ(Jv); c.j.style.color = '#93c5fd';
      var w = Jv == null ? 0 : Math.max(0, Math.min(1, (lg(Jv) - _jl.lo) / (_jl.hi - _jl.lo)));
      c.bar.style.width = (w * 100).toFixed(1) + '%'; c.bar.style.background = '#93c5fd';
      c.tr.style.background = 'rgba(147,197,253,0.12)';
    });
    jPaneGraph(r, i, Jv);
  }
  //  재생이 아닐 때 — 모든 줄을 끝 값으로
  function jPaneFinal(data) {
    var jl = jPaneBuild(data); if (!jl) return;
    jl.rows.forEach(function (r) { jPaneSet(r, 'done', r.J.length ? r.J[r.J.length - 1] : null, r.S.length ? r.S[r.S.length - 1] : 1); });
    if (jl.graph) jl.graph.innerHTML = '<div style="color:#94a3b8;font-size:11.5px">[과정] 을 누르면 철근이 움직이는 동안 그 철근의 J 가 따라 변합니다. 줄을 누르면 그 철근의 J 그래프를, ▶ 를 누르면 그 철근만 처음부터 다시 봅니다.</div>';
  }
  function renderProc(data) {
    var card = el('procCard'), body = el('procBody'); if (!card || !body) return;
    if (!hasProc(data) || method() === 'param') { card.style.display = 'none'; return; }
    card.style.display = '';
    var th = 'style="background:#f1f5f9;padding:5px 6px;text-align:right;white-space:nowrap"', td = 'style="padding:4px 6px;text-align:right;border-bottom:1px solid #f1f5f9;font-variant-numeric:tabular-nums;white-space:nowrap"';
    var row = function (name, part, rest, steps, J, S, P) {
      var st = stagesOf(J, S), cell = st.map(function (x, i) { return '<span style="color:#64748b">' + esc(phName(P, x.s)) + '</span> ' + fJ(x.a) + ' → <b>' + fJ(x.b) + '</b>'; }).join(' &nbsp;·&nbsp; ');
      return '<tr><td ' + td + '>' + esc(name) + '</td><td ' + td + '>' + esc(part) + '</td><td ' + td + '>' + esc(rest) + '</td><td ' + td + '>' + steps + '</td><td ' + td + ' style="padding:4px 6px;text-align:left;border-bottom:1px solid #f1f5f9;font-variant-numeric:tabular-nums">' + (cell || '-') + '</td><td ' + td + '>' + sparkJ(J, S) + '</td></tr>';
    };
    var h = '<table style="width:100%;border-collapse:collapse;font-size:12px"><tr><th ' + th + '>철근</th><th ' + th + '>조각 / 줄</th><th ' + th + '>앉은 면</th><th ' + th + '>걸음 수</th><th ' + th + ' style="background:#f1f5f9;padding:5px 6px;text-align:left">J (시작 → 끝)</th><th ' + th + '>J 변화 (log 눈금)</th></tr>';
    (data.proc.bars || []).forEach(function (b) { (b.segs || []).forEach(function (sg) { h += row(b.id, '조각 ' + (sg.label || ''), (sg.rest && sg.rest.length) ? sg.rest[0] : '면 없음', sg.iter || 0, sg.J, sg.S, sg.P); }); });
    (data.proc.long || []).forEach(function (g) { h += row(g.id, '종방향 ' + ((g.path && g.path[0]) ? g.path[0].length : (g.from || []).length) + '개 한 줄', '-', g.steps || 0, g.J, g.S, g.P); });
    h += '</table><div style="font-size:12px;color:#64748b;margin-top:8px">J = 어긋난 양의 제곱을 더한 값 (피복에서 벗어난 양 · 덕트 순간격 부족 · 철근끼리 겹침 · 절곡부 자리 · 시작 자리에서 멀어진 양). 풀이는 <b>J 가 줄어드는 걸음만</b> 받아들이고, 더 줄지 않으면 멈춘다. CAF = 콘크리트 면으로 끌려가 피복 자리에 앉는다(concrete attraction field) · HAF = 갈고리가 걸 종방향 철근으로 끌려간다(hook attraction field) · APF = 덕트 · 다른 철근은 밀고 절곡부 자리는 당겨 자리를 잡는다(artificial potential field — 항이 늘어 J 가 다시 커졌다가 줄어든다) · 간격 맞추기 = 한 면에 한 줄로 앉은 종방향의 간격을 정확히(면 위 최소값). 값은 서버 엔진이 계산 중에 적은 것 그대로다.</div>';
    body.innerHTML = h;
  }
  function pcmpHTML(c, noIds) {
    var ok = function (b) { return b ? 'color:#15803d' : 'color:#b91c1c'; };
    var kpi = function (val, lab, good) { return '<div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px 10px;background:#f8fafc;min-width:150px"><b style="display:block;font-size:18px;' + (good == null ? '' : ok(good)) + '">' + val + '</b><span style="font-size:11.5px;color:#64748b">' + lab + '</span></div>'; };
    var nPk = 0, nDu = 0, duMax = 0; (c.long || []).forEach(function (l) { nPk += l.nPocket || 0; nDu += l.nDuct || 0; duMax = Math.max(duMax, l.ductMove || 0); });
    var h = '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px">' +
      kpi(c.nFace + ' 개', '파라메트릭 : 사람이 지정한 면 (단면 형식마다 다시)', null) +
      kpi('0 개', 'CAF : 면 지정', null) +
      kpi(f2(c.errMax) + ' mm', '두 방법 좌표 차이 최대 (덕트 영향 없는 것)', c.errMax <= 1) +
      kpi(nPk + ' 개', 'CAF 가 절곡부에 넣은 종방향 (식 Q 와 최대 ' + f2(c.pocketMax) + ' mm)', null) +
      kpi(nDu + ' 개', '파라메트릭 자리가 덕트와 겹침' + (nDu ? ' — CAF 는 최대 ' + f1(duMax) + ' mm 비킴' : ''), nDu ? false : null) +
      ((noIds && noIds.length) ? kpi(noIds.length + ' 개', '놓일 면이 없어 면 → 교점 식으로 정할 수 없는 철근 (' + noIds.map(esc).join(' · ') + ') — CAF 는 덕트 사이에 놓음', false) : '') + '</div>';
    var th = 'style="background:#f1f5f9;padding:5px 6px;text-align:right;white-space:nowrap"', td = 'style="padding:4px 6px;text-align:right;border-bottom:1px solid #f1f5f9;font-variant-numeric:tabular-nums"';
    h += '<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px"><div><div class="draw-card-title" style="margin-bottom:6px">횡방향</div><table style="width:100%;border-collapse:collapse;font-size:12px"><tr><th ' + th + '>철근</th><th ' + th + '>지정한 면</th><th ' + th + '>파라메트릭 꺾임점 (x, y)</th><th ' + th + '>CAF과 차이</th></tr>';
    (c.bars || []).forEach(function (b) {
      var mid = (b.pts || []).slice(1, -1), txt = mid.length ? mid.map(function (q) { return '(' + f1(q[0]) + ', ' + f1(q[1]) + ')'; }).join(' ') : '직선 ' + (b.pts || []).map(function (q) { return '(' + f1(q[0]) + ', ' + f1(q[1]) + ')'; }).join(' ~ ');
      h += '<tr><td ' + td + '>' + esc(b.id) + '</td><td ' + td + '>' + (b.faces || []).join(' · ') + '</td><td ' + td + '>' + txt + '</td><td ' + td + '>' + (b.errMax == null ? '-' : '<b style="' + ok(b.errMax <= 1) + '">' + f2(b.errMax) + '</b>') + '</td></tr>';
    });
    h += '</table></div><div><div class="draw-card-title" style="margin-bottom:6px">종방향</div><table style="width:100%;border-collapse:collapse;font-size:12px"><tr><th ' + th + '>줄</th><th ' + th + '>지정한 면</th><th ' + th + '>개수</th><th ' + th + '>차이 최대</th><th ' + th + '>절곡부로 들어감</th><th ' + th + '>덕트와 겹침</th></tr>';
    (c.long || []).forEach(function (l) {
      h += '<tr><td ' + td + '>' + esc(l.id) + '</td><td ' + td + '>' + l.face + '</td><td ' + td + '>' + l.n + '</td><td ' + td + '>' + (l.ductRow ? '<span style="color:#b45309">' + f2(l.plainMax) + ' (덕트에 밀림)</span>' : '<b style="' + ok(l.plainMax <= 1) + '">' + f2(l.plainMax) + '</b>') + '</td><td ' + td + '>' + (l.nPocket ? l.nPocket + '개 (' + f2(l.pocketMax) + ')' : '-') + '</td><td ' + td + '>' + (l.nDuct ? '<b style="color:#b91c1c">' + l.nDuct + '개 (' + f1(l.ductMove) + ' mm)</b>' : '-') + '</td></tr>';
    });
    h += '</table></div></div>';
    if (c.warn && c.warn.length) h += '<div style="font-size:12px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:6px 9px;margin-top:10px">' + c.warn.map(esc).join('<br>') + '</div>';
    h += '<div style="font-size:12px;color:#64748b;margin-top:8px">파라메트릭 : 조각마다 놓일 면(그림의 번호)을 지정 → 그 면을 피복 + 반지름만큼 안으로 민 선의 교점을 잇는다. 덕트는 모른다. · CAF : 면 지정 없이 어림한 시작 자리에서 스스로 자리를 잡고 덕트를 비킨다. · 2D 그림 : <b style="color:#0891b2">청록</b> = 파라메트릭 · <b style="color:#7c3aed">보라</b> = CAF · 빨강 = 덕트와 겹친 파라메트릭 자리</div>';
    return h;
  }
  function mountHTML() {
    return '<div class="px-root">' +
      '  <div class="px-menubar">' +
      '    <span class="px-mb-label">Section :</span>' +
      '    <select id="pxSecSel" onchange="PXR.onSection()" style="font:inherit;font-size:13px;padding:4px 8px;border:1px solid #cbd5e1;border-radius:6px;margin-right:10px;">' +
      (_paraPage ? [] : GIRDERS).map(function (g) { return '<option value="' + g[0] + '">' + g[1] + '</option>'; }).join('') +   // REBAR PARA 는 예제만 (사용자 2026-11-23)
      Object.keys(EX_SECS).map(function (k) { return '<option value="' + k + '">' + EX_SECS[k][0] + '</option>'; }).join('') +
      (_paraPage ? '' : '      <option value="POLY">엑셀 poly (사용자 단면)</option><option value="PSCBOX">PSCBOX 박스 (치수)</option>') + '</select>' +
      '    <span class="px-mb-label">Excel :</span>' +
      '    <button type="button" class="px-btn" style="white-space:nowrap;flex-shrink:0" onclick="PXR.loadExcel()">&#8682; Load Excel</button>' +
      '    <button type="button" class="px-btn px-btn-lite" style="white-space:nowrap;flex-shrink:0" onclick="PXR.toggleLoadLog()">&#128220; View Log</button>' +
      '    <button type="button" class="px-btn" id="pxCalcBtn" style="white-space:nowrap;flex-shrink:0" onclick="PXR.calc()" title="입력을 마친 뒤 누르면 서버에서 계산합니다 (칸에서 Enter 도 같음)">&#9654; 계산</button>' +
      '    <button type="button" class="px-btn px-btn-lite" id="pxProcBtn" style="white-space:nowrap;flex-shrink:0" onclick="PXR.replay()" title="철근이 시작 자리에서 제자리를 찾아가는 과정을 다시 봅니다 (I/T · 사용자 단면)">&#8635; 과정</button>' +
      '    <input type="file" id="excelFileInput" accept=".xlsx,.xls" style="display:none;">' +
      '    <span id="pxStatus" style="margin-left:8px;font-size:12.5px;color:#64748b;"></span>' +
      '  </div>' +
      '  <div id="pxLoadLog" class="px-logpanel" style="display:none;"></div>' +

      '  <div class="draw-card">' +
      '    <div class="draw-card-header"><div><span class="draw-card-title">Dimension (mm)</span> <span class="draw-card-desc" id="pxDimDesc">서버 엔진이 단면·철근을 계산</span></div></div>' +
      '    <div class="draw-card-body">' +
      girderPanelHTML() +
      '      <div id="boxPanel">' +
      '      <div class="px-radio px-optrow">' +
      '        <div class="px-opthalf px-optsec"><b>Section Type :</b>' +
      '          <label><input type="radio" name="box12cell_ncell" value="1" checked onchange="PXR.onCellType()"> 1 Cell</label>' +
      '          <label><input type="radio" name="box12cell_ncell" value="2" onchange="PXR.onCellType()"> 2 Cell</label>' +
      '        </div>' +
      '        <div class="px-opthalf px-optseg"><b>Segment Length (mm) :</b>' +
      '          <label><input type="text" spellcheck="false" class="form-input px-seg" id="segLen_s" value="' + SEG_DEF + '" onchange="PXR.redraw()"></label>' +
      '        </div>' +
      '        <div class="px-opthalf" style="flex:0 0 auto;flex-wrap:nowrap;white-space:nowrap;"><b>Cover Depth (mm) :</b>' +
      '          <label>Deck <input type="text" spellcheck="false" class="form-input px-cover" id="cover_deck_s" value="50" onchange="PXR.redraw()"></label>' +
      '          <label>Exterior <input type="text" spellcheck="false" class="form-input px-cover" id="cover_ext_s" value="40" onchange="PXR.redraw()"></label>' +
      '          <label>Interior <input type="text" spellcheck="false" class="form-input px-cover" id="cover_int_s" value="30" onchange="PXR.redraw()"></label>' +
      '        </div>' +
      '      </div>' +
      '      <div class="px-split">' +
      '        <div class="px-guide" id="box12cell_guide" style="flex:1 1 0;min-width:0;"></div>' +
      '        <div class="px-tblwrap" id="box12cell_vartable" style="max-height:680px;">' +
      '          <table class="px-tbl dim-tbl"><thead><tr><th>Dimension</th><th>Value / Formula</th><th class="px-symh" title="Check to enter the right side independently">&#8646;</th><th>Dimension</th><th>Value / Formula</th></tr></thead>' +
      '          <tbody>' + dimRowsHTML() + '</tbody></table>' +
      '        </div>' +
      '      </div>' +
      openingSectionHTML() +
      '      </div>' +
      '    </div>' +
      '  </div>' +

      '  <div class="draw-card">' +
      '    <div class="draw-card-header"><div><span class="draw-card-title">REBAR LAYOUT</span> <span class="draw-card-desc">단면 · 철근을 서버(숨은 엔진)에서 계산해 그린다 — 그림만 받는다</span></div>' +
      '      <div class="engine-ctrls"><button type="button" class="engine-btn engine-btn-lite" id="btnView3D" onclick="PXR.toggle3D()" title="3D 를 별도 창으로 엽니다 (Esc · 바깥 클릭으로 닫기)">&#9634; 3D 보기</button></div>' +
      '    </div>' +
      '    <div class="draw-card-body" style="padding:0;">' +
      '      <div class="phys-split">' +
      '        <div class="phys-pane"><span class="phys-cap">2D &mdash; SECTION</span>' +
      '          <div id="stage2d" style="width:100%;aspect-ratio:16/9;background:#41699b;overflow:hidden;cursor:grab;"></div></div>' +
      '        <div class="phys-pane" id="paneJ"><span class="phys-cap">J &mdash; 철근마다 지금 값</span>' +
      '          <div id="jLive" style="width:100%;height:420px;overflow:auto;background:#0f1b2d;color:#e2e8f0;padding:32px 12px 10px;box-sizing:border-box;font-size:12.5px;"></div></div>' +
      '      </div>' +
      //  3D — 버튼을 누르면 화면 위에 뜨는 창 (2026-12-13 · 그 자리에는 J 표)
      '      <div id="pane3d" style="display:none;position:fixed;left:0;top:0;right:0;bottom:0;z-index:9000;background:rgba(15,23,42,0.55);" onclick="if(event.target===this)PXR.toggle3D()">' +
      '        <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(1180px,94vw);background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,0.45);">' +
      '          <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-bottom:1px solid #e2e8f0;"><b id="cap3d" style="font-size:13px;letter-spacing:.04em;color:#182430;">3D &mdash; DIAPHRAGM</b>' +
      '            <button type="button" class="engine-btn engine-btn-lite" onclick="PXR.toggle3D()">닫기 &#10005;</button></div>' +
      '          <div style="position:relative;"><div class="view3d-bar" id="view3dBar">' + view3dBarHTML() + '</div>' +
      '            <div id="render3dContainer" style="width:100%;aspect-ratio:16/9;max-height:80vh;background:#41699b;overflow:hidden;cursor:grab;"></div></div>' +
      '        </div>' +
      '      </div>' +
      '      <div id="elevWrap" style="display:none;padding:10px 14px;"><div style="font-size:12px;color:#64748b;margin:2px 0 4px;">교축방향 폐합철근 (입면)</div><div id="stage_elev"></div></div>' +
      '    </div>' +
      '  </div>' +

      '  <div class="draw-card" id="procCard" style="display:none;">' +
      '    <div class="draw-card-header"><div><span class="draw-card-title">J 수렴 기록</span> <span class="draw-card-desc">서버 엔진이 걸음마다 적은 J 값 — 철근이 자리를 잡는 것은 J 를 줄여 가는 계산이다</span></div></div>' +
      '    <div class="draw-card-body"><div id="procBody"></div></div>' +
      '  </div>' +
      '  <div class="draw-card" id="verifyCard" style="display:none;">' +
      '    <div class="draw-card-header"><div><span class="draw-card-title">VERIFY</span> <span class="draw-card-desc">(a) 파라메트릭 정답 vs (c) J — 서버가 같은 단면을 세 방법으로 (APF 는 정답을 목표점으로 받음)</span></div></div>' +
      '    <div class="draw-card-body"><div id="verifyBody"></div></div>' +
      '  </div>' +
      '  <div class="draw-card">' +
      '    <div class="draw-card-header"><div><span class="draw-card-title">REBAR</span> <span class="draw-card-desc">trebar / lrebar / crebar / srebar &mdash; [Load Excel] 로 입력</span></div></div>' +
      '    <div class="draw-card-body"><div id="rebarBody"></div></div>' +
      '  </div>' +
      '</div>';
  }

  // ── 철근 입력표 (읽기전용 — 불러온 엑셀 행을 보여준다) ──────────────────────
  function renderRebarTable() {
    var body = el('rebarBody');
    if (!body) return;
    var SCHEMA = [
      ['trebar', 'id', 'code', 'dia', 'init (x, y, rot)', 'set', 'segs (len)', 'angs', 'nors', 'barStart', 'barEnd', 'radius', 'z'],
      ['lrebar', 'id', 'dia', 'num', 'init (x, y, rot)', 'range (-, +)', 'nors', 'ctc', 'ctcmax', 'ctcmin', 'gap', 'path', 'z'],
      ['crebar', 'id', 'dia', 'plane', 'at (cell/all/range)', 'set', 'lap', 'from', 'to', 'ctc', '', 'ctcmin, ctcmax', ''],
      ['srebar', 'id', 'code', 'dia', 'init (x, y, rot)', 'range (-, +)', 'num', 'ctc', 'len', 'seat', '', 'ctcmin, ctcmax', 'z'],
      ['duct', 'id', 'shape', 'D / B', 'H', 'x', 'y', 'ref', 'clr', 'field (off = 그림만)', '', '', ''],
      ['param', 'id', '면 번호 (조각 순서대로 ; 로 — 파라메트릭 전용)', '', '', '', '', '', '', '', '', '', '']
    ];
    var ncol = SCHEMA[0].length;
    var rows = [];
    (_excelData || []).forEach(function (r) {
      var t = firstTok(r).toLowerCase();
      if (t === 'trebar' || t === 'lrebar' || t === 'crebar' || t === 'srebar' || t === 'duct' || t === 'param') rows.push(r);
    });
    var h = '<div class="rebar-table-wrap"><table class="rebar-table"><thead>';
    SCHEMA.forEach(function (row) {
      h += '<tr class="rebar-schema-row">';
      for (var i = 0; i < ncol; i++) h += '<th class="' + (i === 0 ? 'rs-type' : '') + '">' + esc(row[i]) + '</th>';
      h += '</tr>';
    });
    h += '</thead><tbody>';
    if (rows.length) {
      rows.forEach(function (r) {
        var pm = firstTok(r).toLowerCase() === 'param';   // 파라메트릭 전용 행은 노랗게
        h += '<tr>';
        for (var i = 0; i < ncol; i++) h += '<td' + (pm ? ' style="background:#fffbeb"' : '') + '>' + esc(r[i]) + '</td>';
        h += '</tr>';
      });
    } else {
      h += '<tr><td colspan="' + ncol + '" style="text-align:center;color:#94a3b8;padding:14px;">[Load Excel] 로 철근 데이터를 불러오세요 — 또는 단면만 그립니다.</td></tr>';
    }
    body.innerHTML = h + '</tbody></table></div>';
  }
  function firstTok(r) { if (!r) return ''; for (var i = 0; i < r.length; i++) { var t = String(r[i] == null ? '' : r[i]).trim(); if (t !== '') return t; } return ''; }

  // ── 핸들러 ────────────────────────────────────────────────────────────────
  var PX = {
    _view3D: 'iso', _proj3D: 'persp', _is3D: false,
    //  opts (선택) : { mode: 'PSCBOX' | 카탈로그 키 — 처음 띄울 단면, opening: false — 개구부 '고려' 끄고 시작 }
    //  /dev/ 의 PSCBOX · REBAR 메뉴가 이 화면을 PSCBOX 로 띄운다 (REBAR PARA 는 opts 없이 = 예전 그대로)
    mount: function (rootId, opts) {
      var root = el(rootId); if (!root) return;
      opts = opts || {};
      if (opts.mode) _secMode = opts.mode;
      _excelData = null; _polyRow = null; _exData = false;
      _paraPage = /rebarpara/i.test(String(rootId));
      if (_paraPage && !opts.mode) _secMode = 'EX_T';   // 파라메트릭 화면은 예제 T형보로 시작
      if (isEx()) { _excelData = exRows(); _exData = true; }
      root.innerHTML = mountHTML();
      if (opts.opening === false) { var oc0 = el('opConsider'), ob0 = el('openingBody'); if (oc0) oc0.checked = false; if (ob0) ob0.style.display = 'none'; }
      syncSectionUI();
      initStages();
      renderRebarTable();
      this._mark3DBar();
      //  칸에서 Enter = 계산
      root.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target && ev.target.tagName === 'INPUT' && ev.target.type !== 'file') { ev.target.blur(); PX.calc(); } });
      this.calc();          // 처음 열 때 한 번
    },
    //  3D 창 열고/닫기 — 화면 위에 뜨는 창이다 (Esc · 바깥 클릭 · [닫기]). 열 때 그린다.
    toggle3D: function () {
      var pane = el('pane3d'), btn = el('btnView3D'); if (!pane) return;
      var on = pane.style.display === 'none';
      pane.style.display = on ? 'block' : 'none';
      if (btn) btn.classList.toggle('active', on);
      this._is3D = on;
      if (!this._esc3D) { var self = this; this._esc3D = function (ev) { if (ev.key === 'Escape' && self._is3D) self.toggle3D(); }; }
      document.removeEventListener('keydown', this._esc3D);
      if (on) { document.addEventListener('keydown', this._esc3D); this._mark3DBar(); if (_last) draw3D(viewData(_last)); }
    },
    //  시점 : 장면이 서 있으면 카메라만 옮기고, 아니면 다시 그린다
    view3D: function (name) {
      this._view3D = name; this._mark3DBar();
      var st = this._st3D();
      if (st && typeof st.setView === 'function') { st.setView(name); return; }
      if (_last) draw3D(_last);
    },
    //  투영 : persp(투시) · ortho(정사). 보던 각도는 유지
    proj3D: function (kind) {
      this._proj3D = (kind === 'ortho') ? 'ortho' : 'persp'; this._mark3DBar();
      var st = this._st3D();
      if (st && typeof st.setProjection === 'function') { st.setProjection(this._proj3D); return; }
      if (_last) draw3D(_last);
    },
    _st3D: function () { var h = el('render3dContainer'); return (h && h._pscdia3d) || null; },
    _mark3DBar: function () {
      var bar = el('view3dBar'); if (!bar) return;
      var self = this;
      Array.prototype.forEach.call(bar.querySelectorAll('[data-v]'), function (b) { b.classList.toggle('active', b.getAttribute('data-v') === self._view3D); });
      Array.prototype.forEach.call(bar.querySelectorAll('[data-p]'), function (b) { b.classList.toggle('active', b.getAttribute('data-p') === self._proj3D); });
    },
    onCellType: function () { this.redraw(); },
    onSection: function () {
      var s = el('pxSecSel'); _secMode = s ? s.value : 'AASHTO_IV';
      //  예제 단면 : 올린 엑셀이 없으면 예제 철근 행을 채운다. 예제끼리 오갈 때 행은 그대로 — 단면만 바뀐다.
      if (isEx()) { if (!_excelData || _exData) { _excelData = exRows(); _exData = true; } }
      else if (_exData) { _excelData = null; _exData = false; }
      renderRebarTable(); syncSectionUI();
      if (isEx()) this.calc(); else this.redraw();
    },
    onOpConsider: function () {
      var c = el('opConsider'), body = el('openingBody');
      if (body) body.style.display = (c && c.checked) ? '' : 'none';
      this.redraw();
    },
    onSymLeft: function (lk, rk) {
      var cb = el('asym_' + rk); if (cb && cb.checked) return;
      var li = el(lk + '_s'), ri = el(rk + '_s'); if (li && ri) ri.value = li.value;
    },
    onAsymToggle: function (lk, rk, on) {
      var ri = el(rk + '_s'); if (ri) ri.disabled = !on;
      if (!on) { var li = el(lk + '_s'); if (li && ri) ri.value = li.value; this.redraw(); }
    },
    loadExcel: function () { var f = el('excelFileInput'); if (f) f.click(); },
    toggleLoadLog: function () { var p = el('pxLoadLog'); if (p) p.style.display = (p.style.display === 'none' || !p.style.display) ? 'block' : 'none'; },
    //  칸을 고칠 때마다 서버를 부르지 않는다 — 고친 것만 표시해 두고, [계산] 을 누를 때 한 번 계산한다.
    redraw: function () { markDirty(true); },
    setMethod: function () { syncSectionUI(); if (_last) { draw(_last); draw3D(viewData(_last)); renderVerify(_last); renderProc(_last); statusOf(_last); } },
    replay: function () { if (_last) { if (method() === 'param' && paramOf(_last)) setStatus('파라메트릭은 과정이 없습니다 — 교점을 계산해 바로 그립니다. 「방법」을 CAF 로 바꾸면 과정을 볼 수 있습니다'); else if (hasProc(_last)) draw(_last); else setStatus('과정 기록이 없습니다 — 엑셀 철근 행(또는 예제)이 있는 I/T · 사용자 단면에서 [계산] 뒤에 볼 수 있습니다'); } },
    calc: function () { markDirty(false); solve(gatherRows()); }
  };
  window.PXR = PX;

  // ── 입력 → 시트 행 ─────────────────────────────────────────────────────────
  function gatherRows() {
    if (isGirder()) {
      var gr = [], c = val('g_cover') || '40';
      if (isEx()) gr.push(['poly', EX_SECS[_secMode][1]]);
      else if (_secMode === 'POLY') { if (_polyRow) gr.push(_polyRow); else gr.push(['section', 'AASHTO_IV']); }
      else gr.push(['section', _secMode]);
      gr.push(['cover', c, c, c]);
      var hasRebar = false, gd = el('g_duct'), ductOn = !gd || gd.checked;
      (_excelData || []).forEach(function (r) {
        var t = firstTok(r).toLowerCase();
        if (t === 'trebar' || t === 'lrebar') { hasRebar = true; gr.push(r); }
        else if (t === 'seat1' || t === 'ductescape' || t === 'param' || (t === 'duct' && ductOn)) gr.push(r);   // 면 고르기 규칙 · 덕트 탈출 · 파라메트릭 면 지정 · 덕트
      });
      var ga = el('g_auto');
      if (!hasRebar && (!ga || ga.checked)) gr.push(['auto', 'corner', val('g_ds') || 13, val('g_dl') || 16, val('g_ctc') || 150]);
      var gv = el('g_verify');
      if (gv && gv.checked && !isPoly()) gr.push(['verify', val('g_n') || 20, val('g_jxy') || 25, val('g_jr') || 5, 20261114]);
      return gr;
    }
    var rows = [];
    var nc = document.querySelector('input[name="box12cell_ncell"]:checked');
    rows.push(['type', (nc && nc.value === '2') ? '2c' : '1c']);
    ADEFS.forEach(function (d) { rows.push(['dim', d[0], val(d[0] + '_s')]); });
    rows.push(['cover', val('cover_deck_s'), val('cover_ext_s'), val('cover_int_s')]);
    rows.push(['diathk', val('diaThk_s')]);
    var consider = el('opConsider');
    if (consider && !consider.checked) rows.push(['open', 'none']);   // 고려 안 함 → 개구부 없음
    else rows.push(['open', val('op1_shape'), val('op1_B'), val('op1_H'), val('op1_CTTX'), val('op1_CTTY'), val('op1_CTBX'), val('op1_CTBY'), val('op1_X'), val('op1_Y')]);
    // 불러온 엑셀의 철근·덕트 행만 통과 (치수/커버/개구부는 화면 입력이 기준)
    (_excelData || []).forEach(function (r) {
      var t = firstTok(r).toLowerCase();
      if (t === 'trebar' || t === 'lrebar' || t === 'crebar' || t === 'srebar' || t === 'duct') rows.push(r);
    });
    return rows;
  }

  // ── 엑셀 → 화면 입력칸 채우기 ──────────────────────────────────────────────
  function cellAt(row, c) { return (row && row[c] != null) ? String(row[c]).trim() : ''; }
  function populateFromRows(rows) {
    //  I/T 시트 : section / poly / cover / auto 행
    var gKeys = {}; GIRDERS.forEach(function (g) { gKeys[g[0]] = 1; });
    var sawGirder = false;
    rows.forEach(function (r) {
      var t = firstTok(r).toLowerCase();
      if (t === 'section') { var k = String(cellAt(r, 1)).toUpperCase(); if (gKeys[k]) { _secMode = k; sawGirder = true; } }
      else if (t === 'poly') { _polyRow = r; _secMode = 'POLY'; sawGirder = true; }
      else if (t === 'auto') { if (cellAt(r, 2)) { var e1 = el('g_ds'); if (e1) e1.value = cellAt(r, 2); } if (cellAt(r, 3)) { var e2 = el('g_dl'); if (e2) e2.value = cellAt(r, 3); } if (cellAt(r, 4)) { var e3 = el('g_ctc'); if (e3) e3.value = cellAt(r, 4); } }
      else if (t === 'cover' && sawGirder) { var cv = cellAt(r, 2) || cellAt(r, 1); var ec = el('g_cover'); if (ec && cv) ec.value = cv; }
    });
    if (sawGirder) { syncSectionUI(); return; }
    var hasDim = rows.some(function (r) { var t = firstTok(r).toLowerCase(); return t === 'dim' || t === 'type'; });
    if (hasDim) {
      _secMode = 'PSCBOX'; syncSectionUI();
      //  open 행이 없는 박스 시트 = 거더(일반 단면) → 화면 기본 개구부를 쓰지 않는다
      var hasOpen = rows.some(function (r) { return (r || []).some(function (c) { return String(c == null ? '' : c).trim().toLowerCase() === 'open'; }); });
      if (!hasOpen) { var oc1 = el('opConsider'); if (oc1) oc1.checked = false; }
    }
    var keyByLower = {}; ADEFS.forEach(function (d) { keyByLower[d[0].toLowerCase()] = d[0]; });
    rows.forEach(function (r) {
      if (!r) return;
      var n = r.length, hc = -1, kind = '';
      for (var c = 0; c < n; c++) { var t = cellAt(r, c).toLowerCase(); if (t === 'type' || t === 'dim' || t === 'cover' || t === 'open' || t === 'diathk' || t === 'dia_thk') { hc = c; kind = t; break; } }
      if (hc < 0) return;
      if (kind === 'type') {
        var v = cellAt(r, hc + 1).toLowerCase(), two = (v === '2c' || v === '2');
        var rb = document.querySelector('input[name="box12cell_ncell"][value="' + (two ? '2' : '1') + '"]'); if (rb) rb.checked = true;
      } else if (kind === 'dim') {
        var key = keyByLower[cellAt(r, hc + 1).toLowerCase()];
        if (key) { var e = el(key + '_s'); if (e) { var raw = cellAt(r, hc + 2); e.value = (raw === '' || raw === '-') ? '0' : raw; } }
      } else if (kind === 'cover') {
        ['cover_deck_s', 'cover_ext_s', 'cover_int_s'].forEach(function (id, k) { var vv = cellAt(r, hc + 1 + k); if (vv !== '') { var e = el(id); if (e) e.value = vv; } });
      } else if (kind === 'diathk') {
        var e2 = el('diaThk_s'); if (e2) e2.value = cellAt(r, hc + 1);
      } else if (kind === 'open') {
        var sv = cellAt(r, hc + 1).toLowerCase();
        var consEl = el('opConsider');
        if (sv === 'none' || sv === '-') { if (consEl) consEl.checked = false; }
        else {
          if (consEl) consEl.checked = true;
          var shapeMap = { rect: 'RECT', rectangle: 'RECT', hex: 'HEX', hexagon: 'HEX', oct: 'OCT', octagon: 'OCT' };
          var at = hc + 1;
          if (/^\d+$/.test(cellAt(r, at)) && cellAt(r, at) !== '') at++;   // 옛 형식의 셀 번호 건너뛰기
          var sh = shapeMap[cellAt(r, at).toLowerCase()]; if (sh) { var se = el('op1_shape'); if (se) se.value = sh; }
          var flds = ['B', 'H', 'CTTX', 'CTTY', 'CTBX', 'CTBY', 'X', 'Y'];
          for (var k2 = 0; k2 < flds.length; k2++) { var vv2 = cellAt(r, at + 1 + k2); var fe = el('op1_' + flds[k2]); if (fe && vv2 !== '') fe.value = vv2; }
        }
      }
    });
    // sym 미러 (비대칭 체크 안 된 쌍은 좌측값으로 우측 채움)
    DIM_LAYOUT.forEach(function (it) {
      if (it.t === 'sym') { var cb = el('asym_' + it.r); var li = el(it.l + '_s'), ri = el(it.r + '_s'); if (li && ri && !(cb && cb.checked)) ri.value = li.value; }
    });
    // 엑셀이 정한 개구부 고려 여부에 맞춰 OPENING 본문 펼침/접기 동기화
    var oc = el('opConsider'), ob = el('openingBody');
    if (ob) ob.style.display = (oc && oc.checked) ? '' : 'none';
  }

  // ── 서버 호출 ──────────────────────────────────────────────────────────────
  var _dirty = false;
  function markDirty(on) {
    _dirty = !!on;
    var b = el('pxCalcBtn');
    if (b) { b.style.background = on ? '#f59e0b' : ''; b.style.borderColor = on ? '#d97706' : ''; b.style.boxShadow = on ? '0 0 0 3px rgba(245,158,11,.25)' : ''; }
    if (on && !_busy) setStatus('입력이 바뀌었습니다 — [계산] 을 누르면 반영됩니다');
  }
  function setStatus(msg, bad) { var s = el('pxStatus'); if (s) { s.textContent = msg; s.style.color = bad ? '#dc2626' : '#64748b'; } }
  function solve(rows) {
    //  진행 중이면 요청을 버리지 않고 "최신 입력"만 대기열에 둔다 — 끝나면 그걸로 다시 그린다.
    //  (엑셀 로드가 초기 계산과 겹치면 옛 버전은 if(_busy)return 으로 버려져 그림이 안 바뀌었다.)
    if (_busy) { _queued = rows; return; }
    _busy = true;
    setStatus('서버에서 계산 중…');
    var done = function () {
      _busy = false;
      if (_queued) { var q = _queued; _queued = null; solve(q); return; }   // 대기 중 최신 입력으로 재계산
      if (_dirty) markDirty(true);                                           // 계산하는 동안 또 고쳤다
    };
    fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sheet: rows }) })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data || !data.ok) { setStatus((data && data.error) || '계산 실패', true); done(); return; }
        if (isGirder() && data.kind !== 'girder') { setStatus('서버 엔진이 옛 버전입니다 — pull.php 를 한 번 돌려 주세요 (I/T 거더 없음)', true); done(); return; }
        draw(data);
        if (data.kind !== 'girder') { drawGuide(data); drawOpening(data); }
        draw3D(viewData(data));
        fillLog(data.log);
        renderVerify(data); renderProc(data);
        var nb = (data.bars2d || []).length, nl = (data.lbars2d || []).length, nh = (data.hoops || []).length, nm = (data.mesh2d || []).length;
        if (data.kind === 'girder') {
          var nd = 0; (data.lbars2d || []).forEach(function (b) { nd += (b.dots || []).length; });
          statusOf(data);
        } else
        setStatus('완료 — trebar ' + nb + ' · lrebar ' + nl + ' · 폐합 ' + nh + ' · 면철근망 ' + nm + (data.stub ? ' (stub)' : ''));
        done();
      })
      .catch(function (e) { setStatus('서버 연결 실패: ' + e.message, true); done(); });
  }
  //  파라메트릭 결과 (서버 pcmp — param 행이 있을 때. 표준 거더는 verify.param)
  function paramOf(data) {
    if (!data) return null;
    if (data.pcmp) return { bars: data.pcmp.bars || [], long: data.pcmp.long || [], pockets: data.pcmp.pockets || [], full: true };
    var v = data.verify && data.verify.param; if (!v) return null;
    return { bars: (v.bars || []).map(function (b) { return { id: b.id, dia: 13, pts: b.pts }; }), long: [], pockets: (v.long || []).filter(function (l) { return l.kind === 'pocket' || l.kind === 'under'; }), full: false };
  }
  //  방법이 「파라메트릭」이면 3D 도 파라메트릭 좌표로
  function viewData(data) {
    var P = paramOf(data); if (method() !== 'param' || !P || !P.full || data.kind !== 'girder') return data;
    var c = {}; Object.keys(data).forEach(function (k) { c[k] = data[k]; });
    c.bars2d = P.bars.map(function (b) { return { id: b.id, dia: b.dia, z: 0, pts: b.pts }; });
    c.lbars2d = P.long.map(function (l) { return { id: l.id, dia: l.dia, z: 0, dots: l.dots }; });
    return c;
  }
  function statusOf(data) {
    if (!data || data.kind !== 'girder') return;
    var nb = (data.bars2d || []).length, nl = (data.lbars2d || []).length, nd = 0; (data.lbars2d || []).forEach(function (b) { nd += (b.dots || []).length; });
    var m = method(), P = paramOf(data);
    if (m === 'param' && P && P.full) { var pd = 0; P.long.forEach(function (l) { pd += (l.dots || []).length; }); var nn = noParamIds(data).length; setStatus('완료 — 파라메트릭 · 횡방향 ' + P.bars.length + ' · 종방향 ' + pd + ' · 면 지정 ' + data.pcmp.nFace + '개 (교점 계산)' + (nn ? ' · 면으로 정할 수 없는 철근 ' + nn + '개는 시작 자리 그대로(회색 점선)' : ''), !!nn); }
    else if (m === 'param') setStatus('이 입력에는 param 행(조각마다 놓일 면)이 없어 파라메트릭을 계산하지 못했습니다 — CAF 결과를 그립니다', true);
    else setStatus('완료 — ' + (m === 'both' ? '둘 겹쳐 보기 · ' : 'CAF · ') + (data.label || '') + ' · 횡방향 ' + nb + ' · 종방향 ' + nd + ' (' + nl + ' 줄) · 서버 ' + data.ms + ' ms');
  }
  function fillLog(lines) { var p = el('pxLoadLog'); if (p) p.innerHTML = (lines || []).map(function (l) { return '<div>' + esc(l) + '</div>'; }).join(''); }

  //  치수선 가이드 — 서버가 준 기하(geo)+치수(ap)로 공개 drawer(pscDrawGuide)가 그린다.
  function drawGuide(data) {
    var host = el('box12cell_guide'); if (!host) return;
    if (typeof window.pscDrawGuide !== 'function' || !data.geo || !data.ap) {
      if (!host.innerHTML) host.innerHTML = '<div style="padding:16px;color:#94a3b8;font-size:12px;">가이드 도면 로딩 중…</div>';
      return;
    }
    try { window.pscDrawGuide('box12cell_guide', data.ap, data.geo); } catch (e) { /* 가이드 실패는 치명적 아님 */ }
  }

  // ── 엑셀 읽기 ─────────────────────────────────────────────────────────────
  function onFile(file) {
    var reader = new FileReader();
    reader.onload = function (ev) {
      try {
        var wb = XLSX.read(ev.target.result, { type: 'array' });
        var ws = wb.Sheets['input'] || wb.Sheets[wb.SheetNames[0]];
        var rows = XLSX.utils.sheet_to_json(ws, { header: 1, blankrows: false, defval: '' });
        _excelData = rows; _exData = false;
        populateFromRows(rows);
        renderRebarTable();
        PX.calc();            // 엑셀을 불러오면 한 번 계산
      } catch (e) { setStatus('엑셀 읽기 실패: ' + e.message, true); }
    };
    reader.readAsArrayBuffer(file);
  }

  // ════════════════ 그리기 (서버 좌표만 — 알고리즘 없음) ════════════════════
  //  그림칸은 폭에 맞춰 16:9 비율을 유지한다 (원본 renderView 의 aspect 와 같은 규칙).
  var AR169 = 16 / 9;
  function sizeStage169(hostEl, st) {
    if (!hostEl || !st) return;
    var w = hostEl.clientWidth || 600, h = Math.max(180, Math.round(w / AR169));
    hostEl.style.height = h + 'px';
    st.width(w); st.height(h);
  }
  //  휠 줌 + 드래그 팬 + 더블클릭 리셋 (원본 철근도와 같은 조작). 선·점 두께는 stage 배율로 같이 커진다.
  //  2D 철근도 줌/팬 — **스테이지를 스케일하지 않고 다시 그린다**(_view). 그래서
  //  외곽선·격자는 크리스프 2px/1px 를 유지하고, 간격·철근(지름비례)만 커진다.
  //  (stage.scale 로 하면 선 두께까지 같이 커져 「이미지 확대」처럼 보인다.)
  function attachZoomPan2D(st) {
    if (!st || st._zp2) return; st._zp2 = true;
    var cont = st.container(); try { cont.style.cursor = 'grab'; } catch (e) {}
    var panning = false, lastX = 0, lastY = 0, raf = 0;
    function redraw() { if (_last) draw(_last, true); }   // noAnim: 줌/팬은 최종상태를 다시 그릴 뿐
    function schedule() { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; redraw(); }); }
    cont.addEventListener('wheel', function (e) {
      e.preventDefault();
      var rect = cont.getBoundingClientRect();
      var px = e.clientX - rect.left, py = e.clientY - rect.top;
      var W = st.width(), H = st.height();
      var r = e.deltaY > 0 ? 1 / 1.12 : 1.12;
      var nk = Math.max(0.4, Math.min(80, _view.k * r)); r = nk / _view.k;
      //  포인터 아래 모형점이 제자리에 있도록 팬을 보정 (W/2·H/2 가 fitView 의 중심)
      _view.dx = px - W / 2 - (px - W / 2 - _view.dx) * r;
      _view.dy = py - H / 2 - (py - H / 2 - _view.dy) * r;
      _view.k = nk;
      redraw();
    }, { passive: false });
    cont.addEventListener('mousedown', function (e) { panning = true; lastX = e.clientX; lastY = e.clientY; try { cont.style.cursor = 'grabbing'; } catch (x) {} });
    window.addEventListener('mousemove', function (e) { if (!panning) return; _view.dx += (e.clientX - lastX); _view.dy += (e.clientY - lastY); lastX = e.clientX; lastY = e.clientY; schedule(); });
    window.addEventListener('mouseup', function () { if (panning) { panning = false; try { cont.style.cursor = 'grab'; } catch (x) {} } });
    cont.addEventListener('dblclick', function () { _view.k = 1; _view.dx = 0; _view.dy = 0; redraw(); });
  }
  //  입면(elev) 스테이지 — 보조라 예전 방식(스테이지 스케일) 그대로.
  function attachStageZoomPan(st) {
    if (!st || st._zp) return; st._zp = true;
    st.draggable(true);
    try { st.container().style.cursor = 'grab'; } catch (e) {}
    st.on('wheel', function (e) {
      e.evt.preventDefault();
      var old = st.scaleX() || 1;
      var ptr = st.getPointerPosition();
      if (!ptr) { var rect = st.container().getBoundingClientRect(); ptr = { x: e.evt.clientX - rect.left, y: e.evt.clientY - rect.top }; }
      var mp = { x: (ptr.x - st.x()) / old, y: (ptr.y - st.y()) / old };
      var ns = Math.max(0.4, Math.min(80, e.evt.deltaY > 0 ? old / 1.12 : old * 1.12));
      st.scale({ x: ns, y: ns }); st.position({ x: ptr.x - mp.x * ns, y: ptr.y - mp.y * ns }); st.batchDraw();
    });
    st.on('dblclick dbltap', function () { st.scale({ x: 1, y: 1 }); st.position({ x: 0, y: 0 }); st.batchDraw(); });
  }
  function initStages() {
    var host = el('stage2d'); if (!host) return;
    stage = new Konva.Stage({ container: 'stage2d', width: host.clientWidth || 600, height: 420 });
    layer = new Konva.Layer(); barLayer = new Konva.Layer();
    stage.add(layer); stage.add(barLayer);
    sizeStage169(host, stage);
    attachZoomPan2D(stage);
    var ehost = el('stage_elev');
    if (ehost) { elevStage = new Konva.Stage({ container: 'stage_elev', width: host.clientWidth || 600, height: 220 }); elevLayer = new Konva.Layer(); elevStage.add(elevLayer); attachStageZoomPan(elevStage); }
    var fi = el('excelFileInput'); if (fi) fi.addEventListener('change', function (e) { if (e.target.files[0]) onFile(e.target.files[0]); });
    window.addEventListener('resize', function () {
      if (!stage || !host) return;
      sizeStage169(host, stage);
      if (elevStage) elevStage.width(host.clientWidth || 600);
      if (_last) { draw(_last); drawOpening(_last); }
    });
  }
  // ── 3D 뷰 (오른쪽 칸) ───────────────────────────────────────────────────────
  //  시점·투영 버튼 바 (원본 bim_pscbox_diaphragm_test 의 view3d-bar 와 동일)
  function view3dBarHTML() {
    var vb = ['iso', 'front', 'back', 'top', 'bottom', 'left', 'right'].map(function (v) {
      return '<button type="button" data-v="' + v + '" onclick="PXR.view3D(\'' + v + '\')">' + v.toUpperCase() + '</button>';
    }).join('');
    var pb = [['persp', 'PERSP'], ['ortho', 'ORTHO']].map(function (p) {
      return '<button type="button" data-p="' + p[0] + '" onclick="PXR.proj3D(\'' + p[0] + '\')">' + p[1] + '</button>';
    }).join('');
    return vb + '<span class="view3d-sep"></span>' + pb;
  }
  //  서버 2D 결과 → 3D 모듈 cfg (모듈이 교축 z 로 편다). 엔진 비밀 없음.
  function collect3D(data) {
    var sec = data.section || {};
    var tre = (data.bars2d || []).map(function (b) { return { id: b.id, dia: b.dia, pts: b.pts }; });
    var lre = [];
    (data.lbars2d || []).forEach(function (b) { (b.dots || []).forEach(function (p) { lre.push({ id: b.id, dia: b.dia, x: p[0], y: p[1] }); }); });
    var hoops = (data.hoops || []).map(function (h) { return { plane: h.plane, at: h.at, pts: h.pts, dia: h.dia }; });
    //  사각 매입물(슬래브를 꿰뚫는 관 · 슬리브) — 3D 에서는 세운 원통으로. 장이 없는(field off) 것은 뺀다
    var embeds = [];
    (sec.ducts || []).forEach(function (d) {
      if (d.shape === 'circ' || !d.pts || d.pts.length < 3 || d.field === false) return;
      var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; d.pts.forEach(function (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
      embeds.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 });
    });
    return {
      outer: sec.outer || [], cells: sec.cells || [], openings: sec.openings || [],
      segLen: SEG_DEF, diaT: DIA_DEF, treCtc: 150,
      trebar: tre, lrebar: lre, hoops: hoops, embeds: embeds
    };
  }
  function draw3D(data) {
    if (!data) return;
    var pane = el('pane3d'); if (pane && pane.style.display === 'none') return;
    if (!el('render3dContainer')) return;
    if (!window.RWSVG || typeof window.RWSVG.render3d !== 'function') return;
    var cfg = collect3D(data);
    cfg.view = PX._view3D; cfg.proj = PX._proj3D;
    try { window.RWSVG.render3d('render3dContainer', 'render_pscboxdia_3d', MOD3D, [cfg]); } catch (e) {}
  }

  //  입력칸 → 개구부 입력 객체 (구멍상세·단면내위치 그림이 쓴다)
  function readOpeningInput() {
    var c = el('opConsider');
    var num = function (id) { var v = parseFloat(val(id)); return isFinite(v) ? v : 0; };
    return {
      on: !c || c.checked,
      shape: val('op1_shape') || OPEN_DEF.shape,
      B: num('op1_B'), H: num('op1_H'),
      cttx: num('op1_CTTX'), ctty: num('op1_CTTY'),
      ctbx: num('op1_CTBX'), ctby: num('op1_CTBY'),
      X: num('op1_X'), Y: num('op1_Y')
    };
  }
  //  형상에 따라 쓰이지 않는 코너컷 칸을 잠근다 (RECT 없음 · HEX 위만 · OCT 위·아래)
  function syncOpeningInputs(o) {
    ['CTTX', 'CTTY'].forEach(function (k) { var e = el('op1_' + k); if (e) e.disabled = !o.on || o.shape === 'RECT'; });
    ['CTBX', 'CTBY'].forEach(function (k) { var e = el('op1_' + k); if (e) e.disabled = !o.on || o.shape !== 'OCT'; });
    ['op1_shape', 'op1_B', 'op1_H', 'op1_X', 'op1_Y'].forEach(function (id) { var e = el(id); if (e) e.disabled = !o.on; });
  }
  //  Opening 그림 — 구멍상세(op_detail) + 단면내 위치(op_face). 서버 ap/geo + 입력값으로만 (공개 drawer).
  function drawOpening(data) {
    var o = readOpeningInput();
    syncOpeningInputs(o);
    var c = el('opConsider');
    if (c && !c.checked) return;                 // 고려 안 함 → openingBody 숨김 상태
    var slope = (data && data.ap && Number(data.ap.SLB)) || 0;
    if (typeof window.pscDrawHoleDetail === 'function') { try { window.pscDrawHoleDetail('op_detail', o, slope); } catch (e) {} }
    if (typeof window.pscDrawDiaFace === 'function' && data && data.ap && data.geo) { try { window.pscDrawDiaFace('op_face', data.ap, data.geo, o); } catch (e) {} }
  }
  function fitView(pts) {
    var minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    pts.forEach(function (p) { if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0]; if (p[1] < miny) miny = p[1]; if (p[1] > maxy) maxy = p[1]; });
    var W = stage.width(), H = stage.height(), pad = 28;
    var s0 = Math.min((W - 2 * pad) / Math.max(1, maxx - minx), (H - 2 * pad) / Math.max(1, maxy - miny));
    var s = s0 * _view.k;   // 줌은 배율로 들어가 **다시 그린다** (스테이지 스케일 아님)
    var cx = (minx + maxx) / 2, cy = (miny + maxy) / 2;
    var dx = _view.dx, dy = _view.dy;
    var T = function (p) { return [W / 2 + (p[0] - cx) * s + dx, H / 2 - (p[1] - cy) * s + dy]; };
    T.s = s; T.W = W; T.H = H;
    //  화면좌표 → 모형좌표 (격자가 보이는 영역 전체를 채우도록)
    T.inv = function (sx, sy) { return [cx + (sx - W / 2 - dx) / s, cy - (sy - H / 2 - dy) / s]; };
    return T;
  }
  function polyPoints(pts, T) { var a = []; pts.forEach(function (p) { var q = T(p); a.push(q[0], q[1]); }); return a; }
  function stopAnim() { if (animTimer) { clearInterval(animTimer); animTimer = null; } }

  //  격자 — 원본처럼 **보이는 화면 전체**를 채운다 (내용 상자만이 아니라). 원점 십자는 밝게.
  function drawGrid(T) {
    if (!T || !T.inv) return;
    var W = T.W, H = T.H;
    //  화면 네 귀퉁이를 모형좌표로 되돌려 보이는 영역을 구한다
    var c0 = T.inv(0, 0), c1 = T.inv(W, H);
    var minx = Math.min(c0[0], c1[0]), maxx = Math.max(c0[0], c1[0]);
    var miny = Math.min(c0[1], c1[1]), maxy = Math.max(c0[1], c1[1]);
    var span = Math.max(maxx - minx, maxy - miny), step = 1000;
    while (span / step > 30) step *= 2;                 // 너무 촘촘하지 않게
    while (span / step < 8 && step > 125) step /= 2;    // 확대하면 더 촘촘하게
    var x0 = Math.floor(minx / step) * step, x1 = Math.ceil(maxx / step) * step;
    var y0 = Math.floor(miny / step) * step, y1 = Math.ceil(maxy / step) * step;
    var fine = 'rgba(255,255,255,0.10)', axis = 'rgba(255,255,255,0.34)';
    for (var x = x0; x <= x1 + 0.5; x += step) {
      var a = T([x, y0]), b = T([x, y1]);
      layer.add(new Konva.Line({ points: [a[0], a[1], b[0], b[1]], stroke: Math.abs(x) < 0.5 ? axis : fine, strokeWidth: 1 }));
    }
    for (var y = y0; y <= y1 + 0.5; y += step) {
      var c = T([x0, y]), d = T([x1, y]);
      layer.add(new Konva.Line({ points: [c[0], c[1], d[0], d[1]], stroke: Math.abs(y) < 0.5 ? axis : fine, strokeWidth: 1 }));
    }
  }
  function draw(data, noAnim) {
    if (data !== _last) { _view.k = 1; _view.dx = 0; _view.dy = 0; }   // 새 계산이면 뷰 리셋 (줌/팬 재그리기는 같은 _last 라 유지)
    _last = data; stopAnim();
    if (!layer) return;
    layer.destroyChildren(); barLayer.destroyChildren();
    var sec = data.section || {}, all = [];
    (sec.outer || []).forEach(function (p) { all.push(p); });
    (sec.openings || []).forEach(function (op) { op.forEach(function (p) { all.push(p); }); });
    (data.bars2d || []).forEach(function (b) { (b.pts || []).forEach(function (p) { all.push(p); }); });
    (data.lbars2d || []).forEach(function (b) { (b.dots || []).forEach(function (p) { all.push(p); }); });
    (data.mesh2d || []).forEach(function (b) { (b.pts || []).forEach(function (p) { all.push(p); }); });
    (data.anim || []).forEach(function (a) { (a.frames || []).forEach(function (fr) { fr.forEach(function (s) { all.push([s[0], s[1]]); if (s.length >= 4) all.push([s[2], s[3]]); }); }); });
    if (hasProc(data)) Object.keys(data.jinit || {}).forEach(function (k) { (data.jinit[k] || []).forEach(function (p) { all.push(p); }); });   // 시작 자리도 화면 안에
    if (!all.length) { layer.draw(); barLayer.draw(); drawElev(data); return; }
    var T = fitView(all); _curT = T;
    drawGrid(T);   // 보이는 화면 전체를 채우는 격자 + 원점 십자
    //  원본 격벽 2D 팔레트(#41699b 바탕) : 외곽·개구부 흰선, 덕트 분홍(#FF61E6)
    if (sec.outer) layer.add(new Konva.Line({ points: polyPoints(sec.outer, T), stroke: '#ffffff', strokeWidth: 2, closed: true, lineJoin: 'round' }));
    (sec.cells || []).forEach(function (c) { layer.add(new Konva.Line({ points: polyPoints(c, T), stroke: 'rgba(255,255,255,0.45)', strokeWidth: 1, closed: true })); });
    (sec.openings || []).forEach(function (op) { layer.add(new Konva.Line({ points: polyPoints(op, T), stroke: '#ffffff', strokeWidth: 2, closed: true, lineJoin: 'round' })); });
    (sec.ducts || []).forEach(function (d) {
      //  장이 없는 덕트(field off)는 그림만 — 회색 점선으로 구분한다 (철근은 이 덕트를 모른다)
      var dcol = d.field === false ? '#cbd5e1' : '#FF61E6', ddash = d.field === false ? [5, 4] : null;
      if (d.shape === 'circ') { var c = T([d.x, d.y]); layer.add(new Konva.Circle({ x: c[0], y: c[1], radius: T.s * d.D / 2, stroke: dcol, strokeWidth: 1.5, dash: ddash })); }
      else if (d.pts) { layer.add(new Konva.Line({ points: polyPoints(d.pts, T), stroke: dcol, strokeWidth: 1.5, closed: true, dash: ddash })); }
    });
    (data.mesh2d || []).forEach(function (b) { layer.add(new Konva.Line({ points: polyPoints(b.pts || [], T), stroke: '#ea580c', strokeWidth: 1.4, lineCap: 'round', opacity: 0.9 })); });
    var M = data.kind === 'girder' ? method() : 'j', P = M === 'j' ? null : paramOf(data);
    if (P && P.full) drawFaceNos(sec.outer || [], P, T);
    if (P && M === 'both') drawParamStatic(P, T, false);
    layer.draw();
    jPaneFinal(data);   // 오른쪽 칸의 J 표 — 재생이 시작되면 playProcess 가 다시 짠다
    if (P && P.full && M === 'param') { drawParamStatic(P, T, true, data); barLayer.draw(); drawElev(data); return; }   // 파라메트릭 : 계산한 자리에 바로 — 과정이 없다
    if (!noAnim && data.anim && data.anim.length) playAnim(data, T);
    else if (!noAnim && hasProc(data)) playProcess(data, T);
    else {
      if (data.kind === 'girder') drawParam(data, T);
      if (data.kind === 'girder' && data.prims && data.prims.length) drawPrims(data, T); else drawBarsFinal(data.bars2d || [], T);
      drawTiesFinal(data.ties2d || [], T); drawLbarsFinal(data.lbars2d || [], T);
      if (data.kind === 'girder') drawParamLong(data, T);
      barLayer.draw();
    }
    drawElev(data);
  }
  //  철근 스타일 — 원본과 동일 : 실제 지름(mm) × 화면배율 로 선 두께.
  //  원본은 **선택(focus) 된 철근만** #FF3D00 글로우를 입힌다 — 기본은 심선 하나뿐(glowOp=0).
  //  색 : trebar 보라 #8A2BE2 · srebar 갈고리 **청록 #0E9F9F** · lrebar 금색 점.
  var TRE_COLOR = '#8A2BE2', SRE_COLOR = '#0E9F9F';
  function barW(dia, T) { return Math.max(0.8, (dia > 0 ? dia : 5) * T.s); }
  function addBar(pts, dia, T, core, glowOp) {
    var w = barW(dia, T);
    if (glowOp) barLayer.add(new Konva.Line({ points: pts, stroke: '#FF3D00', strokeWidth: w * 2.1, lineCap: 'round', lineJoin: 'round', opacity: glowOp }));
    barLayer.add(new Konva.Line({ points: pts, stroke: core, strokeWidth: w, lineCap: 'round', lineJoin: 'round' }));
  }
  function drawBarsFinal(bars2d, T) { bars2d.forEach(function (b) { addBar(polyPoints(b.pts || [], T), b.dia, T, TRE_COLOR, 0); }); }
  //  srebar 갈고리(ㄷ·∩) — 스터럽. 원본과 같은 청록(#0E9F9F).
  function drawTiesFinal(ties2d, T) { ties2d.forEach(function (b) { addBar(polyPoints(b.pts || [], T), b.dia, T, SRE_COLOR, 0); }); }
  function drawLbarsFinal(lbars2d, T) {
    lbars2d.forEach(function (b) {
      var r = Math.max(1.2, T.s * (b.dia || 13) / 2);
      (b.dots || []).forEach(function (p) { var c = T(p); barLayer.add(new Konva.Circle({ x: c[0], y: c[1], radius: r, fill: '#FFD700', stroke: '#B8860B', strokeWidth: Math.max(0.6, r * 0.18) })); });
    });
  }
  //  I/T : J 횡방향을 직선 + 꺾임 원호(서버 prims)로 — 실제 철근 꼴
  function drawPrims(data, T) {
    var dia = {}; (data.bars2d || []).forEach(function (b) { dia[b.id] = b.dia; });
    var by = {}; data.prims.forEach(function (pr) { if (pr.bar == null) return; (by[pr.bar] = by[pr.bar] || []).push(pr); });
    Object.keys(by).forEach(function (id) {
      var pts = [];
      by[id].forEach(function (pr) {
        if (pr.t === 'line') { pts.push([pr.p[0], pr.p[1]], [pr.p[2], pr.p[3]]); return; }
        var sp = pr.p[4] - pr.p[3]; while (sp < 0) sp += 360; while (sp > 360) sp -= 360;
        var n = Math.max(4, Math.ceil(sp / 6));
        for (var i = 0; i <= n; i++) { var a = (pr.p[3] + sp * i / n) * Math.PI / 180; pts.push([pr.p[0] + pr.p[2] * Math.cos(a), pr.p[1] + pr.p[2] * Math.sin(a)]); }
      });
      addBar(polyPoints(pts, T), dia[id] || 13, T, TRE_COLOR, 0);
    });
  }
  //  검증 겹쳐 그리기 — 파라메트릭 정답(흰 점선) · 종방향 정답(빨간 원)
  function drawParam(data, T) {
    var v = data.verify, par = v ? v.param : null; if (!par) return;
    (par.bars || []).forEach(function (b) { barLayer.add(new Konva.Line({ points: polyPoints(b.pts, T), stroke: 'rgba(255,255,255,0.85)', strokeWidth: 1.2, dash: [6, 4] })); });
  }
  function drawParamLong(data, T) {
    var v = data.verify, par = v ? v.param : null; if (!par) return;
    (par.long || []).forEach(function (l) { if (l.kind !== 'pocket' && l.kind !== 'under') return; var c = T(l.p); barLayer.add(new Konva.Circle({ x: c[0], y: c[1], radius: Math.max(3, T.s * (l.dia || 16) / 2 + 2), stroke: '#f87171', strokeWidth: 1.6 })); });
  }
  function playAnim(data, T) {
    var anim = data.anim, finalT = {}, finalL = {};
    (data.bars2d || []).forEach(function (b) { finalT[b.id] = b; });
    (data.lbars2d || []).forEach(function (b) { finalL[b.id] = b; });
    var maxTick = 0; anim.forEach(function (a) { maxTick = Math.max(maxTick, (a.start || 0) + (a.frames || []).length); });
    //  빽빽한 데이터(수백 개)면 settle 프레임이 수천 틱 → 15초+ 걸려 종방향 점철근이 끝에야 나왔다.
    //  전체를 ~3초(약 70프레임) 안에 끝내도록 틱을 건너뛴다.
    var step = Math.max(1, Math.ceil(maxTick / 70));
    var tick = 0;
    function render() {
      barLayer.destroyChildren();
      anim.forEach(function (a) {
        var start = a.start || 0, frames = a.frames || [], local = tick - start, isL = (a.kind === 'lrebar');
        if (local < 0) return;
        if (local < frames.length) {
          if (isL) { var r = Math.max(1.2, T.s * (a.dia || 13) / 2); frames[local].forEach(function (s) { var c = T([s[0], s[1]]); barLayer.add(new Konva.Circle({ x: c[0], y: c[1], radius: r, fill: '#FFD700', stroke: '#B8860B', strokeWidth: Math.max(0.6, r * 0.18), opacity: 0.85 })); }); }
          else { frames[local].forEach(function (s) { var p1 = T([s[0], s[1]]), p2 = T([s[2], s[3]]); addBar([p1[0], p1[1], p2[0], p2[1]], a.dia, T, TRE_COLOR, 0); }); }
        } else {
          if (isL) { var b = finalL[a.id]; if (b) drawLbarsFinal([b], T); }
          else { var bt = finalT[a.id]; if (bt) addBar(polyPoints(bt.pts || [], T), bt.dia, T, TRE_COLOR, 0); }
        }
      });
      //  lrebar(금색 점)·ties(갈고리)는 이제 바로 최종 자리로 온다(anim 없음) — 매 프레임 같이 그려 유지한다.
      drawTiesFinal(data.ties2d || [], T);
      drawLbarsFinal(data.lbars2d || [], T);
      barLayer.draw(); tick += step;
      if (tick > maxTick + step) stopAnim();
    }
    render(); animTimer = setInterval(render, 45);
  }
  // ── 파라메트릭 그리기 ────────────────────────────────────────────────────
  //  solid = true : 파라메트릭만 (청록 실선, barLayer) · false : 겹쳐 보기 (흰 점선, layer — 재생 중에도 남는다)
  var PARAM_COLOR = '#22d3ee';
  function noParamIds(data) {   // 횡방향 중 param 행이 없는(면으로 정할 수 없는) 철근
    var has = {}; ((data.pcmp && data.pcmp.bars) || []).forEach(function (b) { has[b.id] = 1; });
    return Object.keys(data.jinit || {}).filter(function (id) { return !has[id]; });
  }
  function drawParamStatic(P, T, solid, data) {
    var L = solid ? barLayer : layer;
    if (solid && data && data.pcmp) noParamIds(data).forEach(function (id) {   // 식이 없다 — 입력한 시작 자리 그대로 (회색 점선)
      var ip = data.jinit[id]; if (!ip || ip.length < 2) return;
      L.add(new Konva.Line({ points: polyPoints(ip, T), stroke: '#cbd5e1', strokeWidth: 1.4, dash: [7, 5] }));
      var c = T(ip[0]); L.add(new Konva.Text({ x: c[0] + 4, y: c[1] - 15, text: id + ' : 식 없음', fontSize: 11, fill: '#e2e8f0' }));
    });
    P.bars.forEach(function (b) {
      var pts = polyPoints(b.pts || [], T);
      if (solid) L.add(new Konva.Line({ points: pts, stroke: PARAM_COLOR, strokeWidth: barW(b.dia, T), lineCap: 'round', lineJoin: 'round' }));
      else L.add(new Konva.Line({ points: pts, stroke: 'rgba(255,255,255,0.9)', strokeWidth: 1.3, dash: [6, 4] }));
      if (solid) (b.pts || []).slice(1, -1).forEach(function (q) { var c = T(q); L.add(new Konva.Circle({ x: c[0], y: c[1], radius: 3.2, fill: '#ffffff', stroke: '#0e7490', strokeWidth: 1 })); });   // 교점
    });
    P.long.forEach(function (g) {
      var r = Math.max(1.2, T.s * (g.dia || 13) / 2);
      (g.dots || []).forEach(function (q, i) {
        var c = T(q), hit = g.each && g.each[i] && g.each[i].kind === 'duct';
        if (solid) L.add(new Konva.Circle({ x: c[0], y: c[1], radius: r, fill: hit ? '#ef4444' : PARAM_COLOR, stroke: hit ? '#7f1d1d' : '#0e7490', strokeWidth: Math.max(0.6, r * 0.18) }));
        else L.add(new Konva.Circle({ x: c[0], y: c[1], radius: r + 1.5, stroke: hit ? '#f87171' : 'rgba(255,255,255,0.9)', strokeWidth: 1, dash: [3, 2] }));
        if (solid && hit) L.add(new Konva.Circle({ x: c[0], y: c[1], radius: r + 5, stroke: '#ef4444', strokeWidth: 1.4 }));   // 덕트와 겹친 자리
      });
    });
  }
  //  면 번호 — 파라메트릭은 「이 조각은 몇 번 면」을 알려 줘야 한다. 지정에 쓰인 면은 밝게.
  function drawFaceNos(outer, P, T) {
    var n = outer.length; if (n < 3) return;
    var used = {}; P.bars.forEach(function (b) { (b.faces || []).forEach(function (f) { used[((f % n) + n) % n] = 1; }); }); P.long.forEach(function (g) { if (g.face != null) used[((g.face % n) + n) % n] = 1; });
    var A = 0; for (var i = 0; i < n; i++) { var a0 = outer[i], b0 = outer[(i + 1) % n]; A += a0[0] * b0[1] - b0[0] * a0[1]; }
    var sg = A >= 0 ? 1 : -1;
    for (var k = 0; k < n; k++) {
      var a = T(outer[k]), b = T(outer[(k + 1) % n]), dx = outer[(k + 1) % n][0] - outer[k][0], dy = outer[(k + 1) % n][1] - outer[k][1], L = Math.sqrt(dx * dx + dy * dy) || 1;
      var ox = dy / L * sg, oy = -dx / L * sg;   // 바깥쪽 (모델 좌표) → 화면은 y 가 뒤집힌다
      var cx = (a[0] + b[0]) / 2 + ox * 13, cy = (a[1] + b[1]) / 2 - oy * 13, on = !!used[k];
      layer.add(new Konva.Circle({ x: cx, y: cy, radius: 8.5, fill: on ? '#fde68a' : 'rgba(15,23,42,0.55)', stroke: on ? '#b45309' : 'rgba(255,255,255,0.4)', strokeWidth: 1 }));
      layer.add(new Konva.Text({ x: cx - 9, y: cy - 5.5, width: 18, align: 'center', text: String(k), fontSize: 11, fontStyle: on ? 'bold' : 'normal', fill: on ? '#78350f' : '#e2e8f0' }));
    }
  }
  // ── 과정 보기 (I/T · 사용자 단면) ─────────────────────────────────────────
  //  서버가 준 data.proc : 횡방향은 조각마다 **풀이 반복점**(시작 자리 → 면에 앉기까지), 종방향은 시작 자리 → 결과.
  //  철근 하나씩, 그 안에서 조각 하나씩 차례로 보여 준다. 반복점 사이는 화면에서 직선으로 이어 움직인다(표시용).
  //  과정 기록이 있는가 — 횡방향 조각이든 종방향 줄이든 하나라도 있으면 (점철근만 있는 예제도 과정을 본다)
  function hasProc(data) { var pr = data && data.kind === 'girder' && data.proc; return !!(pr && ((pr.bars && pr.bars.length) || (pr.long && pr.long.length))); }
  function playProcess(data, T) {
    var proc = data.proc, finalT = {}, finalL = {}, init = data.jinit || {};
    (data.bars2d || []).forEach(function (b) { finalT[b.id] = b; });
    (data.lbars2d || []).forEach(function (b) { finalL[b.id] = b; });
    var segOf = function (pl, k) { return (pl && pl[k] && pl[k + 1]) ? [pl[k][0], pl[k][1], pl[k + 1][0], pl[k + 1][1]] : null; };
    //  단계 목록 : 조각 → (철근마다) 꺾임점 잇기 → 종방향 줄
    var ph = [], t = 0, SEG = 900, JOIN = 450, LONG = 600;
    (proc.bars || []).forEach(function (b, bi) {
      var ip = init[b.id] || [];
      b.segs.forEach(function (sg, k) {
        var path = (sg.path && sg.path.length) ? sg.path.slice() : [];
        var s0 = segOf(ip, k); if (s0 && (!path.length || path[0].join() !== s0.join())) path.unshift(s0);   // 맨 앞은 입력한 시작 자리
        if (!path.length) return;
        //  반복점 사이 시간 = 움직인 거리에 비례 (+ 조금) — 큰 걸음도 작은 걸음도 눈에 보이게
        var w = [], tot = 0; for (var i = 1; i < path.length; i++) { var d = Math.abs(path[i][0] - path[i - 1][0]) + Math.abs(path[i][1] - path[i - 1][1]) + Math.abs(path[i][2] - path[i - 1][2]) + Math.abs(path[i][3] - path[i - 1][3]); w.push(d); tot += d; }
        var cum = [0], acc = 0; w.forEach(function (d) { acc += d + tot * 0.04 + 0.01; cum.push(acc); });
        //  J : 서버 path 와 같은 번호. 맨 앞에 시작 자리를 끼워 넣었으면 그만큼 민다(k0 = −1 → 0 으로 눌린다)
        var added = (sg.path && sg.path.length && path.length === sg.path.length + 1) ? -1 : 0;
        ph.push({ kind: 'seg', bi: bi, k: k, path: path, cum: cum, label: sg.label, iter: sg.iter, rest: sg.rest, J: sg.J, S: sg.S, k0: added, t0: t, dur: SEG }); t += SEG;
      });
      ph.push({ kind: 'join', bi: bi, t0: t, dur: JOIN }); t += JOIN;
    });
    //  종방향 줄 (2026-12-09 — 움직임이 눈에 보이게) :
    //   · 풀이는 같은 자리로 되돌아가 다시 푸는 구간이 있다(바깥 반복). 화면에서는 **되돌아간 구간을 잘라** 한 방향으로만 간다.
    //   · 걸음마다 시간을 따로 준다 — 움직인 거리에 비례(짧아도 0.3초, 길어도 2.2초) + 걸음 사이에 잠깐 멈춤. 한 줄은 길어도 10초.
    //   · 시작 자리(점선) · 지나온 길(주황 선) · 지금 움직이는 철근(주황 + 빛무리) · 가는 곳(주황 점선 고리)을 그린다 — render 쪽.
    var sameFr = function (A, B) { if (A.length !== B.length) return false; for (var i = 0; i < A.length; i++) if (Math.abs(A[i][0] - B[i][0]) > 0.6 || Math.abs(A[i][1] - B[i][1]) > 0.6) return false; return true; };
    (proc.long || []).forEach(function (g, gi) {
      var fb = finalL[g.id], to = fb ? (fb.dots || []) : [], raw = (g.path && g.path.length > 1 && to.length && g.path[0].length === to.length) ? g.path : null;
      if (!raw && g.from && to.length && g.from.length === to.length) raw = [g.from, to];
      var fr = null, idx = [], seg = [];
      if (raw) {
        fr = [];
        for (var i = 0; i < raw.length; i++) { var jj = i; for (var k = raw.length - 1; k > i; k--) if (sameFr(raw[i], raw[k])) { jj = k; break; } fr.push(raw[jj]); idx.push(jj); i = jj; }
        if (sameFr(fr[fr.length - 1], to)) fr[fr.length - 1] = to; else { fr.push(to); idx.push(raw.length - 1); }   // 끝은 결과 자리 그대로
        var acc = 0, PAUSE = 180;
        for (var m = 1; m < fr.length; m++) { var mx = 0, nmv = 0; for (var b = 0; b < fr[m].length; b++) { var d = Math.sqrt(Math.pow(fr[m][b][0] - fr[m - 1][b][0], 2) + Math.pow(fr[m][b][1] - fr[m - 1][b][1], 2)); if (d > mx) mx = d; if (d > 0.6) nmv++; }
          var du = Math.max(300, Math.min(2200, 500 + 25 * mx)); seg.push({ t0: acc, dur: du, mx: mx, n: nmv }); acc += du + PAUSE; }
        var sc = acc > 10000 ? 10000 / acc : 1; seg.forEach(function (q) { q.t0 *= sc; q.dur *= sc; }); acc *= sc;
      }
      var dur = fr ? Math.max(LONG, acc) : LONG;
      ph.push({ kind: 'long', gi: gi, t0: t, dur: dur, fr: fr, idx: idx, seg: seg }); t += dur;
    });
    var total = t, speed = total > 24000 ? total / 24000 : 1;   // 철근이 많으면 전체 24초 안에
    var ghost = function (pts) { barLayer.add(new Konva.Line({ points: pts, stroke: 'rgba(255,255,255,0.55)', strokeWidth: 1, dash: [6, 5] })); };
    var seg4 = function (q) { var a = T([q[0], q[1]]), b = T([q[2], q[3]]); return [a[0], a[1], b[0], b[1]]; };
    var lerp4 = function (a, b, f) { return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f]; };
    var at = function (p, f) {   // 조각 p 의 진행 f(0~1) 에서의 자리 (p._k = 지금까지 지난 반복점 번호)
      var c = p.cum, end = c[c.length - 1]; if (!end || p.path.length < 2) { p._k = p.path.length - 1; return p.path[p.path.length - 1]; }
      var x = f * end, i = 1; while (i < c.length - 1 && c[i] < x) i++;
      var ff = (x - c[i - 1]) / Math.max(c[i] - c[i - 1], 1e-9); p._k = ff >= 0.999 ? i : i - 1; p._i = i; p._ff = ff;
      return lerp4(p.path[i - 1], p.path[i], ff);
    };
    //  J 표시 — 오른쪽 칸의 표(jPane*)가 맡는다 : 줄마다 기다림 · 움직이는 중 · 끝, 움직이는 줄은 값이 따라 변한다
    var jl = jPaneBuild(data), jrow = {}; if (jl) jl.rows.forEach(function (r) { jrow[r.key] = r; });
    var segPh = {}, longPh = {}; ph.forEach(function (p) { if (p.kind === 'seg') segPh['s' + p.bi + '_' + p.k] = p; else if (p.kind === 'long') longPh['l' + p.gi] = p; });
    function jTick(now) {
      if (!jl) return;
      jl.rows.forEach(function (r) {
        var last = r.J.length - 1, d = jDense(r), p = segPh[r.key] || longPh[r.key];
        if (!p || last < 0) { jPaneSet(r, 'done', last >= 0 ? r.J[last] : null, 1); return; }
        if (now < p.t0) { jPaneSet(r, 'wait', r.J[0], r.S[0]); return; }
        if (now >= p.t0 + p.dur || (p.kind === 'long' && !p.fr)) { jPaneSet(r, 'done', r.J[last], r.S[last]); return; }
        var a, b2, ff;
        if (p.kind === 'seg') { at(p, Math.min(1, (now - p.t0) / p.dur)); a = (p._i || 1) - 1 + (p.k0 || 0); b2 = (p._i || 1) + (p.k0 || 0); ff = p._ff == null ? 1 : p._ff; if (a < 0) { a = 0; b2 = 0; } }
        else {
          if (r.J.length !== ((data.proc.long[p.gi] || {}).path || []).length) { jPaneSet(r, 'run', r.J[last], r.S[last], d.at[last]); return; }
          var tau = now - p.t0, k = 1; while (k < p.seg.length && tau >= p.seg[k].t0) k++;
          var sg = p.seg[k - 1], f0 = Math.max(0, Math.min(1, (tau - sg.t0) / sg.dur)); ff = f0 * f0 * (3 - 2 * f0);
          a = p.idx[k - 1]; b2 = Math.min(last, a + 1);   // 화면의 한 걸음 = 기록의 걸음 a → a+1 의 움직임 (되돌아간 구간은 잘랐다)
          if (ff >= 0.999) { jPaneSet(r, 'run', r.J[p.idx[k]], r.S[p.idx[k]], d.at[p.idx[k]]); return; }
        }
        a = Math.max(0, Math.min(last, a)); b2 = Math.max(0, Math.min(last, b2));
        var Jv = jBetween(r, a, b2, ff), jump = (b2 !== a) && !(r.M && r.M[b2]) && r.S[a] !== r.S[b2];
        jPaneSet(r, 'run', Jv, (ff >= 0.999 || !jump) ? r.S[b2] : r.S[a], jump && ff < 0.999 ? d.at[a] : d.at[a] + (d.at[b2] - d.at[a]) * ff);
      });
    }
    var start = Date.now(), cap = '';
    function render() {
      var now = (Date.now() - start) * speed;
      barLayer.destroyChildren(); cap = '';
      //  시작 자리 (점선) — 끝날 때까지 남겨 얼마나 움직였는지 보이게
      (proc.bars || []).forEach(function (b) { var ip = init[b.id]; if (ip && ip.length > 1) ghost(polyPoints(ip, T)); });
      var joinOf = {}; ph.forEach(function (p) { if (p.kind === 'join') joinOf[p.bi] = p; });
      (proc.bars || []).forEach(function (b, bi) {
        var J = joinOf[bi], fin = finalT[b.id];
        if (J && now >= J.t0 + J.dur) { if (fin) addBar(polyPoints(fin.pts || [], T), b.dia, T, TRE_COLOR, 0); return; }
        ph.forEach(function (p) {
          if (p.kind !== 'seg' || p.bi !== bi || now < p.t0) return;
          var f = Math.min(1, (now - p.t0) / p.dur), q = at(p, f), active = f < 1;
          if (J && now >= J.t0 && fin && fin.pts && fin.pts[p.k + 1]) { q = lerp4(q, segOf(fin.pts, p.k), Math.min(1, (now - J.t0) / J.dur)); cap = b.id + ' — 조각들을 꺾임점에서 잇는다'; }
          addBar(seg4(q), b.dia, T, active ? '#FFB020' : TRE_COLOR, active ? 0.35 : 0);
          if (active) { cap = b.id + ' · 조각 ' + (p.label || (p.k + 1)) + ' — 시작 자리 → 면 (반복 ' + (p.iter || 0) + '회' + ((p.rest && p.rest.length) ? ' · 앉은 면 ' + p.rest[0] : '') + ')';
          }
        });
      });
      (proc.long || []).forEach(function (g, gi) {
        var p = null; ph.forEach(function (x) { if (x.kind === 'long' && x.gi === gi) p = x; }); if (!p || now < p.t0) return;
        var fb = finalL[g.id], to = fb ? fb.dots : null, r = Math.max(1.2, T.s * (g.dia || 13) / 2);
        if (!to) return;
        var gold = function (c) { barLayer.add(new Konva.Circle({ x: c[0], y: c[1], radius: r, fill: '#FFD700', stroke: '#B8860B', strokeWidth: Math.max(0.6, r * 0.18) })); };
        if (!p.fr) { to.forEach(function (q) { gold(T(q)); }); return; }
        var fr = p.fr, tau = now - p.t0, done = tau >= p.dur, k = fr.length - 1, ff = 1;
        if (!done) { k = 1; while (k < p.seg.length && tau >= p.seg[k].t0) k++; var sg = p.seg[k - 1], f0 = Math.max(0, Math.min(1, (tau - sg.t0) / sg.dur)); ff = f0 * f0 * (3 - 2 * f0); }   // 천천히 떠나 천천히 선다
        var A = fr[k - 1], B = fr[k], cur = A.map(function (a, i) { return [a[0] + (B[i][0] - a[0]) * ff, a[1] + (B[i][1] - a[1]) * ff]; });
        //  시작 자리 (점선) — 끝날 때까지 남긴다
        fr[0].forEach(function (q) { var c0 = T(q); barLayer.add(new Konva.Circle({ x: c0[0], y: c0[1], radius: r, stroke: 'rgba(255,255,255,0.6)', strokeWidth: 1, dash: [3, 3] })); });
        //  지나온 길 (주황 선) — 시작 자리 → … → 지금 자리
        cur.forEach(function (q, i) { var pts = [], len = 0, last = null;
          for (var m = 0; m < k; m++) { var c1 = T(fr[m][i]); if (last) len += Math.abs(c1[0] - last[0]) + Math.abs(c1[1] - last[1]); pts.push(c1[0], c1[1]); last = c1; }
          var c2 = T(q); len += Math.abs(c2[0] - last[0]) + Math.abs(c2[1] - last[1]); pts.push(c2[0], c2[1]);
          if (len > 1.5) barLayer.add(new Konva.Line({ points: pts, stroke: 'rgba(255,176,32,0.85)', strokeWidth: Math.max(1.6, r * 0.38), lineCap: 'round', lineJoin: 'round' })); });
        //  철근 — 지금 움직이는 것은 주황 + 빛무리, 가는 곳에는 점선 고리
        cur.forEach(function (q, i) { var c = T(q), mv = !done && (Math.abs(B[i][0] - A[i][0]) > 0.6 || Math.abs(B[i][1] - A[i][1]) > 0.6);
          if (!mv) { gold(c); return; }
          var cb = T(B[i]); barLayer.add(new Konva.Circle({ x: cb[0], y: cb[1], radius: r + 2.5, stroke: '#FFB020', strokeWidth: 1.6, dash: [4, 3] }));
          barLayer.add(new Konva.Circle({ x: c[0], y: c[1], radius: r * 1.9 + 3, fill: 'rgba(255,176,32,0.30)' }));
          barLayer.add(new Konva.Circle({ x: c[0], y: c[1], radius: r, fill: '#FFB020', stroke: '#7c4a03', strokeWidth: Math.max(0.8, r * 0.2) })); });
        if (!done) { var s1 = p.seg[k - 1];
          cap = g.id + ' (종방향 ' + to.length + '개) · 걸음 ' + k + ' / ' + (fr.length - 1) + ' — 철근 ' + s1.n + '개가 ' + (s1.mx >= 10 ? Math.round(s1.mx) : Math.round(s1.mx * 10) / 10) + ' mm 이동'; }
      });
      jTick(now);
      //  끝 — 종방향 줄이 있으면 시작 자리 · 지나온 길을 잠깐 남겨 보여 준 뒤 보통의 결과 그림으로
      var hold = (proc.long && proc.long.length) ? 1800 * speed : 400;
      if (now >= total && !cap && hold > 400) cap = '끝 — 점선 = 시작 자리 · 주황 선 = 지나온 길';
      if (cap) barLayer.add(new Konva.Text({ x: 12, y: stage.height() - 28, text: '과정 · ' + cap, fontSize: 13, fill: '#ffffff', fontFamily: 'inherit' }));
      barLayer.draw();
      if (now > total + hold) { stopAnim(); draw(data, true); }
    }
    render(); animTimer = setInterval(render, 33);
  }
  function stopElevAnim() { if (elevTimer) { clearInterval(elevTimer); elevTimer = null; } }
  function elevPoly(pts, T) { var a = []; (pts || []).forEach(function (p) { var q = T(p); a.push(q[0], q[1]); }); return a; }
  function drawElev(data) {
    if (!elevStage) return;
    stopElevAnim(); elevLayer.destroyChildren();
    var hoops = data.hoops || [], wrap = el('elevWrap');
    if (!hoops.length) { if (wrap) wrap.style.display = 'none'; elevLayer.draw(); return; }
    if (wrap) wrap.style.display = 'block';
    var all = [];
    hoops.forEach(function (h) { (h.pts || []).forEach(function (p) { all.push(p); }); });
    (data.hoopAnim || []).forEach(function (a) { (a.frames || []).forEach(function (fr) { fr.forEach(function (s) { all.push([s[0], s[1]]); if (s.length >= 4) all.push([s[2], s[3]]); }); }); });
    if (!all.length) { elevLayer.draw(); return; }
    var minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    all.forEach(function (p) { if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0]; if (p[1] < miny) miny = p[1]; if (p[1] > maxy) maxy = p[1]; });
    var W = elevStage.width(), H = elevStage.height(), pad = 22;
    var s = Math.min((W - 2 * pad) / Math.max(1, maxx - minx), (H - 2 * pad) / Math.max(1, maxy - miny));
    var cx = (minx + maxx) / 2, cy = (miny + maxy) / 2;
    var T = function (p) { return [W / 2 + (p[0] - cx) * s, H / 2 - (p[1] - cy) * s]; };
    var anim = data.hoopAnim || [];
    if (anim.length) {
      var finalById = {}; hoops.forEach(function (h) { finalById[h.id] = h; });
      var maxTick = 0; anim.forEach(function (a) { maxTick = Math.max(maxTick, (a.start || 0) + (a.frames || []).length); });
      var tick = 0;
      var render = function () {
        elevLayer.destroyChildren();
        anim.forEach(function (a) {
          var start = a.start || 0, frames = a.frames || [], local = tick - start;
          if (local < 0) return;
          if (local < frames.length) { frames[local].forEach(function (seg) { var p1 = T([seg[0], seg[1]]), p2 = T([seg[2], seg[3]]); elevLayer.add(new Konva.Line({ points: [p1[0], p1[1], p2[0], p2[1]], stroke: '#e11d48', strokeWidth: 1.5, lineCap: 'round' })); }); }
          else { var h = finalById[a.id]; if (h) elevLayer.add(new Konva.Line({ points: elevPoly(h.pts, T), stroke: '#be123c', strokeWidth: 1.8, lineJoin: 'round' })); }
        });
        elevLayer.draw();
        if (++tick > maxTick + 2) stopElevAnim();
      };
      render(); elevTimer = setInterval(render, 45);
    } else {
      hoops.forEach(function (h) { elevLayer.add(new Konva.Line({ points: elevPoly(h.pts, T), stroke: '#be123c', strokeWidth: 1.8, lineJoin: 'round' })); });
      elevLayer.draw();
    }
  }

  //  스크립트가 늦게(비동기 로더로) 들어와도 마운트되도록 readyState 를 본다.
  //  layout_body 가 PXR.mount('mount-draw-rebarpara') 를 부른다 (자동 부팅 없음)
})();
