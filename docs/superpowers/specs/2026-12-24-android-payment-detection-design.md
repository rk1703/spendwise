# Android app with payment detection

## Why
Adding every purchase by hand is the main chore in SpendWise. The Android app notices a payment from the
bank SMS or the payment app's notification and asks whether to add it. It is for friends first, not the Play Store.

## Approaches considered
1. **Web app only.** A web app cannot read SMS or notifications, so detection could not be automatic.
2. **Capacitor app around the existing site (chosen).** Reuses every screen; only detection and sign-in are native.
3. **Fully native app.** Detects no better, and every screen would have to be rebuilt.

## How it works
- `mobile/` is a separate npm project, so it never affects the website build. The app opens the live site.
- Native code reads new SMS from named senders, and notifications from a fixed list of payment and bank apps.
  Messages are read on the phone. Their text is not stored, logged or uploaded.
- The prompt offers **Add**, **Edit** and **Ignore**.
- **Add** marks the payment on the phone. The site saves it to Firestore when it is next open and signed in.
  The Firestore document ID comes from the payment, so a retry cannot add it twice.
- **Edit** opens the normal transaction form, filled in.
- Unanswered payments wait under **To review** on the dashboard.
- A changed name or category is stored in `users/{uid}/merchantRules/{key}` and used next time. The existing
  Firestore rules already limit that path to its owner.
- Google sign-in uses Android's account picker, then the same Firebase account as the website.

## Not included
Saving while the app is closed, reading old SMS, iPhone, and Play Store release.
