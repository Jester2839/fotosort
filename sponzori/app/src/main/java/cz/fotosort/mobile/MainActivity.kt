package cz.fotosort.mobile

import android.Manifest
import android.app.Activity
import android.app.Application
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.content.IntentSender
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.os.Bundle
import android.provider.MediaStore
import android.util.Size
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.IntentSenderRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.dynamicDarkColorScheme
import androidx.compose.material3.dynamicLightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.concurrent.atomic.AtomicInteger

class Vm(app: Application) : AndroidViewModel(app) {
    private val cr = app.contentResolver

    var albums by mutableStateOf<List<Album>?>(null)
    var progress by mutableStateOf<Pair<Int, Int>?>(null)
    var scored by mutableStateOf<List<Scored>?>(null)
    var best by mutableStateOf(IntArray(0))
    var mode by mutableStateOf(Mode.BOTH)
    var message by mutableStateOf<String?>(null)
    var threshold by mutableFloatStateOf(300f) // na ukázkách ze zápasu měla nejhorší fotka ~450
    var pending: List<Scored> = emptyList()
    var update by mutableStateOf<Update?>(null)

    init {
        viewModelScope.launch(Dispatchers.IO) { update = findUpdate() }
    }

    fun loadAlbums() {
        viewModelScope.launch(Dispatchers.IO) { albums = cr.albums() }
    }

    fun analyze(album: String) {
        viewModelScope.launch {
            val photos = withContext(Dispatchers.IO) { cr.photos(album) }
            val done = AtomicInteger()
            progress = 0 to photos.size
            val res = withContext(Dispatchers.Default) {
                photos.map { id ->
                    async { cr.score(id).also { progress = done.incrementAndGet() to photos.size } }
                }.awaitAll()
            }
            val ok = res.filterNotNull()
            best = withContext(Dispatchers.Default) { bestOfGroup(ok, sponsorKeys(ok)) }
            scored = ok
            progress = null
        }
    }

    /** Systémový dialog „povolit úpravu N fotek“; po souhlasu se volá move(). */
    fun writeRequest(photos: List<Scored>): IntentSender {
        pending = photos
        return MediaStore.createWriteRequest(cr, photos.map { uriOf(it.id) }).intentSender
    }

    fun move() {
        viewModelScope.launch(Dispatchers.IO) {
            val path = cr.targetPath()
            val v = ContentValues().apply { put(MediaStore.Images.Media.RELATIVE_PATH, path) }
            val n = pending.count { cr.update(uriOf(it.id), v, null, null) > 0 }
            scored = null
            message = "Přesunuto $n z ${pending.size} fotek do alba $TARGET_ALBUM ($path). Zkontroluj ho v Galerii."
        }
    }
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent { App() }
    }
}

@Composable
fun App(vm: Vm = viewModel()) {
    val ctx = LocalContext.current
    var granted by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_MEDIA_IMAGES) ==
                PackageManager.PERMISSION_GRANTED,
        )
    }
    val askPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted = it }
    val askMove = rememberLauncherForActivityResult(ActivityResultContracts.StartIntentSenderForResult()) {
        if (it.resultCode == Activity.RESULT_OK) vm.move()
    }
    LaunchedEffect(granted) { if (granted) vm.loadAlbums() }

    val dark = isSystemInDarkTheme()
    MaterialTheme(colorScheme = if (dark) dynamicDarkColorScheme(ctx) else dynamicLightColorScheme(ctx)) {
        Surface(Modifier.fillMaxSize()) {
            Column(Modifier.safeDrawingPadding().padding(16.dp)) {
                vm.update?.let { u ->
                    Row(Modifier.fillMaxWidth().padding(bottom = 8.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                        Text("Nová verze v${u.version}")
                        Button(onClick = { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(u.apkUrl))) }) { Text("Stáhnout") }
                    }
                }
                val scored = vm.scored
                val progress = vm.progress
                val message = vm.message
                val albums = vm.albums
                when {
                    !granted -> Centered {
                        Text("Appka potřebuje vidět fotky v galerii. Zvol „Povolit vše“, ne jen vybrané.")
                        Button(onClick = { askPermission.launch(Manifest.permission.READ_MEDIA_IMAGES) }) {
                            Text("Povolit přístup k fotkám")
                        }
                    }
                    progress != null -> Centered {
                        Text("Analyzuju fotky: ${progress.first} / ${progress.second}")
                        LinearProgressIndicator(
                            progress = { progress.first.toFloat() / progress.second.coerceAtLeast(1) },
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }
                    message != null -> Centered {
                        Text(message)
                        Button(onClick = { vm.message = null; vm.loadAlbums() }) { Text("Hotovo") }
                    }
                    scored != null -> Review(vm, scored) { askMove.launch(IntentSenderRequest.Builder(it).build()) }
                    albums == null -> Centered { CircularProgressIndicator() }
                    albums.isEmpty() -> Centered { Text("V galerii není žádné album s fotkami.") }
                    else -> AlbumList(albums) { vm.analyze(it) }
                }
            }
        }
    }
}

@Composable
private fun Centered(content: @Composable () -> Unit) {
    Column(Modifier.fillMaxSize(), Arrangement.spacedBy(16.dp, Alignment.CenterVertically), Alignment.CenterHorizontally) {
        content()
    }
}

@Composable
private fun AlbumList(albums: List<Album>, onPick: (String) -> Unit) {
    Text("Které album roztřídit?", style = MaterialTheme.typography.headlineSmall)
    Text("Sponzoři v${BuildConfig.VERSION_NAME}", style = MaterialTheme.typography.labelMedium, modifier = Modifier.padding(bottom = 8.dp))
    LazyColumn {
        items(albums, key = { it.name }) { a ->
            ListItem(
                headlineContent = { Text(a.name) },
                supportingContent = { Text("${a.count} fotek") },
                modifier = Modifier.clickable { onPick(a.name) },
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun Review(vm: Vm, scored: List<Scored>, onMove: (IntentSender) -> Unit) {
    val picked = remember(scored, vm.best, vm.mode, vm.threshold) { pick(scored, vm.best, vm.mode, vm.threshold.toDouble()) }
    val sponsors = remember(vm.best) { vm.best.toSet().size }
    Column(Modifier.fillMaxSize()) {
        Text("${picked.size} z ${scored.size} fotek půjde do alba $TARGET_ALBUM", style = MaterialTheme.typography.titleMedium)
        Text("Rozpoznaných sponzorů: $sponsors. Od každého zůstane aspoň jedna fotka.")
        SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth().padding(vertical = 8.dp)) {
            Mode.entries.forEachIndexed { i, m ->
                SegmentedButton(
                    selected = vm.mode == m,
                    onClick = { vm.mode = m },
                    shape = SegmentedButtonDefaults.itemShape(i, Mode.entries.size),
                ) { Text(m.label) }
            }
        }
        if (vm.mode.blur) {
            Text("Rozmazané: ostrost pod ${vm.threshold.toInt()} (číslo na náhledu je ostrost fotky)")
            Slider(value = vm.threshold, onValueChange = { vm.threshold = it }, valueRange = 0f..2000f)
        }
        LazyVerticalGrid(GridCells.Adaptive(96.dp), Modifier.weight(1f)) {
            items(picked, key = { it.id }) { Thumb(it) }
        }
        Row(Modifier.fillMaxWidth().padding(top = 8.dp), Arrangement.spacedBy(8.dp)) {
            OutlinedButton(onClick = { vm.scored = null }) { Text("Zpět") }
            Button(enabled = picked.isNotEmpty(), onClick = { onMove(vm.writeRequest(picked)) }) {
                Text("Přesunout do $TARGET_ALBUM")
            }
        }
    }
}

@Composable
private fun Thumb(s: Scored) {
    val cr = LocalContext.current.contentResolver
    val bmp by produceState<Bitmap?>(null, s.id) {
        value = withContext(Dispatchers.IO) { runCatching { cr.loadThumbnail(uriOf(s.id), Size(200, 200), null) }.getOrNull() }
    }
    Box(Modifier.padding(2.dp).aspectRatio(1f)) {
        bmp?.let { Image(it.asImageBitmap(), "Náhled fotky", Modifier.fillMaxSize(), contentScale = ContentScale.Crop) }
        Text(
            s.sharp.toInt().toString(),
            Modifier.align(Alignment.BottomEnd).background(Color(0x99000000)).padding(horizontal = 4.dp),
            color = Color.White,
            fontSize = 11.sp,
        )
    }
}
