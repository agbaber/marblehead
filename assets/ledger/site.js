/* Adapted with permission from Brendan Quinn's Westford Ledger (github.com/banquin/westford-ledger) for marbleheaddata.org.
   Original header: The Westford Ledger: shared navigation, footer, reveal-on-scroll, tooltips and small SVG charts. */
(() => {
const PAGES = [['/','Home'],['/org-chart','Who runs the town'],['/budget-basics.html','Budget basics'],['/meetings/','Meetings'],['/projects.html','Projects'],['/data/','Data'],['/about.html','About']];
// the bar: the brand (Home), then Government, Budget, Meetings, Projects, Demographics, and the search icon
const ALIAS = {spending: 'budget', taxes: 'budget', trends: 'budget', roi: 'budget', decisions: 'budget'};
const BAR = [['/org-chart','Government','government'],['/budget-basics.html','Budget','budget'],['/meetings/','Meetings','meetings'],['/projects.html','Projects','projects'],['/checkbook/','Checkbook','checkbook'],['/data/','Data','data']];
const MARK = '<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><g fill="currentColor">'+
  [[3,19],[8,19],[13,19],[18,19],[23,19],[8,14],[13,14],[18,14],[23,14],[13,9],[18,9],[23,9],[18,4],[23,4]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="2.1" opacity="${i<5?1:i<9?.75:i<12?.5:.3}"/>`).join('')+'</g></svg>';
const top = document.querySelector('header.top');
if (top) {
  const cur = ALIAS[top.dataset.page] || top.dataset.page;
  const ic = (d, c = '') => `<svg class="icon${c}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
  const chev = '<path d="m9.5 6 6 6-6 6"></path>', here = k => k === cur ? ' aria-current="page"' : '';
  const markSvg = MARK.replace('<svg width="26" height="26"', '<svg class="icon is-solid brand-mark"');
  top.setAttribute('data-site-header', '');
  top.innerHTML = `<a class="skip" href="#main">Skip to content</a>
  <nav class="site-nav" aria-label="Main" data-glass data-glass-id="nav">
    <a class="brand" href="/" aria-label="Marblehead Data, home">${markSvg}<span class="brand-name ink" aria-hidden="true">Marblehead Data</span></a>
    <ul class="nav-links">${BAR.map(b => `<li><a class="nav-link glass-button" href="${b[0]}"${here(b[2])}><span class="ink">${b[1]}</span></a></li>`).join('')}</ul>
    <span class="nav-hover" aria-hidden="true" data-nav-hover></span>
    <div class="nav-actions">
      <form class="nav-search" id="nav-search" role="search" action="/search/" method="get">
        <input class="nav-q" id="nav-q" name="q" type="search" placeholder="Search Marblehead Data" aria-label="Search Marblehead Data" autocomplete="off" tabindex="-1">
        <button class="nav-icon glass-button nav-search-button" id="nav-sb" type="button" aria-label="Search" aria-expanded="false" aria-controls="nav-q"><span class="glyph">${ic('<circle cx="11" cy="11" r="6.5"></circle><path d="m20 20-4.2-4.2"></path>')}</span></button>
      </form>
      <button class="nav-icon glass-button nav-menu-button" type="button" aria-label="Menu" aria-expanded="false" aria-controls="site-menu" data-dropdown-toggle>
        <span class="glyph">${ic('<path d="M4 8.5h16"></path><path d="M4 15.5h16"></path>')}</span>
      </button>
    </div>
  </nav>
  <nav class="card dropdown site-menu" id="site-menu" aria-label="Site" data-dropdown data-glass data-glass-id="site-menu">${[['/','Home','home'], ...BAR]
    .map(r => `<a class="row" href="${r[0]}"${here(r[2])}><span class="row-line"><span class="ink menu-text">${r[1]}</span></span>${ic(chev, ' is-2')}</a>`).join('')}</nav>`;
  if (typeof liquidGlassNavigation === 'function') liquidGlassNavigation(top);
  // search: the button grows into a box over the links; Enter opens the results page, Escape or an empty blur closes it
  const nav = top.querySelector('.site-nav'), sf = top.querySelector('#nav-search'), sq = top.querySelector('#nav-q'), sb = top.querySelector('#nav-sb');
  const openS = () => { nav.classList.add('searching'); sb.setAttribute('aria-expanded', 'true'); sq.tabIndex = 0; setTimeout(() => sq.focus(), 30); };
  const closeS = () => { nav.classList.remove('searching'); sb.setAttribute('aria-expanded', 'false'); sq.tabIndex = -1; };
  sb.addEventListener('click', () => { if (!nav.classList.contains('searching')) return openS(); if (sq.value.trim()) sf.requestSubmit(); else closeS(); });
  sf.addEventListener('submit', e => { if (!sq.value.trim()) { e.preventDefault(); closeS(); } });
  sq.addEventListener('keydown', e => { if (e.key === 'Escape') { sq.value = ''; closeS(); sb.focus(); } });
  sq.addEventListener('blur', () => setTimeout(() => { if (!sq.value.trim() && document.activeElement !== sb) closeS(); }, 120));
  addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); openS(); } });
  const pq = new URLSearchParams(location.search).get('q'); if (pq && /search\.html$/.test(location.pathname)) { sq.value = pq; nav.classList.add('searching'); sb.setAttribute('aria-expanded', 'true'); sq.tabIndex = 0; }
  window.LedgerSearchInput = sq;
  // On a phone, a page with a scrolling story (a sticky diagram over the text) needs the bar's room for reading: the bar slides away
  // when the page is scrolled down and comes back over the page when the direction reverses (Brendan 2026-12-03).
  if (document.querySelector('#bstory .bs-stagewrap')) {
    const phone = matchMedia('(max-width: 899px)'), root = document.documentElement;
    let last = Math.max(0, scrollY), away = false;
    const busy = () => nav.classList.contains('searching') || !!top.querySelector('[aria-expanded="true"]') || top.contains(document.activeElement);
    const put = on => { if (on !== away) { away = on; root.classList.toggle('nav-away', on); } };
    addEventListener('scroll', () => {
      const y = Math.max(0, scrollY), d = y - last;
      if (!phone.matches || y < 24) { put(false); last = y; return; }
      if (d > 4) { if (!busy()) put(true); last = y; } else if (d < -12) { put(false); last = y; }
    }, {passive: true});
    top.addEventListener('focusin', () => put(false));
    phone.addEventListener('change', () => put(false));
  }
}
document.querySelectorAll('[data-foot]').forEach(f => {
  f.innerHTML = `<div class="wrap"><div class="row"><div><b>Marblehead Data</b><p style="margin:6px 0 0;max-width:30rem">Open data on Marblehead's town and school finances. Independent, not affiliated with the Town of Marblehead. Page design adapted, with permission, from Brendan Quinn's <a href="https://github.com/banquin/westford-ledger">Westford Ledger</a>.</p></div>
  <nav aria-label="Footer">${PAGES.map(p=>`<a href="${p[0]}">${p[1]}</a>`).join('')}</nav></div>
  </div>`;
});
// sources: a page's #sources section moves into the footer, collapsed behind "See more" (Brendan 2026-12-03).
// Footnote links (#src-N) and links to #sources open it first, so every number still lands on its source.
(() => {
  const sec = document.getElementById('sources'), foot = document.querySelector('[data-foot] .wrap');
  if (!sec || !foot || sec.closest('[data-foot]')) return;
  const list = sec.querySelector('ol'), notes = sec.querySelector('.src-notes');
  const d = document.createElement('details'); d.className = 'foot-src'; d.id = 'sources';
  d.innerHTML = '<summary><span class="fs-t">Sources<small></small></span><span class="fs-m"><span class="fs-more">See more</span><span class="fs-less">See less</span></span></summary><div class="fs-body"></div>';
  const body = d.querySelector('.fs-body'); if (list) body.appendChild(list); if (notes) body.appendChild(notes);
  sec.remove(); foot.appendChild(d);
  const count = () => { const n = list ? list.children.length : 0; d.querySelector('.fs-t small').textContent = n ? ' · ' + n : ''; };
  count(); if (list) new MutationObserver(count).observe(list, {childList: true});
  const go = h => { if (!h || !(h === '#sources' || /^#src-\d+$/.test(h))) return false; d.open = true; const t = document.querySelector(h); if (t) requestAnimationFrame(() => t.scrollIntoView({block: h === '#sources' ? 'start' : 'center'})); return true; };
  document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a && go(a.getAttribute('href'))) { e.preventDefault(); history.replaceState(null, '', a.getAttribute('href')); } });
  addEventListener('hashchange', () => go(location.hash)); go(location.hash);
})();
// reveal
const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), {rootMargin: '0px 0px -8% 0px'}) : null;
document.querySelectorAll('.reveal').forEach(el => io ? io.observe(el) : el.classList.add('in'));

// tooltip
let tip = document.getElementById('tip');
if (!tip) { tip = document.createElement('div'); tip.id = 'tip'; tip.setAttribute('role', 'status'); document.body.appendChild(tip); }
const T = {
  show(html, x, y) { tip.innerHTML = html; tip.style.opacity = 1; const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.transform = `translate(${Math.min(innerWidth - w - 8, Math.max(8, x + 14))}px,${Math.max(8, y - h - 12)}px)`; },
  hide() { tip.style.opacity = 0; }
};
const fmt = {
  m: v => '$' + (v / 1e6).toFixed(v >= 1e8 ? 1 : 1) + 'M',
  usd: v => '$' + Math.round(v).toLocaleString('en-US'),
  n: v => Math.round(v).toLocaleString('en-US'),
  pct: v => (v * 100).toFixed(1) + '%'
};
const srcLink = (s) => s ? `<a href="${s.u}" target="_blank" rel="noopener">${s.t}</a>` : '';
// an SVG line chart with hover. series: [{name,color,values,dash}], xs: labels. opts: {h, fmt, shadeFrom (index where projection starts), yMin}
function lineChart(el, xs, series, opts = {}) {
  const W = opts.w || 1000, H = opts.h || 380, P = {l: 64, r: opts.r == null ? 120 : opts.r, t: 18, b: 34};
  const all = series.flatMap(s => s.values.filter(v => v != null));
  let lo = opts.yMin != null ? opts.yMin : Math.min(...all), hi = Math.max(...all);
  const pad = (hi - lo) * .06; lo = opts.yMin != null ? lo : lo - pad; hi += pad;
  // round the axis to a nice step so ticks read as round numbers
  const raw = (hi - lo) / 5, mag = Math.pow(10, Math.floor(Math.log10(raw))), nstep = [1, 2, 2.5, 5, 10].map(m => m * mag).find(v => v >= raw);
  lo = Math.floor(lo / nstep) * nstep; hi = Math.ceil(hi / nstep) * nstep; const ticksN = Math.round((hi - lo) / nstep);
  const X = i => P.l + (W - P.l - P.r) * (xs.length < 2 ? 0 : i / (xs.length - 1)), Y = v => P.t + (H - P.t - P.b) * (1 - (v - lo) / (hi - lo));
  const ticks = ticksN, f = opts.fmt || (v => v);
  let g = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${opts.label || 'chart'}"><g class="ax">`;
  for (let i = 0; i <= ticks; i++) { const v = lo + (hi - lo) * i / ticks, y = Y(v); g += `<line x1="${P.l}" x2="${W - P.r}" y1="${y}" y2="${y}"/><text x="${P.l - 10}" y="${y + 4}" text-anchor="end">${f(v)}</text>`; }
  const step = Math.ceil(xs.length / 12);
  xs.forEach((x, i) => { if (i % step === 0 || i === xs.length - 1) g += `<text x="${X(i)}" y="${H - 8}" text-anchor="middle">${x}</text>`; });
  g += '</g>';
  // gaps: [[i0, i1, label]] marks missing years as a hatched band with a label, so a break in the line is explained on the chart
  if (opts.gaps) { g += '<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="rgba(20,22,26,.13)" stroke-width="2"/></pattern></defs>';
    opts.gaps.forEach(([i0, i1, lab]) => { const x0 = X(i0 - .5), x1 = X(i1 + .5); g += `<rect x="${x0}" y="${P.t}" width="${x1 - x0}" height="${H - P.t - P.b}" fill="url(#hatch)"/>` + (lab ? `<text class="lbl dim" x="${(x0 + x1) / 2}" y="${P.t + 16}" text-anchor="middle">${lab}</text>` : ''); }); }
  if (opts.shadeFrom != null) { const x0 = X(opts.shadeFrom - .5); g += `<rect x="${x0}" y="${P.t}" width="${W - P.r - x0}" height="${H - P.t - P.b}" fill="rgba(27,29,33,.045)"/><text class="lbl dim" x="${x0 + 8}" y="${P.t + 16}">${opts.shadeLabel || 'Projected'}</text>`; }
  if (opts.fill) { const [a, b] = opts.fill; const sa = series[a].values, sb = series[b].values; let d = ''; sa.forEach((v, i) => d += (i ? 'L' : 'M') + X(i) + ',' + Y(v)); for (let i = sb.length - 1; i >= 0; i--) d += 'L' + X(i) + ',' + Y(sb[i]); g += `<path d="${d}Z" fill="${opts.fillColor || 'rgba(157,97,83,.16)'}"/>`; }
  series.forEach(s => {
    let d = '', started = false; s.values.forEach((v, i) => { if (v == null) { started = false; return; } d += (started ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(v).toFixed(1); started = true; });
    g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.w || 2.5}" stroke-linejoin="round" stroke-linecap="round"${s.dash ? ` stroke-dasharray="${s.dash}"` : ''}/>`;
    s.values.forEach((v, i) => { if (v != null && (s.dots || i === s.values.length - 1)) g += `<circle cx="${X(i)}" cy="${Y(v)}" r="${s.dots ? 3.4 : 4}" fill="${s.color}"/>`; });
    const li = s.values.length - 1 - [...s.values].reverse().findIndex(v => v != null);
    if (!s.hideLabel) g += `<text class="lbl" x="${X(li) + 10}" y="${Y(s.values[li]) + 4 + (s.dy || 0)}" fill="${s.color}" style="fill:${s.color}">${s.name}</text>`;
  });
  // notes: [{s: series index, i: point index, t: text, dx, dy, a: anchor}] are written on the chart at the points that matter
  (opts.notes || []).forEach(n => { const v = series[n.s || 0].values[n.i]; if (v == null) return; const x = X(n.i), y = Y(v), tx = x + (n.dx || 0), ty = y + (n.dy == null ? -16 : n.dy);
    g += `<circle cx="${x}" cy="${y}" r="4" fill="${series[n.s || 0].color}" stroke="var(--paper)" stroke-width="2"/><line x1="${x}" y1="${y + (ty < y ? -6 : 6)}" x2="${tx}" y2="${ty + (ty < y ? 4 : -12)}" stroke="var(--ink)" stroke-width="1" opacity=".5"/>`;
    String(n.t).split('|').forEach((line, k) => g += `<text class="lbl${k ? ' dim' : ''}" x="${tx}" y="${ty + k * 15 - (ty < y ? (String(n.t).split('|').length - 1) * 15 : 0)}" text-anchor="${n.a || 'middle'}">${line}</text>`); });
  g += `<line class="hl" x1="0" x2="0" y1="${P.t}" y2="${H - P.b}" stroke="var(--ink)" stroke-width="1" opacity="0"/>`;
  g += `<rect class="hit" x="${P.l}" y="${P.t}" width="${W - P.l - P.r}" height="${H - P.t - P.b}" fill="transparent"/></svg>`;
  el.innerHTML = g;
  const svg = el.querySelector('svg'), hl = svg.querySelector('.hl'), hit = svg.querySelector('.hit');
  const move = e => { const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W; const i = Math.max(0, Math.min(xs.length - 1, Math.round((px - P.l) / (W - P.l - P.r) * (xs.length - 1)))); hl.setAttribute('x1', X(i)); hl.setAttribute('x2', X(i)); hl.setAttribute('opacity', .35);
    T.show(`<b>${opts.xName ? opts.xName(xs[i]) : xs[i]}</b>` + series.map(s => s.values[i] == null ? '' : `<span>${s.name}: ${f(s.values[i], true)}</span>`).join('') + (opts.note ? `<span>${opts.note(i)}</span>` : ''), e.clientX, e.clientY); };
  hit.addEventListener('pointermove', move); hit.addEventListener('pointerleave', () => { T.hide(); hl.setAttribute('opacity', 0); });
}
// horizontal bars: rows [{label, value, color, note, me}]
function barList(el, rows, opts = {}) {
  const max = Math.max(...rows.map(r => r.value)), f = opts.fmt || fmt.n;
  el.innerHTML = `<div class="bars">${rows.map(r => `<div class="bar${r.me ? ' me' : ''}" tabindex="0" data-note="${(r.note || '').replace(/"/g, '&quot;')}"><span class="bl">${r.label}</span><span class="bt"><i style="width:${(r.value / max * 100).toFixed(2)}%;background:${r.color || 'var(--tax)'}"></i></span><span class="bv">${f(r.value)}${r.est ? '<sup title="estimate">~</sup>' : ''}</span></div>`).join('')}</div>`;
  el.querySelectorAll('.bar').forEach(b => { b.addEventListener('pointermove', e => { if (b.dataset.note) T.show(b.dataset.note, e.clientX, e.clientY); }); b.addEventListener('pointerleave', T.hide); });
}
window.LedgerUI = {T, fmt, srcLink, lineChart, barList};
})();
