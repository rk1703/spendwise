"use client";

import Link from 'next/link';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAppContext } from '@/context/AppContext';
import { useDetectedPayments } from '@/context/DetectedPaymentsContext';
import { toTransaction } from '@/lib/detected';

/** Detected payments still waiting for an answer. Only ever shown inside the Android app. */
export function PaymentsToReview() {
  const { state, add, edit, ignore } = useDetectedPayments();
  const { categories, getCategoryById } = useAppContext();
  if (!state) return null;

  const pending = state.payments.filter(p => p.status === 'pending');
  const isOff = !state.prompts || (!state.sms && !state.notifications);
  if (!pending.length && !isOff) return null;

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="text-lg">{pending.length ? 'To review' : 'Detect payments automatically'}</CardTitle>
        <CardDescription>
          {pending.length ? 'Payments found on this phone. Add the ones you want to track.' : 'SpendWise can notice when you pay and ask whether to add it.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {pending.length > 0 && (
          <ul className="divide-y">
            {pending.map(p => {
              const t = toTransaction(p, categories);
              return (
                <li key={p.key} className="py-3 first:pt-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium break-words">{t.description}</p>
                      <p className="text-sm text-muted-foreground">{getCategoryById(t.categoryId)?.name ?? 'Other'}, {format(p.time, 'd MMM, h:mm a')}</p>
                    </div>
                    <p className="shrink-0 font-semibold">{p.type === 'income' ? '+' : ''}₹{t.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Button className="flex-1" onClick={() => add(p)}>Add</Button>
                    <Button className="flex-1" variant="outline" onClick={() => edit(p)}>Edit</Button>
                    <Button className="flex-1" variant="ghost" onClick={() => ignore(p)}>Ignore</Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {isOff && <Button asChild variant={pending.length ? 'link' : 'default'} className={pending.length ? 'px-0' : ''}><Link href="/settings">Set up detection</Link></Button>}
      </CardContent>
    </Card>
  );
}
