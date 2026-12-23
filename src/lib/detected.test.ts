import test from 'node:test';
import assert from 'node:assert/strict';
import { merchantKey, ruleFromEdit, toTransaction, transactionId, type DetectedPayment } from './detected';
import type { Category } from './types';

const categories: Category[] = [
  { id: 'food', name: 'Food', icon: 'x' },
  { id: 'transport', name: 'Transportation', icon: 'x' },
  { id: 'other', name: 'Other', icon: 'x' },
];
const payment: DetectedPayment = {
  id: 1, key: 'abc', amountPaise: 34050, type: 'expense', merchant: 'SHARMA KIRANA', name: 'SHARMA KIRANA',
  categoryId: 'food', time: Date.UTC(2026, 11, 24), status: 'added', edited: null,
};

test('a detected payment becomes a transaction in rupees', () => {
  assert.deepEqual(toTransaction(payment, categories), {
    description: 'SHARMA KIRANA', amount: 340.5, date: '2026-12-24T00:00:00.000Z', categoryId: 'food', type: 'expense',
  });
  assert.equal(transactionId(payment), 'detected-abc');
});

test('a deleted category and a missing name still save', () => {
  const t = toTransaction({ ...payment, categoryId: 'gone', name: null }, categories);
  assert.equal(t.categoryId, 'other');
  assert.equal(t.description, 'Payment');
});

test('the edited form wins', () => {
  const edit = { ...toTransaction(payment, categories), amount: 300 };
  assert.deepEqual(toTransaction({ ...payment, edited: JSON.stringify(edit) }, categories), edit);
});

test('only a changed name or category is remembered', () => {
  const same = toTransaction(payment, categories);
  assert.equal(ruleFromEdit(payment, { ...same, amount: 1 }, categories), null);
  assert.equal(ruleFromEdit({ ...payment, merchant: null, name: null }, { ...same, description: 'x' }, categories), null);
  assert.deepEqual(ruleFromEdit(payment, { ...same, description: 'Corner shop', categoryId: 'transport' }, categories), {
    key: 'SHARMA KIRANA', rule: { name: 'Corner shop', categoryId: 'transport', categoryName: 'Transportation' },
  });
});

test('merchant keys ignore punctuation and cannot break a Firestore path', () => {
  assert.equal(merchantKey('Sharma  Kirana.'), 'SHARMA KIRANA');
  assert.equal(merchantKey('a/b@oksbi'), 'A B OKSBI');
  assert.equal(merchantKey('--'), null);
});
