"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import { db } from '@/lib/firebase/config';
import { useAuth } from '@/context/AuthContext';
import { useAppContext } from '@/context/AppContext';
import { paymentDetector, type DetectorState } from '@/lib/native';
import { ruleFromEdit, toTransaction, transactionId, type DetectedEdit, type DetectedPayment, type MerchantRule } from '@/lib/detected';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { TransactionForm } from '@/components/transactions/TransactionForm';

interface DetectedPaymentsContextType {
  /** Null in a normal browser, and until the Android app has answered. */
  state: DetectorState | null;
  refresh: () => Promise<void>;
  add: (p: DetectedPayment) => Promise<void>;
  ignore: (p: DetectedPayment) => Promise<void>;
  edit: (p: DetectedPayment) => void;
}

const DetectedPaymentsContext = createContext<DetectedPaymentsContextType | undefined>(undefined);

export function DetectedPaymentsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { categories, loadingCategories } = useAppContext();
  const uid = user?.uid;
  const [state, setState] = useState<DetectorState | null>(null);
  const [editing, setEditing] = useState<DetectedPayment | null>(null);
  const saving = useRef(new Set<string>());

  const refresh = useCallback(async () => {
    const next = await paymentDetector()?.state();
    if (!next) return;
    setState(next);
    const opened = next.payments.find(p => p.id === next.openId && p.status === 'pending');
    if (opened) setEditing(opened);
  }, []);

  useEffect(() => {
    const detector = paymentDetector();
    if (!detector) return;
    const onVisible = () => { if (!document.hidden) refresh(); };
    const listener = detector.addListener('changed', refresh);
    document.addEventListener('visibilitychange', onVisible);
    refresh();
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      Promise.resolve(listener).then(l => l.remove());
    };
  }, [refresh]);

  // Keep the phone's corrections in step with this account, so prompts use them while the site is closed.
  useEffect(() => {
    const detector = paymentDetector();
    if (!detector || !uid) return;
    return onSnapshot(collection(db, 'users', uid, 'merchantRules'), snapshot => {
      const rules = Object.fromEntries(snapshot.docs.map(d => [d.id, d.data() as MerchantRule]));
      detector.setRules({ rules }).then(refresh);
    }, error => console.error('Error loading merchant rules: ', error));
  }, [uid, refresh]);

  // Save what was added from a prompt or the review list.
  useEffect(() => {
    const detector = paymentDetector();
    if (!detector || !uid || loadingCategories || !state) return;
    const waiting = state.payments.filter(p => p.status === 'added' && !saving.current.has(p.key));
    if (!waiting.length) return;
    waiting.forEach(p => saving.current.add(p.key));
    (async () => {
      let saved = 0;
      let failed = false;
      await Promise.all(waiting.map(async p => {
        try {
          await setDoc(doc(db, 'users', uid, 'transactions', transactionId(p)), toTransaction(p, categories));
          await detector.setStatus({ id: p.id, status: 'saved' });
          saved++;
        } catch (error) {
          failed = true;
          console.error('Error saving a detected payment: ', error);
        } finally {
          saving.current.delete(p.key);
        }
      }));
      if (saved) toast.success(saved === 1 ? 'Payment added' : `${saved} payments added`);
      if (failed) toast.error("Couldn't add a payment", { description: 'It is still on your phone. Open the app again to retry.' });
      // After a failure, wait for the next visit instead of retrying in a loop.
      if (!failed) await refresh();
    })();
  }, [state, uid, categories, loadingCategories, refresh]);

  const decide = useCallback(async (p: DetectedPayment, status: 'added' | 'ignored', edited?: DetectedEdit) => {
    await paymentDetector()?.setStatus({ id: p.id, status, ...(edited ? { edited } : {}) });
    await refresh();
  }, [refresh]);

  const saveEdit = async (p: DetectedPayment, edited: DetectedEdit) => {
    setEditing(null);
    const learned = ruleFromEdit(p, edited, categories);
    if (learned && uid) {
      setDoc(doc(db, 'users', uid, 'merchantRules', learned.key), learned.rule)
        .catch(error => console.error('Error saving a merchant rule: ', error));
    }
    await decide(p, 'added', edited);
  };

  return (
    <DetectedPaymentsContext.Provider value={{ state, refresh, add: p => decide(p, 'added'), ignore: p => decide(p, 'ignored'), edit: setEditing }}>
      {children}
      <Dialog open={!!editing && !loadingCategories} onOpenChange={open => { if (!open) setEditing(null); }}>
        <DialogContent className="max-w-[380px] md:max-w-[500px] max-h-[90vh] rounded-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Check this payment</DialogTitle>
            <DialogDescription>If you change the description or category, SpendWise will use them for this shop next time.</DialogDescription>
          </DialogHeader>
          {editing && (
            <TransactionForm
              key={editing.key}
              initialValues={toTransaction(editing, categories)}
              onSubmitValues={values => saveEdit(editing, values)}
              onSave={() => {}}
              onCancel={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </DetectedPaymentsContext.Provider>
  );
}

export function useDetectedPayments() {
  const context = useContext(DetectedPaymentsContext);
  if (!context) throw new Error('useDetectedPayments must be used within a DetectedPaymentsProvider');
  return context;
}
