/* The Westford Ledger: numbered footnotes. Each <sup class="fn" data-src="key key"> on the page gets a number per source,
   in the order sources first appear, and the list in #srcList cites each source once. Sources come from LEDGER.S. */
(() => {
const S = (window.LEDGER || {}).S || {}, list = document.getElementById('srcList');
const num = new Map(), esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const fill = sup => {
  if (sup.dataset.done) return; sup.dataset.done = 1;
  const keys = (sup.dataset.src || '').split(/\s+/).filter(k => S[k]);
  keys.forEach(k => { if (!num.has(k)) num.set(k, num.size + 1); });
  sup.innerHTML = [...new Set(keys)].map(k => num.get(k)).sort((a, b) => a - b).map(n => { const k = [...num].find(x => x[1] === n)[0];
    return `<a href="#src-${n}" title="${esc(S[k].t)}">${n}</a>`; }).join(',');
};
const render = () => { if (!list) return; list.innerHTML = [...num].map(([k, n]) => `<li id="src-${n}"><a href="${esc(S[k].u)}" target="_blank" rel="noopener">${esc(S[k].t)}</a></li>`).join(''); };
let shown = -1;
const run = () => { document.querySelectorAll('sup.fn[data-src]:not([data-done])').forEach(fill); if (num.size !== shown) { shown = num.size; render(); } };
run();
let t; new MutationObserver(() => { if (!document.querySelector('sup.fn[data-src]:not([data-done])')) return; clearTimeout(t); t = setTimeout(run, 30); }).observe(document.querySelector('main') || document.body, {childList: true, subtree: true});
})();
