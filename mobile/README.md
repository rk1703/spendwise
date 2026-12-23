# SpendWise for Android

Opens the SpendWise site and notices payments from bank SMS and payment app notifications.
The design is in `docs/superpowers/specs/2026-12-24-android-payment-detection-design.md`.

## Build

Needs JDK 21 and Android SDK 35.

    npm install
    npm run sync
    cd android
    ./gradlew :app:testDebugUnitTest :app:assembleRelease

The app is `android/app/build/outputs/apk/release/app-release.apk`. Install it with `adb install -r <file>`.

It is signed with this computer's `~/.android/debug.keystore`. Back that file up: an app signed with a different
key cannot update this one, and Google sign-in will refuse it.

## Google sign-in

In the Firebase console, open Project settings, add an Android app with the package name `com.rk1703.spendwise`,
and add the SHA-1 fingerprint of the signing key. `google-services.json` is not needed.

## Test against local copies of Firebase

    firebase emulators:start --only auth,firestore --project demo-spendwise
    NEXT_PUBLIC_FIREBASE_EMULATORS=1 NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-spendwise npm run dev

Then sync with `SPENDWISE_APP_URL=http://localhost:9002`, build `assembleDebug`, and run `adb reverse` for ports
9002, 9099 and 8085.

## Where things are

In `android/app/src/main/java/com/rk1703/spendwise/`:

- `PaymentParser.kt` reads a message and ignores OTPs, offers, failed payments and requests.
- `PaymentMatcher.kt` stops one payment being added twice when it arrives by SMS and notification.
- `Sources.kt` receives SMS and notifications, and lists the payment and bank apps it reads.
- `PaymentStore.kt` keeps detected payments and the user's corrections on the phone.
- `PaymentPrompt.kt` shows the prompt.
- `PaymentDetectorPlugin.kt` and `GoogleSignInPlugin.kt` are what the site calls, through `src/lib/native.ts`.
