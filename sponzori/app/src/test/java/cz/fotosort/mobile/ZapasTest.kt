package cz.fotosort.mobile

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Skutečná data: OCR 122 fotek LED mantinelu ze zápasu a ručně označený sponzor u každé. */
class ZapasTest {
    private val rows = javaClass.getResource("/zapas.tsv")!!.readText().lines()
        .filter { it.isNotBlank() && !it.startsWith("#") }.map { it.split("\t") }
    private val labels = rows.groupBy { it[0].toInt() }.toSortedMap().mapValues { it.value[0][1] }
    private val photos = rows.groupBy { it[0].toInt() }.toSortedMap().map { (i, r) ->
        Scored(i.toLong(), r[0][2].toDouble(), r.filter { it[5].isNotEmpty() }.map { Line(it[5], it[3].toInt(), it[4].toInt()) })
    }
    private val best = bestOfGroup(photos, sponsorKeys(photos))

    @Test
    fun everySponsorKeepsAtLeastOnePhotoInEveryMode() {
        for (mode in Mode.entries) {
            val moved = pick(photos, best, mode, blurBelow = 1e9).map { it.id.toInt() }.toSet()
            val kept = labels.filterKeys { it !in moved }.values.toSet()
            assertEquals("$mode: ztracení sponzoři", labels.values.toSet() - kept, emptySet<String>())
        }
    }

    @Test
    fun mostDuplicatesAreRemoved() {
        val moved = pick(photos, best, Mode.DUPES, blurBelow = 0.0).size
        // 122 fotek, 51 sponzorů → ideál 71; prototyp v Pythonu odstranil 50
        assertTrue("odstraněno jen $moved", moved >= 45)
    }
}
