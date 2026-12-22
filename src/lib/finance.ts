import { format, isSameMonth } from 'date-fns';
import type { Transaction } from './types';

/** True when an ISO date falls in the same local calendar month (and year) as `reference`. */
export function isInMonth(isoDate: string, reference: Date): boolean {
  return isSameMonth(new Date(isoDate), reference);
}

export function summarizeTransactions(transactions: Transaction[]) {
  let income = 0;
  let expenses = 0;
  for (const t of transactions) {
    if (t.type === 'income') income += Number(t.amount);
    else expenses += Number(t.amount);
  }
  return { income, expenses, net: income - expenses };
}

/** Expense totals for the latest `limit` months that have expenses, oldest first. */
export function monthlyExpenseTrend(transactions: Transaction[], limit: number) {
  const totals = new Map<string, { month: string; total: number }>();
  for (const t of transactions) {
    if (t.type !== 'expense') continue;
    const date = new Date(t.date);
    const key = format(date, 'yyyy-MM');
    const entry = totals.get(key) ?? { month: format(date, 'MMM yy'), total: 0 };
    entry.total += t.amount;
    totals.set(key, entry);
  }
  return [...totals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-limit)
    .map(([, entry]) => entry);
}

/**
 * Month-by-month totals for the AI features. Deliberately leaves out descriptions
 * and individual transactions so they are never sent to the AI provider.
 */
export function aiSpendingSummary(transactions: Transaction[], categoryName: (id: string) => string, maxMonths = 12) {
  const months = new Map<string, { income: number; expenses: number; expensesByCategory: Record<string, number> }>();
  for (const t of transactions) {
    const key = format(new Date(t.date), 'yyyy-MM');
    const m = months.get(key) ?? { income: 0, expenses: 0, expensesByCategory: {} };
    if (t.type === 'income') {
      m.income += t.amount;
    } else {
      const name = categoryName(t.categoryId);
      m.expenses += t.amount;
      m.expensesByCategory[name] = (m.expensesByCategory[name] ?? 0) + t.amount;
    }
    months.set(key, m);
  }
  return [...months.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-maxMonths)
    .map(([month, totals]) => ({ month, currency: 'INR', ...totals }));
}
