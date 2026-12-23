package com.rk1703.spendwise

data class Detected(
    val id: Int,
    /** Random, so it can name the Firestore document. Saving twice then writes the same document. */
    val key: String,
    val amountPaise: Long,
    val type: String,
    val merchant: String?,
    val ref: String?,
    val time: Long,
    /** Every place this payment was seen, e.g. "sms:HDFCBK" or "app:com.phonepe.app". */
    val sources: List<String>,
    val textHash: Int,
    /** What to show: the user's own name for this shop when there is a rule for it. */
    val name: String?,
    val categoryId: String,
    val categoryName: String,
    /** pending -> added -> saved (it is in SpendWise), or ignored. */
    val status: String = "pending",
    /** JSON of the edited form, when the user changed something before adding. */
    val edited: String? = null,
)

/** Decides whether a new message describes a payment that was already detected. */
object PaymentMatcher {
    const val MERGE_WINDOW_MS = 10 * 60_000L
    const val REPEAT_WINDOW_MS = 2 * 60_000L

    fun findSame(existing: List<Detected>, p: ParsedPayment, source: String, textHash: Int, time: Long): Detected? =
        existing.filter { d ->
            if (d.amountPaise != p.amountPaise || d.type != p.type) return@filter false
            if (d.ref != null && p.ref != null) return@filter d.ref == p.ref
            val gap = kotlin.math.abs(time - d.time)
            if (source in d.sources) {
                // The same app re-posting its notification, not a second payment.
                d.textHash == textHash && gap <= REPEAT_WINDOW_MS
            } else {
                gap <= MERGE_WINDOW_MS
            }
        }.minByOrNull { kotlin.math.abs(time - it.time) }

    fun merge(d: Detected, p: ParsedPayment, source: String): Detected = d.copy(
        merchant = if (d.status == "pending") d.merchant ?: p.merchant else d.merchant,
        ref = d.ref ?: p.ref,
        sources = (d.sources + source).distinct(),
    )
}
