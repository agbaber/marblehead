#!/usr/bin/env node
// Staleness check for the live FY checkbook (_data/checkbook.json on main).
//
// Two independent signals, either one trips the alert:
//
//   1. Newest transaction too old. `as_of` is the latest payment date in
//      the Town portal export. The portal posts new warrants a few times a
//      week; Aug-Nov 2026 the longest gap between as_of advances was 5
//      days (weekends + holidays). Alert past 10.
//   2. Data stopped landing on main. The town sometimes posts future-dated
//      warrants (Dec 4 2026 export carried 698 payments dated Dec 9), which
//      would hide a frozen pipeline from signal 1 for days. So also alert
//      when the last commit that touched _data/checkbook.json is more than
//      7 days old. This is the failure mode of Nov 17 - Dec 4 2026: the
//      portal was current, but every refresh PR failed the required smoke
//      check and never merged.
//
// Usage (CI): node scripts/ci/checkbook_staleness.mjs
//   Reads _data/checkbook.json, asks the GitHub API for the last commit
//   touching it on main, prints a summary, and writes `stale`, `reasons`
//   and `as_of` to $GITHUB_OUTPUT.

import { readFileSync, appendFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const MAX_DATA_AGE_DAYS = 10;
export const MAX_LANDED_AGE_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

// Whole days between two dates, compared as UTC calendar days.
export function daysBetween(earlier, later) {
  const a = Date.UTC(earlier.getUTCFullYear(), earlier.getUTCMonth(), earlier.getUTCDate());
  const b = Date.UTC(later.getUTCFullYear(), later.getUTCMonth(), later.getUTCDate());
  return Math.round((b - a) / DAY_MS);
}

export function assess({ asOf, lastLandedAt, now,
  maxDataAgeDays = MAX_DATA_AGE_DAYS, maxLandedAgeDays = MAX_LANDED_AGE_DAYS }) {
  const reasons = [];
  const dataAge = daysBetween(new Date(`${asOf}T00:00:00Z`), now);
  if (dataAge > maxDataAgeDays) {
    reasons.push(`Newest transaction on the live site is ${asOf}, ${dataAge} days old ` +
      `(expected cadence: a few posts a week; alert threshold ${maxDataAgeDays} days).`);
  }
  let landedAge = null;
  if (lastLandedAt) {
    landedAge = daysBetween(new Date(lastLandedAt), now);
    if (landedAge > maxLandedAgeDays) {
      reasons.push(`No checkbook data has merged to main since ${lastLandedAt.slice(0, 10)}, ` +
        `${landedAge} days ago (alert threshold ${maxLandedAgeDays} days). ` +
        `Check the open bot/checkbook-refresh PR and its required checks.`);
    }
  } else {
    reasons.push('Could not find the last commit touching _data/checkbook.json on main.');
  }
  return { stale: reasons.length > 0, reasons, dataAge, landedAge };
}

function lastLandedCommitDate(repo) {
  const out = execFileSync('gh', ['api',
    `repos/${repo}/commits?sha=main&path=_data/checkbook.json&per_page=1`,
    '--jq', '.[0].commit.committer.date'], { encoding: 'utf8' }).trim();
  return out || null;
}

function main() {
  const repo = process.env.GITHUB_REPOSITORY || 'agbaber/marblehead';
  const { as_of: asOf } = JSON.parse(readFileSync('_data/checkbook.json', 'utf8'));
  const lastLandedAt = lastLandedCommitDate(repo);
  const result = assess({ asOf, lastLandedAt, now: new Date() });
  console.log(`as_of=${asOf} (age ${result.dataAge}d), last landed=${lastLandedAt} ` +
    `(age ${result.landedAge}d), stale=${result.stale}`);
  for (const r of result.reasons) console.log(`  - ${r}`);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT,
      `stale=${result.stale}\nas_of=${asOf}\nreasons<<EOF\n` +
      result.reasons.map((r) => `- ${r}`).join('\n') + '\nEOF\n');
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
