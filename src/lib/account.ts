import type { Category } from './types';

/** Identity fields for a split-group member. Firestore rejects `undefined`, so absent fields are omitted. */
export function memberProfile(user: { uid: string; displayName: string | null; email: string | null }) {
  return {
    uid: user.uid,
    ...(user.displayName ? { displayName: user.displayName } : {}),
    ...(user.email ? { email: user.email } : {}),
  };
}

/** Where to go after signing in. Only paths inside this app are allowed. */
export function safeNextPath(next: string | null, fallback = '/dashboard'): string {
  if (!next || !next.startsWith('/')) return fallback;
  try {
    const base = 'http://app.invalid';
    const url = new URL(next, base);
    if (url.origin !== base || url.pathname.startsWith('//')) return fallback;
    if (url.pathname === '/login' || url.pathname === '/signup') return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}

export function missingDefaultCategories(existing: Category[], defaults: Category[]): Category[] {
  const ids = new Set(existing.map(c => c.id));
  return defaults.filter(d => !ids.has(d.id));
}
