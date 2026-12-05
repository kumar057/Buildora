import test from 'node:test';
import assert from 'node:assert/strict';
import { breakdown, estimate } from '../src/lib/cost.js';
import { toCsv } from '../src/lib/csv.js';
import { compareQuotes, fromBackup, load } from '../src/lib/workspace.js';

test('estimate', () => {
  assert.equal(estimate(1000, 2000), 2000000);
  assert.equal(estimate(1500, 2200, 2, 5), 6930000);
  assert.equal(breakdown(100).reduce((s, p) => s + p.amount, 0), 100);
});

test('invalid input', () => {
  assert.throws(() => estimate(-1, 2000));
  assert.throws(() => estimate(1, NaN));
});

test('CSV escapes quotes and formulas', () => {
  assert.equal(toCsv(['a'], [['=1+1'], ['say "hi"']]), '"a"\r\n"\'=1+1"\r\n"say ""hi"""');
});

test('original release data is migrated', () => {
  const old = { 'buildora-expenses': [{ expenseName: 'Cement', expenseAmount: '500', expenseCategory: 'Materials' }], 'buildora-projects': [{ name: 'Home', stage: 'Structure' }] };
  const restored = fromBackup(old);
  assert.equal(restored.expenses[0].amount, 500);
  assert.equal(restored.projects[0].progress, 50);
  const local = load({ getItem: (k) => (old[k] ? JSON.stringify(old[k]) : null) });
  assert.equal(local.expenses[0].name, 'Cement');
});

test('damaged storage and empty backups are safe', () => {
  assert.deepEqual(load({ getItem: () => '{bad' }).projects, []);
  assert.equal(fromBackup(undefined), null);
});

test('quotes are compared per item', () => {
  const [group] = compareQuotes([{ item: 'Steel', amount: 9 }, { item: 'steel', amount: 4 }]);
  assert.equal(group.quotes[0].amount, 4);
  assert.equal(group.spread, 5);
});
