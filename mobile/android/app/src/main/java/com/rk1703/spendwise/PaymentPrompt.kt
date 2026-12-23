package com.rk1703.spendwise

import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import java.math.BigDecimal

/** Handles one message from any source, and shows the "Add this?" prompt. */
object PaymentPrompt {
    const val CHANNEL = "detected"
    const val EXTRA_ID = "paymentId"

    fun onMessage(c: Context, text: String, source: String, time: Long) {
        val parsed = PaymentParser.parse(text) ?: return
        val (d, isNew) = PaymentStore.record(c, parsed, source, text.hashCode(), time)
        // Refresh an open prompt too: the second message may have supplied the shop name.
        if (d.status == "pending") show(c, d, isNew)
        PaymentDetectorPlugin.changed()
    }

    fun rupees(paise: Long): String = "₹" + BigDecimal.valueOf(paise, 2).stripTrailingZeros().let {
        if (it.scale() <= 0) it.toPlainString() else it.setScale(2).toPlainString()
    }

    @SuppressLint("MissingPermission") // Checked by areNotificationsEnabled.
    private fun show(c: Context, d: Detected, alert: Boolean) {
        val nm = NotificationManagerCompat.from(c)
        if (Build.VERSION.SDK_INT >= 26) {
            nm.createNotificationChannel(NotificationChannel(CHANNEL, "Detected payments", NotificationManager.IMPORTANCE_HIGH))
        }
        if (!nm.areNotificationsEnabled()) return
        val edit = PendingIntent.getActivity(
            c, d.id,
            Intent(c, MainActivity::class.java).putExtra(EXTRA_ID, d.id)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
                val amount = rupees(d.amountPaise)
        val title = when {
            d.name == null -> if (d.type == "income") "$amount received" else "$amount paid"
            d.type == "income" -> "$amount from ${d.name}"
            else -> "$amount to ${d.name}"
        }
        nm.notify(
            d.id,
            NotificationCompat.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_stat_payment)
                .setContentTitle(title)
                .setContentText("${d.categoryName}. Add this transaction?")
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                .setOnlyAlertOnce(!alert)
                .setAutoCancel(true)
                .setContentIntent(edit)
                .addAction(0, "Add", action(c, d.id, "added"))
                .addAction(0, "Edit", edit)
                .addAction(0, "Ignore", action(c, d.id, "ignored"))
                .build(),
        )
    }

    private fun action(c: Context, id: Int, status: String) = PendingIntent.getBroadcast(
        c, id, Intent(c, PromptActionReceiver::class.java).setAction(status).putExtra(EXTRA_ID, id),
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    fun dismiss(c: Context, id: Int) = NotificationManagerCompat.from(c).cancel(id)
}

class PromptActionReceiver : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val id = i.getIntExtra(PaymentPrompt.EXTRA_ID, -1)
        val status = i.action?.takeIf { it == "added" || it == "ignored" } ?: return
        PaymentStore.setStatus(c, id, status)
        PaymentPrompt.dismiss(c, id)
        PaymentDetectorPlugin.changed()
    }
}
