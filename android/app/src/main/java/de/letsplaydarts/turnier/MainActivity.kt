package de.letsplaydarts.turnier

import android.app.Activity
import android.app.AlertDialog
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.text.InputType
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.Toast
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/**
 * LPD Turnier (P1-35, P1-36, E-42).
 *
 * Zeigt nur die Tablet-Ansicht vom Laptop (`/?tablet=current`) in einer
 * WebView: Vollbild ohne Status- und Navigationsleiste (nach Wischen vom
 * Rand kommen sie kurz und verschwinden von selbst – ohne Hinweis über dem
 * Ziffernfeld), fest hochkant, Bildschirm bleibt an. Ohne Verbindung liegt
 * der eigene Ladebildschirm „Verbinde …“ darüber, die App prüft alle 3 s
 * und lädt dann neu. Nach dem ersten Laden fragt sie den Laptop, ob dort
 * eine neuere App liegt („Update installieren?“).
 */
class MainActivity : Activity() {

    companion object {
        const val EVENT_BASE = "http://192.168.0.10:8080"
        private const val RETRY_MS = 3000L
        private const val INSTALL_ACTION = "de.letsplaydarts.turnier.INSTALL_STATUS"
    }

    private lateinit var web: WebView
    private lateinit var splash: WebView
    private val handler = Handler(Looper.getMainLooper())
    private val prefs by lazy { getSharedPreferences("lpd", Context.MODE_PRIVATE) }
    private var mainFailed = false
    private var updateChecked = false
    private var installReceiverRegistered = false

    private fun base(): String = prefs.getString("base", EVENT_BASE) ?: EVENT_BASE
    private fun startUrl() = "${base()}/?tablet=current"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        val root = FrameLayout(this)
        root.setBackgroundColor(0xFF050608.toInt())
        web = WebView(this)
        splash = WebView(this)
        listOf(web, splash).forEach { setupWebView(it) }
        root.addView(web, FrameLayout.LayoutParams(-1, -1))
        root.addView(splash, FrameLayout.LayoutParams(-1, -1))
        setContentView(root)

        web.webViewClient = object : WebViewClient() {
            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) failed()
            }

            override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
                if (request.isForMainFrame && response.statusCode >= 500) failed()
            }

            override fun onPageFinished(view: WebView, url: String) {
                if (!mainFailed && url.startsWith(base())) {
                    splash.visibility = View.GONE
                    checkUpdateOnce()
                }
            }

            // Alles bleibt in der App (kein externer Browser).
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = false
        }
        web.webChromeClient = WebChromeClient()
        splash.webViewClient = WebViewClient()

        splash.loadUrl("file:///android_asset/verbinde.html")
        loadMain()
        hideBars()
    }

    private fun setupWebView(view: WebView) {
        view.setBackgroundColor(0xFF050608.toInt())
        view.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            // Schriftgröße von Android nicht übernehmen – das Layout ist auf 800 × 1280 gebaut.
            textZoom = 100
            cacheMode = WebSettings.LOAD_DEFAULT
            allowFileAccess = true
        }
        view.isVerticalScrollBarEnabled = false
        view.isHorizontalScrollBarEnabled = false
        view.addJavascriptInterface(Bridge(), "LPDApp")
    }

    private fun loadMain() {
        mainFailed = false
        web.loadUrl(startUrl())
    }

    private fun failed() {
        mainFailed = true
        splash.visibility = View.VISIBLE
        splash.evaluateJavascript("window.lpdRefresh && window.lpdRefresh()", null)
        handler.removeCallbacks(retry)
        handler.postDelayed(retry, RETRY_MS)
    }

    /** Laptop erreichbar? Dann Tablet-Ansicht neu laden, sonst in 3 s wieder. */
    private val retry = object : Runnable {
        override fun run() {
            val url = "${base()}/api/version"
            thread {
                val ok = try {
                    val c = URL(url).openConnection() as HttpURLConnection
                    c.connectTimeout = 2500
                    c.readTimeout = 2500
                    val code = c.responseCode
                    c.disconnect()
                    code == 200
                } catch (_: Exception) {
                    false
                }
                runOnUiThread { if (ok) loadMain() else handler.postDelayed(this, RETRY_MS) }
            }
        }
    }

    // ---- Vollbild ----

    private fun hideBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let {
                it.hide(WindowInsets.Type.systemBars())
                it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = (View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                or View.SYSTEM_UI_FLAG_FULLSCREEN
                or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN)
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideBars()
    }

    override fun onResume() {
        super.onResume()
        hideBars()
        // Zurück aus „Unbekannte Apps installieren“: Update erneut anbieten.
        if (!mainFailed && splash.visibility == View.GONE) checkUpdateOnce()
    }

    /** Zurück-Taste tut nichts – die App ist der Startbildschirm. */
    @Deprecated("Absichtlich leer")
    override fun onBackPressed() {
    }

    // ---- Brücke zur Tablet-Ansicht ----

    inner class Bridge {
        @JavascriptInterface fun isApp(): Boolean = true
        /** E-42: gemeinsamer App-Schlüssel – die Tablet-Ansicht schickt ihn mit. */
        @JavascriptInterface fun appKey(): String = BuildConfig.APP_KEY
        @JavascriptInterface fun version(): String = BuildConfig.VERSION_NAME
        @JavascriptInterface fun address(): String = base()
        @JavascriptInterface fun openMenu() { runOnUiThread { showMenu() } }
    }

    // ---- Verstecktes Menü (5× auf das Logo im Ladebildschirm) ----

    private fun showMenu() {
        val items = arrayOf(
            "Event-Adresse verwenden (192.168.0.10:8080)",
            "Test-Adresse eingeben …",
            "Android-Einstellungen öffnen",
            "Abbrechen",
        )
        AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
            .setTitle("LPD Turnier ${BuildConfig.VERSION_NAME} · ${base().removePrefix("http://")}")
            .setItems(items) { _, which ->
                when (which) {
                    0 -> setBase(EVENT_BASE)
                    1 -> askTestAddress()
                    2 -> startActivity(Intent(Settings.ACTION_SETTINGS))
                }
            }
            .show()
    }

    private fun askTestAddress() {
        val input = EditText(this)
        input.inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
        input.setText(base().removePrefix("http://"))
        AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
            .setTitle("Test-Adresse (z. B. 192.168.1.71:8081)")
            .setView(input)
            .setPositiveButton("Übernehmen") { _, _ ->
                val text = input.text.toString().trim().removePrefix("http://").trimEnd('/')
                if (text.isNotEmpty()) setBase("http://$text")
            }
            .setNegativeButton("Abbrechen", null)
            .show()
    }

    private fun setBase(value: String) {
        prefs.edit().putString("base", value).apply()
        updateChecked = false
        splash.visibility = View.VISIBLE
        splash.evaluateJavascript("window.lpdRefresh && window.lpdRefresh()", null)
        loadMain()
    }

    // ---- App-Update über den Laptop (P1-36) ----

    private fun checkUpdateOnce() {
        if (updateChecked) return
        updateChecked = true
        val url = "${base()}/app/app.json"
        thread {
            try {
                val c = URL(url).openConnection() as HttpURLConnection
                c.connectTimeout = 3000
                c.readTimeout = 3000
                if (c.responseCode != 200) return@thread
                val info = JSONObject(c.inputStream.bufferedReader().readText())
                val code = info.getInt("versionCode")
                val name = info.optString("versionName", "?")
                if (code > BuildConfig.VERSION_CODE) runOnUiThread { askUpdate(name) }
            } catch (_: Exception) {
                // Keine App auf dem Laptop oder offline – beim nächsten Start wieder.
            }
        }
    }

    private fun askUpdate(versionName: String) {
        AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
            .setTitle("Update installieren?")
            .setMessage("Auf dem Laptop liegt LPD Turnier $versionName (installiert: ${BuildConfig.VERSION_NAME}).")
            .setPositiveButton("Installieren") { _, _ -> installUpdate() }
            .setNegativeButton("Später", null)
            .show()
    }

    private fun installUpdate() {
        if (Build.VERSION.SDK_INT >= 26 && !packageManager.canRequestPackageInstalls()) {
            // Einmal pro Tablet: „Aus dieser Quelle zulassen“ einschalten, dann zurück.
            updateChecked = false
            Toast.makeText(this, "Bitte „Aus dieser Quelle zulassen“ einschalten und zurückkehren.", Toast.LENGTH_LONG).show()
            startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$packageName")))
            return
        }
        Toast.makeText(this, "Update wird geladen …", Toast.LENGTH_SHORT).show()
        registerInstallReceiver()
        val apkUrl = "${base()}/app/lpd-turnier.apk"
        thread {
            try {
                val installer = packageManager.packageInstaller
                val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
                val sessionId = installer.createSession(params)
                installer.openSession(sessionId).use { session ->
                    val c = URL(apkUrl).openConnection() as HttpURLConnection
                    c.connectTimeout = 5000
                    c.readTimeout = 30000
                    c.inputStream.use { input ->
                        session.openWrite("lpd-turnier", 0, -1).use { out ->
                            input.copyTo(out)
                            session.fsync(out)
                        }
                    }
                    val flags = PendingIntent.FLAG_UPDATE_CURRENT or (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
                    val pending = PendingIntent.getBroadcast(this, sessionId, Intent(INSTALL_ACTION).setPackage(packageName), flags)
                    session.commit(pending.intentSender)
                }
            } catch (e: Exception) {
                runOnUiThread { Toast.makeText(this, "Update fehlgeschlagen: ${e.message}", Toast.LENGTH_LONG).show() }
            }
        }
    }

    private fun registerInstallReceiver() {
        if (installReceiverRegistered) return
        installReceiverRegistered = true
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) {
                when (intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
                    PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                        // Android verlangt den Tipp auf „Installieren“.
                        val confirm = if (Build.VERSION.SDK_INT >= 33) {
                            intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java)
                        } else {
                            @Suppress("DEPRECATION") intent.getParcelableExtra(Intent.EXTRA_INTENT)
                        }
                        confirm?.let { startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
                    }
                    PackageInstaller.STATUS_SUCCESS -> Unit
                    else -> Toast.makeText(context, "Update nicht installiert: ${intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE) ?: "abgebrochen"}", Toast.LENGTH_LONG).show()
                }
            }
        }
        val filter = IntentFilter(INSTALL_ACTION)
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
        else @Suppress("UnspecifiedRegisterReceiverFlag") registerReceiver(receiver, filter)
    }
}
