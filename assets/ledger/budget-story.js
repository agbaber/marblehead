// Adapted, with permission, from Brendan Quinn's Westford Ledger (github.com/banquin/westford-ledger), assets/budget-story.js.
// The budget story on the Budget page: a Sankey of the fiscal 2027 budget that assembles as you scroll (see assets/budget-story.css)
(() => {
const {fm, fd, pct, mix, col, buildModel, TOTAL, LEVY, L_BASE, L_INC, L_GROW, EXC, SCH_T, GROUPS, TWN_T, SVC, REST_T, CH70} = window.LEDGER_BUDGET;
let current = null;

// ---------- the stage: one Sankey, assembled a step at a time ----------
const canvas = document.getElementById('bcanvas');
const narrow = () => canvas.clientWidth < 520;
const svgEl = (tag, attrs, parent) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const IN = ['Budget', 'Money in'], OUT = ['Budget', 'Money out'];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const tip = document.getElementById('btip');
function hideTip(){ tip.classList.remove('on'); }
function showTip(e, html, wide){
  tip.innerHTML = html; tip.classList.toggle('wide', !!wide);
  const tw = tip.offsetWidth, th = tip.offsetHeight; let x = e.clientX + 14, y = e.clientY + 14;
  if (x + tw > innerWidth - 8) x = e.clientX - tw - 14; if (y + th > innerHeight - 8) y = e.clientY - th - 14;
  tip.style.transform = `translate(${x}px,${y}px)`; tip.classList.add('on');
}

const stage = (() => {
  const sv = document.getElementById('sk');
  const gL = svgEl('g', {}, sv), gN = svgEl('g', {}, sv), band = svgEl('rect', {class:'band', x:0, y:0, height:21}, sv), gT = svgEl('g', {}, sv);
  const {N, L, M} = buildModel();
  const order = [...document.querySelectorAll('#bstory .bs-step')].map(s => s.dataset.scene);
  const ix = name => order.indexOf(name);

  // when each piece joins the diagram
  const AT = {i_res:'rev-res', i_bus:'rev-bus', i_c70:'rev-aid', i_aid:'rev-aid', i_loc:'rev-loc', i_ent:'rev-ent', i_free:'rev-sav', i_othf:'rev-sav', i_exc:'exc-in',
    o_sch:'out-split', o_twn:'out-rest', o_cpa:'out-rest', o_fee:'out-rest', o_once:'out-rest'};
  const UPAT = {o_sch:'sch-parts', o_twn:'twn-groups', o_cpa:'twn-shared', o_fee:'twn-fee', o_once:'twn-once'};
  // when each earmarked pool peels away from the black budget bar
  const SPLIT = {p_c70:'rev-aid', p_fee:'rev-ent', p_one:'rev-sav', p_exc:'exc-in'};
  N.forEach(n => { n.at = ix(AT[n.id] || (n.col === 1 ? 'whole' : UPAT[n.up])); if (SPLIT[n.id]) n.split = ix(SPLIT[n.id]); });
  const pools = N.filter(n => n.col === 1);
  const SN = {i_c70:'State school aid', i_res:'Tax on homes', i_bus:'Tax on businesses', i_aid:'Other state aid', i_loc:'Excise, permits', i_ent:'Water, sewer, harbor', i_free:'Free cash', i_othf:'Other funds', i_exc:'Debt exclusions',
    p_c70:'School aid', p_gen:'General budget', p_fee:'Water, sewer, harbor', p_one:'One-time money', p_exc:'Debt exclusions',
    o_sch:'Schools', o_twn:'Town services', o_fee:'Water, sewer, harbor', o_once:'One-time, other', o_cpa:'Debt',
    d_sstaff:'Salaries', d_sben:'Benefits', d_sfac:'Buildings', d_sbus:'Transportation', d_soth:'Tuition', d_nvt:'Other costs', d_schg:'Tech, charter',
    d_g_saf:'Public safety', d_g_dpw:'Public works', d_g_gov:'Running the town', d_g_cul:'Library, recreation', d_g_hhs:'Health, human svcs', d_g_rsv:'Capital, reserve', d_g_ben:'Benefits',
    d_cap:'Water, sewer work', d_arts:'Vehicles', d_unm:'Not itemized', d_cpad:'Principal', d_cpap:'Interest', d_water:'Water', d_storm:'Sewer', d_amb:'Harbor'};

  // asides that open for a step and fold back: the levy limit, the three sets of excluded loans, the services inside each town group
  const add = n => { N.push(n); M[n.id] = n; return n; };
  add({id:'lv_base', col:6, t:'Last year’s limit', v:L_BASE, c:mix('--r1', 55), only:['rev-levy'], aside:true});
  add({id:'lv_inc', col:6, t:'Plus 2.5%', v:L_INC, c:'--r4', only:['rev-levy'], aside:true, lag:700, up2:true});
  add({id:'lv_grow', col:6, t:'New growth', v:L_GROW, c:'--r5', only:['rev-levy'], aside:true, lag:1400, up2:true});
  EXC.forEach((x, j) => { const n = add({id:'x_' + x.id, col:5, t:x.t, v:x.v, note:x.note, c:mix('--r7', 100 - j * 26), up:'p_exc', only:['exc-parts'], aside:true}); L.push({s:'p_exc', t:n.id, v:x.v, c:n.c, aside:true}); });
  const GSTEP = {g_saf:'twn-saf', g_dpw:'twn-dpw', g_gov:'twn-gov', g_cul:'twn-cul', g_hhs:'twn-cul', g_rsv:'twn-cul', g_ben:'twn-cul'};
  GROUPS.forEach(g => SVC[g.id].forEach(([id, t, v, note]) => { const p = M['d_' + g.id]; const n = add({id:'s_' + id, col:4, t, v, note, c:p.c, up:p.id, only:[GSTEP[g.id]], aside:true}); L.push({s:p.id, t:n.id, v, c:p.c, aside:true}); }));
  const svc = gids => gids.flatMap(g => ['d_' + g, ...SVC[g].map(s => 's_' + s[0])]);
  const vis = (n, i) => n.only ? n.only.includes(order[i]) : i >= n.at;

  // what each step shows: which view, which pieces are lit, and the readout. On a phone the stage is short, so a step about one part
  // of a view names it in `cam`: the view is enlarged `z` times and centered on those pieces.
  const SCHD = ['d_sstaff', 'd_sben', 'd_sfac', 'd_sbus', 'd_soth', 'd_nvt', 'd_schg'];
  const STEP = {
    'whole':     {view:'whole', crumb:['Budget'], rv:TOTAL, rl:'fiscal 2027, all funds'},
    'rev-res':   {view:'in', crumb:IN, rl:'counted so far, of ' + fm(TOTAL)},
    'rev-bus':   {view:'in', crumb:IN, rl:'counted so far, of ' + fm(TOTAL)},
    'rev-levy':  {view:'levy', crumb:[...IN, 'Proposition 2½'], rv:LEVY, rl:'property tax inside the limit'},
    'rev-aid':   {view:'in', crumb:IN, rl:'counted so far, of ' + fm(TOTAL)},
    'rev-loc':   {view:'in', crumb:IN, rl:'counted so far, of ' + fm(TOTAL)},
    'rev-ent':   {view:'in', crumb:IN, rl:'counted so far, of ' + fm(TOTAL)},
    'rev-sav':   {view:'in', crumb:IN, rl:'counted so far, of ' + fm(TOTAL)},
    'exc-in':    {view:'in', crumb:IN, rl:'counted so far, of ' + fm(TOTAL)},
    'exc-parts': {view:'exc', crumb:[...IN, 'Debt exclusions'], rv:EXC.reduce((a, x) => a + x.v, 0), rl:'in debt exclusions', focus:['i_exc', 'p_exc', ...EXC.map(x => 'x_' + x.id)], cam:{ids:['i_exc', 'p_exc', ...EXC.map(x => 'x_' + x.id)], z:1.3}},
    'rev-all':   {view:'in', crumb:IN, rv:TOTAL, rl:'money in'},
    'out-whole': {view:'outw', crumb:OUT, rv:TOTAL, rl:'money out'},
    'out-split': {view:'out', crumb:OUT, rv:SCH_T, rl:'schools, ' + pct(SCH_T)},
    'out-rest':  {view:'out', crumb:OUT, rv:REST_T, rl:'everything else, ' + pct(REST_T)},
    'sch-parts': {view:'sch', crumb:[...OUT, 'Schools'], rv:SCH_T, rl:'all school spending'},
    'sch-sal':   {view:'sch', crumb:[...OUT, 'Schools', 'Staff'], rv:M.d_sstaff.v, rl:'school salaries', focus:['o_sch', 'd_sstaff']},
    'sch-fund':  {view:'out', crumb:[...OUT, 'Schools', 'Who pays'], rv:CH70, rl:'Chapter 70 school aid', focus:['o_sch', 'p_c70', 'p_gen', 'p_exc']},
    'sch-pp':    {view:'sch', crumb:[...OUT, 'Schools', 'Per student'], rv:21972, dollars:true, rl:'per student, fiscal 2024'},
    'sch-trend': {view:'sch', crumb:[...OUT, 'Schools', 'Over time'], rv:M.d_sstaff.v + M.d_sfac.v + M.d_sbus.v + M.d_soth.v + M.d_nvt.v, rl:'school department budget', focus:['o_sch', 'd_sstaff', 'd_soth']},
    'sch-ood':   {view:'sch', crumb:[...OUT, 'Schools', 'Special education'], rv:M.d_soth.v, rl:'out-of-district tuition', focus:['o_sch', 'd_soth', 'd_sbus']},
    'twn-back':  {view:'out', crumb:OUT, rv:TWN_T, rl:'town services', focus:['o_twn', 'p_gen']},
    'twn-groups':{view:'twn', crumb:[...OUT, 'Town services'], rv:TWN_T, rl:'town services', focus:['o_twn', ...GROUPS.map(g => 'd_' + g.id)]},
    'twn-saf':   {view:'twns', crumb:[...OUT, 'Town services', 'Public safety'], rv:M.d_g_saf.v, rl:'of ' + fm(TWN_T) + ' in town services', focus:['o_twn', ...svc(['g_saf'])], cam:{ids:svc(['g_saf']), z:1.6}},
    'twn-dpw':   {view:'twns', crumb:[...OUT, 'Town services', 'Public works'], rv:M.d_g_dpw.v, rl:'of ' + fm(TWN_T) + ' in town services', focus:['o_twn', ...svc(['g_dpw'])], cam:{ids:svc(['g_dpw']), z:1.6}},
    'twn-gov':   {view:'twns', crumb:[...OUT, 'Town services', 'Running the town'], rv:M.d_g_gov.v, rl:'of ' + fm(TWN_T) + ' in town services', focus:['o_twn', ...svc(['g_gov'])], cam:{ids:svc(['g_gov']), z:1.6}},
    'twn-cul':   {view:'twns', crumb:[...OUT, 'Town services', 'Library and human services'], rv:M.d_g_cul.v + M.d_g_hhs.v + M.d_g_rsv.v, rl:'of ' + fm(TWN_T) + ' in town services', focus:['o_twn', ...svc(['g_cul', 'g_hhs', 'g_rsv'])], cam:{ids:svc(['g_cul', 'g_hhs', 'g_rsv']), z:1.6}},
    'twn-shared':{view:'fee', crumb:[...OUT, 'Debt'], rv:M.o_cpa.v, rl:'debt payments', focus:['p_gen', 'p_exc', 'o_cpa', 'd_cpad', 'd_cpap'], cam:{ids:['o_cpa', 'd_cpad', 'd_cpap'], z:1.35}},
    'twn-fee':   {view:'fee', crumb:[...OUT, 'Water, sewer and harbor'], rv:M.o_fee.v, rl:'paid by their own fees', focus:['p_fee', 'o_fee', 'd_water', 'd_storm', 'd_amb'], cam:{ids:['o_fee', 'd_water', 'd_storm', 'd_amb'], z:1.35}},
    'twn-once':  {view:'fee', crumb:[...OUT, 'One-time and other'], rv:M.o_once.v, rl:'one-time and other', focus:['p_fee', 'p_one', 'p_gen', 'o_once', 'd_cap', 'd_arts', 'd_unm'], cam:{ids:['o_once', 'd_cap', 'd_arts', 'd_unm'], z:1.35}},
    'bill':      {view:'all', crumb:['Average home', '$1,291,507'], rv:11055, dollars:true, rl:'average single-family bill, fiscal 2026', focus:['i_res', 'p_gen', 'o_sch', 'o_twn', 'o_fee', ...SCHD, ...GROUPS.map(g => 'd_' + g.id)]},
    'end':       {view:'all', crumb:['Budget', 'In and out'], rv:TOTAL, rl:'in and out', live:true}
  };

  // world layout: every piece has one fixed place; views only move the camera
  let W = 0, H = 0, lastW = 0, lastH = 0, Wd = null, VW = null;
  function world(){
    const T = 26, B = 8, Hw = H - T - B, gap = narrow() ? 4 : 7;
    const cols = [0, 1, 2, 3].map(c => N.filter(n => n.col === c));
    const s = Math.min(...cols.map(c => (Hw - gap * (c.length - 1)) / c.reduce((a, n) => a + n.v, 0)));
    cols.forEach(c => { let y = (Hw - c.reduce((a, n) => a + n.v * s, 0) - gap * (c.length - 1)) / 2; c.forEach(n => { n.wy = y; n.wh = Math.max(1.5, n.v * s); y += n.v * s + gap; }); });
    const under = (kids, g) => { if (!kids.length) return; const p = M[kids[0].up]; let y = p.wy + (p.wh - kids.reduce((a, n) => a + n.v * s, 0) - g * (kids.length - 1)) / 2; kids.forEach(n => { n.wy = y; n.wh = n.v * s; y += n.v * s + g; }); };
    GROUPS.forEach(g => under(N.filter(n => n.col === 4 && n.up === 'd_' + g.id), 2));
    under(N.filter(n => n.col === 5), 0.5);
    const a = M.i_res.wy, q = (M.i_bus.wy + M.i_bus.wh - a) / LEVY;
    M.lv_grow.wy = a; M.lv_grow.wh = L_GROW * q; M.lv_inc.wy = a + L_GROW * q; M.lv_inc.wh = L_INC * q; M.lv_base.wy = a + (L_GROW + L_INC) * q; M.lv_base.wh = L_BASE * q;
    // where each flow leaves and lands, in dollars from the top of its node
    N.forEach(n => ['s', 't'].forEach(side => [false, true].forEach(as => { let o = 0;
      L.filter(l => l[side] === n.id && !!l.aside === as).sort((x, y) => M[side === 's' ? x.t : x.s].wy - M[side === 's' ? y.t : y.s].wy).forEach(l => { l['o' + side] = o; o += l.v; }); })));
    return {T, B, Hw, s};
  }
  function views(){
    const nr = narrow(), w = Wd, nw = nr ? 9 : 14, OFF = -90;
    const ext = (ids, pad) => { let a = Infinity, b = -Infinity; ids.forEach(id => { const n = M[id]; a = Math.min(a, n.wy); b = Math.max(b, n.wy + n.wh); }); const p = (b - a) * pad; return [a - p, b + p]; };
    const V = o => ({y:[0, w.Hw], lab:{}, caps:{}, mute:[], short:[], ...o, xs:{0:OFF, 1:OFF, 2:W + 50, 3:W + 100, 4:W + 150, 5:W + 150, 6:OFF, ...o.xs}, ws:{0:nw, 1:nw, 2:nw, 3:nw, 4:nw, 5:nw, 6:nr ? 16 : 26, ...(o.ws || {})}});
    const inL = nr ? 116 : 196, inR = nr ? 112 : 236, bw = Math.min(nr ? 96 : 220, W * 0.3);
    const lvx = nr ? 128 : W * 0.36, lvs = 15.5e6 * w.s, lva = M.lv_grow.wy;
    const [ea, eb] = ext(['i_exc', 'p_exc', ...EXC.map(x => 'x_' + x.id)], 0);
    const aL = nr ? 114 : 132, aR = nr ? 116 : 276, ag = (W - aL - aR) / 3;
    const yIn = ext(N.filter(n => n.col < 2).map(n => n.id), 0.012), yOut = ext(N.filter(n => n.col < 3).map(n => n.id), 0.012);
    const tw = ext(['o_twn', ...svc(GROUPS.map(g => g.id))], 0.03);
    return {
      whole: V({xs:{0:inL, 1:(W - bw) / 2 - (nr ? 34 : 70)}, ws:{1:bw}, y:yIn, lab:{1:'R'}}),
      in:    V({xs:{0:inL, 1:W - inR}, ws:{1:nr ? 20 : 34}, y:yIn, lab:{0:'L', 1:'R'}, caps:{0:'Money in', 1:nr ? 'The budget' : 'The budget, ' + fm(TOTAL)}}),
      levy:  V({xs:{6:lvx, 0:lvx + (nr ? 16 : 26) + 5, 1:W + 40}, ws:{0:nr ? 30 : 64, 1:34}, y:[lva - lvs * 0.1, lva + lvs * 0.9], lab:{6:'L'}, caps:{6:'Property tax limit'}}),
      exc:   V({xs:{0:inL, 1:W * (nr ? 0.46 : 0.46), 5:W * (nr ? 0.6 : 0.68)}, ws:{1:nr ? 16 : 24}, y:[ea - (eb - ea) * 1.15, eb + (eb - ea) * 0.45], lab:{0:'L', 1:nr ? null : 'R', 5:'R'}, caps:{0:'Money in'}}),
      out:   V({xs:{0:nr ? 4 : 14, 1:nr ? 24 : Math.max(100, W * 0.14), 2:W * (nr ? 0.5 : 0.56), 3:W - nw - 2}, ws:{0:nr ? 6 : 10, 1:nr ? 10 : 16}, y:yOut, lab:{1:nr ? null : 'R', 2:'R'}, caps:nr ? {2:'Money out'} : {0:'Money in', 1:'General or earmarked', 2:'Money out'}, mute:[0]}),
      sch:   V({xs:{1:nr ? 4 : 14, 2:nr ? 34 : W * 0.22, 3:W * (nr ? 0.34 : 0.56)}, ws:{1:nr ? 6 : 10}, y:ext(['o_sch', ...SCHD], 0.03), lab:{2:nr ? null : 'R', 3:'R1'}, caps:nr ? {3:'Schools, in detail'} : {2:'Money out', 3:'In detail'}}),
      twn:   V({xs:{1:OFF + 40, 2:nr ? 4 : 14, 3:nr ? 34 : W * 0.22, 4:W * (nr ? 0.42 : 0.54)}, ws:{2:nr ? 8 : 12}, y:tw, lab:{2:nr ? null : 'R', 3:'R'}, caps:nr ? {3:'Town services'} : {2:'Money out', 3:'In detail'}}),
      twns:  V({xs:{1:OFF + 40, 2:nr ? 4 : 14, 3:nr ? 34 : W * 0.22, 4:W * (nr ? 0.42 : 0.54)}, ws:{2:nr ? 8 : 12}, y:tw, lab:{2:nr ? null : 'R', 3:nr ? null : 'R', 4:'R1'}, short:[3], caps:nr ? {4:'Services'} : {2:'Money out', 3:'In detail', 4:'Services'}}),
      fee:   V({xs:{1:nr ? 4 : 14, 2:W * (nr ? 0.2 : 0.3), 3:W * (nr ? 0.42 : 0.6)}, ws:{1:nr ? 8 : 12}, y:ext(['o_fee', 'o_once', 'o_cpa', 'd_water', 'd_cpap', 'p_fee', 'p_exc'], 0.04), lab:{1:nr ? null : 'R', 2:nr ? null : 'R', 3:'R1'}, short:[1, 2], caps:nr ? {3:'In detail'} : {1:'Earmarked', 2:'Money out', 3:'In detail'}}),
      outw:  nr ? V({xs:{0:4, 1:W * 0.36}, ws:{0:6, 1:16}, y:yOut, lab:{1:'R'}, short:[1], caps:{1:'The budget'}, mute:[0]}) : V({xs:{0:nr ? 4 : 14, 1:nr ? 24 : Math.max(100, W * 0.14), 2:W * (nr ? 0.5 : 0.56), 3:W - nw - 2}, ws:{0:nr ? 6 : 10, 1:nr ? 10 : 16}, y:yOut, lab:{1:nr ? null : 'R', 2:'R'}, caps:nr ? {2:'Money out'} : {0:'Money in', 1:'General or earmarked', 2:'Money out'}, mute:[0]}),
      all:   V({xs:{0:aL, 1:aL + ag, 2:aL + 2 * ag, 3:W - aR}, lab:nr ? {0:'L', 3:'Rn'} : {0:'L', 1:'R', 2:'R', 3:'R1'}, short:[0, 1, 2], caps:nr ? {} : {0:'Money in', 1:'Budget', 2:'Money out', 3:'In detail'}})
    };
  }

  // elements and their animated state
  const els = [];
  N.forEach(n => {
    n.el = svgEl('rect', {class:'nd', rx:2}, gN); n.el.dataset.k = n.id; n.el.style.fill = col(n.c);
    n.ld = svgEl('path', {class:'lead'}, gT); n.tx = svgEl('text', {class:'halo'}, gT);
    n.e = {cur:{x:0, y:0, w:0, h:0, o:0, g:1}, an:{}, shown:false}; n.le = {cur:{x:0, y:0, o:0}, an:{}, shown:false};
    els.push(n.e, n.le);
  });
  L.forEach((l, i) => { l.el = svgEl('path', {class:'lk'}, gL); l.el.dataset.k = 'L' + i; l.el.style.fill = col(l.c); l.e = {cur:{o:0, p:0}, an:{}, shown:false}; els.push(l.e); });
  const caps = [0, 1, 2, 3, 4, 5, 6].map(() => { const c = {el:svgEl('text', {class:'cap', y:13}, gT), e:{cur:{x:0, o:0}, an:{}}}; els.push(c.e); return c; });

  const eIO = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2, eO = u => 1 - Math.pow(1 - u, 3);
  const r1 = v => Math.round(v * 10) / 10, lerp = (a, b, u) => a + (b - a) * u;
  // a ribbon from one node to the next, drawn only as far as p (0 to 1) so money can be seen arriving
  function rib(x0, y0, h0, x1, y1, h1, p){
    const xm = (x0 + x1) / 2;
    if (p >= 0.999) return `M${r1(x0)},${r1(y0)}C${r1(xm)},${r1(y0)} ${r1(xm)},${r1(y1)} ${r1(x1)},${r1(y1)}L${r1(x1)},${r1(y1 + h1)}C${r1(xm)},${r1(y1 + h1)} ${r1(xm)},${r1(y0 + h0)} ${r1(x0)},${r1(y0 + h0)}Z`;
    const part = (ya, yb) => { const q0x = lerp(x0, xm, p), q1y = lerp(ya, yb, p), q2x = lerp(xm, x1, p);
      const r0x = lerp(q0x, xm, p), r0y = lerp(ya, q1y, p), r1x = lerp(xm, q2x, p), r1y = lerp(q1y, yb, p);
      return [q0x, ya, r0x, r0y, lerp(r0x, r1x, p), lerp(r0y, r1y, p)].map(r1); };
    const a = part(y0, y1), b = part(y0 + h0, y1 + h1);
    return `M${r1(x0)},${r1(y0)}C${a[0]},${a[1]} ${a[2]},${a[3]} ${a[4]},${a[5]}L${b[4]},${b[5]}C${b[2]},${b[3]} ${b[0]},${b[1]} ${r1(x0)},${r1(y0 + h0)}Z`;
  }
  const show = (el, on) => { if (el._off === !on) return; el._off = !on; el.style.display = on ? '' : 'none'; };
  function paint(){
    const T = Wd.T;
    N.forEach(n => { const c = n.e.cur, lc = n.le.cur;
      if (c.o < 0.004) show(n.el, false);
      else { show(n.el, true);
        let h = c.h * c.g, y = n.up2 ? c.y + c.h - h : c.y;
        if (n.ext) h = Math.max(h, n.ext.e.cur.y - c.y + 2);
        n.el.setAttribute('x', r1(c.x)); n.el.setAttribute('y', r1(y)); n.el.setAttribute('width', r1(Math.max(.5, c.w))); n.el.setAttribute('height', r1(Math.max(.5, h))); n.el.style.opacity = c.o; }
      if (lc.o < 0.004){ show(n.tx, false); show(n.ld, false); }
      else { show(n.tx, true); n.tx.setAttribute('transform', `translate(${r1(lc.x)},${r1(lc.y)})`); n.tx.style.opacity = lc.o;
        const mid = (Math.max(c.y, T - 4) + Math.min(c.y + c.h, H - 2)) / 2;
        if (Math.abs(lc.y - mid) > 5 && c.o > 0.004){ show(n.ld, true); const left = n.lleft, ax = left ? c.x - 2 : c.x + c.w + 2, bx = left ? lc.x + 3 : lc.x - 3;
          n.ld.setAttribute('d', `M${r1(ax)},${r1(mid)}L${r1((ax + bx) / 2)},${r1(mid)}L${r1(bx)},${r1(lc.y + (n.lone ? 0 : -4))}`); n.ld.style.opacity = lc.o * .9; }
        else show(n.ld, false); }
    });
    L.forEach(l => { const c = l.e.cur;
      if (c.o < 0.004 || c.p < 0.002){ show(l.el, false); return; }
      const S = M[l.s], D = M[l.t], a = S.e.cur, b = D.e.cur;
      show(l.el, true);
      l.el.setAttribute('d', rib(a.x + a.w, a.y + l.os / S.v * a.h, l.v / S.v * a.h, b.x, b.y + l.ot / D.v * b.h, l.v / D.v * b.h, c.p));
      l.el.style.fillOpacity = c.o;
    });
    caps.forEach(c => { if (c.e.cur.o < 0.004) show(c.el, false); else { show(c.el, true); c.el.setAttribute('x', r1(c.e.cur.x)); c.el.style.opacity = c.e.cur.o; } });
  }
  let raf = 0;
  function tick(t){
    let live = false;
    els.forEach(e => { for (const k in e.an){ const a = e.an[k], u = (t - a.t0) / a.d;
      if (u <= 0){ live = true; continue; }
      if (u >= 1){ e.cur[k] = a.b; delete e.an[k]; } else { e.cur[k] = a.a + (a.b - a.a) * a.ease(u); live = true; } } });
    paint();
    raf = live ? requestAnimationFrame(tick) : 0;
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

  function setText(n, name, val, one, left, big, nameOnly){
    const key = [name, val, one, left, big, nameOnly].join('|'); if (n.lkey === key) return; n.lkey = key;
    n.tx.textContent = ''; n.tx.setAttribute('class', 'halo' + (big ? ' big' : '')); n.tx.setAttribute('text-anchor', left ? 'end' : 'start');
    const a = svgEl('tspan', {class:'n', x:0, y:one ? 4 : big ? -12 : -3}, n.tx); a.textContent = name;
    if (!nameOnly){ const b = svgEl('tspan', one ? {class:'v', dx:6} : {class:'v', x:0, dy:big ? 30 : 15}, n.tx); b.textContent = val; }
  }
  function applyPools(i){
    pools.forEach(n => { n.black = n.id === 'p_gen' || i < n.split; n.el.style.fill = n.black ? 'var(--whole)' : col(n.c); });
    pools.forEach((n, j) => { n.ext = n.black && pools[j + 1] && pools[j + 1].black ? pools[j + 1] : null; });
  }

  let cur = -1, curView = null, timers = [], live = false, focusNow = null, soft = false;
  // the stage is about to change size: move what is drawn so it stays put on screen, then let the next render glide to the new layout
  function shift(dx, dy){
    const mv = (e, k, d) => { if (e.cur[k] == null) return; e.cur[k] += d; const a = e.an[k]; if (a){ a.a += d; a.b += d; } };
    N.forEach(n => { mv(n.e, 'x', dx); mv(n.e, 'y', dy); mv(n.le, 'x', dx); mv(n.le, 'y', dy); });
    caps.forEach(c => { c.e.cur.o = 0; delete c.e.an.o; });
    soft = true;
  }
  function render(name, instant){
    timers.forEach(clearTimeout); timers = [];
    W = canvas.clientWidth; H = canvas.clientHeight;
    const glide = soft && !instant; soft = false;
    if (W !== lastW || H !== lastH){ Wd = world(); VW = views(); lastW = W; lastH = H; sv.setAttribute('viewBox', `0 0 ${W} ${H}`); band.setAttribute('width', W); if (!glide) instant = true; }
    instant = instant || reduceMotion.matches;
    const i = ix(name), st = STEP[name], v = VW[st.view], nr = narrow();
    const fwd = !instant && i === cur + 1, moved = curView !== st.view;
    const t = performance.now(), D = glide ? 1100 : moved ? 950 : 600, base = fwd && moved ? 700 : 0;
    let vy = v.y;
    if (nr && st.cam){ let a = Infinity, b = -Infinity; st.cam.ids.forEach(id => { const n = M[id]; a = Math.min(a, n.wy); b = Math.max(b, n.wy + n.wh); });
      const half = (v.y[1] - v.y[0]) / st.cam.z / 2, c = (a + b) / 2; vy = [c - half, c + half]; }
    const k = Wd.Hw / (vy[1] - vy[0]);
    const focus = st.focus ? new Set(st.focus) : null; focusNow = focus;
    const set = (e, key, val, start, dur, ease) => { if (instant){ e.cur[key] = val; delete e.an[key]; } else if (e.cur[key] !== val || e.an[key]) e.an[key] = {a:e.cur[key], b:val, t0:start, d:dur, ease:ease || eIO}; };

    // nodes
    N.forEach(n => { n.was = n.e.shown; n.show = vis(n, i); n.isNew = n.show && !n.was; });
    const lshow = l => M[l.s].show && M[l.t].show;
    const cnt = {};
    N.forEach(n => { const e = n.e, tg = n.tg = {x:v.xs[n.col], w:v.ws[n.col], y:Wd.T + (n.wy - vy[0]) * k, h:n.wh * k};
      const o = n.show ? (focus && !focus.has(n.id) ? .16 : v.mute.includes(n.col) ? .55 : 1) : 0;
      if (!n.was && e.cur.o < .01){ Object.assign(e.cur, tg); ['x', 'y', 'w', 'h'].forEach(q => delete e.an[q]); }
      else ['x', 'y', 'w', 'h'].forEach(q => set(e, q, tg[q], t, D));
      if (n.isNew){
        const fed = L.some(l => l.t === n.id && lshow(l) && M[l.s].was);
        const j = cnt[n.col] = (cnt[n.col] || 0) + 1;
        n.delay = fwd ? base + (fed ? 560 : 0) + (j - 1) * (fed ? 70 : 280) + (n.lag || 0) : 0;
        if (!instant){ e.cur.g = fwd && !fed ? 0 : 1; e.cur.o = 0; }
        set(e, 'g', 1, t + n.delay, 520, eO); set(e, 'o', o, t + n.delay, 360, eO);
      } else { n.delay = 0; set(e, 'o', o, t, n.show ? 450 : 280); if (n.show) set(e, 'g', 1, t, 300); }
      n.el.classList.toggle('mut', n.show && v.mute.includes(n.col));
      e.shown = n.show;
    });
    // flows: a new one sweeps from its source to its target, bright at first, then settles
    let lj = 0;
    L.forEach(l => { const e = l.e, on = lshow(l), S = M[l.s];
      const lit = !focus || (focus.has(l.s) && focus.has(l.t));
      const o = on ? (lit ? (v.mute.includes(S.col) ? .16 : .34) : .05) : 0;
      if (on && !e.shown){
        l.delay = fwd ? (S.isNew ? S.delay + 400 : base + (lj++) * 80) : 0;
        if (!fwd){ set(e, 'p', 1, t, 1); e.cur.p = 1; set(e, 'o', o, t, 450); }
        else { e.cur.p = 0; e.cur.o = lit ? .62 : o; delete e.an.o; set(e, 'p', 1, t + l.delay, 900, eO); set(e, 'o', o, t + l.delay + 700, 900); }
      } else if (on){ set(e, 'o', o, t, 450); set(e, 'p', 1, t, 300); }
      else set(e, 'o', 0, t, 280);
      l.isNew = on && !e.shown; e.shown = on;
    });
    // earmarked pools take their own color once their money has arrived
    const splitNow = fwd ? pools.filter(n => n.split === i) : [];
    if (splitNow.length){
      const d = Math.max(0, ...L.filter(l => l.isNew && splitNow.includes(M[l.t])).map(l => l.delay)) + 800;
      splitNow.forEach(n => n.ldelay = d);
      timers.push(setTimeout(() => { applyPools(i); kick(); }, d));
    } else applyPools(i);

    // labels, kept clear of each other within a column
    const stacks = {};
    N.forEach(n => { const le = n.le, tg = n.tg; let mode = n.show ? v.lab[n.col] : null;
      if (mode && n.col === 1){ if (n.id === 'p_gen'){ /* labelled at every step */ } else if (i < n.split) mode = null; }
      const top = Math.max(tg.y, Wd.T - 4), bot = Math.min(tg.y + tg.h, H - 2);
      if (mode && bot - top < 0.5) mode = null;
      n.lmode = mode;
      if (!mode){ set(le, 'o', 0, t, 240); le.shown = false; return; }
      const one = mode.length > 1, left = mode[0] === 'L', big = n.id === 'p_gen' && i === 0;
      const name = big ? 'Fiscal 2027 budget' : (nr || v.short.includes(n.col)) && SN[n.id] || n.t;
      const sofar = n.id === 'p_gen' && i > 0 && i < ix('rev-all') ? L.filter(l => l.t === 'p_gen' && lshow(l)).reduce((a, l) => a + l.v, 0) : null;
      const val = big ? '$155.9M' : sofar != null ? `${fm(sofar)} · ${pct(sofar)}` : n.aside ? (n.v < 1e5 ? fd(n.v) : fm(n.v)) : `${fm(n.v)} · ${pct(n.v)}`;
      setText(n, name, val, one, left, big, mode[1] === 'n');
      n.lx = left ? tg.x - 8 : tg.x + tg.w + (big ? 16 : 8); n.ly = (top + bot) / 2; n.lone = one; n.lleft = left;
      (stacks[n.col + (one ? 'a' : 'b')] = stacks[n.col + (one ? 'a' : 'b')] || []).push(n);
    });
    Object.values(stacks).forEach(ls => { const one = ls[0].lone, sp = one ? (nr ? 14 : 17) : (nr ? 26 : 29), lo = Wd.T + (one ? 6 : 14), hi = H - (one ? 6 : 18);
      ls.sort((a, b) => a.ly - b.ly); ls[0].ly = Math.max(lo, ls[0].ly);
      for (let j = 1; j < ls.length; j++) if (ls[j].ly < ls[j - 1].ly + sp) ls[j].ly = ls[j - 1].ly + sp;
      const last = ls[ls.length - 1]; if (last.ly > hi){ last.ly = hi; for (let j = ls.length - 2; j >= 0; j--) if (ls[j].ly > ls[j + 1].ly - sp) ls[j].ly = ls[j + 1].ly - sp; } });
    N.forEach(n => { if (!n.lmode) return; const le = n.le, o = focus && !focus.has(n.id) ? .3 : 1;
      if (!le.shown && le.cur.o < .01){ le.cur.x = n.lx; le.cur.y = n.ly; delete le.an.x; delete le.an.y; }
      else { set(le, 'x', n.lx, t, D); set(le, 'y', n.ly, t, D); }
      const d = le.shown ? 0 : fwd ? (n.ldelay != null && n.split === i ? n.ldelay : n.isNew ? n.delay + 120 : base) : 0;
      set(le, 'o', o, t + d, 380, eO); le.shown = true; });
    caps.forEach((c, ci) => { const txt = v.caps[ci], has = txt && N.some(n => n.col === ci && n.show);
      if (!has){ set(c.e, 'o', 0, t, 240); return; }
      const end = ci === 0 && v.lab[0] === 'L', x = end ? v.xs[ci] + v.ws[ci] : v.xs[ci];
      c.el.textContent = txt.toUpperCase(); c.el.setAttribute('text-anchor', end ? 'end' : 'start');
      if (c.e.cur.o < .01){ c.e.cur.x = x; delete c.e.an.x; } else set(c.e, 'x', x, t, D);
      set(c.e, 'o', 1, t + base, 400, eO); });

    const crumb = nr ? st.crumb.slice(-2) : st.crumb;
    document.getElementById('bcrumb').innerHTML = crumb.map((c, j) => j === crumb.length - 1 ? `<b>${c}</b>` : `<span>${c}</span><i>›</i>`).join('');
    tweenTo(st.rv != null ? st.rv : N.filter(n => n.col === 0 && n.show).reduce((a, n) => a + n.v, 0), st.dollars, instant);
    document.getElementById('brl').textContent = st.rl;
    cur = i; curView = st.view; live = !!st.live; current = name; hov = null;
    if (instant){ if (raf){ cancelAnimationFrame(raf); raf = 0; } paint(); } else kick();
  }

  // hover: a tooltip anywhere; on the finished diagram, also trace the money both ways
  function trace(k){
    const on = new Set(), lk = new Set(), lf = k[0] === 'L' ? L[+k.slice(1)] : null, c0 = M[lf ? lf.s : k].col;
    const up = id => { if (M[id].col <= 1 && c0 >= 2) return; L.forEach(l => { if (l.e.shown && l.t === id && !lk.has(l)){ lk.add(l); on.add(l.s); up(l.s); } }); };
    const dn = id => { if (M[id].col >= 2 && c0 < 2) return; L.forEach(l => { if (l.e.shown && l.s === id && !lk.has(l)){ lk.add(l); on.add(l.t); dn(l.t); } }); };
    if (lf){ lk.add(lf); on.add(lf.s); on.add(lf.t); up(lf.s); dn(lf.t); } else { on.add(k); up(k); dn(k); }
    return {on, lk};
  }
  function highlight(tr){
    const t = performance.now(), go = (e, key, val) => { e.an[key] = {a:e.cur[key], b:val, t0:t, d:180, ease:eO}; };
    N.forEach(n => { if (!n.e.shown) return; go(n.e, 'o', !tr || tr.on.has(n.id) ? 1 : .16); if (n.le.shown) go(n.le, 'o', !tr || tr.on.has(n.id) ? 1 : .25); });
    L.forEach(l => { if (l.e.shown) go(l.e, 'o', !tr ? .34 : tr.lk.has(l) ? .58 : .05); });
    kick();
  }
  // on the finished diagram, a bar's tooltip breaks it down: what it is, where its money comes from and where it goes
  function detail(k){
    const n = M[k], fv = v => v < 1e5 ? fd(v) : fm(v);
    const rows = (ls, side) => { if (!ls.length) return '';
      ls = ls.slice().sort((a, b) => b.v - a.v); const top = ls.length > 7 ? ls.slice(0, 6) : ls, rest = ls.slice(top.length);
      return `<div class="bd"><i>${side === 's' ? 'Comes from' : 'Goes to'}</i>${top.map(l => `<p><span>${M[l[side]].t}</span><span>${fv(l.v)}</span></p>`).join('')}${rest.length ? `<p class="more"><span>${rest.length} more</span><span>${fv(rest.reduce((a, l) => a + l.v, 0))}</span></p>` : ''}</div>`; };
    const vis = L.filter(l => l.e.shown);
    return `<b>${n.t}</b><span class="v">${fv(n.v)}${n.aside ? '' : ' · ' + pct(n.v) + ' of the budget'}</span>${n.note ? `<div class="x">${n.note}</div>` : ''}${rows(vis.filter(l => l.t === k), 's')}${rows(vis.filter(l => l.s === k), 't')}`;
  }
  let hov = null, lastXY = '';
  sv.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const xy = e.clientX + ',' + e.clientY; if (xy === lastXY) return; lastXY = xy; // real movement only, never from scrolling
    const el = e.target.closest && e.target.closest('[data-k]'), k = el ? el.dataset.k : null;
    if (k !== hov){ hov = k; if (live) highlight(k ? trace(k) : null); }
    if (!k){ hideTip(); return; }
    if (k[0] === 'L'){ const l = L[+k.slice(1)]; showTip(e, `<b>${M[l.s].t} → ${M[l.t].t}</b><span class="v">${fm(l.v)}${l.aside ? '' : ' · ' + pct(l.v)}</span>${l.note ? `<div class="x">${l.note}</div>` : ''}`); }
    else showTip(e, live ? detail(k) : (n => `<b>${n.t}</b><span class="v">${n.v < 1e5 ? fd(n.v) : fm(n.v)}${n.aside ? '' : ' · ' + pct(n.v)}</span>${n.note ? `<div class="x">${n.note}</div>` : ''}`)(M[k]), live);
  });
  sv.addEventListener('pointerleave', () => { hideTip(); if (hov && live) highlight(null); hov = null; });
  // touch: on the finished diagram a tap traces the money, a tap on empty space clears it
  sv.addEventListener('click', e => {
    if (!live || e.pointerType === 'mouse') return;
    const el = e.target.closest && e.target.closest('[data-k]'), k = el ? el.dataset.k : null;
    hov = k === hov ? null : k; highlight(hov ? trace(hov) : null);
    if (!hov){ hideTip(); return; }
    if (hov[0] === 'L'){ const l = L[+hov.slice(1)]; showTip(e, `<b>${M[l.s].t} → ${M[l.t].t}</b><span class="v">${fm(l.v)} · ${pct(l.v)}</span>`); }
    else showTip(e, detail(hov), true);
  });
  return {render, shift};
})();
// the last step widens the stage across the page; everything drawn stays put, then glides to the wider layout
const storyEl = document.getElementById('bsgrid'), stepsEl = document.getElementById('bsteps');
function render(name, instant){
  const fin = name === 'end';
  if (fin !== storyEl.classList.contains('fin')){
    const a = canvas.getBoundingClientRect();
    storyEl.style.setProperty('--c1', stepsEl.offsetWidth + 'px');
    storyEl.classList.toggle('fin', fin);
    const b = canvas.getBoundingClientRect();
    if (!instant) stage.shift(a.left - b.left, a.top - b.top);
  }
  stage.render(name, instant);
}

let rvNow = TOTAL, rvRaf = 0;
function tweenTo(v, dollars, instant){
  const out = document.getElementById('brv'); const f = x => dollars || v < 1e6 ? fd(x) : fm(x);
  cancelAnimationFrame(rvRaf);
  if (instant || matchMedia('(prefers-reduced-motion: reduce)').matches){ rvNow = v; out.textContent = f(v); return; }
  const a = rvNow, t0 = performance.now(), d = 700;
  const step = t => { const p = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - p, 3); rvNow = a + (v - a) * e; out.textContent = f(rvNow); if (p < 1) rvRaf = requestAnimationFrame(step); else rvNow = v; };
  rvRaf = requestAnimationFrame(step);
}

// ---------- scroll: the step whose top passes the trigger line is active ----------
const steps = [...document.querySelectorAll('#bstory .bs-step')];
let active = -1;
function pick(){
  const line = innerHeight * (innerWidth < 900 ? 0.74 : 0.55);
  let k = 0; steps.forEach((s, i) => { if (s.getBoundingClientRect().top < line) k = i; });
  if (k !== active){
    steps.forEach((s, i) => { s.classList.toggle('on', i === k); s.classList.remove('fresh'); });
    steps[k].classList.add('fresh');
    active = k; render(steps[k].dataset.scene);
  }
}
let ticking = false;
addEventListener('scroll', () => { hideTip(); if (!ticking){ ticking = true; requestAnimationFrame(() => { ticking = false; pick(); }); } }, {passive:true});
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (current) render(current, true); }, 120); });



requestAnimationFrame(() => { render('whole', true); steps[0].classList.add('on'); active = 0; pick(); });
})();
