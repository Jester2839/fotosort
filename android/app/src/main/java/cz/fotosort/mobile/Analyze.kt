package cz.fotosort.mobile

import kotlin.math.max

class Scored(val id: Long, val taken: Long, val sharp: Double, val hash: Long)

private const val SERIES_GAP_MS = 5_000L
private const val SERIES_MAX_DIST = 12 // z 64 bitů dHash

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

/**
 * Co jde do „Ke smazání“: všechny rozmazané + z každé série (po sobě jdoucí podobné snímky
 * do 5 s od sebe) vše kromě nejostřejšího. `all` musí být seřazené podle času.
 */
fun pick(all: List<Scored>, blurBelow: Double): List<Scored> {
    val out = HashSet<Scored>()
    var group = ArrayList<Scored>()
    fun flush() {
        if (group.size > 1) {
            val best = group.maxBy { it.sharp }
            group.filterTo(out) { it !== best }
        }
        group = ArrayList()
    }
    for (s in all) {
        val prev = group.lastOrNull()
        val sameSeries = prev != null &&
            s.taken - prev.taken <= SERIES_GAP_MS &&
            java.lang.Long.bitCount(s.hash xor prev.hash) <= SERIES_MAX_DIST
        if (prev != null && !sameSeries) flush()
        group.add(s)
    }
    flush()
    all.filterTo(out) { it.sharp < blurBelow }
    return all.filter { it in out }
}
