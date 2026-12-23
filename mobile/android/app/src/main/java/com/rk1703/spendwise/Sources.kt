package com.rk1703.spendwise

import android.app.Notification
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.provider.Telephony
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

class SmsReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        if (i.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        val parts = Telephony.Sms.Intents.getMessagesFromIntent(i)?.filterNotNull().orEmpty()
        val sender = parts.firstOrNull()?.displayOriginatingAddress ?: return
        // Banks send from names such as VM-HDFCBK-S. An ordinary phone number is a person, or a scam.
        if (sender.none { it.isLetter() } && !isDebugEmulator(c)) return
        val text = parts.joinToString("") { it.displayMessageBody.orEmpty() }
        PaymentPrompt.onMessage(c, text, "sms:$sender", System.currentTimeMillis())
    }
}

/** Android gives this service every notification. It reads only those from the payment and bank apps below. */
class PaymentNotificationListener : NotificationListenerService() {
    override fun onNotificationPosted(sbn: StatusBarNotification) {
        val fromTestShell = sbn.packageName == "com.android.shell" && isDebugEmulator(this)
        if (sbn.packageName !in APPS && !fromTestShell) return
        if (sbn.notification.flags and Notification.FLAG_GROUP_SUMMARY != 0) return
        val e = sbn.notification.extras
        val title = e.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
        val body = (e.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: e.getCharSequence(Notification.EXTRA_TEXT))?.toString().orEmpty()
        PaymentPrompt.onMessage(this, "$title\n$body", "app:${sbn.packageName}", sbn.postTime)
    }

    companion object {
        val APPS = setOf(
            "com.google.android.apps.nbu.paisa.user", // Google Pay
            "com.phonepe.app",
            "net.one97.paytm",
            "in.org.npci.upiapp", // BHIM
            "com.dreamplug.androidapp", // CRED
            "com.snapwork.hdfc",
            "com.csam.icici.bank.imobile",
            "com.sbi.lotusintouch", // YONO SBI
            "com.axis.mobile",
            "com.msf.kbank.mobile", // Kotak
        )
    }
}

/** Lets the emulator stand in for a bank or payment app. Never true on a real phone. */
fun isDebugEmulator(c: Context): Boolean =
    c.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0 &&
        android.os.Build.HARDWARE in setOf("ranchu", "goldfish")
