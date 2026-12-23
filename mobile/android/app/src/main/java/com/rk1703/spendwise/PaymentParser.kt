package com.rk1703.spendwise

data class ParsedPayment(
    val amountPaise: Long,
    val type: String, // "expense" or "income", same words SpendWise uses
    val merchant: String?,
    val ref: String?,
)

/** Reads one bank SMS or payment notification. Returns null when it is not a completed payment. */
object PaymentParser {
    private fun rx(p: String) = Regex(p, RegexOption.IGNORE_CASE)

    private val shareWarning = rx("""\b(?:do not|don'?t|never)\s+share[^.\n]*""")
    private val otp = rx("""\botp\b|one[- ]?time[- ]?pass|verification code""")
    private val notCompleted = rx(
        """\b(?:failed|declined|unsuccessful|could not be|not been processed|pending)\b""" +
            """|\brequest(?:ed|ing|s)?\b|\bwill be\b|\bto be debited\b|\bis due\b|\bdue (?:on|date|by)\b|\bautopay\b.*\bscheduled\b""",
    )
    private val offer = rx(
        """\b(?:offer|pre-?approved|eligible|apply now|win|won|voucher|coupon|discount|get (?:up ?to|flat)|up ?to (?:rs|inr|₹)|hurry|limited period)\b""",
    )
    private val cardBillPaid = rx("""payment\b.*\breceived\b.*\bcredit card|received\b.*\btowards your\b.*\bcard""")

    private const val NUM = """(\d[\d,]*(?:\.\d{1,2})?)"""
    private val money = rx("""(?:₹|\brs\.?|\binr\.?)\s*$NUM""")
    private val bareMoney = rx("""\b(?:debited|credited)\s+(?:by|with|for)\s+$NUM""")
    private val balanceBefore = rx("""(?:bal(?:ance)?|limit|lmt)\b[^\d₹]{0,20}$""")

    private val paidYou = rx("""\bpaid you\b|\bsent you\b""")
    private val debit = rx("""\b(?:debited|spent|sent|paid|withdrawn|purchase)\b""")
    private val credit = rx("""\b(?:credited|received|refunded|deposited)\b""")

    private const val STOP =
        """(?=\s+(?:on|ref(?:no)?|via|using|upi|from|avl|avbl|bal|for|not you|if not|is|was|successful(?:ly)?)\b|\s*[;(\n,]|\.(?:\s|$)|\.UPI|\s+-\s|\s*$)"""
    private val toName = rx("""\b(?:to|at)\s+(?:vpa\s+)?(.{2,50}?)$STOP""")
    private val fromName = rx("""\bfrom\s+(?:vpa\s+)?(.{2,50}?)$STOP""")
    private val nameCredited = rx(""";\s*(.{2,50}?)\s+credited\b""")
    private val upiPath = rx("""UPI/(?:P2[AM]/)?\d+/([^/\n]{2,50}?)(?:/|$STOP)""")
    private val namePaidYou = rx("""(?:^|\n)\s*(.{2,50}?)\s+(?:paid|sent) you\b""")
    private val ownAccount = rx("""\b(?:a/?c|acct|account|your|you|bank)\b|\b(?:credit|debit) card\b|\bcard (?:ending|no|[x*\d])|^[x*\d\s.:/-]+$""")
    private val refNo = rx("""\b(\d{12})\b""")

    fun parse(raw: String): ParsedPayment? {
        val text = raw.replace(shareWarning, " ").replace(Regex("[ \\t\\u00a0]+"), " ").trim()
        if (listOf(otp, notCompleted, offer, cardBillPaid).any { it.containsMatchIn(text) }) return null

        val out = debit.find(text)?.range?.first
        val inn = credit.find(text)?.range?.first
        val type = when {
            paidYou.containsMatchIn(text) -> "income"
            out == null && inn == null -> return null
            out == null -> "income"
            inn == null -> "expense"
            else -> if (out < inn) "expense" else "income"
        }
        val amount = amountPaise(text) ?: return null
        val names = if (type == "expense") listOf(nameCredited, upiPath, toName) else listOf(namePaidYou, fromName)
        val merchant = names.asSequence()
            .flatMap { it.findAll(text) }
            .map { it.groupValues[1].trim(' ', '.', '-', '*', ':') }
            .firstOrNull { it.length >= 2 && !ownAccount.containsMatchIn(it) }
        return ParsedPayment(amount, type, merchant, refNo.find(text)?.groupValues?.get(1))
    }

    private fun amountPaise(text: String): Long? {
        val found = money.findAll(text).firstOrNull {
            !balanceBefore.containsMatchIn(text.substring(0, it.range.first))
        } ?: bareMoney.find(text) ?: return null
        val paise = found.groupValues[1].replace(",", "").toBigDecimalOrNull()?.movePointRight(2)?.toLong()
        return paise?.takeIf { it in 1..100_000_000_00L }
    }

    /** Same shop, same key, whatever the punctuation or capitals. Also the Firestore document ID for its rule. */
    fun merchantKey(merchant: String?): String? =
        merchant?.replace(Regex("[^\\p{L}\\p{N}]+"), " ")?.trim()?.uppercase(java.util.Locale.ROOT)?.ifEmpty { null }

    private val shops = listOf(
        "food" to rx("kirana|grocer|mart\\b|bigbasket|blinkit|zepto|swiggy|zomato|cafe|restaurant|sweets|bakery"),
        "transport" to rx("uber|\\bola\\b|rapido|irctc|railwa|metro|petrol|fuel|filling station"),
        "utilities" to rx("airtel|\\bjio\\b|electric|bescom|broadband|\\bgas\\b"),
        "shopping" to rx("amazon|flipkart|myntra|ajio"),
    )

    /** A first guess, using the IDs of SpendWise's default categories. */
    fun guessCategory(merchant: String?, type: String): String =
        if (type == "income" || merchant == null) "other"
        else shops.firstOrNull { it.second.containsMatchIn(merchant) }?.first ?: "other"
}
