/* 마켓 차트 — 캔들 · 거래량 · 보조지표 · 매수/매도 시그널 */
(function (Lab) {
  'use strict';
  const { $, $$, esc, css, nf, fmtPx, SYMBOLS, INTERVALS, CATALOG, CAT_BY_ID, TA } = Lab;
  const LW = () => window.LightweightCharts;

  const S = {
    sym: SYMBOLS[0], iv: INTERVALS[3], scheme: 'auto', signals: true,
    inds: [
      { uid: 1, id: 'sma', p: { n: 20 } },
      { uid: 2, id: 'boll', p: { n: 20, k: 2 } },
      { uid: 3, id: 'rsi', p: { n: 14 } },
      { uid: 4, id: 'macd', p: { f: 12, s: 26, g: 9 } },
    ],
    nextUid: 5,
  };
  let charts = [], liveTimer = null, root = null, mainSeries = null, volSeries = null, data = [];

  const upDown = () => {
    const kr = S.scheme === 'kr' || (S.scheme === 'auto' && S.sym.country !== 'US');
    return kr ? { up: css('--kr-up'), down: css('--kr-down') } : { up: css('--gl-up'), down: css('--gl-down') };
  };
  const ivSecOk = () => S.iv.sec <= 900; // 짧은 봉만 실시간으로 흔든다

  function chartOpts(showTime) {
    return {
      autoSize: true,
      layout: { background: { type: 'solid', color: css('--surface') }, textColor: css('--muted'), fontFamily: css('--sans'), fontSize: 11 },
      grid: { vertLines: { color: css('--chart-grid') }, horzLines: { color: css('--chart-grid') } },
      rightPriceScale: { borderColor: css('--line'), minimumWidth: 78 },
      timeScale: { borderColor: css('--line'), timeVisible: S.iv.sec < 86400, secondsVisible: false, visible: showTime, rightOffset: 4 },
      crosshair: { mode: 0, vertLine: { color: css('--cross'), labelBackgroundColor: css('--surface3') }, horzLine: { color: css('--cross'), labelBackgroundColor: css('--surface3') } },
      localization: { locale: 'ko-KR', priceFormatter: (v) => (Math.abs(v) >= 1000 ? nf(v, 0) : nf(v, 2)) },
    };
  }
  const line = (vals, src) => vals.map((v, i) => (v == null ? { time: src[i].time } : { time: src[i].time, value: v }));

  function computeSignals(d) {
    const close = d.map((b) => b.close);
    const marks = [];
    const add = (i, buy, text) => marks.push({ i, buy, text });
    for (const ind of S.inds) {
      const meta = CAT_BY_ID[ind.id];
      if (!meta.signal) continue;
      if (ind.id === 'rsi') { const r = TA.rsi(close, ind.p.n); for (let i = 1; i < d.length; i++) { if (r[i - 1] == null) continue; if (r[i - 1] < 30 && r[i] >= 30) add(i, true, 'RSI'); if (r[i - 1] > 70 && r[i] <= 70) add(i, false, 'RSI'); } }
      if (ind.id === 'macd') { const m = TA.macd(close, ind.p.f, ind.p.s, ind.p.g); for (let i = 1; i < d.length; i++) { const a = m.hist[i - 1], b = m.hist[i]; if (a == null || b == null) continue; if (a < 0 && b >= 0) add(i, true, 'MACD'); if (a > 0 && b <= 0) add(i, false, 'MACD'); } }
      if (ind.id === 'stoch') { const s = TA.stoch(d, ind.p.n, ind.p.s).k; for (let i = 1; i < d.length; i++) { if (s[i - 1] == null) continue; if (s[i - 1] < 20 && s[i] >= 20) add(i, true, 'Stoch'); if (s[i - 1] > 80 && s[i] <= 80) add(i, false, 'Stoch'); } }
      if (ind.id === 'boll') { const b = TA.boll(close, ind.p.n, ind.p.k); for (let i = 1; i < d.length; i++) { if (b.lo[i] == null) continue; if (close[i - 1] >= b.lo[i - 1] && close[i] < b.lo[i]) add(i, true, 'BB'); if (close[i - 1] <= b.up[i - 1] && close[i] > b.up[i]) add(i, false, 'BB'); } }
      if (ind.id === 'cci') { const c = TA.cci(d, ind.p.n); for (let i = 1; i < d.length; i++) { if (c[i - 1] == null) continue; if (c[i - 1] < 0 && c[i] >= 0) add(i, true, 'CCI'); if (c[i - 1] > 0 && c[i] <= 0) add(i, false, 'CCI'); } }
    }
    // 같은 봉에 같은 방향이 여럿이면 글자를 합친다 (겹쳐 그리지 않게)
    const by = new Map();
    for (const m of marks) { const k = m.i + (m.buy ? 'b' : 's'); if (by.has(k)) by.get(k).text += '·' + m.text; else by.set(k, { ...m }); }
    return [...by.values()].sort((a, b) => a.i - b.i);
  }

  function drawMainOverlays(chart, d) {
    const close = d.map((b) => b.close);
    const legend = [];
    for (const ind of S.inds) {
      const meta = CAT_BY_ID[ind.id];
      if (meta.pane !== 'main') continue;
      const color = css(meta.color);
      const opt = { color, lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false };
      if (ind.id === 'sma' || ind.id === 'ema' || ind.id === 'wma') {
        chart.addLineSeries(opt).setData(line(TA[ind.id](close, ind.p.n), d));
        legend.push([`${meta.short} ${ind.p.n}`, color]);
      } else if (ind.id === 'boll') {
        const b = TA.boll(close, ind.p.n, ind.p.k);
        chart.addLineSeries({ ...opt, lineWidth: 1 }).setData(line(b.up, d));
        chart.addLineSeries({ ...opt, lineWidth: 1, lineStyle: 2 }).setData(line(b.mid, d));
        chart.addLineSeries({ ...opt, lineWidth: 1 }).setData(line(b.lo, d));
        legend.push([`BB ${ind.p.n}, ${ind.p.k}`, color]);
      } else if (ind.id === 'donchian') {
        const c = TA.donchian(d, ind.p.n);
        chart.addLineSeries({ ...opt, lineWidth: 1 }).setData(line(c.up, d));
        chart.addLineSeries({ ...opt, lineWidth: 1 }).setData(line(c.lo, d));
        legend.push([`가격 채널 ${ind.p.n}`, color]);
      }
    }
    return legend;
  }

  function drawSub(el, ind, d) {
    const meta = CAT_BY_ID[ind.id];
    const o = chartOpts(false); o.layout.attributionLogo = false;
    const chart = LW().createChart(el, { ...o, handleScale: { axisPressedMouseMove: { price: false } } });
    const close = d.map((b) => b.close);
    const color = css(meta.color);
    const base = { lineWidth: 1.5, priceLineVisible: false, lastValueVisible: true };
    const guides = (s, vals) => vals.forEach((v) => s.createPriceLine({ price: v, color: css('--faint'), lineWidth: 1, lineStyle: 2, axisLabelVisible: false }));
    let label = meta.short;
    if (ind.id === 'rsi') { const s = chart.addLineSeries({ ...base, color }); s.setData(line(TA.rsi(close, ind.p.n), d)); guides(s, [30, 70]); label = `RSI ${ind.p.n}`; }
    else if (ind.id === 'stoch') { const st = TA.stoch(d, ind.p.n, ind.p.s); const s = chart.addLineSeries({ ...base, color }); s.setData(line(st.k, d)); chart.addLineSeries({ ...base, color: css('--sig'), lastValueVisible: false }).setData(line(st.d, d)); guides(s, [20, 80]); label = `Stoch ${ind.p.n}, ${ind.p.s}`; }
    else if (ind.id === 'willr') { const s = chart.addLineSeries({ ...base, color }); s.setData(line(TA.willr(d, ind.p.n), d)); guides(s, [-20, -80]); label = `%R ${ind.p.n}`; }
    else if (ind.id === 'cci') { const s = chart.addLineSeries({ ...base, color }); s.setData(line(TA.cci(d, ind.p.n), d)); guides(s, [0, 100, -100]); label = `CCI ${ind.p.n}`; }
    else if (ind.id === 'macd') {
      const m = TA.macd(close, ind.p.f, ind.p.s, ind.p.g);
      const { up, down } = upDown();
      chart.addHistogramSeries({ priceLineVisible: false, lastValueVisible: false }).setData(m.hist.map((v, i) => (v == null ? { time: d[i].time } : { time: d[i].time, value: v, color: v >= 0 ? up + '99' : down + '99' })));
      chart.addLineSeries({ ...base, color }).setData(line(m.macd, d));
      chart.addLineSeries({ ...base, color: css('--sig'), lastValueVisible: false }).setData(line(m.signal, d));
      label = `MACD ${ind.p.f}, ${ind.p.s}, ${ind.p.g}`;
    }
    else if (ind.id === 'obv') { chart.addLineSeries({ ...base, color }).setData(line(TA.obv(d), d)); label = 'OBV'; }
    else if (ind.id === 'atr') { chart.addLineSeries({ ...base, color }).setData(line(TA.atr(d, ind.p.n), d)); label = `ATR ${ind.p.n}`; }
    return { chart, label };
  }

  function syncRanges(list) {
    let busy = false;
    list.forEach((c) => c.timeScale().subscribeVisibleLogicalRangeChange((r) => {
      if (busy || !r) return; busy = true;
      list.forEach((o) => { if (o !== c) o.timeScale().setVisibleLogicalRange(r); });
      busy = false;
    }));
  }

  function destroy() {
    clearInterval(liveTimer); liveTimer = null;
    charts.forEach((c) => c.remove()); charts = [];
  }

  function headerHTML() {
    const q = Lab.quote(S.sym);
    const { up, down } = upDown();
    const col = q.chg >= 0 ? up : down;
    const sign = q.chg >= 0 ? '+' : '';
    return `<div class="ident"><div class="t1"><span class="sym">${esc(S.sym.name)}</span><span class="chip">${esc(S.sym.code)}</span><span class="chip">${esc(S.sym.market)}</span></div>
      <div class="muted" style="margin-top:2px">가상 시세 · ${S.iv.label}봉</div></div>
      <div class="quote"><div class="px" id="q-px" style="color:${col}">${fmtPx(S.sym, q.price)}</div>
      <div class="chg" id="q-chg" style="color:${col}">${sign}${fmtPx(S.sym, q.chg)} (${sign}${q.pct.toFixed(2)}%)</div></div>`;
  }

  function render(el) {
    destroy();
    root = el;
    const subs = S.inds.filter((i) => CAT_BY_ID[i.id].pane === 'sub');
    el.innerHTML = `
      <div class="phead" id="phead">${headerHTML()}</div>
      <div class="controls">
        <div class="seg" role="group" aria-label="봉">${INTERVALS.map((iv) => `<button data-iv="${iv.id}" class="${iv.id === S.iv.id ? 'on' : ''}">${iv.label}</button>`).join('')}</div>
        <button class="btn" id="btn-ind">보조지표 <span class="num muted">${S.inds.length}</span></button>
        <label class="sw-toggle"><input type="checkbox" id="sig" ${S.signals ? 'checked' : ''}>매수 · 매도 시그널</label>
        <span class="sp"></span>
        <div class="seg sm" role="group" aria-label="상승 하락 색">${[['auto', '자동'], ['kr', '한국식'], ['gl', '해외식']].map(([k, l]) => `<button data-sc="${k}" class="${S.scheme === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      </div>
      <div class="ccard">
        <div class="chartbox"><div class="chart" id="c-main"></div>
          <div class="dcard" id="dcard"><div class="dt" id="dc-t"></div><div class="g" id="dc-g"></div></div></div>
        ${subs.map((s, i) => `<div class="subpane"><div class="lbl" id="sl-${i}"></div><div class="chart" style="position:absolute;inset:0" id="c-sub-${i}"></div></div>`).join('')}
        <div class="legend" id="legend"></div>
      </div>
      <p class="muted" style="margin:0;font-size:12px">드래그로 이동, 휠로 확대 · 축소. 하위 지표 칸은 세 개까지 둘 수 있고 시간축이 함께 움직인다${ivSecOk() ? ' · 짧은 봉은 마지막 봉이 실시간으로 바뀐다' : ''}</p>`;

    $$('[data-iv]', el).forEach((b) => (b.onclick = () => { S.iv = INTERVALS.find((i) => i.id === b.dataset.iv); render(el); }));
    $$('[data-sc]', el).forEach((b) => (b.onclick = () => { S.scheme = b.dataset.sc; render(el); }));
    $('#sig', el).onchange = (e) => { S.signals = e.target.checked; render(el); };
    $('#btn-ind', el).onclick = openDrawer;

    if (!LW()) { $('#c-main', el).innerHTML = '<div class="dnote err" style="margin:16px">차트 라이브러리를 불러오지 못했다 (네트워크를 확인한 뒤 새로고침)</div>'; return; }

    data = Lab.bars(S.sym, S.iv).map((b) => ({ ...b }));
    const { up, down } = upDown();
    const main = LW().createChart($('#c-main', el), chartOpts(subs.length === 0));
    charts.push(main);
    mainSeries = main.addCandlestickSeries({ upColor: up, downColor: down, borderUpColor: up, borderDownColor: down, wickUpColor: up, wickDownColor: down, priceLineVisible: true });
    mainSeries.setData(data);
    volSeries = main.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false });
    main.priceScale('vol').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    volSeries.setData(data.map((b) => ({ time: b.time, value: b.volume, color: (b.close >= b.open ? up : down) + '55' })));
    const legend = drawMainOverlays(main, data);

    if (S.signals) {
      const sig = computeSignals(data);
      mainSeries.setMarkers(sig.map((m) => ({ time: data[m.i].time, position: m.buy ? 'belowBar' : 'aboveBar', color: m.buy ? up : down, shape: m.buy ? 'arrowUp' : 'arrowDown', text: m.text })));
    }

    subs.forEach((ind, i) => {
      const { chart, label } = drawSub($('#c-sub-' + i, el), ind, data);
      if (i === subs.length - 1) chart.applyOptions({ timeScale: { visible: true } });
      $('#sl-' + i, el).textContent = label;
      charts.push(chart);
    });
    syncRanges(charts);
    main.timeScale().setVisibleLogicalRange({ from: data.length - 150, to: data.length + 3 });

    // 십자선 정보 카드
    const dcT = $('#dc-t', el), dcG = $('#dc-g', el);
    const showBar = (b) => {
      const dt = new Date((b.time - Lab.KST) * 1000);
      dcT.textContent = S.iv.sec >= 86400 ? Lab.fmtDate(dt) : Lab.fmtDT(dt);
      const c = b.close >= b.open ? up : down;
      dcG.innerHTML = `<span>시가</span><span>${fmtPx(S.sym, b.open)}</span><span>고가</span><span>${fmtPx(S.sym, b.high)}</span><span>저가</span><span>${fmtPx(S.sym, b.low)}</span><span>종가</span><span style="color:${c}">${fmtPx(S.sym, b.close)}</span><span>거래량</span><span>${nf(b.volume)}</span>`;
    };
    showBar(data[data.length - 1]);
    main.subscribeCrosshairMove((p) => {
      const b = p && p.time != null && p.seriesData.get(mainSeries);
      showBar(b ? { ...b, volume: (p.seriesData.get(volSeries) || {}).value || 0 } : data[data.length - 1]);
    });

    $('#legend', el).innerHTML = legend.map(([t, c]) => `<span class="it"><i class="sw" style="background:${c}"></i>${esc(t)}</span>`).join('')
      + `<span class="it"><i class="sw" style="background:${up}"></i>상승</span><span class="it"><i class="sw" style="background:${down}"></i>하락</span>`
      + `<span class="sp"></span><span>차트: <a href="https://www.tradingview.com/" target="_blank" rel="noopener">TradingView</a> Lightweight Charts</span>`;

    if (ivSecOk()) liveTimer = setInterval(() => tick(up, down), 1200);
  }

  function tick(up, down) {
    if (!mainSeries || !document.body.contains(root)) return destroy();
    const r = Math.random;
    const last = data[data.length - 1];
    const step = last.close * S.sym.vol * 0.06 * (r() - 0.5);
    const c = Math.max(S.sym.tick, S.sym.digits ? Math.round((last.close + step) * 100) / 100 : Math.round((last.close + step) / S.sym.tick) * S.sym.tick);
    last.close = c; last.high = Math.max(last.high, c); last.low = Math.min(last.low, c); last.volume += Math.round(r() * 800);
    mainSeries.update(last);
    volSeries.update({ time: last.time, value: last.volume, color: (last.close >= last.open ? up : down) + '55' });
    const px = $('#q-px'); if (px) { px.textContent = fmtPx(S.sym, c); }
  }

  // ---------- 보조지표 구성 서랍 ----------
  function openDrawer() {
    const old = $('#ind-drawer'); if (old) old.remove();
    const dr = document.createElement('aside');
    dr.className = 'drawer'; dr.id = 'ind-drawer';
    const on = (id) => S.inds.find((i) => i.id === id);
    dr.innerHTML = `<div class="hd"><h3>보조지표</h3><span class="muted num" style="font-size:11.5px">하위 칸 ${S.inds.filter((i) => CAT_BY_ID[i.id].pane === 'sub').length}/3</span><button class="x" aria-label="닫기">×</button></div>
      <div class="bd">
        ${CATALOG.map((c, ci) => `<div class="acc open"><button data-acc="${ci}"><span class="car">›</span>${esc(c.cat)}<span class="cnt">${c.items.filter((i) => on(i.id)).length}/${c.items.length}</span></button>
          <div class="items">${c.items.map((it) => { const cur = on(it.id); const p = cur ? cur.p : Object.fromEntries(it.params.map((x) => [x.k, x.v])); return `
            <div class="ind"><input type="checkbox" data-ind="${it.id}" ${cur ? 'checked' : ''} aria-label="${esc(it.name)}">
              <div><div class="nm">${esc(it.name)} <span class="faint">${it.pane === 'main' ? '캔들 위' : '하위 칸'}</span></div>${it.signal ? `<div class="ds">시그널: ${esc(it.signal)}</div>` : ''}</div>
              <div class="row" style="gap:4px">${it.params.map((x) => `<input class="p" type="number" min="1" max="200" step="${x.k === 'k' ? '0.5' : '1'}" data-pid="${it.id}" data-pk="${x.k}" value="${p[x.k]}" title="${esc(x.label)}" aria-label="${esc(it.name)} ${esc(x.label)}">`).join('')}</div>
            </div>`; }).join('')}</div></div>`).join('')}
        <div class="dnote">고른 지표는 계정의 화면 설정으로 저장된다 (체험판은 새로고침하면 처음으로 돌아간다)</div>
      </div>`;
    document.body.appendChild(dr);
    $('.x', dr).onclick = () => dr.remove();
    $$('[data-acc]', dr).forEach((b) => (b.onclick = () => { const open = b.parentElement.classList.toggle('open'); b.nextElementSibling.hidden = !open; }));
    $$('[data-ind]', dr).forEach((cb) => (cb.onchange = () => {
      const id = cb.dataset.ind, meta = CAT_BY_ID[id];
      if (cb.checked) {
        if (meta.pane === 'sub' && S.inds.filter((i) => CAT_BY_ID[i.id].pane === 'sub').length >= 3) { cb.checked = false; Lab.toast('하위 지표 칸은 세 개까지'); return; }
        const p = {}; $$(`[data-pid="${id}"]`, dr).forEach((i) => (p[i.dataset.pk] = Number(i.value)));
        S.inds.push({ uid: S.nextUid++, id, p });
      } else S.inds = S.inds.filter((i) => i.id !== id);
      render(root); openDrawer();
    }));
    $$('[data-pid]', dr).forEach((inp) => (inp.onchange = () => {
      const cur = on(inp.dataset.pid); const v = Number(inp.value);
      if (!(v > 0)) { inp.value = cur ? cur.p[inp.dataset.pk] : 1; return; }
      if (cur) { cur.p[inp.dataset.pk] = v; render(root); }
    }));
  }

  function selectSymbol(code) { S.sym = SYMBOLS.find((s) => s.code === code) || S.sym; }

  Lab.pages = Lab.pages || {};
  Lab.pages.chart = { render, destroy, selectSymbol, current: () => S.sym.code, upDown };
})(window.Lab);
