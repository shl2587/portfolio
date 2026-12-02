/* 소개 페이지 셸 — 머리 줄 · 테마 · 본문. 체험판(app/)은 실제 프론트를 빌드한 것이고 여기서는 링크만 건다 */
(function (Lab) {
  'use strict';
  const { $ } = Lab;
  const mq = window.matchMedia('(prefers-color-scheme: light)');
  // 체험판(app/)과 같은 키를 쓴다 — 여기서 고른 테마가 체험판에도 이어진다
  let pref = 'system';
  try { pref = localStorage.getItem('theme') || 'system'; } catch (e) { /* 저장소를 못 쓰면 시스템을 따른다 */ }
  const apply = () => {
    const light = pref === 'light' || (pref === 'system' && mq.matches);
    document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
  };
  apply();

  document.body.innerHTML = `
    <header class="topbar"><div class="topin">
      <a class="brand" href="./"><img src="assets/favicon.svg" alt=""><span><b>BXAI Lab</b><small>금융 시계열 연구 플랫폼</small></span></a>
      <span class="sp"></span>
      <div class="themeseg" role="group" aria-label="테마">${[['system', '시스템'], ['light', '라이트'], ['dark', '다크']].map(([k, l]) => `<button data-th="${k}" class="${pref === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <a class="btn pri" href="app/#/chart">체험판 열기</a>
    </div></header>
    <main class="landing" id="page"></main>`;

  const render = () => Lab.pages.intro.render($('#page'));
  document.querySelectorAll('[data-th]').forEach((b) => (b.onclick = () => {
    pref = b.dataset.th;
    try { localStorage.setItem('theme', pref); } catch (e) { /* 무시 */ }
    document.querySelectorAll('[data-th]').forEach((x) => x.classList.toggle('on', x === b));
    apply(); render();
  }));
  mq.addEventListener('change', () => { if (pref === 'system') { apply(); render(); } });
  render();
})(window.Lab);
