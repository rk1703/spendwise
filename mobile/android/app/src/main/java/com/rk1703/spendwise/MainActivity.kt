package com.rk1703.spendwise

import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(PaymentDetectorPlugin::class.java)
        registerPlugin(GoogleSignInPlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
