"use client";

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useDetectedPayments } from '@/context/DetectedPaymentsContext';
import { paymentDetector } from '@/lib/native';

/** Permissions for payment detection. Only ever shown inside the Android app. */
export function PaymentDetection() {
  const { state, refresh } = useDetectedPayments();
  const detector = paymentDetector();
  if (!state || !detector) return null;

  const rows = [
    { on: state.prompts, title: 'Ask me about payments', detail: 'Shows a notification with Add, Edit and Ignore.', ask: () => detector.askPrompts() },
    { on: state.sms, title: 'Bank messages', detail: 'Reads new SMS from bank senders. Older messages are not read.', ask: () => detector.askSms() },
    { on: state.notifications, title: 'Payment app notifications', detail: 'Android gives access to all notifications. SpendWise uses only those from payment and bank apps.', ask: () => detector.openNotificationAccess() },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Detect payments</CardTitle>
        <CardDescription>
          Messages are read on this phone. SpendWise doesn&apos;t store or upload their text. Only the payments you add are saved to your account.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul className="divide-y">
          {rows.map(row => (
            <li key={row.title} className="flex items-center justify-between gap-4 py-3 first:pt-0">
              <div className="min-w-0">
                <p className="font-medium">{row.title}</p>
                <p className="text-sm text-muted-foreground">{row.detail}</p>
              </div>
              {row.on
                ? <span className="shrink-0 text-sm font-medium text-green-700 dark:text-green-400">On</span>
                : <Button className="shrink-0" onClick={() => row.ask().then(refresh)}>Turn on</Button>}
            </li>
          ))}
        </ul>
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            If Android says &quot;Restricted setting&quot;, open App info, tap the three dots and choose &quot;Allow restricted settings&quot;.
            If prompts stop arriving, allow SpendWise to run in the background there too.
          </p>
          <Button variant="outline" onClick={() => detector.openAppInfo()}>Open App info</Button>
        </div>
      </CardContent>
    </Card>
  );
}
