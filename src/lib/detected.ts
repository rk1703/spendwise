import type { Category, Transaction, TransactionType } from './types';

/** The transaction form's values, when the user changed a detected payment before adding it. */
export type DetectedEdit = Omit<Transaction, 'id'>;

/** The user's own name and category for a shop, used the next time it is detected. */
export interface MerchantRule {
  name: string;
  categoryId: string;
  categoryName: string;
}

/** A payment the Android app read from an SMS or notification. */
export interface DetectedPayment {
  id: number;
  key: string;
  amountPaise: number;
  type: TransactionType;
  merchant: string | null;
  name: string | null;
  categoryId: string;
  time: number;
  status: 'pending' | 'added';
  edited: string | null;
}

/** Fixed per payment, so saving again after a lost connection rewrites the same document. */
export const transactionId = (p: DetectedPayment) => `detected-${p.key}`;

export function toTransaction(p: DetectedPayment, categories: Category[]): Omit<Transaction, 'id'> {
  if (p.edited) return JSON.parse(p.edited) as DetectedEdit;
  return {
    description: p.name || (p.type === 'income' ? 'Payment received' : 'Payment'),
    amount: p.amountPaise / 100,
    date: new Date(p.time).toISOString(),
    // The category may have been deleted since the phone learned it.
    categoryId: categories.some(c => c.id === p.categoryId) ? p.categoryId : 'other',
    type: p.type,
  };
}

/** Must match PaymentParser.merchantKey in the Android app. */
export function merchantKey(merchant: string | null): string | null {
  return merchant?.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toUpperCase() || null;
}

/** What to remember when the user corrected a payment, or null when the name and category were right. */
export function ruleFromEdit(p: DetectedPayment, edit: DetectedEdit, categories: Category[]): { key: string; rule: MerchantRule } | null {
  const key = merchantKey(p.merchant);
  const before = toTransaction({ ...p, edited: null }, categories);
  if (!key || (before.description === edit.description && before.categoryId === edit.categoryId)) return null;
  const categoryName = categories.find(c => c.id === edit.categoryId)?.name ?? 'Other';
  return { key, rule: { name: edit.description, categoryId: edit.categoryId, categoryName } };
}
