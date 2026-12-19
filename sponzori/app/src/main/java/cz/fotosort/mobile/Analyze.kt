package cz.fotosort.mobile

import java.text.Normalizer
import kotlin.math.max
import kotlin.math.min

/** Jeden řádek textu z OCR se svislou polohou v náhledu (~1024 px). */
class Line(val text: String, val top: Int, val bottom: Int)

class Scored(val id: Long, val sharp: Double, val lines: List<Line>)

enum class Mode(val label: String, val blur: Boolean, val dupes: Boolean) {
    BOTH("Ostrost i série", true, true),
    BLUR("Jen ostrost", true, false),
    DUPES("Jen série", false, true),
}

// Vyladěno na 122 fotkách LED mantinelu (test ZapasTest): žádný sponzor se neztratí při různých nastaveních.
private const val ANCHOR_SHARE = 0.4 // slovo na ≥ 40 % fotek alba = statický banner nad diváky
private const val ANCHOR_SIM = 0.85
private const val WORD_SIM = 0.75 // tolerance chyb OCR (VENTIO ~ VELTIO)
private const val MATCH_SHARE = 0.6 // kolik slov sponzora se musí shodovat v obou směrech

fun norm(w: String): String =
    Normalizer.normalize(w, Normalizer.Form.NFD).replace(Regex("\\p{M}"), "").uppercase().replace(Regex("[^A-Z0-9]"), "")

fun words(text: String): List<String> =
    text.split(Regex("\\s+")).map(::norm).filter { it.length >= 3 && !it.all(Char::isDigit) }

fun lev(a: String, b: String): Int {
    var prev = IntArray(b.length + 1) { it }
    for (i in 1..a.length) {
        val cur = IntArray(b.length + 1)
        cur[0] = i
        for (j in 1..b.length) cur[j] = min(min(prev[j] + 1, cur[j - 1] + 1), prev[j - 1] + if (a[i - 1] == b[j - 1]) 0 else 1)
        prev = cur
    }
    return prev[b.length]
}

fun sim(a: String, b: String): Double = 1.0 - lev(a, b).toDouble() / max(a.length, b.length)

private fun close(a: String, b: String) = a.length >= 4 && b.length >= 4 && sim(a, b) >= WORD_SIM

/**
 * Slova sponzora z LED pásu pro každou fotku. Statické bannery poznáme tak, že jejich slova jsou
 * na velké části alba; LED pás je pod nimi, a z textu pod nimi bereme jen ten největší.
 * Fotka bez čitelného textu dostane prázdnou množinu a s ničím se nespojí.
 */
fun sponsorKeys(photos: List<Scored>): List<Set<String>> {
    val df = HashMap<String, Int>()
    photos.forEach { p -> p.lines.flatMap { words(it.text) }.toSet().forEach { df.merge(it, 1, Int::plus) } }
    val anchors = df.filterValues { it >= ANCHOR_SHARE * photos.size }.keys
    fun isAnchor(w: String) = w.length >= 4 && anchors.any { sim(w, it) >= ANCHOR_SIM }
    return photos.map { p ->
        val line = p.lines.filter { l -> words(l.text).any(::isAnchor) }.maxOfOrNull { it.bottom } ?: 0
        val below = p.lines.filter { it.top >= line - 5 && words(it.text).isNotEmpty() }
        val maxH = below.maxOfOrNull { it.bottom - it.top } ?: return@map emptySet()
        below.filter { it.bottom - it.top >= 0.5 * maxH }.flatMap { words(it.text) }.filter { it.length >= 4 }.toSet()
    }
}

fun sameSponsor(a: Set<String>, b: Set<String>): Boolean {
    if (a.isEmpty() || b.isEmpty()) return false
    val ma = a.count { x -> b.any { close(x, it) } }
    val mb = b.count { y -> a.any { close(y, it) } }
    return min(ma.toDouble() / a.size, mb.toDouble() / b.size) >= MATCH_SHARE
}

/** Pro každou fotku index „nejlepší“ fotky jejího sponzora: nejvíc přečteného textu, pak nejostřejší. */
fun bestOfGroup(photos: List<Scored>, keys: List<Set<String>>): IntArray {
    val parent = IntArray(photos.size) { it }
    fun root(i: Int): Int { var r = i; while (parent[r] != r) r = parent[r]; return r }
    for (i in photos.indices) for (j in i + 1 until photos.size) {
        if (sameSponsor(keys[i], keys[j])) parent[root(i)] = root(j)
    }
    val best = HashMap<Int, Int>()
    for (i in photos.indices) {
        val r = root(i)
        val b = best[r]
        if (b == null || keys[i].size > keys[b].size || keys[i].size == keys[b].size && photos[i].sharp > photos[b].sharp) best[r] = i
    }
    return IntArray(photos.size) { best.getValue(root(it)) }
}

/** Co jde do „Smazat“. Nejlepší fotka každého sponzora zůstane vždy, i když je rozmazaná. */
fun pick(photos: List<Scored>, best: IntArray, mode: Mode, blurBelow: Double): List<Scored> =
    photos.filterIndexed { i, p -> best[i] != i && (mode.dupes || mode.blur && p.sharp < blurBelow) }

/** Rozptyl Laplaciánu šedotónového obrazu: čím nižší, tím víc rozmazané. */
fun lapVar(g: IntArray, w: Int, h: Int): Double {
    var sum = 0.0
    var sq = 0.0
    var n = 0
    for (y in 1 until h - 1) for (x in 1 until w - 1) {
        val i = y * w + x
        val l = (4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]).toDouble()
        sum += l
        sq += l * l
        n++
    }
    if (n == 0) return 0.0
    val mean = sum / n
    return sq / n - mean * mean
}
