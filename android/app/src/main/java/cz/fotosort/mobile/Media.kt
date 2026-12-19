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

/** (id, čas pořízení v ms) všech fotek v albu, od nejstarší. */
fun ContentResolver.photos(album: String): List<Pair<Long, Long>> {
    val out = ArrayList<Pair<Long, Long>>()
    val proj = arrayOf(Media._ID, Media.DATE_TAKEN, Media.DATE_ADDED)
    query(Media.EXTERNAL_CONTENT_URI, proj, "${Media.BUCKET_DISPLAY_NAME}=?", arrayOf(album), null)?.use { c ->
        while (c.moveToNext()) {
            val taken = c.getLong(1).takeIf { it > 0 } ?: (c.getLong(2) * 1000)
            out.add(c.getLong(0) to taken)
        }
    }
    return out.sortedBy { it.second }
}

private val ocr by lazy { TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS) }

/** Dekóduje náhled ~1024 px pro čtení textu, zmenší na ~512 px a spočítá ostrost + hash. Vadný soubor vrátí null. */
fun ContentResolver.score(id: Long, taken: Long): Scored? = try {
    val big = ImageDecoder.decodeBitmap(ImageDecoder.createSource(this, uriOf(id))) { dec, info, _ ->
        dec.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        dec.setTargetSampleSize(max(1, max(info.size.width, info.size.height) / 1024))
    }
    val words = runCatching { tokens(Tasks.await(ocr.process(InputImage.fromBitmap(big, 0))).text) }.getOrDefault(emptySet())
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
    Scored(id, taken, lapVar(gray, w, h), dhash(gray, w, h), words)
} catch (e: Exception) {
    null
}
