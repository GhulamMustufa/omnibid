import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAdminEmails,
  isAdminEmail,
  validateFreeLimit,
  effectiveDailyLimit,
  bonusForToday,
  estimatedAiCostUsd,
  BLOCKED_MESSAGE,
} from '../src/lib/admin';
import { freeChecksState, limitReachedMessage } from '../src/lib/freeLimit';

test('admin emails: comma list, spaces and case do not matter', () => {
  assert.deepEqual(parseAdminEmails(' A@x.com, b@y.com '), ['a@x.com', 'b@y.com']);
  assert.equal(isAdminEmail('a@X.com', 'a@x.com,b@y.com'), true);
  assert.equal(isAdminEmail('c@z.com', 'a@x.com'), false);
});

test('admin emails: no env set = nobody is admin (safe default)', () => {
  assert.deepEqual(parseAdminEmails(undefined), []);
  assert.deepEqual(parseAdminEmails(''), []);
  assert.equal(isAdminEmail('a@x.com', undefined), false);
  assert.equal(isAdminEmail(null, 'a@x.com'), false);
  assert.equal(isAdminEmail(undefined, 'a@x.com'), false);
});

test('free limit setting: only whole numbers 1 to 100', () => {
  assert.equal(validateFreeLimit(5), 5);
  assert.equal(validateFreeLimit('10'), 10);
  assert.equal(validateFreeLimit(1), 1);
  assert.equal(validateFreeLimit(100), 100);
  assert.equal(validateFreeLimit(0), null);
  assert.equal(validateFreeLimit(101), null);
  assert.equal(validateFreeLimit(-3), null);
  assert.equal(validateFreeLimit(2.5), null);
  assert.equal(validateFreeLimit('abc'), null);
  assert.equal(validateFreeLimit(null), null);
});

test('bonus checks: only count on the day they were given (UTC)', () => {
  const today = new Date('2026-12-22T10:00:00Z');
  assert.equal(bonusForToday({ bonusChecks: 5, bonusDate: '2026-12-22' }, today), 5);
  assert.equal(bonusForToday({ bonusChecks: 5, bonusDate: '2026-12-21' }, today), 0);
  assert.equal(bonusForToday(null, today), 0);
  assert.equal(effectiveDailyLimit(5, 5), 10);
  assert.equal(effectiveDailyLimit(5, 0), 5);
});

test('dynamic limit flows into free checks state and message', () => {
  const state = freeChecksState(7, new Date('2026-12-22T10:00:00Z'), 10);
  assert.equal(state.limit, 10);
  assert.equal(state.remaining, 3);
  assert.equal(state.limitReached, false);
  assert.match(limitReachedMessage(10), /10 free checks/);
  // Default stays 5 when no setting given.
  assert.equal(freeChecksState(0).limit, 5);
});

test('estimated AI cost: checks x $0.007, labelled estimate', () => {
  assert.equal(estimatedAiCostUsd(0), 0);
  assert.equal(estimatedAiCostUsd(100), 0.7);
});

test('blocked message is friendly and plain', () => {
  assert.match(BLOCKED_MESSAGE, /paused/);
});
