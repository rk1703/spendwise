package com.rk1703.spendwise

import android.os.CancellationSignal
import androidx.core.content.ContextCompat
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CredentialManagerCallback
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetCredentialResponse
import androidx.credentials.exceptions.ClearCredentialException
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential

/** Google blocks its sign-in page inside apps, so the app uses Android's account picker instead. */
@CapacitorPlugin(name = "GoogleSignIn")
class GoogleSignInPlugin : Plugin() {
    private val manager by lazy { CredentialManager.create(context) }

    @PluginMethod fun signIn(call: PluginCall) {
        val option = GetSignInWithGoogleOption.Builder(context.getString(R.string.google_web_client_id)).build()
        manager.getCredentialAsync(
            activity, GetCredentialRequest.Builder().addCredentialOption(option).build(),
            CancellationSignal(), ContextCompat.getMainExecutor(context),
            object : CredentialManagerCallback<GetCredentialResponse, GetCredentialException> {
                override fun onResult(result: GetCredentialResponse) {
                    val data = result.credential
                    if (data.type != GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) return call.reject("Unexpected sign-in response")
                    call.resolve(JSObject().put("idToken", GoogleIdTokenCredential.createFrom(data.data).idToken))
                }

                override fun onError(e: GetCredentialException) =
                    call.reject(e.message ?: "Google sign-in failed", if (e is GetCredentialCancellationException) "CANCELLED" else "FAILED")
            },
        )
    }

    /** Forgets the chosen account, so the next sign-in can pick a different one. */
    @PluginMethod fun signOut(call: PluginCall) = manager.clearCredentialStateAsync(
        ClearCredentialStateRequest(), CancellationSignal(), ContextCompat.getMainExecutor(context),
        object : CredentialManagerCallback<Void?, ClearCredentialException> {
            override fun onResult(result: Void?) = call.resolve()
            override fun onError(e: ClearCredentialException) = call.reject(e.message)
        },
    )
}
