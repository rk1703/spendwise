package com.rk1703.spendwise

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class PaymentMatcherTest {
    private val sms = "sms:HDFCBK"
    private val app = "app:com.phonepe.app"
    private fun pay(ref: String? = null, merchant: String? = "Sharma", amount: Long = 34000) = ParsedPayment(amount, "expense", merchant, ref)
    private fun seen(ref: String? = null, merchant: String? = "Sharma", status: String = "pending") =
        Detected(1, "k", 34000, "expense", merchant, ref, 1_000_000, listOf(sms), 7, merchant, "other", "Other", status)
    private fun find(d: Detected, p: ParsedPayment, source: String, hash: Int, gapMin: Int) =
        PaymentMatcher.findSame(listOf(d), p, source, hash, d.time + gapMin * 60_000L)

    @Test fun smsAndAppForOnePaymentMatch() = assertNotNull(find(seen("1"), pay(), app, 9, 3))
    @Test fun farApartDoesNotMatch() = assertNull(find(seen(), pay(), app, 9, 11))
    @Test fun differentAmountDoesNotMatch() = assertNull(find(seen(), pay(amount = 100), app, 9, 0))
    @Test fun differentRefsAreTwoPayments() = assertNull(find(seen("1"), pay("2"), app, 9, 0))
    @Test fun secondPaymentFromSameSourceIsKept() = assertNull(find(seen(), pay(), sms, 8, 1))
    @Test fun repostedNotificationIsDropped() = assertNotNull(find(seen(), pay(), sms, 7, 1))
    @Test fun mergeFillsMissingShop() = assertEquals("Sharma", PaymentMatcher.merge(seen(merchant = null), pay(), app).merchant)
    @Test fun mergeKeepsWhatTheUserConfirmed() = assertNull(PaymentMatcher.merge(seen(merchant = null, status = "added"), pay(), app).merchant)
}
