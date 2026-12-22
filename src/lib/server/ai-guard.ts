import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { createRateLimiter } from './rate-limit';

const APP_NAME = 'ai-guard';
const allowRequest = createRateLimiter(30, 60 * 60 * 1000);

function adminAuth() {
  // Verifying ID tokens only needs the project ID, not a service account.
  const app =
    getApps().find(a => a.name === APP_NAME) ??
    initializeApp({ projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID }, APP_NAME);
  return getAuth(app);
}

/** Call first in every AI server action: these are public endpoints that spend Gemini quota. */
export async function requireAiAccess(idToken: string): Promise<void> {
  let uid: string;
  try {
    uid = (await adminAuth().verifyIdToken(idToken)).uid;
  } catch {
    throw new Error('Please sign in to use AI features.');
  }
  if (!allowRequest(uid)) throw new Error('AI request limit reached. Please try again later.');
}
