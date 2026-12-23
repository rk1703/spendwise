package com.rk1703.spendwise

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PaymentParserTest {
    private fun check(text: String, rupees: Double, type: String, merchant: String?) {
        val p = PaymentParser.parse(text) ?: throw AssertionError("not detected: $text")
        assertEquals(text, Math.round(rupees * 100), p.amountPaise)
        assertEquals(text, type, p.type)
        assertEquals(text, merchant, p.merchant)
    }

    @Test fun bankSms() {
        check("Sent Rs.340.00\nFrom HDFC Bank A/C *1234\nTo SHARMA KIRANA\nOn 23/12/26\nRef 635712345678\nNot You? Call 18002586161", 340.0, "expense", "SHARMA KIRANA")
        check("ICICI Bank Acct XX123 debited for Rs 340.00 on 23-Dec-26; SHARMA KIRANA credited. UPI:635712345678. Call 18002662 for dispute.", 340.0, "expense", "SHARMA KIRANA")
        check("Dear UPI user A/C X1234 debited by 340.0 on date 23Dec26 trf to SHARMA KIRANA Refno 635712345678. If not u? call 1800111109. -SBI", 340.0, "expense", "SHARMA KIRANA")
        check("INR 340.00 debited\nA/c no. XX1234\n23-12-26, 18:30:11\nUPI/P2M/635712345678/SHARMA KIRANA\nNot you? SMS BLOCKUPI", 340.0, "expense", "SHARMA KIRANA")
        check("INR 60.00 debited A/c no. XX1234 23-12-26 UPI/P2M/635712345699/CITY BAKERY Not you?", 60.0, "expense", "CITY BAKERY")
        check("Sent Rs.340.00 from Kotak Bank AC X1234 to sharma.kirana@okaxis on 23-12-26.UPI Ref 635712345678. Not you, tap link", 340.0, "expense", "sharma.kirana@okaxis")
    }

    @Test fun cards() {
        check("Rs.1,250.50 spent on your SBI Credit Card ending 1234 at BIGBASKET on 23/12/26. Avl Lmt Rs.45,000", 1250.5, "expense", "BIGBASKET")
        check("Spent Rs.450 On HDFC Bank Card 1234 At ZOMATO On 2026-12-23:18:30:11 Bal Rs.9000", 450.0, "expense", "ZOMATO")
    }

    @Test fun moneyIn() {
        check("Rs.5000.00 credited to HDFC Bank A/c XX1234 on 23-12-26 from VPA ravi@oksbi (UPI 635712345678)", 5000.0, "income", "ravi@oksbi")
        check("Your a/c XX1234 is credited with INR 50,000.00 on 23-12-26 by NEFT from ACME LTD. Avl Bal INR 61,000.00", 50000.0, "income", "ACME LTD")
    }

    @Test fun upiApps() {
        check("You paid ₹340.00 to Sharma Kirana", 340.0, "expense", "Sharma Kirana")
        check("Payment successful\nPaid ₹340 to Sharma Kirana", 340.0, "expense", "Sharma Kirana")
        check("Ravi Kumar paid you ₹200.00", 200.0, "income", "Ravi Kumar")
        check("Received ₹200 from Ravi Kumar", 200.0, "income", "Ravi Kumar")
    }

    @Test fun balanceIsNotTheAmount() =
        check("Avl Bal Rs.9,000.00. Rs.75 debited from A/c XX12 to METRO CARD CENTRE on 23-12-26", 75.0, "expense", "METRO CARD CENTRE")

    @Test fun safetyFooterDoesNotHidePayment() =
        check("You paid ₹20 to Tea Stall. Never share your OTP or PIN with anyone.", 20.0, "expense", "Tea Stall")

    @Test fun sameShopSameKey() {
        assertEquals("SHARMA KIRANA", PaymentParser.merchantKey("Sharma  Kirana."))
        assertEquals("RAVI OKSBI", PaymentParser.merchantKey("ravi@oksbi"))
        assertNull(PaymentParser.merchantKey("--"))
    }

    @Test fun guessesSpendWiseCategories() {
        assertEquals("food", PaymentParser.guessCategory("SHARMA KIRANA", "expense"))
        assertEquals("transport", PaymentParser.guessCategory("INDIANRAILWA", "expense"))
        assertEquals("other", PaymentParser.guessCategory("RAVI KUMAR", "expense"))
        assertEquals("other", PaymentParser.guessCategory(null, "expense"))
    }

    @Test fun ignoresEverythingElse() {
        listOf(
            "123456 is OTP for txn of Rs.340.00 at SHARMA KIRANA. Do not share OTP with anyone.",
            "Your UPI payment of Rs.340 to SHARMA KIRANA has failed. Amount if debited will be refunded.",
            "Transaction of INR 340 declined at SHARMA KIRANA",
            "Sharma Kirana has requested ₹340 from you",
            "Rs.499 will be debited from your A/c on 25-12-26 for NETFLIX",
            "Your credit card bill of Rs.12,000 is due on 28-12-26",
            "Congratulations! Pre-approved loan of Rs.5,00,000 credited in minutes. Apply now",
            "Get flat ₹100 cashback when ₹500 is paid to any shop",
            "Payment of Rs.12,000 received on your HDFC Credit Card ending 1234",
            "Avl Bal in A/c XX1234 is Rs.9,000.00",
            "Hey, are we meeting at 5?",
        ).forEach { assertNull(it, PaymentParser.parse(it)) }
    }
}
