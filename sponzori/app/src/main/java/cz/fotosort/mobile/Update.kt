package cz.fotosort.mobile

import org.json.JSONArray
import java.net.URL

class Update(val version: String, val apkUrl: String)

/** "1.2.3" → 10203, stejně jako versionCode v build.gradle.kts. */
fun versionNumber(v: String): Int = v.split(".").fold(0) { acc, p -> acc * 100 + (p.toIntOrNull() ?: 0) }

/** Nejnovější release sponzori-vX.Y.Z na GitHubu, pokud je novější než tahle appka. Bez sítě vrátí null. */
fun findUpdate(): Update? = runCatching {
    val releases = JSONArray(URL("https://api.github.com/repos/Jester2839/fotosort/releases?per_page=30").readText())
    (0 until releases.length()).map { releases.getJSONObject(it) }
        .filter { it.getString("tag_name").startsWith("sponzori-v") }
        .mapNotNull { r ->
            val apk = r.getJSONArray("assets").let { a -> (0 until a.length()).map { a.getJSONObject(it) } }
                .firstOrNull { it.getString("name").endsWith(".apk") } ?: return@mapNotNull null
            Update(r.getString("tag_name").removePrefix("sponzori-v"), apk.getString("browser_download_url"))
        }
        .maxByOrNull { versionNumber(it.version) }
        ?.takeIf { versionNumber(it.version) > versionNumber(BuildConfig.VERSION_NAME) }
}.getOrNull()
