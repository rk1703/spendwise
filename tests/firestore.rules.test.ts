// Runs against the local Firestore emulator only: npm run test:rules
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  addDoc, arrayUnion, collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore,
  query, runTransaction, setDoc, setLogLevel, Timestamp, updateDoc, where, writeBatch, type Firestore,
} from 'firebase/firestore';

setLogLevel('silent');
const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '').split(':');
assert.ok(host && port, 'Start these tests with: npm run test:rules');

const apps: FirebaseApp[] = [];
function connect(token: string | { sub: string } | undefined): Firestore {
  const app = initializeApp({ projectId: 'demo-spendwise', apiKey: 'x' }, randomUUID());
  apps.push(app);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, host, Number(port), token ? { mockUserToken: token } : {});
  return db;
}
const admin = connect('owner'); // bypasses rules, for test setup only
const owner = connect({ sub: 'owner-uid' });
const guest = connect({ sub: 'guest-uid' });
const other = connect({ sub: 'other-uid' });
const signedOut = connect(undefined);
after(() => Promise.all(apps.map(deleteApp)));

const denied = (p: Promise<unknown>) =>
  assert.rejects(p, (e: { code?: string }) => { assert.equal(e.code, 'permission-denied'); return true; });
const inDays = (n: number) => Timestamp.fromMillis(Date.now() + n * 86_400_000);
const inviteData = (over = {}) => ({ createdAt: 'now', createdByUid: 'owner-uid', expiresAt: inDays(7), revoked: false, ...over });

// The next two helpers make the same writes as AppContext.
async function createGroup(): Promise<string> {
  const ref = doc(collection(owner, 'splitGroups'));
  const batch = writeBatch(owner);
  batch.set(ref, { name: 'Trip', ownerUid: 'owner-uid', memberUids: ['owner-uid'], createdAt: 'now' });
  batch.set(doc(owner, 'splitGroups', ref.id, 'members', 'owner-uid'), { uid: 'owner-uid', role: 'owner', joinedAt: 'now' });
  await batch.commit();
  return ref.id;
}
const join = (db: Firestore, uid: string, groupId: string, inviteId: string) =>
  runTransaction(db, async tx => {
    await tx.get(doc(db, 'splitGroups', groupId, 'invites', inviteId));
    tx.set(doc(db, 'splitGroups', groupId, 'members', uid), { uid, role: 'member', inviteId, joinedAt: 'now' });
    tx.update(doc(db, 'splitGroups', groupId), { memberUids: arrayUnion(uid) });
  });
async function groupWithInvite(over = {}) {
  const groupId = await createGroup();
  await setDoc(doc(admin, 'splitGroups', groupId, 'invites', 'inv'), inviteData(over));
  return groupId;
}
const addExpense = (db: Firestore, uid: string, groupId: string) =>
  addDoc(collection(db, 'splitGroups', groupId, 'expenses'), { description: 'Tea', amount: 20, createdByUid: uid });

test('normal flow: create, invite, join, add expenses', async () => {
  const groupId = await createGroup();
  await setDoc(doc(owner, 'splitGroups', groupId, 'invites', 'inv'), inviteData());
  await join(guest, 'guest-uid', groupId, 'inv');
  await addExpense(guest, 'guest-uid', groupId);
  const groups = await getDocs(query(collection(guest, 'splitGroups'), where('memberUids', 'array-contains', 'guest-uid')));
  assert.ok(groups.docs.some(d => d.id === groupId));
  assert.equal((await getDocs(collection(owner, 'splitGroups', groupId, 'expenses'))).size, 1);
  assert.equal((await getDocs(collection(guest, 'splitGroups', groupId, 'members'))).size, 2);
});

test('a second person can join with the same invite', async () => {
  const groupId = await groupWithInvite();
  await join(guest, 'guest-uid', groupId, 'inv');
  await join(other, 'other-uid', groupId, 'inv');
  assert.deepEqual((await getDoc(doc(owner, 'splitGroups', groupId))).data()?.memberUids, ['owner-uid', 'guest-uid', 'other-uid']);
});

test('cannot create your own membership without an invite', async () => {
  const groupId = await createGroup();
  const me = doc(guest, 'splitGroups', groupId, 'members', 'guest-uid');
  await denied(setDoc(me, { uid: 'guest-uid', role: 'member' }));
  await denied(setDoc(me, { uid: 'guest-uid', role: 'owner' }));
  await denied(join(guest, 'guest-uid', groupId, 'made-up'));
});

test('cannot add yourself to memberUids alone', async () => {
  const groupId = await groupWithInvite();
  await denied(updateDoc(doc(guest, 'splitGroups', groupId), { memberUids: arrayUnion('guest-uid') }));
});

test('cannot create only the member doc, even with a valid invite', async () => {
  const groupId = await groupWithInvite();
  await denied(setDoc(doc(guest, 'splitGroups', groupId, 'members', 'guest-uid'), { uid: 'guest-uid', role: 'member', inviteId: 'inv' }));
});

test('expired, revoked and old-format invites are refused', async () => {
  for (const over of [{ expiresAt: inDays(-1) }, { revoked: true }, { expiresAt: '2099-01-01T00:00:00.000Z' }]) {
    await denied(join(guest, 'guest-uid', await groupWithInvite(over), 'inv'));
  }
});

test('an invite to one group does not open another', async () => {
  await groupWithInvite();
  await denied(join(guest, 'guest-uid', await createGroup(), 'inv'));
});

test('joining cannot change anything else or add other people', async () => {
  const groupId = await groupWithInvite();
  const attempt = (change: object) => {
    const batch = writeBatch(guest);
    batch.set(doc(guest, 'splitGroups', groupId, 'members', 'guest-uid'), { uid: 'guest-uid', role: 'member', inviteId: 'inv' });
    batch.update(doc(guest, 'splitGroups', groupId), change);
    return batch.commit();
  };
  await denied(attempt({ memberUids: arrayUnion('guest-uid'), ownerUid: 'guest-uid' }));
  await denied(attempt({ memberUids: arrayUnion('guest-uid', 'other-uid') }));
  await denied(attempt({ memberUids: ['guest-uid'] }));
});

test('outsiders cannot read a group, its expenses or its invite list', async () => {
  const groupId = await groupWithInvite();
  await addExpense(owner, 'owner-uid', groupId);
  await denied(getDoc(doc(guest, 'splitGroups', groupId)));
  await denied(getDocs(collection(guest, 'splitGroups', groupId, 'expenses')));
  await denied(getDocs(collection(guest, 'splitGroups', groupId, 'invites')));
  await denied(getDoc(doc(signedOut, 'splitGroups', groupId, 'invites', 'inv')));
});

test('invites can be revoked but not extended or made long-lived', async () => {
  const groupId = await createGroup();
  const inv = doc(owner, 'splitGroups', groupId, 'invites', 'inv');
  await denied(setDoc(inv, inviteData({ expiresAt: inDays(30) })));
  await setDoc(inv, inviteData());
  await denied(updateDoc(inv, { expiresAt: inDays(8) }));
  await updateDoc(inv, { revoked: true });
  await denied(join(guest, 'guest-uid', groupId, 'inv'));
});

test('owner can delete the whole group; members cannot', async () => {
  const groupId = await groupWithInvite();
  await join(guest, 'guest-uid', groupId, 'inv');
  await addExpense(guest, 'guest-uid', groupId);
  await denied(deleteDoc(doc(guest, 'splitGroups', groupId)));
  const batch = writeBatch(owner); // same order as deleteSplitGroup in AppContext
  for (const name of ['members', 'expenses', 'invites']) {
    (await getDocs(collection(owner, 'splitGroups', groupId, name))).forEach(d => batch.delete(d.ref));
  }
  await batch.commit();
  await deleteDoc(doc(owner, 'splitGroups', groupId));
});

test('personal data is private to its user', async () => {
  await setDoc(doc(guest, 'users/guest-uid/transactions/t1'), { amount: 5 });
  await denied(getDoc(doc(other, 'users/guest-uid/transactions/t1')));
  await denied(getDoc(doc(signedOut, 'users/guest-uid/transactions/t1')));
});
