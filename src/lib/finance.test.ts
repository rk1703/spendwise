import test from 'node:test';
import assert from 'node:assert/strict';
import { aiSpendingSummary, isInMonth, monthlyExpenseTrend, summarizeTransactions } from './finance';
import type { Transaction } from './types';

const tx = (date: Date, amount: number, type: Transaction['type'] = 'expense'): Transaction => ({
  id: String(Math.random()), date: date.toISOString(), description: 'x', amount, categoryId: 'food', type,
});

test('isInMonth includes the whole last day of the month', () => {
  const december = new Date(2026, 11, 5);
  assert.equal(isInMonth(new Date(2026, 11, 31, 0, 0).toISOString(), december), true);
  assert.equal(isInMonth(new Date(2026, 11, 31, 23, 59, 59).toISOString(), december), true);
});

test('isInMonth excludes neighbouring months and the same month of another year', () => {
  const december = new Date(2026, 11, 5);
  assert.equal(isInMonth(new Date(2026, 10, 30, 23, 59).toISOString(), december), false);
  assert.equal(isInMonth(new Date(2027, 0, 1).toISOString(), december), false);
  assert.equal(isInMonth(new Date(2025, 11, 31).toISOString(), december), false);
});

test('monthlyExpenseTrend keeps the same month of different years apart', () => {
  const trend = monthlyExpenseTrend([
    tx(new Date(2026, 11, 2), 50),
    tx(new Date(2025, 11, 2), 100),
    tx(new Date(2026, 11, 31, 18), 25),
    tx(new Date(2026, 11, 3), 999, 'income'),
  ], 6);
  assert.deepEqual(trend, [{ month: 'Dec 25', total: 100 }, { month: 'Dec 26', total: 75 }]);
});

test('monthlyExpenseTrend returns only the latest months, oldest first', () => {
  const trend = monthlyExpenseTrend([0, 1, 2, 3].map(m => tx(new Date(2026, m, 1), m + 1)), 2);
  assert.deepEqual(trend.map(t => t.month), ['Mar 26', 'Apr 26']);
});

test('summarizeTransactions separates income from expenses', () => {
  const day = new Date(2026, 11, 1);
  assert.deepEqual(
    summarizeTransactions([tx(day, 1000, 'income'), tx(day, 300), tx(day, 200)]),
    { income: 1000, expenses: 500, net: 500 },
  );
  assert.deepEqual(summarizeTransactions([]), { income: 0, expenses: 0, net: 0 });
});

test('aiSpendingSummary sends totals by category name and no descriptions', () => {
  const secret = { ...tx(new Date(2026, 11, 3), 40), description: 'private note' };
  const summary = aiSpendingSummary([secret, tx(new Date(2026, 11, 31, 20), 60), tx(new Date(2026, 11, 1), 500, 'income')], () => 'Food');
  assert.deepEqual(summary, [{ month: '2026-12', currency: 'INR', income: 500, expenses: 100, expensesByCategory: { Food: 100 } }]);
  assert.equal(JSON.stringify(summary).includes('private note'), false);
});
