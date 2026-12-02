/* 앱 셸 — 사이드 메뉴 · 관심 종목 · 테마 · 해시 라우팅 */
(function (Lab) {
  'use strict';
  const { $, $$, esc, SYMBOLS } = Lab;
  const I = Lab.ICONS;
  const ROUTES = {
    intro: { title: '소개', page: 'intro' },
    chart: { title: '마켓 차트', page: 'chart' },
    runs: { title: '학습', page: 'runs' },
    modules: { title: '학습 모듈', page: 'modules' },
    data: { title: '데이터', page: 'data' },
    nodes: { title: '환경설정', page: 'nodes' },
  };
  let current = null;

  // ---------- 테마 ----------
  const mq = window.matchMedia('(prefers-color-scheme: light)');
  let themePref = 'system';
  try { themePref = localStorage.getItem('lab-theme') || 'system'; } catch (e) { /* 저장소를 못 쓰면 시스템을 따른다 */ }
  function applyTheme() {
    const light = themePref === 'light' || (themePref === 'system' && mq.matches);
    document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
  }
  mq.addEventListener('change', () => { if (themePref === 'system') { applyTheme(); rerender(); } });

  function shell() {
    document.body.innerHTML = `<div class="app">
      <nav class="side" aria-label="메뉴">
        <div class="brandrow"><img src="assets/favicon.svg" alt=""><div><div class="bname">BXAI Lab</div><div class="bsub">연구 대시보드 체험판</div></div></div>
        <div class="slabel">둘러보기</div>
        <div class="navs"><a class="navi" data-r="intro" href="#intro">${I.flask.replace('M9 3', 'M9 3')}<span>소개</span></a></div>
        <div class="slabel">마켓</div>
        <div class="navs"><a class="navi" data-r="chart" href="#chart">${I.chart}<span>마켓 차트</span></a></div>
        <div class="slabel">연구 대시보드</div>
        <div class="navs">
          <a class="navi" data-r="runs" href="#runs">${I.flask}<span>학습</span><span class="badge" id="nav-badge">1</span></a>
          <a class="navi" data-r="modules" href="#modules">${I.box}<span>학습 모듈</span></a>
          <a class="navi" data-r="data" href="#data">${I.db}<span>데이터</span></a>
        </div>
        <div class="slabel">관리</div>
        <div class="navs"><a class="navi" data-r="nodes" href="#nodes">${I.node}<span>환경설정</span></a></div>
        <div class="slabel">관심 종목</div>
        <div class="wl"><div class="wllist" id="wl"></div></div>
        <div class="sfoot">
          <div class="conn"><span class="dot live"></span>실시간 연결 (가상)</div>
          <div class="themeseg" role="group" aria-label="테마">${[['system', '시스템'], ['light', '라이트'], ['dark', '다크']].map(([k, l]) => `<button data-th="${k}" class="${themePref === k ? 'on' : ''}">${l}</button>`).join('')}</div>
          <div class="ver">v0.8.0 · 체험판</div>
        </div>
      </nav>
      <main class="view">
        <div class="demobar"><span class="tag">DEMO</span><span><b>서버 없이 브라우저에서 도는 체험판</b> · 종목 · 시세 · 기록은 모두 가상이고 새로고침하면 처음으로 돌아간다</span></div>
        <div class="page" id="page"></div>
      </main></div>`;
    // 소개 아이콘은 집 모양으로
    $('[data-r="intro"] svg').outerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z"/></svg>';
    $$('[data-th]').forEach((b) => (b.onclick = () => {
      themePref = b.dataset.th;
      try { localStorage.setItem('lab-theme', themePref); } catch (e) { /* 무시 */ }
      $$('[data-th]').forEach((x) => x.classList.toggle('on', x === b));
      applyTheme(); rerender();
    }));
    paintWatchlist();
  }

  function paintWatchlist() {
    const el = $('#wl'); if (!el) return;
    const cur = Lab.pages.chart.current();
    const onChart = current === 'chart';
    el.innerHTML = SYMBOLS.map((s) => {
      const q = Lab.quote(s);
      const kr = s.country !== 'US';
      const col = q.chg >= 0 ? (kr ? 'var(--kr-up)' : 'var(--gl-up)') : (kr ? 'var(--kr-down)' : 'var(--gl-down)');
      return `<button class="wli ${onChart && s.code === cur ? 'on' : ''}" data-s="${s.code}"><span class="s">${esc(s.name)}</span><span class="p">${Lab.fmtPx(s, q.price)}</span><span class="n">${esc(s.code)} · ${esc(s.market)}</span><span class="c" style="color:${col}">${q.pct >= 0 ? '+' : ''}${q.pct.toFixed(2)}%</span></button>`;
    }).join('');
    $$('[data-s]', el).forEach((b) => (b.onclick = () => {
      Lab.pages.chart.selectSymbol(b.dataset.s);
      if (location.hash === '#chart') rerender(); else location.hash = '#chart';
    }));
  }

  function route() {
    let key = location.hash.replace('#', '');
    if (!ROUTES[key]) key = 'intro';
    if (current && Lab.pages[ROUTES[current].page].destroy) Lab.pages[ROUTES[current].page].destroy();
    $$('.drawer').forEach((d) => d.remove());
    current = key;
    $$('.navi').forEach((a) => a.classList.toggle('on', a.dataset.r === key));
    document.title = `${ROUTES[key].title} · BXAI Lab 연구 대시보드`;
    const page = $('#page');
    page.scrollTop = 0; window.scrollTo(0, 0);
    Lab.pages[ROUTES[key].page].render(page);
    paintWatchlist();
  }
  function rerender() {
    if (!current) return;
    const p = Lab.pages[ROUTES[current].page];
    p.destroy && p.destroy();
    p.render($('#page'));
  }

  Lab.app = { paintWatchlist };
  applyTheme();
  shell();
  window.addEventListener('hashchange', route);
  route();
})(window.Lab);
