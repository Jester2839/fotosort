package cz.fotosort.mobile

import android.content.ContentResolver
import android.content.ContentUris
import android.graphics.Bitmap
import android.graphics.ImageDecoder
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import android.net.Uri
import android.provider.MediaStore.Images.Media
import kotlin.math.max

const val TARGET_ALBUM = "Smazat"

class Album(val name: String, val count: Int)

fun uriOf(id: Long): Uri = ContentUris.withAppendedId(Media.EXTERNAL_CONTENT_URI, id)

fun ContentResolver.albums(): List<Album> {
    val counts = HashMap<String, Int>()
    query(Media.EXTERNAL_CONTENT_URI, arrayOf(Media.BUCKET_DISPLAY_NAME), null, null, null)?.use { c ->
        while (c.moveToNext()) {
            val name = c.getString(0) ?: continue
            counts.merge(name, 1, Int::plus)
        }
    }
    counts.remove(TARGET_ALBUM)
    return counts.map { Album(it.key, it.value) }.sortedByDescending { it.count }
}

/** Složka alba „Smazat“: ta, kterou už má v galerii, jinak Pictures/Smazat/. */
fun ContentResolver.targetPath(): String {
    query(Media.EXTERNAL_CONTENT_URI, arrayOf(Media.RELATIVE_PATH), "${Media.BUCKET_DISPLAY_NAME}=?", arrayOf(TARGET_ALBUM), null)
        ?.use { c -> if (c.moveToFirst()) c.getString(0)?.let { return it } }
    return "Pictures/$TARGET_ALBUM/"
}

/** Id všech fotek v albu, od nejstarší. */
fun ContentResolver.photos(album: String): List<Long> {
    val out = ArrayList<Long>()
    query(Media.EXTERNAL_CONTENT_URI, arrayOf(Media._ID), "${Media.BUCKET_DISPLAY_NAME}=?", arrayOf(album), "${Media.DATE_TAKEN} ASC")
        ?.use { c -> while (c.moveToNext()) out.add(c.getLong(0)) }
    return out
}

private val ocr by lazy { TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS) }

/**
 * Dekóduje náhled s delší stranou 1024 px (na tuhle velikost jsou vyladěné prahy), přečte text
 * a na polovině spočítá ostrost. Vadný soubor vrátí null; když selže jen OCR, fotka zůstane bez textu.
 */
fun ContentResolver.score(id: Long): Scored? = try {
    val big = ImageDecoder.decodeBitmap(ImageDecoder.createSource(this, uriOf(id))) { dec, info, _ ->
        dec.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        val s = 1024.0 / max(info.size.width, info.size.height)
        if (s < 1) dec.setTargetSize((info.size.width * s).toInt(), (info.size.height * s).toInt())
    }
    val lines = runCatching {
        Tasks.await(ocr.process(InputImage.fromBitmap(big, 0))).textBlocks.flatMap { it.lines }
            .mapNotNull { l -> l.boundingBox?.let { Line(l.text, it.top, it.bottom) } }
    }.getOrDefault(emptyList())
    val bmp = Bitmap.createScaledBitmap(big, max(1, big.width / 2), max(1, big.height / 2), true)
    big.recycle()
    val w = bmp.width
    val h = bmp.height
    val px = IntArray(w * h)
    bmp.getPixels(px, 0, w, 0, 0, w, h)
    bmp.recycle()
    val gray = IntArray(w * h) {
        val c = px[it]
        (299 * (c shr 16 and 255) + 587 * (c shr 8 and 255) + 114 * (c and 255)) / 1000
    }
    Scored(id, lapVar(gray, w, h), lines)
} catch (e: Exception) {
    null
}
