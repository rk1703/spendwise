import test from 'node:test';
import assert from 'node:assert/strict';
import { memberProfile, missingDefaultCategories, safeNextPath } from './account';

test('memberProfile omits fields the account does not have', () => {
  assert.deepEqual(memberProfile({ uid: 'u1', displayName: null, email: 'a@example.com' }), { uid: 'u1', email: 'a@example.com' });
  assert.deepEqual(memberProfile({ uid: 'u1', displayName: 'Asha', email: null }), { uid: 'u1', displayName: 'Asha' });
});

test('safeNextPath keeps invite links intact', () => {
  assert.equal(safeNextPath('/split/join?g=abc&i=def'), '/split/join?g=abc&i=def');
});

test('safeNextPath falls back for missing, external and auth-page targets', () => {
  for (const bad of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', '/.//evil.example', 'javascript:alert(1)', '/login?next=/x', '/signup']) {
    assert.equal(safeNextPath(bad), '/dashboard', String(bad));
  }
});

test('missingDefaultCategories adds absent defaults without touching edited ones', () => {
  const defaults = [{ id: 'food', name: 'Food', icon: 'Utensils' }, { id: 'other', name: 'Other', icon: 'Tags' }];
  const existing = [{ id: 'food', name: 'Khana', icon: 'Coffee' }];
  assert.deepEqual(missingDefaultCategories(existing, defaults), [defaults[1]]);
});
