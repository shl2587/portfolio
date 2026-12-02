/* 소개 — 프로젝트 개요 · 구조 · 기술 · 설계 결정 · 릴리스 */
(function (Lab) {
  'use strict';
  const { $, css } = Lab;
  const I = {
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 19V5M4 19h16"/><path d="M8 15V10M12 15V7M16 15v-4"/></svg>',
    flask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6M10 3v6L4.5 18.5A1.6 1.6 0 0 0 6 21h12a1.6 1.6 0 0 0 1.5-2.5L14 9V3"/><path d="M7.5 15h9"/></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/></svg>',
    db: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/></svg>',
    node: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/></svg>',
  };
  Lab.ICONS = I;

  const ARCH = `<svg viewBox="0 0 980 410" role="img" aria-label="시스템 구조: 브라우저, Spring Boot API, Redis, 실행 노드, 데이터베이스, 배포 파이프라인">
    <style>
      .a-box{fill:var(--surface2);stroke:var(--line);stroke-width:1}
      .a-key{fill:var(--brand-weak);stroke:var(--brand);stroke-width:1.2}
      .a-t{fill:var(--ink);font:600 13px var(--sans)}
      .a-s{fill:var(--muted);font:11px var(--sans)}
      .a-m{fill:var(--muted);font:10.5px var(--mono)}
      .a-l{stroke:var(--faint);stroke-width:1.4;fill:none}
      .a-lb{stroke:var(--brand);stroke-width:1.6;fill:none}
      .a-zone{fill:none;stroke:var(--line);stroke-dasharray:4 4}
      .a-zt{fill:var(--faint);font:600 10.5px var(--sans);letter-spacing:.06em}
    </style>
    <defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="var(--faint)"/></marker>
      <marker id="ahb" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="var(--brand)"/></marker></defs>

    <rect class="a-box" x="20" y="40" width="190" height="112" rx="12"/>
    <text class="a-t" x="36" y="66">브라우저</text>
    <text class="a-s" x="36" y="86">React 18 · TypeScript · Vite</text>
    <text class="a-s" x="36" y="104">TanStack Query · Zustand</text>
    <text class="a-s" x="36" y="122">lightweight-charts</text>
    <text class="a-m" x="36" y="140">마켓 차트 · 연구 대시보드</text>

    <rect class="a-key" x="300" y="30" width="240" height="132" rx="12"/>
    <text class="a-t" x="318" y="56">API 서버</text>
    <text class="a-s" x="318" y="76">Kotlin · Spring Boot 3.5 · jOOQ</text>
    <text class="a-m" x="318" y="98">REST  /api/*</text>
    <text class="a-m" x="318" y="116">STOMP /ws  (실시간 중계)</text>
    <text class="a-s" x="318" y="138">로그인 · 권한 · 감사 · 학습 · 모듈</text>
    <text class="a-s" x="318" y="154">수집 관제 · 보고서</text>

    <path class="a-lb" d="M210 84h86" marker-end="url(#ahb)"/>
    <path class="a-lb" d="M298 112h-84" marker-end="url(#ahb)"/>
    <text class="a-m" x="222" y="76">HTTP</text><text class="a-m" x="222" y="128">WebSocket</text>

    <rect class="a-box" x="630" y="30" width="330" height="132" rx="12"/>
    <text class="a-t" x="648" y="56">Redis</text>
    <text class="a-s" x="648" y="78">세션 저장 (Spring Session)</text>
    <text class="a-s" x="648" y="98">Streams: 노드별 명령 큐</text>
    <text class="a-m" x="648" y="116">modules.commands.{nodeId}</text>
    <text class="a-s" x="648" y="138">Pub/Sub: 상태 · 로그 · 학습 진행</text>
    <path class="a-l" d="M540 80h86" marker-end="url(#ah)"/>
    <path class="a-l" d="M626 120h-82" marker-end="url(#ah)"/>
    <text class="a-m" x="552" y="72">명령 발행</text><text class="a-m" x="552" y="136">상태 구독</text>

    <rect class="a-zone" x="610" y="196" width="360" height="130" rx="14"/>
    <text class="a-zt" x="626" y="216">실행 노드 (연구실 서버, 여러 대)</text>
    <rect class="a-box" x="626" y="228" width="160" height="84" rx="10"/>
    <text class="a-t" x="640" y="252">데이터 모듈</text>
    <text class="a-s" x="640" y="272">시세 수집 · 상주</text>
    <text class="a-s" x="640" y="290">과거 채우기</text>
    <rect class="a-box" x="796" y="228" width="160" height="84" rx="10"/>
    <text class="a-t" x="810" y="252">학습 모듈</text>
    <text class="a-s" x="810" y="272">계정별 Python 패키지</text>
    <text class="a-s" x="810" y="290">한 번 실행 · 결과 봉투</text>
    <path class="a-l" d="M790 162v30" marker-end="url(#ah)"/>
    <path class="a-l" d="M770 192v-26" marker-end="url(#ah)"/>

    <rect class="a-box" x="300" y="210" width="240" height="96" rx="12"/>
    <text class="a-t" x="318" y="236">PostgreSQL · TimescaleDB</text>
    <text class="a-s" x="318" y="258">시세 시계열 · 운영 기록</text>
    <text class="a-s" x="318" y="278">Flyway 마이그레이션</text>
    <path class="a-l" d="M420 162v44" marker-end="url(#ah)"/>
    <path class="a-l" d="M622 270h-78" marker-end="url(#ah)"/>
    <text class="a-m" x="560" y="262">적재</text>

    <rect class="a-zone" x="20" y="346" width="950" height="52" rx="12"/>
    <text class="a-zt" x="36" y="377">배포</text>
    <text class="a-s" x="90" y="377">git 태그 vX.Y.Z</text>
    <path class="a-l" d="M188 373h40" marker-end="url(#ah)"/>
    <text class="a-s" x="236" y="377">Jenkins (버전 검사 · 테스트 · 이미지 2개 동시 빌드)</text>
    <path class="a-l" d="M540 373h40" marker-end="url(#ah)"/>
    <text class="a-s" x="588" y="377">GHCR</text>
    <path class="a-l" d="M626 373h40" marker-end="url(#ah)"/>
    <text class="a-s" x="674" y="377">운영 서버 docker compose · healthcheck · 되돌리기</text>
  </svg>`;

  const DECISIONS = [
    ['실행 노드마다 명령 채널을 나눴다', '명령은 노드별 Redis Stream으로, 상태 · 로그는 노드와 계정 키로 간다. 한 계정의 모듈을 노드 여러 대에 깔고 설치 상태와 사용 버전을 노드마다 따로 관리한다', 'module · usermodule · messaging'],
    ['토큰 한 장이 여는 범위를 좁혔다', '노드는 자기 토큰으로 패키지를 받아 가는데, 그 노드에 설치하라고 보낸 버전만 내준다. 토큰이 새도 다른 계정 패키지까지 가져갈 수 없다', 'GET /api/runner/versions/{id}/package'],
    ['지우기는 전부 되거나 아무것도 안 된다', '설치된 버전을 지우면 먼저 실행기에 uninstall을 보낸다. 보내지 못하면 아무것도 지우지 않고, 다른 노드에도 깔려 있으면 이 노드의 설치 줄만 지운다', 'v0.8.0'],
    ['빈 구간은 사람이 아니라 스캐너가 찾는다', '수집 기록의 합집합으로 빈 구간을 찾아 장부에 올리고 자동으로 채운다. 제공처가 줄 수 없는 구간은 따로 표시해 계속 다시 시도하지 않는다', 'collector · BackfillScanner'],
    ['차트 라이브러리를 한 폴더에 가뒀다', 'lightweight-charts는 market/charts 안에서만 import하고 lint로 막는다. 라이브러리가 v4에서 v5로 바뀔 때 고칠 자리가 그 폴더 하나였다', 'eslint no-restricted-imports'],
    ['배포가 반쪽만 되면 화면이 알린다', '백엔드 jar와 프론트 번들에 같은 버전을 박고, 둘이 다르면 사이드 메뉴에 경고를 띄운다. Jenkins는 태그와 레포 버전이 다르면 Checkout에서 멈춘다', 'GET /api/version · Jenkinsfile'],
    ['실행기 오류는 코드로 받는다', '설치 · 명령이 실패하면 실행기가 오류 코드를 함께 보낸다. 화면은 코드로 한국어 안내를 고르고, 고쳐야 고쳐지는 오류에는 재시도 버튼을 두지 않는다', 'runner 오류 코드 → 화면 안내'],
    ['화면 글에도 규칙을 뒀다', '바로 옆이 이미 말하는 것은 적지 않는다. 버튼은 명사형, 안내는 말풍선 · 접는 안내 · 그 순간의 사실로 나눈다. 규칙을 문서로 두고 새 화면마다 맞춘다', 'fe-spec 2절'],
  ];
  const RELEASES = [
    ['v0.8.0', '2026-11-30', ['설치가 끝난 학습 모듈 버전 삭제 (uninstall 명령 후 정리)', '실행 노드를 환경설정 탭으로 옮김']],
    ['v0.7.0', '2026-11-24', ['코어 모듈을 실행 노드별로 실행 · 노드 등록부와 토큰', '보조지표 20여 종과 시그널 규칙 · 학습 결과 화면 · 보고서 템플릿']],
    ['v0.6.1', '2026-10-29', ['EMA · 볼린저 · RSI · MACD와 매수 · 매도 시그널', '학습 모듈 템플릿 내려받기 · 종목별 보관 일수']],
    ['v0.6.0', '2026-10-26', ['종목 카탈로그 · 나라 › 시장 › 종목 트리', '과거 채우기 자동 스캐너와 장부']],
    ['v0.5.0', '2026-10-23', ['백엔드 패키지와 프론트 features 구조로 재편', '화면별 늦은 로드 · 경로 별칭과 lint 규칙']],
  ];

  function heroArt(cv) {
    const dpr = window.devicePixelRatio || 1;
    const w = cv.clientWidth, h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const d = Lab.bars(Lab.SYMBOLS[0], Lab.INTERVALS[3]).slice(-70);
    const lo = Math.min(...d.map((b) => b.low)), hi = Math.max(...d.map((b) => b.high));
    const y = (v) => 10 + (1 - (v - lo) / (hi - lo)) * (h - 20);
    const bw = w / d.length;
    g.strokeStyle = css('--chart-grid'); g.lineWidth = 1;
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, (h / 4) * i); g.lineTo(w, (h / 4) * i); g.stroke(); }
    const split = Math.floor(d.length * 0.72);
    g.fillStyle = css('--brand-weak'); g.fillRect(split * bw, 0, w - split * bw, h);
    d.forEach((b, i) => {
      const up = b.close >= b.open; g.strokeStyle = g.fillStyle = css(up ? '--kr-up' : '--kr-down');
      const x = i * bw + bw / 2;
      g.beginPath(); g.moveTo(x, y(b.high)); g.lineTo(x, y(b.low)); g.stroke();
      const top = y(Math.max(b.open, b.close)); g.fillRect(x - bw * 0.32, top, bw * 0.64, Math.max(1, y(Math.min(b.open, b.close)) - top));
    });
    const r = Lab.rng(7);
    g.strokeStyle = css('--pred'); g.lineWidth = 2; g.setLineDash([]); g.beginPath();
    for (let i = split; i < d.length; i++) { const v = d[i].close * (1 + Lab.gauss(r) * 0.006); const x = i * bw + bw / 2; i === split ? g.moveTo(x, y(v)) : g.lineTo(x, y(v)); }
    g.stroke();
  }

  function render(el) {
    const T = Lab.ICONS;
    el.innerHTML = `<div class="intro">
      <section class="hero">
        <div>
          <div class="eyebrow">BXAI Lab · 금융 시계열 연구 플랫폼</div>
          <h1>시세를 모으고, 모델을 돌리고, 결과를 차트 위에서 본다</h1>
          <p>연구실이 쓰는 금융 시계열 연구 대시보드. 시장 데이터 수집 관제, 계정별 학습 모듈 배포와 실행, 보조지표 차트를 한 웹 앱에 묶었다. 체험판은 실제 프론트엔드를 그대로 빌드하고 서버 응답만 브라우저 안의 가상 API로 바꾼 것이다</p>
          <div class="ctas"><a class="btn pri" href="app/#/chart">체험판 열기</a><a class="btn" href="app/#/research">연구 대시보드</a><a class="btn" href="#intro-arch">구조 보기</a></div>
        </div>
        <div class="heroart"><div class="cap"><span>한빛전자 · 1일봉 (가상)</span><span style="color:var(--pred)">— 모델 예측 (테스트 구간)</span></div><canvas id="hero-cv" aria-hidden="true"></canvas></div>
      </section>

      <div class="stats">
        <div><div class="v">7주</div><div class="k">2026.10.10 ~ 11.30</div></div>
        <div><div class="v">338</div><div class="k">커밋</div></div>
        <div><div class="v">v0.8.0</div><div class="k">릴리스 태그 4개</div></div>
        <div><div class="v">3.2만</div><div class="k">줄 (Kotlin 1.5만 · TS 1.6만)</div></div>
        <div><div class="v">40</div><div class="k">테스트 파일 (API 통합 · 지표 계산)</div></div>
      </div>

      <section class="sec">
        <h2>직접 눌러 보기</h2>
        <p class="lead">실제 서비스와 같은 화면이다. 데이터는 가상이고, 값을 바꾸고 학습을 돌리고 패키지를 올려 봐도 된다 (새로고침하면 처음으로)</p>
        <div class="tour">
          <a href="app/#/chart"><span class="h">${T.chart}마켓 차트</span><span class="d">봉 9종 전환, 보기 범위, 보조지표 27종 추가와 설정, 매수 · 매도 시그널, 관심 종목. 짧은 봉은 마지막 봉이 실시간으로 움직인다</span><span class="try">열기 →</span></a>
          <a href="app/#/research"><span class="h">${T.flask}연구 대시보드</span><span class="d">진행 중 학습, 최근 성적, 데이터 최신성, 수집 기록을 한 화면에서 본다</span><span class="try">열기 →</span></a>
          <a href="app/#/research/data"><span class="h">${T.db}데이터 · 데이터 모듈</span><span class="d">기간 수집 집계, 나라 › 시장 › 종목 수집 대상, 과거 채우기 장부, 수집 실행기 버전 · 일정 · 로그</span><span class="try">열기 →</span></a>
          <a href="app/#/research/modules"><span class="h">${T.box}학습 모듈</span><span class="d">패키지 업로드, 노드별 설치 · 전환 · 삭제, 실행 설정값 폼으로 시작, 실행 로그와 오류 코드</span><span class="try">열기 →</span></a>
          <a href="app/#/research/results?run=19"><span class="h">${T.chart}학습 결과 · 보고서</span><span class="d">지표 · 손실 곡선 · 표 · 메모를 보고, 템플릿으로 짠 보고서를 읽는다</span><span class="try">열기 →</span></a>
          <a href="app/#/admin/runtime"><span class="h">${T.node}관리</span><span class="d">계정 · 종목 · 버전 현황 · 보고서 템플릿 · 환경설정(실행 노드 등록과 토큰 발급)</span><span class="try">열기 →</span></a>
        </div>
      </section>

      <section class="sec" id="intro-arch">
        <h2>구조</h2>
        <p class="lead">웹은 명령을 내리고 상태를 보여 주기만 한다. 수집과 학습은 연구실 서버의 실행 노드가 하고, 둘 사이는 Redis가 잇는다</p>
        <div class="arch">${ARCH}</div>
      </section>

      <section class="sec">
        <h2>기술</h2>
        <div class="stack">
          <div class="card"><h3>백엔드</h3><div class="tags">${['Kotlin', 'Spring Boot 3.5', 'jOOQ', 'Spring Session', 'Redis Streams · Pub/Sub', 'STOMP', 'Flyway', 'JUnit · MockMvc'].map((t) => `<span class="chip">${t}</span>`).join('')}</div></div>
          <div class="card"><h3>프론트</h3><div class="tags">${['React 18', 'TypeScript', 'Vite', 'TanStack Query', 'Zustand', 'React Router', 'lightweight-charts', 'Vitest'].map((t) => `<span class="chip">${t}</span>`).join('')}</div></div>
          <div class="card"><h3>데이터 · 배포</h3><div class="tags">${['PostgreSQL', 'TimescaleDB', 'Docker Compose', 'Jenkins', 'GHCR', '유의적 버전 · CHANGELOG'].map((t) => `<span class="chip">${t}</span>`).join('')}</div></div>
        </div>
      </section>

      <section class="sec">
        <h2>설계에서 고민한 것</h2>
        <p class="lead">기능보다 오래 남는 결정들. 오른쪽 아래 작은 글씨는 코드에서 해당하는 자리다</p>
        <div class="dec">${DECISIONS.map(([h, p, w]) => `<div class="card"><h3>${h}</h3><p>${p}</p><span class="where">${w}</span></div>`).join('')}</div>
      </section>

      <section class="sec">
        <h2>맡은 일</h2>
        <ul class="bul" style="color:var(--ink2)">
          <li>웹 플랫폼 전체를 설계하고 만들었다 (백엔드 API · 프론트 화면 · 배포 파이프라인)</li>
          <li>파이썬 수집 · 학습 모듈 담당과 실행기 명령 형식, 상태 보고, 결과 봉투 규약을 함께 정했다</li>
          <li>연구실 개발 서버 Jenkins에서 이미지를 빌드해 GHCR로 올리고 운영 서버에 배포하는 흐름을 만들었다</li>
        </ul>
      </section>

      <section class="sec">
        <h2>릴리스</h2>
        <div class="tl">${RELEASES.map(([v, d, items]) => `<div class="it"><span class="v">${v}</span><span class="dt">${d}</span><ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul></div>`).join('')}</div>
      </section>

      <div class="foot">체험판의 종목 · 시세 · 기록은 모두 가상이며 실제 서비스와 연결되어 있지 않다. 차트는 TradingView Lightweight Charts (Apache 2.0), 글꼴은 Wanted Sans · D2Coding (SIL OFL)</div>
    </div>`;
    const cv = $('#hero-cv', el);
    requestAnimationFrame(() => heroArt(cv));
    $('a[href="#intro-arch"]', el).onclick = (e) => { e.preventDefault(); $('#intro-arch', el).scrollIntoView({ behavior: 'smooth' }); };
  }

  Lab.pages = Lab.pages || {};
  Lab.pages.intro = { render };
})(window.Lab);
