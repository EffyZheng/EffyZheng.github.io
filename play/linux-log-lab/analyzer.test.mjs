import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeLogs, SAMPLE_LOGS } from './analyzer.mjs';

test('parses quoted values and builds deterministic summaries', () => {
  const result = analyzeLogs(SAMPLE_LOGS);
  assert.equal(result.validCount, 6);
  assert.equal(result.invalid.length, 0);
  assert.deepEqual(result.byLevel, [['info', 2], ['warning', 2], ['critical', 1], ['error', 1]]);
  assert.deepEqual(result.byService, [['auth', 2], ['web', 2], ['database', 1], ['storage', 1]]);
  assert.equal(result.failedLogins, 2);
  assert.equal(result.filtered[0].message, 'GET /projects 200');
});

test('filters by level, service and case-insensitive content query', () => {
  const result = analyzeLogs(SAMPLE_LOGS, { level: 'warning', service: 'AUTH', query: 'SAMPLE' });
  assert.equal(result.filtered.length, 1);
  assert.equal(result.filtered[0].event, 'login_failed');
  assert.equal(result.failedLogins, 1);
});

test('service filtering matches a case-insensitive substring', () => {
  const result = analyzeLogs(SAMPLE_LOGS, { service: 'AUTH' });
  assert.equal(result.filtered.length, 2);
  assert.ok(result.filtered.every(record => record.service === 'auth'));
});

test('reports malformed, missing, duplicate, unknown-level and invalid-date lines', () => {
  const input = [
    'timestamp=2026-01-01T00:00:00Z level=info service=web host=a event=ok',
    'timestamp=bad level=info service=web host=a event=ok',
    'timestamp=2026-01-01T00:00:00Z level=trace service=web host=a event=ok',
    'timestamp=2026-01-01T00:00:00Z level=info service=web host=a',
    'timestamp=2026-01-01T00:00:00Z level=info service=web service=api host=a event=ok',
    'timestamp=2026-01-01T00:00:00Z level=info service=web host=a event=ok stray',
  ].join('\n');
  const result = analyzeLogs(input);
  assert.equal(result.validCount, 1);
  assert.equal(result.invalid.length, 5);
  assert.deepEqual(result.invalid.map(item => item.line), [2, 3, 4, 5, 6]);
});

test('ignores blank lines and handles empty input', () => {
  assert.equal(analyzeLogs('\n  \n').totalLines, 0);
  assert.equal(analyzeLogs('\n  \n').filtered.length, 0);
});

test('enforces type and input-size limits', () => {
  assert.throws(() => analyzeLogs(null), TypeError);
  assert.throws(() => analyzeLogs('x'.repeat(200_001)), RangeError);
  assert.throws(() => analyzeLogs(Array(1002).fill('').join('\n')), RangeError);
});
