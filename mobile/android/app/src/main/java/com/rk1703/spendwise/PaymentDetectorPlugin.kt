package com.rk1703.spendwise

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import java.lang.ref.WeakReference

/** What the SpendWise site can ask of the phone. Its other half is src/lib/detected.ts. */
@CapacitorPlugin(
    name = "PaymentDetector",
    permissions = [
        Permission(alias = "sms", strings = [Manifest.permission.RECEIVE_SMS]),
        Permission(alias = "prompts", strings = ["android.permission.POST_NOTIFICATIONS"]),
    ],
)
class PaymentDetectorPlugin : Plugin() {
    private var openId: Int? = null

    override fun load() {
        current = WeakReference(this)
        takeOpenId(activity.intent)
    }

    override fun handleOnNewIntent(intent: Intent) {
        super.handleOnNewIntent(intent)
        takeOpenId(intent)
        notifyListeners("changed", JSObject())
    }

    private fun takeOpenId(i: Intent?) {
        val id = i?.getIntExtra(PaymentPrompt.EXTRA_ID, -1) ?: -1
        if (id > 0) { openId = id; i?.removeExtra(PaymentPrompt.EXTRA_ID) }
    }

    @PluginMethod fun state(call: PluginCall) {
        val items = JSArray()
        PaymentStore.all(context).filter { it.status == "pending" || it.status == "added" }.asReversed().forEach { items.put(PaymentStore.toJson(it)) }
        val r = JSObject()
            .put("sms", getPermissionState("sms") == PermissionState.GRANTED)
            .put("prompts", NotificationManagerCompat.from(context).areNotificationsEnabled())
            .put("notifications", context.packageName in NotificationManagerCompat.getEnabledListenerPackages(context))
            .put("payments", items)
        openId?.let { r.put("openId", it) }
        openId = null
        call.resolve(r)
    }

    @PluginMethod fun askSms(call: PluginCall) = requestPermissionForAlias("sms", call, "asked")

    @PluginMethod fun askPrompts(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= 33) requestPermissionForAlias("prompts", call, "asked") else openAppInfo(call)
    }

    @PermissionCallback fun asked(call: PluginCall) = call.resolve()

    @PluginMethod fun openNotificationAccess(call: PluginCall) {
        activity.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        call.resolve()
    }

    @PluginMethod fun openAppInfo(call: PluginCall) {
        activity.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", context.packageName, null)))
        call.resolve()
    }

    @PluginMethod fun setStatus(call: PluginCall) {
        val id = call.getInt("id") ?: return call.reject("id is required")
        val status = call.getString("status") ?: return call.reject("status is required")
        PaymentStore.setStatus(context, id, status, call.getObject("edited")?.toString())
        PaymentPrompt.dismiss(context, id)
        call.resolve()
    }

    @PluginMethod fun setRules(call: PluginCall) {
        PaymentStore.setRules(context, call.getObject("rules") ?: JSObject())
        call.resolve()
    }

    companion object {
        private var current: WeakReference<PaymentDetectorPlugin>? = null
        fun changed() { current?.get()?.notifyListeners("changed", JSObject()) }
    }
}
