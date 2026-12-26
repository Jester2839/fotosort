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
    fun everySponsorKeepsAtLeastOnePhoto() {
        val moved = pick(photos, best).map { it.id.toInt() }.toSet()
        val kept = labels.filterKeys { it !in moved }.values.toSet()
        assertEquals("ztracení sponzoři", emptySet<String>(), labels.values.toSet() - kept)
    }

    @Test
    fun mostDuplicatesAreRemoved() {
        val moved = pick(photos, best).size
        // 122 fotek, 51 sponzorů → ideál 71; prototyp v Pythonu odstranil 50
        assertTrue("odstraněno jen $moved", moved >= 45)
    }
}
