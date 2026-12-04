import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assess, daysBetween } from './checkbook_staleness.mjs';

const now = new Date('2026-12-04T19:00:00Z');

test('daysBetween counts UTC calendar days', () => {
  assert.equal(daysBetween(new Date('2026-11-12T00:00:00Z'), now), 22);
  assert.equal(daysBetween(new Date('2026-12-09T00:00:00Z'), now), -5);
});

test('fresh data that landed recently is not stale', () => {
  const r = assess({ asOf: '2026-12-01', lastLandedAt: '2026-12-03T12:50:00Z', now });
  assert.equal(r.stale, false);
  assert.deepEqual(r.reasons, []);
});

test('the Nov 17 - Dec 4 2026 wedge trips both signals', () => {
  const r = assess({ asOf: '2026-11-12', lastLandedAt: '2026-11-13T18:10:00Z', now });
  assert.equal(r.stale, true);
  assert.equal(r.reasons.length, 2);
  assert.match(r.reasons[0], /2026-11-12, 22 days old/);
  assert.match(r.reasons[1], /since 2026-11-13, 21 days ago/);
});

test('a future-dated as_of cannot mask a frozen pipeline', () => {
  const r = assess({ asOf: '2026-12-09', lastLandedAt: '2026-11-25T18:00:00Z',
    now: new Date('2026-12-04T19:00:00Z') });
  assert.equal(r.stale, true);
  assert.equal(r.reasons.length, 1);
  assert.match(r.reasons[0], /No checkbook data has merged/);
});

test('a normal 5-day upstream gap (weekend + holiday) does not alert', () => {
  const r = assess({ asOf: '2026-11-26', lastLandedAt: '2026-11-27T19:40:00Z',
    now: new Date('2026-12-01T19:00:00Z') });
  assert.equal(r.stale, false);
});

test('thresholds are exclusive: exactly 10 / 7 days old is still fine', () => {
  const r = assess({ asOf: '2026-11-24', lastLandedAt: '2026-11-27T01:00:00Z', now });
  assert.equal(r.dataAge, 10);
  assert.equal(r.landedAge, 7);
  assert.equal(r.stale, false);
});

test('missing commit info is reported, not ignored', () => {
  const r = assess({ asOf: '2026-12-01', lastLandedAt: null, now });
  assert.equal(r.stale, true);
});
