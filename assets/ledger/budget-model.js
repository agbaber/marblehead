// Marblehead's fiscal 2027 budget as one model: every figure, node and flow of the Sankey diagram used by the Basics story.
// Adapted, with permission, from Brendan Quinn's Westford Ledger (github.com/banquin/westford-ledger), assets/budget-model.js.
// Every figure is cited in budget-basics.html. Figures marked "derived" are our arithmetic on published numbers.
(() => {
const M = 1e6;
const fm = v => v >= 1e6 ? '$' + (v / M).toFixed(1) + 'M' : v >= 1e4 ? '$' + Math.round(v / 1e3).toLocaleString() + 'K' : '$' + Math.round(v).toLocaleString();
const fd = v => '$' + Math.round(v).toLocaleString();

// ---------- figures (fiscal 2027 as adopted; see sources on the page) ----------
// Money in. Open Budget FY27 general fund revenue budget unless noted.
const PROP_TAX = 94353211;          // real estate $93,474,786 + personal property $878,425
const DEBT = 10971016;              // FY27 debt service as adopted (May 4, 2026 Town Meeting); all of it is excluded debt
const LEVY = PROP_TAX - DEBT;        // derived: property tax inside the Proposition 2½ limit, including the overrides
const RES = 0.9555;                 // FY26 residential share of the levy (DLS); FY27 share is set at the Dec 8, 2026 classification hearing
const CH70 = 7390439;               // Chapter 70 school aid
const AID = 9893012;                // all cherry-sheet state aid
const LOCAL = 7917995;              // excise, meals and rooms taxes, permits, interest, fees
const XFER = 978050;                // transfers in: Light Department surplus $360,000, water $287,641, harbor $166,666, sewer $154,743, other $9,000
const FREE_OP = 5000000 + 143238;   // free cash: $5M to reduce the tax rate (Article 22) + $143,238 fire contract (Article 19)
const FREE_ART = 274605;            // free cash for the lease-purchase article (Article 9)
const WASTE_RF = 236077;            // waste revolving fund for Article 9
const ENT_OP = 13334092;            // water $6,865,301 + sewer $4,799,291 + harbor $1,669,500 enterprise budgets (fees and harbor retained earnings)
const ENT_CAP = 2400000 + 2100000;  // Article 13: water and sewer construction from retained earnings
const L_BASE = 75652398, L_INC = 1891310, L_GROW = 260000; // FY27 limit build before the overrides (2026 State of the Town)
const OVR = 4296718, TRASH = 2186516; // override year one (Article 29) and the trash override's budget line

const REV = [
  {id:'res', t:'Property tax on homes', v:LEVY * RES},
  {id:'bus', t:'Property tax on businesses', v:LEVY * (1 - RES)},
  {id:'aid', t:'State aid', v:AID},
  {id:'loc', t:'Excise, meals and rooms tax, permits', v:LOCAL},
  {id:'ent', t:'Water, sewer and harbor fees and reserves', v:ENT_OP + ENT_CAP},
  {id:'free', t:'Free cash', v:FREE_OP + FREE_ART},
  {id:'othf', t:'Other town funds', v:XFER + WASTE_RF},
  {id:'exc', t:'Debt exclusions', v:DEBT}
];
const TOTAL = REV.reduce((a, d) => a + d.v, 0);
// excluded debt, by what the payment covers (Open Budget FY27 debt service lines)
const EXC = [
  {id:'xl', t:'Principal', v:7010000, note:'Paying down what was borrowed.'},
  {id:'xb', t:'Interest', v:3961016, note:'Interest on the town’s bonds.'}
];

// Money out
const SCHOOL_DEPT = 47620287, ESSEX = 749920, CHARTER = 2305546, CHOICE = 90034;
const BEN = 24817164;      // Other General Government: health insurance, pensions, Medicare, OPEB, stabilization, other insurance
const BEN_SCH = 12500000;  // the Finance Committee's allocation of those costs to school employees and retirees (Apr 6, 2026)
const BEN_TWN = BEN - BEN_SCH; // derived: the rest, town employees and retirees and other shared costs
const SCH = [
  {id:'mps', t:'Marblehead Public Schools', v:SCHOOL_DEPT},
  {id:'sben', t:'Benefits for school employees and retirees', v:BEN_SCH},
  {id:'est', t:'Essex North Shore Tech', v:ESSEX},
  {id:'chg', t:'Charter and choice charges', v:CHARTER + CHOICE}
];
const SCH_T = SCH.reduce((a, d) => a + d.v, 0);
const STATE_OTHER = 3004090 - CHARTER - CHOICE; // MBTA, mosquito control, RMV, regional planning and other state charges
const GROUPS = [
  {id:'g_saf', t:'Public safety', v:12552584},
  {id:'g_dpw', t:'Public works', v:7389156},
  {id:'g_gov', t:'Running the town', v:5595846},
  {id:'g_cul', t:'Library and recreation', v:2693719},
  {id:'g_hhs', t:'Health and human services', v:1077740},
  {id:'g_rsv', t:'Capital and reserve', v:1000000 + 373000 + STATE_OTHER, note:'New override capital funding $1.0M, the Finance Committee reserve fund $373K, and state charges such as the MBTA assessment.'},
  {id:'g_ben', t:'Town benefits', v:BEN_TWN, note:'Health insurance, pensions, Medicare and other shared costs not allocated to the schools. Includes $250K for stabilization and $97K for retiree health (OPEB) from the override.'}
];
const TWN_T = GROUPS.reduce((a, d) => a + d.v, 0);
const SVC = {
  g_saf:[['pol','Police',5415360,'Includes two new officers and a school resource officer from the override.'],['fire','Fire',6456205,'Includes four firefighters from the override and the new union contract.'],['bldg','Building inspections',676519],['oth','Sealer, animal inspector',4500]],
  g_dpw:[['curb','Curbside trash and recycling',2186516,'Paid by the trash override that passed June 9.'],['dpw','Public works',2838365],['waste','Waste department',1790344],['cem','Cemetery',468931],['snow','Snow and ice',105000]],
  g_gov:[['fin','Finance',2125453],['bldgs','Public buildings',701225],['sb','Select Board',790176],['cdp','Community development and planning',581657],['asr','Assessors',388003],['clerk','Town Clerk, elections',400202],['hr','Human resources',314480],['legal','Town Counsel',278000],['brd','Other boards',16650]],
  g_cul:[['lib','Abbot Public Library',1595790,'Includes $738K restored by the override.'],['rec','Recreation and parks',1088429],['mem','Memorial and Veterans Day',9500]],
  g_hhs:[['coa','Council on Aging',523548],['boh','Health',399320],['vet','Veterans’ services',154872]],
  g_rsv:[['cap','Capital funding (override)',1000000],['rfund','Reserve fund',373000],['st','State and regional charges',STATE_OTHER]],
  g_ben:[]
};
const ENT_W = 6865301, ENT_S = 4799291, ENT_H = 1669500;
const ART9 = 510682;
const UNMATCHED = TOTAL - SCH_T - TWN_T - DEBT - ENT_OP - ENT_CAP - ART9; // derived: revenue budget less itemized spending
const REST = [
  {id:'twn', t:'Town services', v:TWN_T},
  {id:'shr', t:'Debt payments', v:DEBT},
  {id:'fee', t:'Water, sewer and harbor', v:ENT_OP},
  {id:'once', t:'One-time and other', v:ENT_CAP + ART9 + UNMATCHED}
];
const REST_T = REST.reduce((a, d) => a + d.v, 0);

// ---------- the model: every node and flow of the diagram ----------
const pct = v => { const p = v / TOTAL * 100; return p < 1 ? (p < 0.5 ? 'under 1%' : '1%') : Math.round(p) + '%'; };
const mix = (t, k) => k >= 100 ? `var(${t})` : `color-mix(in oklab, var(${t}) ${k}%, var(--bg))`;
const col = c => c ? (c.startsWith('--') ? `var(${c})` : c) : 'var(--whole)';
function buildModel(){
  // school department by what it buys: our grouping of the FY27 Open Budget object codes (derived)
  const S_STAFF = 37078056, S_FAC = 4029403, S_BUS = 1235045, S_TUIT = 2283806, S_OTH = SCHOOL_DEPT - S_STAFF - S_FAC - S_BUS - S_TUIT;
  const OTHF_GEN = XFER, OTHF_ONE = WASTE_RF;
  const N = [
    {id:'i_c70', col:0, t:'Chapter 70 school aid', c:'--r3', note:'The state’s school funding formula.'},
    {id:'i_res', col:0, t:'Property tax on homes', c:'--r1', note:'Estimated from the fiscal 2026 residential share of the levy, 95.6%.'},
    {id:'i_bus', col:0, t:'Property tax on businesses', c:'--r2', note:'Commercial, industrial and business equipment.'},
    {id:'i_aid', col:0, t:'Other state aid', c:'--r3', note:'Unrestricted general aid $1.5M, charter tuition reimbursement $0.8M, and veterans’ and exemption aid.'},
    {id:'i_loc', col:0, t:'Excise, meals and rooms tax, permits', c:'--r4', note:'Motor vehicle excise, $3.5M, is the largest piece.'},
    {id:'i_ent', col:0, t:'Water, sewer and harbor', c:'--r5', note:'Water and sewer bills, harbor fees, and those funds’ reserves.'},
    {id:'i_free', col:0, t:'Free cash', c:'--r6', note:'Last year’s leftover money, certified at $6.1M.'},
    {id:'i_othf', col:0, t:'Other town funds', c:'--r9', note:'Light Department surplus $360K, transfers from the water, sewer and harbor funds, and the waste revolving fund.'},
    {id:'i_exc', col:0, t:'Debt exclusions', c:'--r7', note:'Taxes above the Proposition 2½ limit, voted for specific loans.'},
    {id:'p_c70', col:1, t:'State school aid, tied to schools', c:'--r3', note:'The state requires Marblehead to spend at least a set amount on its schools, so in practice Chapter 70 all goes there.'},
    {id:'p_gen', col:1, t:'General budget', c:'--whole', note:'Town Meeting decides how this is spent, within the Proposition 2½ limit.'},
    {id:'p_fee', col:1, t:'Water, sewer and harbor', c:'--r5', note:'Their fees and reserves stay with those services.'},
    {id:'p_one', col:1, t:'One-time money', c:'--r6', note:'Free cash and the waste revolving fund, spent by a separate Town Meeting vote on vehicles and equipment.'},
    {id:'p_exc', col:1, t:'Debt exclusions', c:'--r7', note:'Voted at the ballot for specific loans. They come off the bill when the loans are paid.'},
    {id:'o_sch', col:2, t:'Schools', c:'--s1', note:'The school department, school employees’ and retirees’ insurance and pensions, Essex Tech, and state charges for Marblehead students at charter and other public schools.'},
    {id:'o_twn', col:2, t:'Town services', c:'--t1', note:'Department budgets plus town employees’ and retirees’ insurance and pensions.'},
    {id:'o_cpa', col:2, t:'Debt payments', c:'--r8', note:'Excluded debt for town and school projects together. The town does not publish the split.'},
    {id:'o_fee', col:2, t:'Water, sewer and harbor', c:'--r5'},
    {id:'o_once', col:2, t:'One-time and other', c:'--r6'},
    {id:'d_sstaff', col:3, t:'School salaries', up:'o_sch', v:S_STAFF, note:'Teachers, aides, specialists, administrators and clerical staff. Custodians and bus drivers are counted with buildings and buses.'},
    {id:'d_sben', col:3, t:'School benefits', up:'o_sch', v:BEN_SCH, note:'Health insurance, pensions and other benefits for school employees and retirees: the Finance Committee’s April 2026 allocation of the town’s shared benefit lines.'},
    {id:'d_sfac', col:3, t:'School buildings', up:'o_sch', v:S_FAC, note:'Custodians, electricity, heat, water and building repairs.'},
    {id:'d_sbus', col:3, t:'Transportation', up:'o_sch', v:S_BUS, note:'Special education, athletic, foster and homeless transportation. Most regular busing is paid by family fees outside this budget.'},
    {id:'d_soth', col:3, t:'Out-of-district tuition', up:'o_sch', v:S_TUIT, note:'Collaboratives, private and residential schools, after $1.5M was prepaid from fiscal 2026 money.'},
    {id:'d_nvt', col:3, t:'Other school costs', up:'o_sch', v:S_OTH, note:'Supplies, software, Medicare, legal, contracted services and athletics.'},
    {id:'d_schg', col:3, t:'Tech, charter, choice', up:'o_sch', v:ESSEX + CHARTER + CHOICE, note:'Essex North Shore Agricultural and Technical School $750K; state charges for charter schools $2.3M and school choice $90K.'},
    ...GROUPS.map(d => ({id:'d_' + d.id, col:3, t:d.t, note:d.note || SVC[d.id].map(s => s[1]).join(', ') + '.', up:'o_twn', v:d.v})),
    {id:'d_cpad', col:3, t:'Principal', up:'o_cpa', v:7010000, note:'Paying down what was borrowed. Every dollar is excluded debt approved by voters.'},
    {id:'d_cpap', col:3, t:'Interest', up:'o_cpa', v:3961016},
    {id:'d_water', col:3, t:'Water', up:'o_fee', v:ENT_W, note:'Includes $4.2M for the state water authority (MWRA).'},
    {id:'d_storm', col:3, t:'Sewer', up:'o_fee', v:ENT_S, note:'Includes $2.3M for the South Essex Sewerage District.'},
    {id:'d_amb', col:3, t:'Harbor', up:'o_fee', v:ENT_H},
    {id:'d_cap', col:3, t:'Water and sewer construction', up:'o_once', v:ENT_CAP, note:'Article 13: $2.4M water, $2.1M sewer, from those funds’ retained earnings.'},
    {id:'d_arts', col:3, t:'Vehicles and equipment', up:'o_once', v:ART9, note:'Article 9 lease purchase.'},
    {id:'d_unm', col:3, t:'Not yet itemized', up:'o_once', v:UNMATCHED, note:'The revenue budget is larger than the spending we could itemize by this much. The fiscal 2027 tax recap, due after December 8, will settle it.'}
  ];
  const Mp = {}; N.forEach(n => Mp[n.id] = n);
  const FAM = {i_res:['--r1',100], i_bus:['--r1',80], i_aid:['--r1',64], i_loc:['--r1',52], i_c70:['--r3',100], i_ent:['--r5',100], i_free:['--r6',100], i_othf:['--r6',72], i_exc:['--r7',100],
    p_c70:['--r3',100], p_fee:['--r5',100], p_one:['--r6',100], p_exc:['--r7',100], o_sch:['--s1',100], o_twn:['--t1',100], o_cpa:['--r8',100], o_fee:['--r5',100], o_once:['--r6',100]};
  Object.entries(FAM).forEach(([id, [t, k]]) => Mp[id].c = mix(t, k));
  [['o_sch', '--s1'], ['o_twn', '--t1'], ['o_cpa', '--r8'], ['o_fee', '--r5'], ['o_once', '--r6']].forEach(([up, t]) => {
    const kids = N.filter(n => n.up === up); kids.forEach((n, i) => n.c = mix(t, Math.round(100 - i * (kids.length > 4 ? 11 : 15)))); });
  const L = [
    {s:'i_res', t:'p_gen', v:LEVY * RES}, {s:'i_bus', t:'p_gen', v:LEVY * (1 - RES)}, {s:'i_aid', t:'p_gen', v:AID - CH70}, {s:'i_loc', t:'p_gen', v:LOCAL},
    {s:'i_othf', t:'p_gen', v:OTHF_GEN, note:'The Light Department surplus and transfers from the water, sewer and harbor funds help balance the general budget.'},
    {s:'i_free', t:'p_gen', v:FREE_OP, note:'$5M of free cash reduces the tax rate; $143K pays the new fire contract.'},
    {s:'i_c70', t:'p_c70', v:CH70}, {s:'i_ent', t:'p_fee', v:ENT_OP + ENT_CAP}, {s:'i_free', t:'p_one', v:FREE_ART}, {s:'i_othf', t:'p_one', v:OTHF_ONE},
    {s:'i_exc', t:'p_exc', v:DEBT},
    {s:'p_gen', t:'o_sch', v:SCH_T - CH70}, {s:'p_gen', t:'o_twn', v:TWN_T},
    {s:'p_gen', t:'o_once', v:UNMATCHED},
    {s:'p_fee', t:'o_fee', v:ENT_OP}, {s:'p_fee', t:'o_once', v:ENT_CAP, note:'Water and sewer construction from retained earnings (Article 13).'},
    {s:'p_c70', t:'o_sch', v:CH70}, {s:'p_one', t:'o_once', v:ART9},
    {s:'p_exc', t:'o_cpa', v:DEBT, note:'All of Marblehead’s debt payments are excluded debt.'},
    ...N.filter(n => n.up).map(n => ({s:n.up, t:n.id, v:n.v}))
  ];
  L.forEach(l => { const a = Mp[l.s]; l.c = a.col === 0 ? a.c : a.col === 1 ? (a.id === 'p_gen' ? '--flow' : a.c) : a.c; });
  N.forEach(n => { const i = L.filter(l => l.t === n.id).reduce((a, l) => a + l.v, 0), o = L.filter(l => l.s === n.id).reduce((a, l) => a + l.v, 0); n.v = Math.max(i, o); });
  return {N, L, M:Mp};
}
window.LEDGER_BUDGET = {fm, fd, pct, mix, col, buildModel, TOTAL, LEVY, RES, REV, L_BASE, L_INC, L_GROW, OVR, TRASH, EXC, SCH, SCH_T, GROUPS, TWN_T, SVC, REST, REST_T, BEN, BEN_SCH, BEN_TWN, DEBT, CH70, UNMATCHED};
})();
