package com.rk1703.spendwise

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

data class Rule(val name: String, val categoryId: String, val categoryName: String)

/** Detected payments and the user's corrections, on this phone. The message text itself is never saved. */
object PaymentStore {
    private const val KEEP_FINISHED_MS = 24 * 60 * 60_000L // Long enough to spot a late duplicate.
    private val categoryNames = mapOf(
        "food" to "Food", "transport" to "Transportation", "utilities" to "Utilities", "shopping" to "Shopping",
    )

    private fun prefs(c: Context) = c.applicationContext.getSharedPreferences("payments", Context.MODE_PRIVATE)

    @Synchronized fun all(c: Context): List<Detected> {
        val arr = JSONArray(prefs(c).getString("items", "[]"))
        return (0 until arr.length()).map { fromJson(arr.getJSONObject(it)) }
    }

    private fun save(c: Context, items: List<Detected>) {
        val cutoff = System.currentTimeMillis() - KEEP_FINISHED_MS
        val arr = JSONArray()
        items.filter { it.status == "pending" || it.status == "added" || it.time > cutoff }.forEach { arr.put(toJson(it)) }
        prefs(c).edit().putString("items", arr.toString()).commit()
    }

    /** Returns the payment and whether it is new. */
    @Synchronized fun record(c: Context, p: ParsedPayment, source: String, textHash: Int, time: Long): Pair<Detected, Boolean> {
        val items = all(c)
        val rules = rules(c)
        val same = PaymentMatcher.findSame(items, p, source, textHash, time)
        if (same != null) {
            val merged = describe(PaymentMatcher.merge(same, p, source), rules)
            save(c, items.map { if (it.id == same.id) merged else it })
            return merged to false
        }
        val id = prefs(c).getInt("nextId", 1)
        prefs(c).edit().putInt("nextId", id + 1).commit()
        val d = describe(
            Detected(id, UUID.randomUUID().toString(), p.amountPaise, p.type, p.merchant, p.ref, time, listOf(source), textHash, p.merchant, "other", "Other"),
            rules,
        )
        save(c, items + d)
        return d to true
    }

    /** Fills in the name and category from the user's rule for this shop, or a guess. */
    private fun describe(d: Detected, rules: Map<String, Rule>): Detected {
        if (d.status != "pending") return d
        val rule = PaymentParser.merchantKey(d.merchant)?.let { rules[it] }
        if (rule != null) return d.copy(name = rule.name, categoryId = rule.categoryId, categoryName = rule.categoryName)
        val id = PaymentParser.guessCategory(d.merchant, d.type)
        return d.copy(name = d.merchant, categoryId = id, categoryName = categoryNames[id] ?: "Other")
    }

    @Synchronized fun setStatus(c: Context, id: Int, status: String, edited: String? = null) =
        save(c, all(c).map { if (it.id == id && canMove(it.status, status)) it.copy(status = status, edited = edited ?: it.edited) else it })

    /** A late tap on an old prompt must not bring back a payment that was already dealt with. */
    fun canMove(from: String, to: String) = when (to) {
        "added", "ignored" -> from == "pending"
        "saved" -> from == "added"
        else -> false
    }

    @Synchronized fun setRules(c: Context, json: JSONObject) {
        prefs(c).edit().putString("rules", json.toString()).commit()
        val rules = rules(c)
        save(c, all(c).map { describe(it, rules) })
    }

    private fun rules(c: Context): Map<String, Rule> {
        val o = JSONObject(prefs(c).getString("rules", "{}")!!)
        return o.keys().asSequence().mapNotNull { k ->
            val r = o.optJSONObject(k) ?: return@mapNotNull null
            k to Rule(r.optString("name"), r.optString("categoryId"), r.optString("categoryName"))
        }.toMap()
    }

    fun toJson(d: Detected): JSONObject = JSONObject()
        .put("id", d.id).put("key", d.key).put("amountPaise", d.amountPaise).put("type", d.type)
        .put("merchant", d.merchant ?: JSONObject.NULL).put("ref", d.ref ?: JSONObject.NULL)
        .put("time", d.time).put("sources", JSONArray(d.sources)).put("textHash", d.textHash)
        .put("name", d.name ?: JSONObject.NULL).put("categoryId", d.categoryId).put("categoryName", d.categoryName)
        .put("status", d.status).put("edited", d.edited ?: JSONObject.NULL)

    private fun fromJson(o: JSONObject): Detected {
        val s = o.getJSONArray("sources")
        fun str(k: String) = if (o.isNull(k)) null else o.getString(k)
        return Detected(
            o.getInt("id"), o.getString("key"), o.getLong("amountPaise"), o.getString("type"), str("merchant"), str("ref"),
            o.getLong("time"), (0 until s.length()).map { s.getString(it) }, o.getInt("textHash"),
            str("name"), o.getString("categoryId"), o.getString("categoryName"), o.getString("status"), str("edited"),
        )
    }
}
