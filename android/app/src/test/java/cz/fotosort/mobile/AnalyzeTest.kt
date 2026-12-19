package cz.fotosort.mobile

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class AnalyzeTest {
    @Test
    fun flatImageHasZeroLaplacianAndCheckerboardDoesNot() {
        assertEquals(0.0, lapVar(IntArray(100) { 128 }, 10, 10), 0.0)
        assertTrue(lapVar(IntArray(100) { if ((it / 10 + it % 10) % 2 == 0) 0 else 255 }, 10, 10) > 1000)
    }

    @Test
    fun seriesKeepsSharpestAndBlurryAloneIsPicked() {
        val series = listOf(
            Scored(1, 0, 200.0, 0b1010),
            Scored(2, 1_000, 300.0, 0b1010), // nejostřejší ze série
            Scored(3, 2_000, 250.0, 0b1011),
        )
        val far = Scored(4, 600_000, 500.0, -1L) // samostatná ostrá, jiný obsah
        val blurry = Scored(5, 1_200_000, 10.0, 0x7FFF_0000_0000L) // samostatná rozmazaná, jiný záběr
        val picked = pick(series + far + blurry, blurBelow = 60.0).map { it.id }
        assertEquals(listOf(1L, 3L, 5L), picked)
    }

    @Test
    fun sameSponsorHoursApartIsGroupedByTextOrComposition() {
        val a = Scored(1, 0, 100.0, 0L, tokens("Kaufland – akce týdne!"))
        val other = Scored(2, 3_600_000, 500.0, -1L, tokens("Budvar 12°"))
        val b = Scored(3, 7_200_000, 300.0, 0x0FL, tokens("KAUFLAND akce TÝDNE"))
        val sameShot = Scored(4, 10_800_000, 50.0, 0x01L) // stejný záběr jako a, bez textu
        assertEquals(listOf(1L, 4L), pick(listOf(a, other, b, sameShot), blurBelow = 0.0).map { it.id })
    }

    @Test
    fun differentSponsorsAreNotGrouped() {
        assertTrue(!sameText(tokens("Kaufland akce"), tokens("Lidl akce")))
        assertTrue(!sameText(tokens("AKCE"), tokens("AKCE SLEVA BUDVAR")))
    }

    @Test
    fun burstWithinTwoSecondsIsSeriesEvenWhenContentDiffers() {
        val burst = listOf(Scored(1, 0, 100.0, 0L), Scored(2, 1_500, 200.0, -1L))
        assertEquals(listOf(1L), pick(burst, blurBelow = 0.0).map { it.id })
    }
}
