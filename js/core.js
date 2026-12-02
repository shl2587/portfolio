/* 공용 도구 · 가상 데이터 · 보조지표 계산. 서버 없이 브라우저에서만 돈다 */
(function (W) {
  'use strict';

  // ---------- 작은 도구 ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const pad = (n) => String(n).padStart(2, '0');
  const fmtTime = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  const fmtDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fmtDT = (d) => `${fmtDate(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const nf = (v, digits = 0) => Number(v).toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const gauss = (r) => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  let toastTimer;
  function toast(msg) {
    let el = $('#toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  function modal({ title, body, foot, wide, onMount }) {
    const scrim = document.createElement('div');
    scrim.className = 'scrim';
    scrim.innerHTML = `<div class="modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="hd"><h3>${esc(title)}</h3><button class="x" aria-label="닫기">×</button></div>
      <div class="bd">${body}</div>${foot ? `<div class="ft">${foot}</div>` : ''}</div>`;
    const close = () => { scrim.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    scrim.addEventListener('mousedown', (e) => { if (e.target === scrim) close(); });
    $('.x', scrim).onclick = close;
    document.addEventListener('keydown', onKey);
    document.body.appendChild(scrim);
    onMount && onMount(scrim, close);
    const first = $('input,select,button.pri', scrim); first && first.focus();
    return close;
  }

  // ---------- 가상 종목 · 시세 ----------
  const SYMBOLS = [
    { code: 'HBE', name: '한빛전자', country: 'KR', market: 'KOSPI', base: 71200, vol: 0.016, tick: 100, digits: 0 },
    { code: 'GHC', name: '가온화학', country: 'KR', market: 'KOSPI', base: 142000, vol: 0.019, tick: 500, digits: 0 },
    { code: 'NRB', name: '누리바이오', country: 'KR', market: 'KOSDAQ', base: 18450, vol: 0.028, tick: 10, digits: 0 },
    { code: 'DLS', name: '단솔소프트', country: 'KR', market: 'KOSDAQ', base: 9620, vol: 0.024, tick: 10, digits: 0 },
    { code: 'NOVA', name: 'Nova Systems', country: 'US', market: 'NASDAQ', base: 182.4, vol: 0.018, tick: 0.01, digits: 2 },
    { code: 'ORBT', name: 'Orbit Motors', country: 'US', market: 'NYSE', base: 64.1, vol: 0.022, tick: 0.01, digits: 2 },
    { code: 'DMX-KRW', name: '데모 코인', country: 'CRYPTO', market: '가상자산', base: 4321000, vol: 0.03, tick: 1000, digits: 0 },
  ];
  const INTERVALS = [
    { id: '1m', label: '1분', sec: 60 }, { id: '15m', label: '15분', sec: 900 }, { id: '1h', label: '1시간', sec: 3600 },
    { id: '1d', label: '1일', sec: 86400 }, { id: '1w', label: '1주', sec: 604800 },
  ];
  const KST = 9 * 3600; // 차트 라이브러리는 UTC로 그리므로 한국 시각으로 밀어 둔다

  const barCache = new Map();
  function bars(sym, iv, n = 520) {
    const key = sym.code + iv.id;
    if (barCache.has(key)) return barCache.get(key);
    const r = rng(hash(key));
    const now = Math.floor(Date.now() / 1000) + KST;
    const end = now - (now % iv.sec);
    const scale = Math.sqrt(iv.sec / 86400);
    let p = sym.base * (0.82 + r() * 0.2);
    let drift = 0;
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      if (i % 60 === 0) drift = (r() - 0.48) * sym.vol * scale * 0.5;
      const o = p;
      const c = Math.max(sym.tick, o * (1 + drift + gauss(r) * sym.vol * scale));
      const hi = Math.max(o, c) * (1 + Math.abs(gauss(r)) * sym.vol * scale * 0.4);
      const lo = Math.min(o, c) * (1 - Math.abs(gauss(r)) * sym.vol * scale * 0.4);
      const v = Math.round((0.6 + r() * 0.9) * 1e5 * (1 + Math.abs(c - o) / o * 40) * (iv.sec / 3600 + 0.3));
      out.push({ time: end - i * iv.sec, open: rd(sym, o), high: rd(sym, hi), low: rd(sym, lo), close: rd(sym, c), volume: v });
      p = c;
    }
    barCache.set(key, out);
    return out;
  }
  const rd = (sym, v) => (sym.digits ? Math.round(v * 100) / 100 : Math.round(v / sym.tick) * sym.tick);
  function quote(sym) {
    const d = bars(sym, INTERVALS[3]);
    const last = d[d.length - 1], prev = d[d.length - 2];
    return { price: last.close, chg: last.close - prev.close, pct: (last.close / prev.close - 1) * 100 };
  }
  const fmtPx = (sym, v) => nf(v, sym.digits);

  // ---------- 보조지표 ----------
  const TA = {
    sma(src, n) { const o = []; let s = 0; for (let i = 0; i < src.length; i++) { s += src[i]; if (i >= n) s -= src[i - n]; o.push(i >= n - 1 ? s / n : null); } return o; },
    ema(src, n) { const o = []; const k = 2 / (n + 1); let e = null, cnt = 0, s = 0; for (let i = 0; i < src.length; i++) { const v = src[i]; if (v == null) { o.push(null); continue; } if (e == null) { s += v; cnt++; if (cnt === n) e = s / n; o.push(e); } else { e = v * k + e * (1 - k); o.push(e); } } return o; },
    wma(src, n) { const o = []; const den = (n * (n + 1)) / 2; for (let i = 0; i < src.length; i++) { if (i < n - 1) { o.push(null); continue; } let s = 0; for (let j = 0; j < n; j++) s += src[i - j] * (n - j); o.push(s / den); } return o; },
    boll(src, n, k) { const m = TA.sma(src, n); const up = [], lo = []; for (let i = 0; i < src.length; i++) { if (m[i] == null) { up.push(null); lo.push(null); continue; } let s = 0; for (let j = i - n + 1; j <= i; j++) s += (src[j] - m[i]) ** 2; const sd = Math.sqrt(s / n); up.push(m[i] + k * sd); lo.push(m[i] - k * sd); } return { mid: m, up, lo }; },
    rsi(src, n) { const o = [null]; let g = 0, l = 0; for (let i = 1; i < src.length; i++) { const d = src[i] - src[i - 1]; const up = Math.max(d, 0), dn = Math.max(-d, 0); if (i <= n) { g += up; l += dn; if (i === n) { g /= n; l /= n; o.push(l === 0 ? 100 : 100 - 100 / (1 + g / l)); } else o.push(null); } else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; o.push(l === 0 ? 100 : 100 - 100 / (1 + g / l)); } } return o; },
    macd(src, f, s, sig) { const a = TA.ema(src, f), b = TA.ema(src, s); const m = a.map((v, i) => (v == null || b[i] == null ? null : v - b[i])); const sg = TA.ema(m, sig); return { macd: m, signal: sg, hist: m.map((v, i) => (v == null || sg[i] == null ? null : v - sg[i])) }; },
    stoch(d, n, sm) { const k = d.map((_, i) => { if (i < n - 1) return null; let hi = -Infinity, lo = Infinity; for (let j = i - n + 1; j <= i; j++) { hi = Math.max(hi, d[j].high); lo = Math.min(lo, d[j].low); } return hi === lo ? 50 : ((d[i].close - lo) / (hi - lo)) * 100; }); return { k, d: TA.sma(k.map((v) => v ?? 0), sm).map((v, i) => (k[i] == null || i < n + sm - 2 ? null : v)) }; },
    atr(d, n) { const tr = d.map((b, i) => (i === 0 ? b.high - b.low : Math.max(b.high - b.low, Math.abs(b.high - d[i - 1].close), Math.abs(b.low - d[i - 1].close)))); return TA.ema(tr, n); },
    cci(d, n) { const tp = d.map((b) => (b.high + b.low + b.close) / 3); const m = TA.sma(tp, n); return tp.map((v, i) => { if (m[i] == null) return null; let md = 0; for (let j = i - n + 1; j <= i; j++) md += Math.abs(tp[j] - m[i]); md /= n; return md === 0 ? 0 : (v - m[i]) / (0.015 * md); }); },
    willr(d, n) { return d.map((_, i) => { if (i < n - 1) return null; let hi = -Infinity, lo = Infinity; for (let j = i - n + 1; j <= i; j++) { hi = Math.max(hi, d[j].high); lo = Math.min(lo, d[j].low); } return hi === lo ? -50 : ((hi - d[i].close) / (hi - lo)) * -100; }); },
    obv(d) { let o = 0; return d.map((b, i) => { if (i > 0) o += b.close > d[i - 1].close ? b.volume : b.close < d[i - 1].close ? -b.volume : 0; return o; }); },
    donchian(d, n) { const up = [], lo = []; d.forEach((_, i) => { if (i < n - 1) { up.push(null); lo.push(null); return; } let hi = -Infinity, l = Infinity; for (let j = i - n + 1; j <= i; j++) { hi = Math.max(hi, d[j].high); l = Math.min(l, d[j].low); } up.push(hi); lo.push(l); }); return { up, lo }; },
  };

  // 보조지표 카탈로그 — 실제 서비스는 서버(GET /api/indicators)가 내주는 목록이다
  const CATALOG = [
    { cat: '이동평균', items: [
      { id: 'sma', name: '단순 이동평균', short: 'SMA', pane: 'main', params: [{ k: 'n', label: '기간', v: 20 }], color: '--ma1' },
      { id: 'ema', name: '지수 이동평균', short: 'EMA', pane: 'main', params: [{ k: 'n', label: '기간', v: 60 }], color: '--ema2' },
      { id: 'wma', name: '가중 이동평균', short: 'WMA', pane: 'main', params: [{ k: 'n', label: '기간', v: 10 }], color: '--ma2' },
    ] },
    { cat: '밴드 · 채널', items: [
      { id: 'boll', name: '볼린저 밴드', short: 'BB', pane: 'main', params: [{ k: 'n', label: '기간', v: 20 }, { k: 'k', label: '배수', v: 2 }], color: '--boll', signal: '밴드 돌파' },
      { id: 'donchian', name: '가격 채널', short: 'PC', pane: 'main', params: [{ k: 'n', label: '기간', v: 20 }], color: '--ema1' },
    ] },
    { cat: '모멘텀', items: [
      { id: 'rsi', name: 'RSI', short: 'RSI', pane: 'sub', params: [{ k: 'n', label: '기간', v: 14 }], color: '--rsi', signal: '30 · 70 통과' },
      { id: 'stoch', name: '스토캐스틱', short: 'Stoch', pane: 'sub', params: [{ k: 'n', label: '기간', v: 14 }, { k: 's', label: '평활', v: 3 }], color: '--ema1', signal: '20 · 80 통과' },
      { id: 'willr', name: 'Williams %R', short: '%R', pane: 'sub', params: [{ k: 'n', label: '기간', v: 14 }], color: '--ma2' },
      { id: 'cci', name: 'CCI', short: 'CCI', pane: 'sub', params: [{ k: 'n', label: '기간', v: 20 }], color: '--ma1', signal: '0선 통과' },
    ] },
    { cat: '추세 · 거래량 · 변동성', items: [
      { id: 'macd', name: 'MACD', short: 'MACD', pane: 'sub', params: [{ k: 'f', label: '단기', v: 12 }, { k: 's', label: '장기', v: 26 }, { k: 'g', label: '시그널', v: 9 }], color: '--macd', signal: '시그널선 교차' },
      { id: 'obv', name: 'OBV', short: 'OBV', pane: 'sub', params: [], color: '--ema2' },
      { id: 'atr', name: 'ATR', short: 'ATR', pane: 'sub', params: [{ k: 'n', label: '기간', v: 14 }], color: '--boll' },
    ] },
  ];
  const CAT_BY_ID = Object.fromEntries(CATALOG.flatMap((c) => c.items).map((i) => [i.id, i]));

  W.Lab = { $, $$, esc, css, pad, fmtTime, fmtDate, fmtDT, nf, rng, hash, gauss, toast, modal, SYMBOLS, INTERVALS, KST, bars, quote, fmtPx, TA, CATALOG, CAT_BY_ID };
})(window);
