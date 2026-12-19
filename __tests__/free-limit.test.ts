import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FREE_DAILY_LIMIT,
  startOfUtcDay,
  nextUtcMidnight,
  freeChecksState,
  freeChecksLabel,
  limitReachedMessage,
  countsTowardFreeLimit,
  tryStartCheck,
  finishCheck,
} from '../src/lib/freeLimit';

test('limit is 5 free checks a day', () => {
  assert.equal(FREE_DAILY_LIMIT, 5);
});

test('day window is UTC midnight, resets next UTC midnight', () => {
  const now = new Date('2026-12-19T18:39:00+08:00'); // 10:39 UTC
  assert.equal(startOfUtcDay(now).toISOString(), '2026-12-19T00:00:00.000Z');
  assert.equal(nextUtcMidnight(now).toISOString(), '2026-12-20T00:00:00.000Z');
  // Edge: exactly midnight starts a fresh day.
  const midnight = new Date('2026-12-20T00:00:00.000Z');
  assert.equal(startOfUtcDay(midnight).toISOString(), '2026-12-20T00:00:00.000Z');
  assert.equal(nextUtcMidnight(midnight).toISOString(), '2026-12-21T00:00:00.000Z');
  // Edge: 23:59 UTC still same day, resets in 1 minute.
  const late = new Date('2026-12-19T23:59:00.000Z');
  assert.equal(startOfUtcDay(late).toISOString(), '2026-12-19T00:00:00.000Z');
});

test('remaining count never goes below zero', () => {
  assert.deepEqual(
    (({ limit, used, remaining, limitReached }) => ({ limit, used, remaining, limitReached }))(freeChecksState(0)),
    { limit: 5, used: 0, remaining: 5, limitReached: false },
  );
  assert.equal(freeChecksState(3).remaining, 2);
  assert.equal(freeChecksState(5).remaining, 0);
  assert.equal(freeChecksState(5).limitReached, true);
  assert.equal(freeChecksState(99).remaining, 0);
  assert.equal(freeChecksState(-2).remaining, 5);
});

test('easy-words label shows how many are left today', () => {
  assert.equal(freeChecksLabel(5), '5 free checks left today');
  assert.equal(freeChecksLabel(3), '3 free checks left today');
  assert.equal(freeChecksLabel(1), '1 free check left today');
  assert.equal(freeChecksLabel(0), 'No free checks left today');
});

test('limit message is friendly and points to waitlist, no jargon', () => {
  const msg = limitReachedMessage();
  assert.match(msg, /5 free checks/);
  assert.match(msg, /tomorrow/i);
  assert.match(msg, /waitlist/i);
  assert.doesNotMatch(msg, /429|quota|rate limit/i);
});

test('only finished checks count — failed or pending do not', () => {
  assert.equal(countsTowardFreeLimit('DECIDED'), true);
  assert.equal(countsTowardFreeLimit('FAILED'), false);
  assert.equal(countsTowardFreeLimit('PENDING'), false);
  assert.equal(countsTowardFreeLimit('EVALUATING'), false);
  assert.equal(countsTowardFreeLimit(undefined), false);
  assert.equal(countsTowardFreeLimit(null), false);
});

test('double-tap: second check for same user is blocked until first finishes', () => {
  assert.equal(tryStartCheck('user-a'), true);
  assert.equal(tryStartCheck('user-a'), false); // double-tap
  assert.equal(tryStartCheck('user-b'), true); // other user unaffected
  finishCheck('user-a');
  assert.equal(tryStartCheck('user-a'), true);
  finishCheck('user-a');
  finishCheck('user-b');
  finishCheck('never-started'); // must not throw
});
