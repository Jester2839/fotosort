package cz.fotosort.mobile

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AnalyzeTest {
    @Test
    fun flatImageHasZeroLaplacianAndCheckerboardDoesNot() {
        assertEquals(0.0, lapVar(IntArray(100) { 128 }, 10, 10), 0.0)
        assertTrue(lapVar(IntArray(100) { if ((it / 10 + it % 10) % 2 == 0) 0 else 255 }, 10, 10) > 1000)
    }

    @Test
    fun ocrTyposMatchButSharedGenericWordDoesNot() {
        assertTrue(sameSponsor(setOf("VENTIO"), setOf("VELTIO")))
        assertFalse(sameSponsor(setOf("LOTUS", "PARDUBI"), setOf("PARDUBICE")))
        assertFalse(sameSponsor(setOf("KVIS"), setOf("KVIS", "CLEN", "SKUPINY", "ENTERIA")))
        assertEquals("CESKEDRAHY", norm("České dráhy"))
    }

    @Test
    fun staticBannersAboveAreIgnoredAndBestPhotoAlwaysStays() {
        fun photo(id: Long, sharp: Double, led: String) =
            Scored(id, sharp, listOf(Line("VAHALA SERVISING", 100, 140), Line(led, 500, 600)))
        // MIROS musí být na < 40 % alba, jinak by ho appka správně považovala za statický banner
        val others = listOf("GASCO", "KVIS", "LOTUS").mapIndexed { i, s -> photo(10L + i, 500.0, s) }
        val photos = listOf(photo(1, 10.0, "MIROS"), photo(2, 900.0, "MIROS"), photo(3, 5.0, "PUMA")) + others
        val keys = sponsorKeys(photos)
        assertEquals(listOf(setOf("MIROS"), setOf("MIROS"), setOf("PUMA")), keys.take(3))
        val best = bestOfGroup(photos, keys)
        // jediná fotka PUMA zůstane, i když je nejrozmazanější
        assertEquals(listOf(1L), pick(photos, best, Mode.BOTH, blurBelow = 1000.0).map { it.id })
        assertEquals(listOf(1L), pick(photos, best, Mode.BLUR, blurBelow = 100.0).map { it.id })
        assertEquals(listOf(1L), pick(photos, best, Mode.DUPES, blurBelow = 1000.0).map { it.id })
    }
}
