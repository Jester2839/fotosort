package cz.fotosort.mobile

import kotlin.math.max

class Scored(val id: Long, val taken: Long, val sharp: Double, val hash: Long, val words: Set<String> = emptySet())

private const val BURST_MS = 2_000L // takhle rychle po sobě je to série vždy, i když se hýbe objekt
private const val SERIES_GAP_MS = 10_000L
private const val SERIES_MAX_DIST = 20 // z 64 bitů dHash; 12 bylo moc přísné na pohyb ruky a lidí
private const val SAME_SHOT_DIST = 10 // stejný záběr kdykoli v albu (bez časové blízkosti musí být přísnější)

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

/** 64bitový dHash: porovnání sousedních buněk mřížky 9×8. Podobné záběry mají malou Hammingovu vzdálenost. */
fun dhash(g: IntArray, w: Int, h: Int): Long {
    val cell = IntArray(72)
    for (cy in 0 until 8) for (cx in 0 until 9) {
        val x0 = cx * w / 9
        val x1 = max(x0 + 1, (cx + 1) * w / 9)
        val y0 = cy * h / 8
        val y1 = max(y0 + 1, (cy + 1) * h / 8)
        var s = 0L
        var n = 0
        for (y in y0 until y1) for (x in x0 until x1) {
            s += g[y * w + x]
            n++
        }
        cell[cy * 9 + cx] = (s / n).toInt()
    }
    var bits = 0L
    for (cy in 0 until 8) for (cx in 0 until 8) {
        bits = (bits shl 1) or (if (cell[cy * 9 + cx] < cell[cy * 9 + cx + 1]) 1L else 0L)
    }
    return bits
}

/** Slova z OCR, podle kterých se pozná stejný sponzor: jen písmena/číslice, aspoň 3 znaky, velkými. */
fun tokens(text: String): Set<String> =
    text.uppercase().split(Regex("[^\\p{L}\\p{N}]+")).filter { it.length >= 3 }.toSet()

/** Stejný sponzor: aspoň polovina slov společná (Jaccard), a u jednoslovných nápisů přesná shoda. */
fun sameText(a: Set<String>, b: Set<String>): Boolean {
    if (a.isEmpty() || b.isEmpty()) return false
    val common = a.count { it in b }
    if (a.size == 1 || b.size == 1) return a == b && a.first().length >= 4
    return common * 2 >= a.size + b.size - common
}

/**
 * Co jde do „Smazat“: všechny rozmazané + z každé skupiny podobných vše kromě nejostřejšího.
 * Podobné = série (do 2 s, nebo do 10 s a podobné), stejný záběr kdykoli v albu, nebo stejný text na fotce.
 * `all` musí být seřazené podle času.
 */
fun pick(all: List<Scored>, blurBelow: Double): List<Scored> {
    val parent = IntArray(all.size) { it }
    fun root(i: Int): Int { var r = i; while (parent[r] != r) r = parent[r]; parent[i] = r; return r }
    fun join(i: Int, j: Int) { parent[root(i)] = root(j) }
    fun dist(a: Scored, b: Scored) = java.lang.Long.bitCount(a.hash xor b.hash)

    for (i in 1 until all.size) {
        val gap = all[i].taken - all[i - 1].taken
        if (gap <= BURST_MS || gap <= SERIES_GAP_MS && dist(all[i], all[i - 1]) <= SERIES_MAX_DIST) join(i, i - 1)
    }
    // shortcut: O(n²) párů, pro ~2000 fotek ~2 mil. porovnání (zlomek sekundy); na desítky tisíc by chtělo index
    for (i in all.indices) for (j in i + 1 until all.size) {
        if (dist(all[i], all[j]) <= SAME_SHOT_DIST || sameText(all[i].words, all[j].words)) join(i, j)
    }

    val out = HashSet<Int>()
    all.indices.groupBy(::root).values.forEach { g ->
        val best = g.maxBy { all[it].sharp }
        g.filterTo(out) { it != best }
    }
    all.indices.filterTo(out) { all[it].sharp < blurBelow }
    return all.indices.filter { it in out }.map { all[it] }
}
