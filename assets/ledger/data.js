/* Marblehead Data: sources cited by the Budget basics page (footnotes.js numbers them from <sup class="fn" data-src="key">).
   Adapted, with permission, from Brendan Quinn's Westford Ledger (github.com/banquin/westford-ledger), assets/data.js. */
window.LEDGER = (() => {
const AR = 'https://github.com/agbaber/marblehead/releases/download/source-archive-v1/';
const S = {
  ob_rev: {t:'Town of Marblehead Open Budget, fiscal 2027 revenue budget, general fund (accessed Dec 4, 2026)', u:'https://townofmarblehead-ma-ob.budget.socrata.com/'},
  ob_exp: {t:'Town of Marblehead Open Budget, fiscal 2027 operating budget by department and line (export refreshed Nov 15, 2026)', u:'/data/operating_budget_FY27.csv'},
  sott: {t:'Town of Marblehead, 2026 State of the Town, Projected Revenues (p. 12)', u:AR + '2026_State_of_the_Town.pdf'},
  prop: {t:'Town of Marblehead, FY27 Proposed Budget (No Override), Feb 2026', u:AR + 'FY27_Proposed_Budget_No_Override.pdf'},
  atm: {t:'Annual Town Meeting, May 4, 2026: budget presentations, Articles 9, 13, 19, 22, 23 and 29 (AI transcript of the MHTV recording)', u:'/meetings/town-meeting-2026-05-04/'},
  levy: {t:'Massachusetts Division of Local Services, tax levy by class, fiscal 2026 (Marblehead 95.55% residential)', u:'/data/peer_tax_levies_by_class_FY22-26.csv'},
  avg: {t:'Override presentation, April 15, 2026: average home value $1,291,507, bill about $11,055, rate $8.56 (fiscal 2026)', u:'/data/2026-04-15_Override_Presentation_FINAL.txt'},
  elec: {t:'Town election, June 9, 2026, official results (Question 3, operating override; Question 4, trash override)', u:'/data/town_docs/elections/2026-06-09-town-election-official-results.txt'},
  debt: {t:'Marblehead Data, Town debt: every dollar of annual debt payments is voter-approved excluded debt', u:'/town-debt.html'},
  ovr: {t:'Massachusetts Division of Local Services, Proposition 2½ override history', u:'/data/dor_override_history_all.csv'},
  cpa: {t:'Massachusetts election statistics, 2002 Marblehead question on the Community Preservation Act', u:'https://electionstats.state.ma.us/ballot_questions/view/6502/'},
  dese: {t:'Massachusetts Department of Elementary and Secondary Education, per-pupil expenditure, Marblehead', u:'/data/marblehead_per_pupil.csv'},
  pkt: {t:'Marblehead Public Schools, FY27 budget packet, School Committee, Feb 5, 2026', u:'/data/schools/sc-meetings-fy26/agenda-and-materials-2-5-2026-fy27-budget-packet.txt'},
  ar25: {t:'Town of Marblehead, 2025 Annual Town Report (Fire Department; Joint Dispatch Communications Center)', u:'/data/town_docs/annual_reports/Annual-Report-2025.txt'},
  tracker: {t:'Marblehead Data, Override tracker', u:'/override-tracker.html'},
  fincom: {t:'Finance Committee, April 6, 2026: about $12.5M of other general government costs relate to school employees and retirees (AI transcript of the MHTV recording, 1:42:45)', u:'/meetings/finance-committee-2026-04-06/'},
  rate: {t:'Marblehead Independent, "Board to set tax rate Dec. 8," Nov 2, 2026', u:'https://www.marbleheadindependent.com/board-to-set-tax-rate-dec-8/'}
};
return {S};
})();
