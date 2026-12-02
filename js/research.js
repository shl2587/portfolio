/* 연구 대시보드 — 데이터 수집 관제 · 학습 모듈 · 학습 · 실행 노드. 상태는 이 파일의 가상 엔진이 움직인다 */
(function (Lab) {
  'use strict';
  const { $, $$, esc, nf, fmtTime, fmtDT, toast, modal, SYMBOLS, INTERVALS } = Lab;
  const now = () => new Date();
  const ago = (min) => new Date(Date.now() - min * 60000);
  const R = Math.random;

  // ================= 가상 상태 =================
  const nodes = [
    { id: 'gpu-01', status: 'online', python: '3.11.9', runner: '0.4.2', enabled: true, accounts: 3, token: '2026-11-20' },
    { id: 'gpu-02', status: 'online', python: '3.11.9', runner: '0.4.2', enabled: true, accounts: 1, token: '2026-11-24' },
    { id: 'cpu-01', status: 'offline', python: '3.10.14', runner: '0.4.1', enabled: false, accounts: 0, token: null },
  ];
  const PARAMS = [
    { k: 'epochs', label: '에폭', type: 'int', min: 1, max: 200, def: 30 },
    { k: 'lr', label: '학습률', type: 'float', min: 0.00001, max: 0.1, def: 0.001 },
    { k: 'window', label: '입력 길이 (봉)', type: 'int', min: 10, max: 500, def: 60 },
    { k: 'target', label: '예측 대상', type: 'enum', options: ['종가 수익률', '방향'], def: '종가 수익률' },
  ];
  let verSeq = 4;
  const versions = [
    { id: 3, ver: '1.5.0-rc1', commit: 'e41b07d', uploaded: ago(60 * 5), mode: '한 번 실행', installs: { 'gpu-01': { st: 'failed', code: 'E_DEPS' } } },
    { id: 2, ver: '1.4.0', commit: 'a1c9e2f', uploaded: ago(60 * 52), mode: '한 번 실행', installs: { 'gpu-01': { st: 'installed' }, 'gpu-02': { st: 'installed' } } },
    { id: 1, ver: '1.3.2', commit: '7d02bb4', uploaded: ago(60 * 24 * 9), mode: '한 번 실행', installs: { 'gpu-01': { st: 'installed' } } },
  ];
  const inUse = { 'gpu-01': '1.4.0', 'gpu-02': '1.4.0' };
  const ERR = {
    E_DEPS: { text: '의존성 설치 실패 (requirements.txt의 패키지를 받지 못했다)', retry: true },
    E_ENTRY: { text: 'entrypoint를 찾지 못했다 (module.toml을 고친 뒤 새 버전으로 업로드)', retry: false },
    E_DISK: { text: '노드 디스크 공간 부족', retry: true },
  };
  const modLog = { 'gpu-01': [], 'gpu-02': [], 'cpu-01': [] };
  const mlog = (node, lvl, msg) => { modLog[node].push({ t: now(), lvl, msg }); if (modLog[node].length > 200) modLog[node].shift(); };
  mlog('gpu-01', 'INFO', '실행기 연결됨 (runner 0.4.2, python 3.11.9)');
  mlog('gpu-01', 'CMD', 'install 1.5.0-rc1 → 전송');
  mlog('gpu-01', 'ERROR', 'install 1.5.0-rc1 실패 [E_DEPS] torch==2.9.0 받지 못함');
  mlog('gpu-02', 'INFO', '실행기 연결됨 (runner 0.4.2, python 3.11.9)');

  // 학습
  let runSeq = 106;
  const mkLoss = (epochs, seed) => { const r = Lab.rng(seed); const tr = [], va = []; let a = 0.9 + r() * 0.3; for (let i = 0; i < epochs; i++) { a *= 0.9 + r() * 0.06; tr.push(+(a + 0.05).toFixed(4)); va.push(+(a * (1.08 + r() * 0.1) + 0.07).toFixed(4)); } return { tr, va }; };
  const runs = [
    { id: 105, name: 'lstm-window60', sym: 'HBE', iv: '1d', ver: '1.4.0', node: 'gpu-01', status: 'running', epoch: 11, params: { epochs: 40, lr: 0.001, window: 60, target: '종가 수익률' }, started: ago(18) },
    { id: 104, name: 'tcn-baseline', sym: 'NOVA', iv: '1h', ver: '1.4.0', node: 'gpu-02', status: 'done', epoch: 30, params: { epochs: 30, lr: 0.0005, window: 120, target: '방향' }, started: ago(60 * 7), ended: ago(60 * 6), metrics: { mae: 0.0142, hit: 57.8, sharpe: 1.21 } },
    { id: 103, name: 'lstm-window30', sym: 'HBE', iv: '1d', ver: '1.3.2', node: 'gpu-01', status: 'done', epoch: 30, params: { epochs: 30, lr: 0.001, window: 30, target: '종가 수익률' }, started: ago(60 * 30), ended: ago(60 * 29), metrics: { mae: 0.0167, hit: 54.1, sharpe: 0.86 } },
    { id: 102, name: 'gru-crypto', sym: 'DMX-KRW', iv: '1h', ver: '1.3.2', node: 'gpu-01', status: 'failed', epoch: 4, params: { epochs: 50, lr: 0.01, window: 60, target: '방향' }, started: ago(60 * 50), ended: ago(60 * 50 - 6), error: 'loss가 NaN이 되어 멈췄다 (학습률을 낮춰 다시 실행)' },
    { id: 101, name: 'tcn-baseline', sym: 'GHC', iv: '1d', ver: '1.3.2', node: 'gpu-02', status: 'stopped', epoch: 9, params: { epochs: 30, lr: 0.0005, window: 120, target: '방향' }, started: ago(60 * 75), ended: ago(60 * 74) },
  ];
  runs.forEach((r) => { r.curve = mkLoss(r.params.epochs, r.id * 7); });

  // 데이터 수집
  const targets = Object.fromEntries(SYMBOLS.map((s, i) => [s.code, { on: i !== 3, keep: [365, 0, 730, 365, 0, 365, 180][i] }]));
  const EXTRA = [
    { code: 'SRO', name: '새로물산', country: 'KR', market: 'KOSPI', base: 32150, vol: 0.017, tick: 50, digits: 0 },
    { code: 'HMT', name: '하늘모터스', country: 'KR', market: 'KOSDAQ', base: 12880, vol: 0.026, tick: 10, digits: 0 },
    { code: 'LUMA', name: 'Luma Health', country: 'US', market: 'NASDAQ', base: 47.3, vol: 0.025, tick: 0.01, digits: 2 },
    { code: 'KEEL', name: 'Keel Logistics', country: 'US', market: 'NYSE', base: 118.6, vol: 0.016, tick: 0.01, digits: 2 },
  ];
  const COUNTRY = { KR: '한국', US: '미국', CRYPTO: '가상자산' };
  const gaps = [
    { sym: 'NRB', iv: '1분', from: '2026-11-27 13:10', to: '2026-11-27 13:42', st: 'filling', prog: 40 },
    { sym: 'NOVA', iv: '15분', from: '2026-11-25 09:30', to: '2026-11-25 11:00', st: 'queued', prog: 0 },
    { sym: 'DMX-KRW', iv: '1분', from: '2025-11-01 00:00', to: '2025-11-30 23:59', st: 'unavailable', prog: 0, why: '제공처가 1분봉을 1년까지만 준다' },
  ];
  const colLog = [];
  const clog = (lvl, msg) => { colLog.push({ t: now(), lvl, msg }); if (colLog.length > 300) colLog.shift(); };
  const stats = { ok: 1284, fail: 3, unavailable: 1, bars: 18_402_331 };
  clog('INFO', '수집 실행기 시작 (data-collector 2.3.1, 상주)');
  clog('INFO', '배치 07:00 일봉 수집 완료 — 7종목, 7봉');
  clog('WARN', 'NRB 1분봉 13:10~13:42 비어 있음 → 과거 채우기 장부에 올림');

  // ================= 엔진 =================
  let listeners = [];
  const onTick = (fn) => listeners.push(fn);
  let t = 0;
  setInterval(() => {
    t++;
    for (const r of runs) {
      if (r.status === 'queued' && now() - r.queuedAt > 2500) { r.status = 'running'; r.started = now(); }
      else if (r.status === 'running' && t % 2 === 0) {
        r.epoch++;
        if (r.epoch >= r.params.epochs) { r.status = 'done'; r.ended = now(); r.metrics = { mae: +(0.012 + R() * 0.006).toFixed(4), hit: +(52 + R() * 7).toFixed(1), sharpe: +(0.6 + R() * 0.9).toFixed(2) }; toast(`학습 #${r.id} ${r.name} 완료`); }
      } else if (r.status === 'stopping' && now() - r.stopAt > 1800) { r.status = 'stopped'; r.ended = now(); }
    }
    if (t % 3 === 0) {
      const on = SYMBOLS.filter((s) => targets[s.code] && targets[s.code].on);
      if (on.length) {
        const s = on[Math.floor(R() * on.length)];
        const iv = INTERVALS[Math.floor(R() * 2)];
        const n = iv.id === '1m' ? 1 + Math.floor(R() * 3) : 1;
        if (R() < 0.05) { stats.fail++; clog('ERROR', `${s.code} ${iv.label}봉 수집 실패 — 제공처 응답 시간 초과 (다음 주기에 다시)`); }
        else { stats.ok++; stats.bars += n; clog('INFO', `${s.code} ${iv.label}봉 ${n}개 적재`); }
      }
    }
    for (const g of gaps) {
      if (g.st === 'filling') { g.prog = Math.min(100, g.prog + 7 + Math.floor(R() * 8)); if (g.prog >= 100) { g.st = 'done'; clog('INFO', `${g.sym} ${g.iv}봉 ${g.from}~ 과거 채우기 완료`); } }
      else if (g.st === 'queued' && !gaps.some((x) => x.st === 'filling')) { g.st = 'filling'; clog('INFO', `${g.sym} ${g.iv}봉 과거 채우기 시작`); }
    }
    listeners.forEach((fn) => fn());
  }, 1000);

  const badge = () => runs.filter((r) => r.status === 'running' || r.status === 'queued').length;

  // ================= 공용 조각 =================
  const ST = { queued: '대기', running: '실행 중', stopping: '중단 중', stopped: '중단', done: '완료', failed: '실패' };
  const pill = (st) => `<span class="pill ${st}">${ST[st]}</span>`;
  const logHTML = (list, filter) => list.filter((l) => !filter || filter === 'ALL' || l.lvl === filter)
    .map((l) => `<div class="ln"><span class="t">${fmtTime(l.t)}</span> <span class="${l.lvl}">${l.lvl.padEnd(5)}</span> ${esc(l.msg)}</div>`).join('');
  const stickLog = (el, html) => { const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 30; el.innerHTML = html; if (atBottom) el.scrollTop = el.scrollHeight; };
  const symName = (code) => (SYMBOLS.find((s) => s.code === code) || { name: code }).name;

  // ================= 데이터 (수집 관제) =================
  const D = { open: { KR: true, US: true, CRYPTO: true }, filter: 'ALL' };
  function renderData(el) {
    el.innerHTML = `
      <div class="ptitle"><h1>데이터</h1><span class="muted">데이터 모듈 · 시장 데이터 수집 관제</span><span class="sp"></span>
        <span class="conn"><span class="dot live"></span><span class="muted">data-collector 2.3.1 · 상주 · gpu-01</span></span></div>
      <div class="grid g4" id="d-kpi"></div>
      <div class="grid g-7-5">
        <div class="card"><div class="hd"><h2>수집 대상</h2><span class="muted" style="font-size:11.5px">나라 › 시장 › 종목, 줄을 눌러 보관 일수</span><span class="sp"></span><button class="btn sm pri" id="d-add">종목 추가</button></div>
          <div class="bd" style="padding:8px 8px 10px"><div class="tree" id="d-tree"></div></div></div>
        <div class="card"><div class="hd"><h2>실행 로그</h2><span class="sp"></span>
          <div class="seg sm" id="d-lv">${['ALL', 'INFO', 'WARN', 'ERROR'].map((l) => `<button data-lv="${l}" class="${D.filter === l ? 'on' : ''}">${l === 'ALL' ? '전체' : l}</button>`).join('')}</div></div>
          <div class="bd"><div class="log" id="d-log" style="height:330px"></div></div></div>
      </div>
      <div class="card"><div class="hd"><h2>과거 채우기 장부</h2><span class="muted" style="font-size:11.5px">스캐너가 수집 기록에서 빈 구간을 찾아 올린다. 손볼 줄이 위로</span></div>
        <div class="tbl-wrap"><table class="tbl" id="d-gaps"></table></div></div>`;
    $('#d-add', el).onclick = addSymbol;
    $$('[data-lv]', el).forEach((b) => (b.onclick = () => { D.filter = b.dataset.lv; $$('[data-lv]', el).forEach((x) => x.classList.toggle('on', x === b)); paintLog(true); }));
    paintTree(); paintKpi(); paintGaps(); paintLog(true);
  }
  function paintKpi() {
    const el = $('#d-kpi'); if (!el) return;
    const on = SYMBOLS.filter((s) => targets[s.code] && targets[s.code].on).length;
    el.innerHTML = [
      ['수집 중인 종목', `${on}<span class="muted" style="font-size:14px"> / ${SYMBOLS.length}</span>`, '꺼 둔 종목도 목록에 남는다'],
      ['오늘 수집', nf(stats.ok), `실패 ${stats.fail} · 받을 수 없음 ${stats.unavailable}`],
      ['적재한 봉', nf(stats.bars), '1분 · 15분 · 1시간 · 1일 · 1주'],
      ['빈 구간', String(gaps.filter((g) => g.st !== 'done').length), `채우는 중 ${gaps.filter((g) => g.st === 'filling').length}`],
    ].map(([k, v, s]) => `<div class="card kpi"><span class="k">${k}</span><span class="v">${v}</span><span class="s">${s}</span></div>`).join('');
  }
  function paintTree() {
    const el = $('#d-tree'); if (!el) return;
    const groups = {};
    SYMBOLS.forEach((s) => { ((groups[s.country] ||= {})[s.market] ||= []).push(s); });
    el.innerHTML = Object.entries(groups).map(([c, mk]) => `
      <div class="tnode grp ${D.open[c] ? 'open' : ''}" data-c="${c}" role="button" tabindex="0"><span class="car">›</span>${COUNTRY[c]}<span class="sp"></span><span class="muted num" style="font-weight:400;font-size:11.5px">${Object.values(mk).flat().filter((s) => targets[s.code].on).length}/${Object.values(mk).flat().length}</span></div>
      <div class="tkids" ${D.open[c] ? '' : 'hidden'}>${Object.entries(mk).map(([m, list]) => `
        <div class="tnode"><span class="muted" style="font-size:12px">${esc(m)}</span></div>
        ${list.map((s) => { const tg = targets[s.code]; return `<div class="tleaf" data-s="${s.code}" role="button" tabindex="0">
          <span class="nm"><span class="dot ${tg.on ? 'live' : ''}" style="margin-right:8px"></span>${esc(s.name)} <span class="muted num">${esc(s.code)}</span></span>
          <span class="opt ${tg.keep === 0 ? 'brand' : 'off'}">${tg.keep === 0 ? '처음부터' : `보관 ${tg.keep}일`}</span>
          <button class="opt ${tg.on ? 'ok' : 'off'}" data-tg="${s.code}">${tg.on ? '수집' : '꺼짐'}</button>
          <span></span></div>`; }).join('')}`).join('')}</div>`).join('');
    $$('[data-c]', el).forEach((n) => (n.onclick = () => { D.open[n.dataset.c] = !D.open[n.dataset.c]; paintTree(); }));
    $$('[data-tg]', el).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const tg = targets[b.dataset.tg]; tg.on = !tg.on; clog('INFO', `${b.dataset.tg} 수집 ${tg.on ? '켬' : '끔'}`); paintTree(); paintKpi(); paintLog(); }));
    $$('[data-s]', el).forEach((n) => (n.onclick = () => editKeep(n.dataset.s)));
  }
  function editKeep(code) {
    const tg = targets[code];
    modal({
      title: `${symName(code)} 수집 조건`,
      body: `<div class="field"><label for="keep">보관 일수</label><input class="inp num" id="keep" type="number" min="0" max="3650" value="${tg.keep}">
        <span class="help">0이면 제공처가 줄 수 있는 처음부터 받는다. 줄이면 다음 정리 때 오래된 봉부터 지운다</span><span class="bad" id="keep-e"></span></div>`,
      foot: '<button class="btn" data-x>취소</button><button class="btn pri" id="keep-ok">저장</button>',
      onMount: (m, close) => {
        $('[data-x]', m).onclick = close;
        $('#keep-ok', m).onclick = () => {
          const v = Number($('#keep', m).value);
          if (!Number.isInteger(v) || v < 0 || v > 3650) { $('#keep-e', m).textContent = '0~3650 사이 정수'; $('#keep', m).classList.add('err'); return; }
          tg.keep = v; clog('INFO', `${code} 보관 일수 ${v === 0 ? '처음부터' : v + '일'}로 바꿈`); close(); paintTree(); paintLog(); toast('저장했다');
        };
      },
    });
  }
  function addSymbol() {
    let country = 'KR';
    const left = () => EXTRA.filter((s) => !SYMBOLS.some((x) => x.code === s.code));
    modal({
      title: '종목 추가',
      body: `<div class="seg" id="ad-c">${['KR', 'US'].map((c) => `<button data-c="${c}" class="${c === country ? 'on' : ''}">${COUNTRY[c]}</button>`).join('')}</div>
        <input class="inp" id="ad-q" placeholder="이름이나 코드로 찾기" aria-label="종목 찾기">
        <div id="ad-list" style="display:flex;flex-direction:column;gap:4px;min-height:120px"></div>
        <div class="dnote">카탈로그에서 고르면 바로 등록되고 수집 대상에 오른다 (체험판 카탈로그는 가상 종목 몇 개뿐)</div>`,
      onMount: (m, close) => {
        const paint = () => {
          const q = $('#ad-q', m).value.trim().toLowerCase();
          const list = left().filter((s) => s.country === country && (!q || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)));
          $('#ad-list', m).innerHTML = list.length ? list.map((s) => `<div class="tleaf" style="grid-template-columns:minmax(0,1fr) auto auto"><span class="nm">${esc(s.name)} <span class="muted num">${s.code}</span></span><span class="muted">${s.market}</span><button class="btn sm pri" data-add="${s.code}">등록</button></div>`).join('') : '<div class="muted" style="padding:10px">고를 종목이 없다</div>';
          $$('[data-add]', m).forEach((b) => (b.onclick = () => {
            const s = EXTRA.find((x) => x.code === b.dataset.add);
            SYMBOLS.push(s); targets[s.code] = { on: true, keep: 365 };
            clog('INFO', `${s.code} 등록 → 수집 대상에 올림, 과거 채우기 스캔 예약`);
            gaps.push({ sym: s.code, iv: '1일', from: '2025-12-02', to: '2026-12-01', st: 'queued', prog: 0 });
            D.open[s.country] = true; close(); paintTree(); paintKpi(); paintGaps(); paintLog(); Lab.app.paintWatchlist(); toast(`${s.name} 등록, 수집을 시작했다`);
          }));
        };
        $$('[data-c]', m).forEach((b) => (b.onclick = () => { country = b.dataset.c; $$('[data-c]', m).forEach((x) => x.classList.toggle('on', x === b)); paint(); }));
        $('#ad-q', m).oninput = paint; paint();
      },
    });
  }
  function paintGaps() {
    const el = $('#d-gaps'); if (!el) return;
    const order = { unavailable: 0, filling: 1, queued: 2, done: 3 };
    const label = { unavailable: '<span class="opt bad">받을 수 없음</span>', filling: '<span class="opt brand">채우는 중</span>', queued: '<span class="opt off">대기</span>', done: '<span class="opt ok">완료</span>' };
    el.innerHTML = `<thead><tr><th>종목</th><th>봉</th><th>구간</th><th>상태</th><th>진행</th><th>메모</th></tr></thead><tbody>${[...gaps].sort((a, b) => order[a.st] - order[b.st]).map((g) => `
      <tr><td>${esc(symName(g.sym))} <span class="muted num">${esc(g.sym)}</span></td><td>${g.iv}</td><td class="num">${g.from} ~ ${g.to}</td><td>${label[g.st]}</td>
      <td><div class="bar"><i style="width:${g.st === 'done' ? 100 : g.prog}%"></i></div></td><td class="muted">${g.why ? esc(g.why) : g.st === 'unavailable' ? '' : ''}</td></tr>`).join('')}</tbody>`;
  }
  function paintLog(jump) { const el = $('#d-log'); if (!el) return; stickLog(el, logHTML(colLog, D.filter)); if (jump) el.scrollTop = el.scrollHeight; }
  onTick(() => { if ($('#d-log')) { paintKpi(); paintGaps(); paintLog(); } });

  // ================= 학습 모듈 =================
  const M = { node: 'gpu-01' };
  function renderModules(el) {
    const n = nodes.find((x) => x.id === M.node);
    el.innerHTML = `
      <div class="ptitle"><h1>학습 모듈</h1><span class="muted">내 학습 모듈 코드를 패키지로 올리고 노드에 설치한다</span></div>
      <div class="row">
        <span class="muted" style="font-size:12px">실행 노드</span>
        <div class="seg" id="m-node">${nodes.filter((x) => x.enabled).map((x) => `<button data-n="${x.id}" class="${x.id === M.node ? 'on' : ''}">${x.id}</button>`).join('')}</div>
        <span class="conn"><span class="dot ${n.status === 'online' ? 'live' : ''}"></span><span class="muted">${n.status === 'online' ? '연결됨' : '끊김'} · runner ${n.runner} · python ${n.python}</span></span>
        <span class="sp" style="flex:1"></span>
        <button class="btn" id="m-tpl">템플릿 받기</button>
        <button class="btn pri" id="m-up">패키지 업로드</button>
      </div>
      <div class="grid g-7-5">
        <div class="card"><div class="hd"><h2>버전</h2><span class="muted" style="font-size:11.5px">사용 중 <b class="num" style="color:var(--ink)" id="m-use">${inUse[M.node] || '없음'}</b></span></div>
          <div class="tbl-wrap"><table class="tbl" id="m-ver"></table></div></div>
        <div class="card"><div class="hd"><h2>명령 · 상태 로그</h2><span class="muted num" style="font-size:11.5px">${M.node}</span></div><div class="bd"><div class="log" id="m-log" style="height:300px"></div></div></div>
      </div>
      <div class="card"><div class="hd"><h2>실행 설정값 선언</h2><span class="muted" style="font-size:11.5px">module.toml에 적은 값. 업로드 때 검사하고 학습을 시작할 때 이 형식으로 묻는다</span></div>
        <div class="tbl-wrap"><table class="tbl"><thead><tr><th>키</th><th>이름</th><th>형식</th><th>범위</th><th>기본값</th></tr></thead><tbody>
        ${PARAMS.map((p) => `<tr><td class="num">${p.k}</td><td>${p.label}</td><td class="num">${p.type}</td><td class="num">${p.type === 'enum' ? p.options.join(' | ') : `${p.min} ~ ${p.max}`}</td><td class="num">${p.def}</td></tr>`).join('')}</tbody></table></div></div>`;
    $$('[data-n]', el).forEach((b) => (b.onclick = () => { M.node = b.dataset.n; renderModules(el); }));
    $('#m-up', el).onclick = upload;
    $('#m-tpl', el).onclick = () => modal({ title: '학습 모듈 템플릿', body: `<p class="lead" style="margin:0">처음 시작하는 사람이 받아서 고치는 껍데기. 실제 서비스는 서버가 zip으로 묶어 내려준다</p>
      <div class="log" style="height:auto">module-template-0.2.0/<br>├─ module.toml      <span class="t"># 이름 · entrypoint · 모양 · 실행 설정값 선언</span><br>├─ requirements.txt<br>├─ train.py         <span class="t"># main(params, ctx) — 데이터 읽기 · 학습 · 결과 봉투</span><br>└─ README.md</div>`, foot: '' });
    paintVersions(); paintModLog(true);
  }
  function paintVersions() {
    const el = $('#m-ver'); if (!el) return;
    const node = M.node;
    const st = (v) => {
      const i = v.installs[node];
      if (!i) return '<span class="opt off">이 노드에 없음</span>';
      if (i.st === 'installed') return inUse[node] === v.ver ? '<span class="opt ok">사용 중</span>' : '<span class="opt">설치됨</span>';
      if (i.st === 'failed') return `<span class="opt bad" title="${esc(ERR[i.code].text)}">실패 · ${i.code}</span>`;
      return `<span class="opt brand">${i.st === 'uninstalling' ? '삭제 중' : '설치 중'}</span>`;
    };
    const acts = (v) => {
      const i = v.installs[node];
      const busy = i && (i.st === 'installing' || i.st === 'uninstalling');
      if (busy) return '';
      const b = [];
      if (!i) b.push(`<button class="btn sm" data-act="install" data-v="${v.id}">설치</button>`);
      if (i && i.st === 'failed' && ERR[i.code].retry) b.push(`<button class="btn sm" data-act="install" data-v="${v.id}">재시도</button>`);
      if (i && i.st === 'installed' && inUse[node] !== v.ver) b.push(`<button class="btn sm" data-act="use" data-v="${v.id}">사용</button>`);
      const using = inUse[node] === v.ver;
      b.push(`<button class="btn sm danger" data-act="del" data-v="${v.id}" ${using ? 'disabled title="다른 버전으로 전환한 뒤 삭제"' : ''}>삭제</button>`);
      return b.join(' ');
    };
    el.innerHTML = `<thead><tr><th>버전</th><th>커밋</th><th>올린 시각</th><th>모양</th><th>이 노드</th><th class="r"></th></tr></thead><tbody>
      ${versions.map((v) => `<tr><td class="num"><b>${v.ver}</b></td><td class="num muted">${v.commit}</td><td class="num muted">${fmtDT(v.uploaded)}</td><td>${v.mode}</td><td>${st(v)}</td><td class="r">${acts(v)}</td></tr>`).join('')}
      ${versions.some((v) => v.installs[node] && v.installs[node].st === 'failed') ? `<tr><td colspan="6"><div class="dnote err">${versions.filter((v) => v.installs[node] && v.installs[node].st === 'failed').map((v) => `${v.ver}: ${esc(ERR[v.installs[node].code].text)}`).join('<br>')}</div></td></tr>` : ''}</tbody>`;
    $$('[data-act]', el).forEach((b) => (b.onclick = () => act(b.dataset.act, versions.find((v) => v.id === Number(b.dataset.v)))));
  }
  function act(kind, v) {
    const node = M.node;
    if (kind === 'use') { inUse[node] = v.ver; mlog(node, 'CMD', `use ${v.ver} → 전환`); mlog(node, 'INFO', `사용 버전 ${v.ver}`); toast(`${node}에서 ${v.ver} 사용`); const u = $('#m-use'); if (u) u.textContent = v.ver; paintVersions(); paintModLog(); return; }
    if (kind === 'install') {
      v.installs[node] = { st: 'installing' }; mlog(node, 'CMD', `install ${v.ver} → 전송`); paintVersions(); paintModLog();
      const steps = ['패키지 내려받기 (노드 토큰으로, 이 노드에 보낸 버전만)', '압축 풀기 · module.toml 확인', '가상환경 만들기 · 의존성 설치'];
      steps.forEach((s, i) => setTimeout(() => { mlog(node, 'INFO', `${v.ver} ${s}`); paintModLog(); }, 700 * (i + 1)));
      setTimeout(() => {
        if (v.ver.includes('rc') && R() < 0.5) { v.installs[node] = { st: 'failed', code: 'E_DEPS' }; mlog(node, 'ERROR', `install ${v.ver} 실패 [E_DEPS]`); toast('설치 실패 — 오류 코드 E_DEPS'); }
        else { v.installs[node] = { st: 'installed' }; mlog(node, 'INFO', `install ${v.ver} 완료`); toast(`${v.ver} 설치 완료`); if (!inUse[node]) inUse[node] = v.ver; }
        paintVersions(); paintModLog();
      }, 700 * (steps.length + 1));
      return;
    }
    if (kind === 'del') {
      const i = v.installs[node];
      const others = Object.keys(v.installs).filter((k) => k !== node && v.installs[k].st === 'installed');
      const msg = !i ? '어느 노드에도 쓰지 않는 버전이다. 버전 행과 올린 파일을 지운다'
        : others.length ? `${others.join(', ')}에도 설치되어 있어 <b>이 노드의 설치 줄만</b> 지운다`
          : '실행기에 uninstall을 보내 이 노드의 코드를 내린 뒤 버전 행 · 명령 기록 · 올린 파일을 함께 지운다';
      modal({
        title: `${v.ver} 삭제`, body: `<p style="margin:0">${msg}</p><div class="dnote">명령을 보내지 못하면 아무것도 지우지 않는다</div>`,
        foot: '<button class="btn" data-x>취소</button><button class="btn pri" id="del-ok">삭제</button>',
        onMount: (m, close) => {
          $('[data-x]', m).onclick = close;
          $('#del-ok', m).onclick = () => {
            close();
            if (!i || i.st === 'failed') { finishDel(v, node, others); return; }
            i.st = 'uninstalling'; mlog(node, 'CMD', `uninstall ${v.ver} → 전송`); paintVersions(); paintModLog();
            setTimeout(() => { mlog(node, 'INFO', `uninstall ${v.ver} 완료 (코드 내림)`); finishDel(v, node, others); }, 1400);
          };
        },
      });
    }
  }
  function finishDel(v, node, others) {
    delete v.installs[node];
    if (!others.length) { versions.splice(versions.indexOf(v), 1); toast(`${v.ver} 삭제`); }
    else toast(`${node}의 ${v.ver} 설치 줄 삭제`);
    paintVersions(); paintModLog();
  }
  function upload() {
    modal({
      title: '패키지 업로드',
      body: `<div class="field"><label for="pkg">패키지 (.zip)</label><input class="inp" id="pkg" type="file" accept=".zip" style="padding-top:6px">
        <span class="help">파일은 이 브라우저 밖으로 나가지 않는다 (체험판은 이름과 크기만 읽고 검사를 흉내 낸다)</span></div>
        <div class="field"><label for="pkg-ver">버전</label><input class="inp num" id="pkg-ver" value="1.5.0"></div>
        <div class="log" id="pkg-log" style="height:150px"></div>`,
      foot: '<button class="btn" id="pkg-sample">샘플 패키지로 해 보기</button><button class="btn pri" id="pkg-go">업로드</button>',
      onMount: (m, close) => {
        const lg = $('#pkg-log', m);
        const out = (lvl, s) => { lg.innerHTML += `<div class="ln"><span class="${lvl}">${lvl.padEnd(5)}</span> ${esc(s)}</div>`; lg.scrollTop = lg.scrollHeight; };
        const go = (name, size) => {
          const ver = $('#pkg-ver', m).value.trim();
          lg.innerHTML = '';
          if (!/^\d+\.\d+\.\d+(-[0-9a-z.]+)?$/i.test(ver)) return out('ERROR', '버전은 1.2.3 형식');
          if (versions.some((v) => v.ver === ver)) return out('ERROR', `${ver}는 이미 있다`);
          if (!/\.zip$/i.test(name)) return out('ERROR', '패키지는 .zip만 받는다');
          $('#pkg-go', m).disabled = $('#pkg-sample', m).disabled = true;
          const steps = [['INFO', `${name} (${nf(size / 1024, 1)} KB) 받음`], ['INFO', 'module.toml 읽음 — name=forecast, mode=once'], ['INFO', 'entrypoint train.py:main 확인'], ['INFO', `실행 설정값 ${PARAMS.length}개 선언 검사 통과`], ['INFO', `${ver} 등록. 노드를 골라 설치한다`]];
          steps.forEach(([l, s], i) => setTimeout(() => { out(l, s); if (i === steps.length - 1) {
            versions.unshift({ id: verSeq++, ver, commit: Math.random().toString(16).slice(2, 9), uploaded: now(), mode: '한 번 실행', installs: {} });
            paintVersions(); setTimeout(close, 900); toast(`${ver} 업로드 완료`);
          } }, 450 * (i + 1)));
        };
        $('#pkg-sample', m).onclick = () => go('forecast-module.zip', 48213);
        $('#pkg-go', m).onclick = () => { const f = $('#pkg', m).files[0]; if (!f) { lg.innerHTML = ''; out('WARN', '파일을 고르거나 샘플로 해 본다'); return; } go(f.name, f.size); };
      },
    });
  }
  function paintModLog(jump) { const el = $('#m-log'); if (!el) return; stickLog(el, logHTML(modLog[M.node])); if (jump) el.scrollTop = el.scrollHeight; }
  onTick(() => { if ($('#m-log') && t % 8 === 0 && nodes.find((n) => n.id === M.node).status === 'online') { mlog(M.node, 'INFO', `상태 보고 — 대기 중, GPU ${Math.round(20 + R() * 50)}%`); paintModLog(); } });

  // ================= 학습 =================
  function renderRuns(el) {
    el.innerHTML = `
      <div class="ptitle"><h1>학습</h1><span class="muted">종목 · 봉 · 구간을 골라 학습 모듈을 실행한다</span><span class="sp"></span><button class="btn pri" id="r-new">새 학습</button></div>
      <div class="grid g4" id="r-kpi"></div>
      <div class="card"><div class="tbl-wrap"><table class="tbl" id="r-tbl"></table></div></div>
      <p class="muted" style="margin:0;font-size:12px">줄을 누르면 손실 곡선 · 예측 · 보고서를 본다</p>`;
    $('#r-new', el).onclick = newRun;
    paintRuns();
  }
  function paintRuns() {
    const el = $('#r-tbl'); if (!el) return;
    const k = $('#r-kpi');
    const done = runs.filter((r) => r.status === 'done');
    k.innerHTML = [['실행 중', runs.filter((r) => r.status === 'running').length, '대기 ' + runs.filter((r) => r.status === 'queued').length],
      ['완료', done.length, '전체 ' + runs.length],
      ['최고 방향 적중률', done.length ? Math.max(...done.map((r) => r.metrics.hit)).toFixed(1) + '%' : '—', '테스트 구간'],
      ['사용 노드', new Set(runs.filter((r) => r.status === 'running').map((r) => r.node)).size, 'gpu-01 · gpu-02']]
      .map(([a, b, c]) => `<div class="card kpi"><span class="k">${a}</span><span class="v">${b}</span><span class="s">${c}</span></div>`).join('');
    el.innerHTML = `<thead><tr><th>#</th><th>이름</th><th>종목 · 봉</th><th>모듈</th><th>노드</th><th>상태</th><th>진행</th><th class="r">검증 손실</th><th>시작</th><th class="r"></th></tr></thead><tbody>
      ${runs.map((r) => { const p = Math.round((r.epoch / r.params.epochs) * 100); const vl = r.epoch ? r.curve.va[Math.min(r.epoch, r.params.epochs) - 1] : null; return `
        <tr class="click" data-r="${r.id}"><td class="num muted">${r.id}</td><td><b>${esc(r.name)}</b></td><td>${esc(symName(r.sym))} <span class="muted">${(INTERVALS.find((i) => i.id === r.iv) || {}).label}</span></td>
        <td class="num">${r.ver}</td><td class="num muted">${r.node}</td><td>${pill(r.status)}</td>
        <td><div class="row" style="gap:8px;flex-wrap:nowrap"><div class="bar"><i style="width:${p}%"></i></div><span class="num muted" style="font-size:11.5px">${r.epoch}/${r.params.epochs}</span></div></td>
        <td class="r num">${vl != null ? vl.toFixed(4) : '—'}</td><td class="num muted">${r.started ? fmtDT(r.started) : '—'}</td>
        <td class="r">${r.status === 'running' || r.status === 'queued' ? `<button class="btn sm" data-stop="${r.id}">중단</button>` : ''}</td></tr>`; }).join('')}</tbody>`;
    $$('[data-stop]', el).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const r = runs.find((x) => x.id === Number(b.dataset.stop)); r.status = 'stopping'; r.stopAt = now(); paintRuns(); toast(`학습 #${r.id} 중단 요청`); }));
    $$('[data-r]', el).forEach((tr) => (tr.onclick = () => openRun(runs.find((x) => x.id === Number(tr.dataset.r)))));
  }
  onTick(() => { if ($('#r-tbl')) paintRuns(); const b = $('#nav-badge'); if (b) { b.textContent = badge(); b.hidden = !badge(); } if (openRunId) paintRunDetail(); });

  function newRun() {
    const online = nodes.filter((n) => n.enabled && n.status === 'online' && inUse[n.id]);
    modal({
      title: '새 학습',
      body: `<div class="row"><div class="field"><label for="nr-name">이름</label><input class="inp" id="nr-name" value="lstm-window60"></div>
          <div class="field"><label for="nr-node">노드</label><select class="inp" id="nr-node">${online.map((n) => `<option value="${n.id}">${n.id} · ${inUse[n.id]}</option>`).join('')}</select></div></div>
        <div class="row"><div class="field"><label for="nr-sym">종목</label><select class="inp" id="nr-sym">${SYMBOLS.map((s) => `<option value="${s.code}">${esc(s.name)} (${s.code})</option>`).join('')}</select></div>
          <div class="field"><label for="nr-iv">봉</label><select class="inp" id="nr-iv">${INTERVALS.map((i) => `<option value="${i.id}" ${i.id === '1d' ? 'selected' : ''}>${i.label}</option>`).join('')}</select></div></div>
        <div class="row"><label class="sw-toggle"><input type="checkbox" id="nr-from-on">시작일 지정</label><input class="inp num" type="date" id="nr-from" value="2022-01-01" style="width:auto" hidden>
          <label class="sw-toggle"><input type="checkbox" id="nr-to-on">종료일 지정</label><input class="inp num" type="date" id="nr-to" value="2026-11-30" style="width:auto" hidden></div>
        <span class="help muted" style="font-size:11.5px;margin-top:-6px">비우면 데이터 맨 처음 · 맨 끝까지</span>
        <div style="border-top:1px solid var(--line2);padding-top:10px;font-weight:600;font-size:12px">실행 설정값 <span class="muted" style="font-weight:400">module.toml 선언에서 만든 칸</span></div>
        <div class="grid g2">${PARAMS.map((p) => `<div class="field"><label for="pp-${p.k}">${p.label} <span class="faint num">${p.k}</span></label>${p.type === 'enum'
          ? `<select class="inp" id="pp-${p.k}">${p.options.map((o) => `<option ${o === p.def ? 'selected' : ''}>${o}</option>`).join('')}</select>`
          : `<input class="inp num" id="pp-${p.k}" value="${p.def}" inputmode="decimal">`}<span class="bad" id="pe-${p.k}"></span></div>`).join('')}</div>`,
      foot: '<button class="btn" data-x>취소</button><button class="btn pri" id="nr-go">시작</button>',
      onMount: (m, close) => {
        $('[data-x]', m).onclick = close;
        ['from', 'to'].forEach((k) => ($(`#nr-${k}-on`, m).onchange = (e) => ($(`#nr-${k}`, m).hidden = !e.target.checked)));
        $('#nr-go', m).onclick = () => {
          const params = {}; let ok = true;
          for (const p of PARAMS) {
            const inp = $('#pp-' + p.k, m), e = $('#pe-' + p.k, m); e.textContent = ''; inp.classList.remove('err');
            if (p.type === 'enum') { params[p.k] = inp.value; continue; }
            const v = Number(inp.value);
            const bad = !Number.isFinite(v) || (p.type === 'int' && !Number.isInteger(v)) || v < p.min || v > p.max;
            if (bad) { ok = false; e.textContent = `${p.type === 'int' ? '정수' : '숫자'}, ${p.min} ~ ${p.max}`; inp.classList.add('err'); } else params[p.k] = v;
          }
          const name = $('#nr-name', m).value.trim();
          if (!name) { ok = false; $('#nr-name', m).classList.add('err'); }
          if (!ok) return;
          const node = $('#nr-node', m).value;
          const r = { id: runSeq++, name, sym: $('#nr-sym', m).value, iv: $('#nr-iv', m).value, ver: inUse[node], node, status: 'queued', queuedAt: now(), epoch: 0, params };
          r.curve = mkLoss(params.epochs, r.id * 7);
          runs.unshift(r); close(); paintRuns(); toast(`학습 #${r.id} 대기열에 올렸다`);
        };
      },
    });
  }

  // 학습 상세 서랍
  let openRunId = null, lossChart = null, predChart = null, lastPainted = -1;
  function openRun(r) {
    closeRun();
    openRunId = r.id; lastPainted = -1;
    const dr = document.createElement('aside'); dr.className = 'drawer wide'; dr.id = 'run-drawer';
    dr.innerHTML = `<div class="hd"><h3>#${r.id} ${esc(r.name)}</h3><span id="rd-pill"></span><button class="x" aria-label="닫기">×</button></div>
      <div class="bd">
        <div class="row" style="gap:6px"><span class="chip">${esc(symName(r.sym))}</span><span class="chip">${(INTERVALS.find((i) => i.id === r.iv) || {}).label}봉</span><span class="chip num">모듈 ${r.ver}</span><span class="chip num">${r.node}</span>
          ${Object.entries(r.params).map(([k, v]) => `<span class="chip num">${k}=${v}</span>`).join('')}</div>
        <div id="rd-msg"></div>
        <div class="grid g3" id="rd-met"></div>
        <div class="card"><div class="hd"><h2>손실 곡선</h2><span class="sp"></span><span class="it muted" style="font-size:11.5px"><i class="sw" style="display:inline-block;width:12px;height:3px;background:var(--brand);margin-right:5px;vertical-align:middle"></i>학습 <i style="display:inline-block;width:12px;height:3px;background:var(--pred);margin:0 5px 0 10px;vertical-align:middle"></i>검증</span></div><div style="height:220px;position:relative"><div id="rd-loss" style="position:absolute;inset:0"></div></div></div>
        <div class="card"><div class="hd"><h2>테스트 구간 예측</h2><span class="muted" style="font-size:11.5px">실제 종가와 모델 예측</span></div><div style="height:220px;position:relative"><div id="rd-pred" style="position:absolute;inset:0"></div></div></div>
        <div class="row"><button class="btn" id="rd-rep">보고서</button><span class="muted" style="font-size:11.5px">실행 결과를 마크다운으로 묶는다 (템플릿: 표지 · 목차 · 본문)</span></div>
      </div>`;
    document.body.appendChild(dr);
    $('.x', dr).onclick = closeRun;
    $('#rd-rep', dr).onclick = () => report(r);
    const LW = window.LightweightCharts;
    if (LW) {
      const base = (el) => LW.createChart(el, { autoSize: true, layout: { background: { type: 'solid', color: Lab.css('--surface') }, textColor: Lab.css('--muted'), fontFamily: Lab.css('--sans'), fontSize: 11 },
        grid: { vertLines: { color: Lab.css('--chart-grid') }, horzLines: { color: Lab.css('--chart-grid') } }, rightPriceScale: { borderColor: Lab.css('--line') }, timeScale: { borderColor: Lab.css('--line') } });
      lossChart = base($('#rd-loss', dr));
      const T0 = 1700000000;
      lossChart.applyOptions({ timeScale: { tickMarkFormatter: (t) => `${Math.round((t - T0) / 86400) + 1}`, fixLeftEdge: true, fixRightEdge: true }, localization: { timeFormatter: (t) => `에폭 ${Math.round((t - T0) / 86400) + 1}`, priceFormatter: (v) => v.toFixed(4) } });
      r._tr = lossChart.addLineSeries({ color: Lab.css('--brand'), lineWidth: 2, priceLineVisible: false });
      r._va = lossChart.addLineSeries({ color: Lab.css('--pred'), lineWidth: 2, priceLineVisible: false });
      r._T0 = T0;
      predChart = base($('#rd-pred', dr));
      predChart.applyOptions({ localization: { priceFormatter: (v) => nf(v, v < 1000 ? 2 : 0) } });
      const sym = SYMBOLS.find((s) => s.code === r.sym) || SYMBOLS[0];
      const iv = INTERVALS.find((i) => i.id === r.iv) || INTERVALS[3];
      const d = Lab.bars(sym, iv).slice(-120);
      predChart.addLineSeries({ color: Lab.css('--muted'), lineWidth: 1.5, priceLineVisible: false }).setData(d.map((b) => ({ time: b.time, value: b.close })));
      const rr = Lab.rng(r.id);
      const ps = predChart.addLineSeries({ color: Lab.css('--pred'), lineWidth: 2, priceLineVisible: false, lineStyle: 0 });
      r._ps = ps; r._pd = d.slice(-40).map((b, i, a) => ({ time: b.time, value: (i ? a[i - 1].close : b.open) * (1 + (b.close / (i ? a[i - 1].close : b.open) - 1) * 0.55 + Lab.gauss(rr) * sym.vol * 0.35) }));
      predChart.timeScale().fitContent();
    }
    paintRunDetail();
  }
  function paintRunDetail() {
    const r = runs.find((x) => x.id === openRunId); const dr = $('#run-drawer');
    if (!r || !dr) return;
    $('#rd-pill', dr).innerHTML = pill(r.status);
    $('#rd-msg', dr).innerHTML = r.error ? `<div class="dnote err">${esc(r.error)}</div>` : r.status === 'stopped' ? '<div class="dnote">중단한 학습이다. 마지막 에폭까지의 기록만 남는다</div>' : '';
    const vl = r.epoch ? r.curve.va[r.epoch - 1] : null;
    $('#rd-met', dr).innerHTML = [
      ['방향 적중률', r.metrics ? r.metrics.hit + '%' : '—'], ['MAE', r.metrics ? r.metrics.mae : '—'], [r.metrics ? '샤프 지수 (규칙 백테스트)' : '검증 손실', r.metrics ? r.metrics.sharpe : vl != null ? vl.toFixed(4) : '—'],
    ].map(([k, v]) => `<div class="card kpi"><span class="k">${k}</span><span class="v">${v}</span></div>`).join('');
    if (r._tr && lastPainted !== r.epoch) {
      lastPainted = r.epoch;
      const n = Math.min(r.epoch, r.params.epochs);
      r._tr.setData(r.curve.tr.slice(0, n).map((v, i) => ({ time: r._T0 + i * 86400, value: v })));
      r._va.setData(r.curve.va.slice(0, n).map((v, i) => ({ time: r._T0 + i * 86400, value: v })));
      if (n) lossChart.timeScale().fitContent();
      r._ps.setData(r.status === 'done' ? r._pd : []);
    }
  }
  function closeRun() { const d = $('#run-drawer'); if (d) d.remove(); if (lossChart) { lossChart.remove(); lossChart = null; } if (predChart) { predChart.remove(); predChart = null; } openRunId = null; }
  function report(r) {
    const sym = symName(r.sym);
    modal({
      title: `보고서 — #${r.id} ${r.name}`, wide: true,
      body: `<div class="seg sm"><button class="on">기본 연구 보고서</button><button disabled>주간 요약</button></div>
      <article style="background:var(--bg);border:1px solid var(--line2);border-radius:10px;padding:18px 22px;line-height:1.7">
        <div class="muted num" style="font-size:11.5px">BXAI Lab · ${Lab.fmtDate(now())}</div>
        <h2 style="margin:4px 0 2px;font-size:19px">${esc(sym)} ${(INTERVALS.find((i) => i.id === r.iv) || {}).label}봉 예측 실험</h2>
        <div class="muted">실행 #${r.id} · ${esc(r.name)} · 학습 모듈 ${r.ver} · ${r.node}</div>
        <h3 style="font-size:14px;margin:16px 0 4px">목차</h3><ol style="margin:0;padding-left:20px"><li>설정</li><li>결과</li><li>메모</li></ol>
        <h3 style="font-size:14px;margin:16px 0 4px">1. 설정</h3>
        <table class="tbl" style="max-width:420px"><tbody>${Object.entries(r.params).map(([k, v]) => `<tr><td class="num muted">${k}</td><td class="num">${v}</td></tr>`).join('')}</tbody></table>
        <h3 style="font-size:14px;margin:16px 0 4px">2. 결과</h3>
        ${r.metrics ? `<ul class="bul"><li>방향 적중률 <b class="num">${r.metrics.hit}%</b></li><li>MAE <b class="num">${r.metrics.mae}</b></li><li>규칙 백테스트 샤프 지수 <b class="num">${r.metrics.sharpe}</b></li></ul>` : `<p class="muted" style="margin:0">${ST[r.status]} 상태라 결과 지표가 없다 (에폭 ${r.epoch}/${r.params.epochs})</p>`}
        <h3 style="font-size:14px;margin:16px 0 4px">3. 메모</h3>
        <p style="margin:0" class="muted">체험판 보고서. 실제 서비스는 이 내용을 마크다운으로 내려받고 인쇄로 PDF를 만든다</p>
      </article>`,
    });
  }

  // ================= 실행 노드 (관리 › 환경설정) =================
  function renderNodes(el) {
    el.innerHTML = `
      <div class="ptitle"><h1>환경설정</h1><span class="sp"></span></div>
      <div class="seg"><button disabled>값 설정</button><button class="on">실행 노드</button><button disabled>보고서 템플릿</button></div>
      <div class="card"><div class="hd"><h2>실행 노드</h2><span class="muted" style="font-size:11.5px">노드를 등록해야 학습 모듈을 설치할 수 있다</span><span class="sp"></span><button class="btn sm pri" id="n-add">노드 등록</button></div>
        <div class="tbl-wrap"><table class="tbl" id="n-tbl"></table></div></div>
      <div class="dnote">토큰은 노드가 자기 패키지를 받아 갈 때 쓴다. 평문은 발급할 때 한 번만 보이고, 그 노드에 설치하라고 보낸 버전만 받을 수 있다</div>`;
    $('#n-add', el).onclick = addNode;
    paintNodes();
  }
  function paintNodes() {
    const el = $('#n-tbl'); if (!el) return;
    el.innerHTML = `<thead><tr><th>이름</th><th>상태</th><th>실행기</th><th>파이썬</th><th class="r">계정</th><th>토큰</th><th>사용</th><th class="r"></th></tr></thead><tbody>
      ${nodes.map((n) => `<tr><td class="num"><b>${n.id}</b></td><td><span class="conn"><span class="dot ${n.status === 'online' ? 'live' : ''}"></span>${n.status === 'online' ? '연결됨' : n.status === 'pending' ? '토큰 대기' : '끊김'}</span></td>
        <td class="num">${n.runner || '—'}</td><td class="num">${n.python || '—'}</td><td class="r num">${n.accounts}</td><td class="num muted">${n.token ? n.token + ' 발급' : '없음'}</td>
        <td><button class="opt ${n.enabled ? 'ok' : 'off'}" data-en="${n.id}">${n.enabled ? '사용' : '사용 안 함'}</button></td>
        <td class="r"><button class="btn sm" data-tok="${n.id}">토큰 발급</button> <button class="btn sm danger" data-rm="${n.id}" ${versions.some((v) => v.installs[n.id]) ? 'disabled title="설치된 버전이 있어 지울 수 없다"' : ''}>삭제</button></td></tr>`).join('')}</tbody>`;
    $$('[data-en]', el).forEach((b) => (b.onclick = () => { const n = nodes.find((x) => x.id === b.dataset.en); n.enabled = !n.enabled; if (!n.enabled && M.node === n.id) M.node = nodes.find((x) => x.enabled)?.id || M.node; paintNodes(); }));
    $$('[data-tok]', el).forEach((b) => (b.onclick = () => issueToken(nodes.find((x) => x.id === b.dataset.tok))));
    $$('[data-rm]', el).forEach((b) => (b.onclick = () => { const i = nodes.findIndex((x) => x.id === b.dataset.rm); const id = nodes[i].id; nodes.splice(i, 1); paintNodes(); toast(`${id} 삭제`); }));
  }
  function issueToken(n) {
    const tok = 'rn_' + Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join('');
    n.token = Lab.fmtDate(now()); if (n.status === 'pending') { n.status = 'online'; n.runner = '0.4.2'; n.python = '3.11.9'; modLog[n.id] = modLog[n.id] || []; }
    paintNodes();
    modal({
      title: `${n.id} 토큰`, body: `<div class="dnote">이 창을 닫으면 다시 볼 수 없다. 실행기 .env의 RUNNER_TOKEN에 넣는다 (체험판 토큰은 아무 데도 쓰이지 않는다)</div>
      <div class="row"><input class="inp num" id="tok" readonly value="${tok}" style="flex:1"><button class="btn" id="tok-cp">복사</button></div>`,
      onMount: (m) => { $('#tok-cp', m).onclick = () => { const i = $('#tok', m); navigator.clipboard?.writeText(tok).then(() => toast('복사했다'), () => { i.select(); toast('선택해 두었다. Ctrl+C로 복사'); }) ?? (i.select(), toast('선택해 두었다. Ctrl+C로 복사')); }; },
    });
  }
  function addNode() {
    modal({
      title: '노드 등록', body: `<div class="field"><label for="nn">이름</label><input class="inp num" id="nn" placeholder="gpu-03"><span class="help">소문자 · 숫자 · 하이픈. 등록한 뒤에는 바꿀 수 없다 (명령 채널 이름이 된다)</span><span class="bad" id="nn-e"></span></div>`,
      foot: '<button class="btn" data-x>취소</button><button class="btn pri" id="nn-ok">등록</button>',
      onMount: (m, close) => {
        $('[data-x]', m).onclick = close;
        $('#nn-ok', m).onclick = () => {
          const v = $('#nn', m).value.trim();
          const e = !/^[a-z0-9][a-z0-9-]{1,30}$/.test(v) ? '소문자 · 숫자 · 하이픈, 2~31자' : nodes.some((n) => n.id === v) ? '이미 있는 이름' : '';
          if (e) { $('#nn-e', m).textContent = e; $('#nn', m).classList.add('err'); return; }
          nodes.push({ id: v, status: 'pending', python: null, runner: null, enabled: true, accounts: 0, token: null }); modLog[v] = [];
          close(); paintNodes(); toast(`${v} 등록. 토큰을 발급해 실행기에 넣는다`);
        };
      },
    });
  }

  Lab.pages.data = { render: renderData };
  Lab.pages.modules = { render: renderModules };
  Lab.pages.runs = { render: renderRuns, destroy: closeRun };
  Lab.pages.nodes = { render: renderNodes };
  Lab.research = { badge, runs, versions, nodes };
})(window.Lab);
