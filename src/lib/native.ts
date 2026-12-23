import type { DetectedPayment, DetectedEdit, MerchantRule } from './detected';

/** Bridge to the Android app (mobile/android). Every function returns undefined in a normal browser. */
export interface DetectorState {
  sms: boolean;
  prompts: boolean;
  notifications: boolean;
  payments: DetectedPayment[];
  /** Set once, when the app was opened from a prompt's Edit button. */
  openId?: number;
}

export interface PaymentDetector {
  state(): Promise<DetectorState>;
  askSms(): Promise<void>;
  askPrompts(): Promise<void>;
  openNotificationAccess(): Promise<void>;
  openAppInfo(): Promise<void>;
  setStatus(options: { id: number; status: 'added' | 'ignored' | 'saved'; edited?: DetectedEdit }): Promise<void>;
  setRules(options: { rules: Record<string, MerchantRule> }): Promise<void>;
  addListener(event: 'changed', listener: () => void): { remove(): void } | Promise<{ remove(): void }>;
}

export interface GoogleSignIn {
  signIn(): Promise<{ idToken: string }>;
  signOut(): Promise<void>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: { PaymentDetector?: PaymentDetector; GoogleSignIn?: GoogleSignIn };
}

function plugins() {
  if (typeof window === 'undefined') return undefined;
  const capacitor = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  return capacitor?.isNativePlatform?.() ? capacitor.Plugins : undefined;
}

export const paymentDetector = () => plugins()?.PaymentDetector;
export const googleSignIn = () => plugins()?.GoogleSignIn;
