package expo.modules.securesurface

import android.app.Activity
import android.content.res.Configuration
import android.provider.MediaStore
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.util.Base64
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia
import expo.modules.kotlin.Promise
import java.io.ByteArrayOutputStream
import kotlin.concurrent.thread
import android.content.ClipData
import android.content.ClipDescription
import android.content.ClipboardManager
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PersistableBundle
import android.view.WindowManager
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Keeps secrets off shared surfaces.
 *
 * - setSecureWindow: FLAG_SECURE on the current activity (no screenshots, no
 *   screen recording, blank in Recents) while a secret is on screen.
 * - setRecentsHidden: Android 13+ only; hides the Recents thumbnail without
 *   blocking screenshots.
 * - setSensitiveString: copies text marked sensitive (the system clipboard
 *   preview hides it) and clears it after expireSeconds if it is still ours.
 */
class SecureSurfaceModule : Module() {
  private val imageRequestCode = 5468
  private var imagePromise: Promise? = null
  private val handler = Handler(Looper.getMainLooper())
  private var pendingClear: Runnable? = null
  private var clipListener: ClipboardManager.OnPrimaryClipChangedListener? = null
  /** set when the clipboard changed after our copy (seen only while we're in front) */
  private var clipReplaced = false

  private val clipboard: ClipboardManager?
    get() = appContext.reactContext?.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager

  // Android 14+ reports the event without granting access to the photo library.
  // Keep the API 34 class out of the module fields on older Android versions.
  private var observing = false
  private var removeScreenshotCallback: (() -> Unit)? = null

  private fun updateScreenshotCallback() {
    removeScreenshotCallback?.invoke()
    removeScreenshotCallback = null
    if (!observing || Build.VERSION.SDK_INT < 34) return
    val activity = appContext.currentActivity ?: return
    val callback = Activity.ScreenCaptureCallback { sendEvent("onScreenshot", emptyMap<String, Any>()) }
    activity.registerScreenCaptureCallback(activity.mainExecutor, callback)
    removeScreenshotCallback = { activity.unregisterScreenCaptureCallback(callback) }
  }

  override fun definition() = ModuleDefinition {
    Name("SecureSurface")
    Events("onScreenshot")
    OnStartObserving("onScreenshot") {
      handler.post { observing = true; updateScreenshotCallback() }
    }
    OnStopObserving("onScreenshot") {
      handler.post { observing = false; updateScreenshotCallback() }
    }
    OnActivityEntersForeground { handler.post { updateScreenshotCallback() } }
    OnActivityEntersBackground {
      handler.post { removeScreenshotCallback?.invoke(); removeScreenshotCallback = null }
    }

    AsyncFunction("pickFeedbackImage") { promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null || imagePromise != null) {
        promise.reject("ERR_FEEDBACK_PICK", "Photo picker unavailable", null)
        return@AsyncFunction
      }
      imagePromise = promise
      try {
        val intent = PickVisualMedia().createIntent(activity, PickVisualMediaRequest(PickVisualMedia.ImageOnly))
        // Android owns the tabs. Match the app's monochrome controls with a
        // neutral accent inside Photo Picker's allowed luminance range.
        if (Build.VERSION.SDK_INT >= 35 && intent.action == MediaStore.ACTION_PICK_IMAGES) {
          val night = activity.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
          val accent = if (night == Configuration.UI_MODE_NIGHT_YES) 0xFFD4D4D4L else 0xFF424242L
          intent.putExtra(MediaStore.EXTRA_PICK_IMAGES_ACCENT_COLOR, accent)
        }
        activity.startActivityForResult(intent, imageRequestCode)
      } catch (e: Exception) {
        imagePromise = null
        promise.reject("ERR_FEEDBACK_PICK", "Could not open photo picker", e)
      }
    }.runOnQueue(Queues.MAIN)

    OnActivityResult { activity, (code, result, intent) ->
      if (code != imageRequestCode) return@OnActivityResult
      val promise = imagePromise ?: return@OnActivityResult
      imagePromise = null
      val uri = PickVisualMedia().parseResult(result, intent)
      if (uri == null) {
        promise.resolve(null)
        return@OnActivityResult
      }
      val context = activity.applicationContext
      thread(name = "FeedbackImage") {
        try {
          promise.resolve(readImage(context, uri))
        } catch (e: Exception) {
          promise.reject("ERR_FEEDBACK_PICK", "Could not read image", e)
        }
      }
    }

    AsyncFunction("copyFeedbackImage") { base64: String ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      val cm = clipboard ?: return@AsyncFunction false
      FeedbackImageProvider.copy(context, cm, Base64.decode(base64, Base64.NO_WRAP))
      true
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("setSecureWindow") { enabled: Boolean ->
      val activity = appContext.currentActivity ?: return@AsyncFunction
      if (enabled) {
        activity.window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
      } else {
        activity.window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("setRecentsHidden") { hidden: Boolean ->
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        appContext.currentActivity?.setRecentsScreenshotEnabled(!hidden)
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("setSensitiveString") { text: String, expireSeconds: Double ->
      val cm = clipboard ?: return@AsyncFunction false
      val clip = ClipData.newPlainText("", text)
      val extras = PersistableBundle()
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        extras.putBoolean(ClipDescription.EXTRA_IS_SENSITIVE, true)
      }
      // The key before Android 13 made it a constant; some OEM keyboards read it.
      extras.putBoolean("android.content.extra.IS_SENSITIVE", true)
      clip.description.extras = extras

      cm.setPrimaryClip(clip)
      watchForReplacement(cm, text)
      scheduleClear(text, expireSeconds)
      true
    }.runOnQueue(Queues.MAIN)

    OnDestroy {
      handler.post { observing = false; updateScreenshotCallback() }
      pendingClear?.let { handler.removeCallbacks(it) }
      pendingClear = null
      clipListener?.let { listener -> clipboard?.removePrimaryClipChangedListener(listener) }
      clipListener = null
    }
  }

  // Re-encode pixels without the original metadata, bounding memory for large photos.
  private fun readImage(context: Context, uri: Uri): String {
    require(uri.scheme == "content")
    val resolver = context.contentResolver
    val bitmap = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      ImageDecoder.decodeBitmap(ImageDecoder.createSource(resolver, uri)) { decoder, info, _ ->
        decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        val scale = maxOf(info.size.width, info.size.height) / 2048.0
        if (scale > 1) decoder.setTargetSize(
          (info.size.width / scale).toInt().coerceAtLeast(1),
          (info.size.height / scale).toInt().coerceAtLeast(1)
        )
      }
    } else {
      val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      resolver.openInputStream(uri).use { BitmapFactory.decodeStream(it, null, options) }
      options.inJustDecodeBounds = false
      while (maxOf(options.outWidth, options.outHeight) / options.inSampleSize > 2048) {
        options.inSampleSize *= 2
      }
      requireNotNull(resolver.openInputStream(uri).use { BitmapFactory.decodeStream(it, null, options) })
    }
    val output = ByteArrayOutputStream()
    try {
      check(bitmap.compress(Bitmap.CompressFormat.JPEG, 92, output))
    } finally {
      bitmap.recycle()
    }
    return Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
  }

  private fun watchForReplacement(cm: ClipboardManager, text: String) {
    clipListener?.let { cm.removePrimaryClipChangedListener(it) }
    clipReplaced = false
    val listener = ClipboardManager.OnPrimaryClipChangedListener {
      // The callback can also arrive for our own copy, so compare when we can read.
      val current: String? = try {
        cm.primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.text?.toString()
      } catch (_: Exception) {
        null
      }
      if (current == null || current != text) clipReplaced = true
    }
    clipListener = listener
    cm.addPrimaryClipChangedListener(listener)
  }

  private fun scheduleClear(text: String, expireSeconds: Double) {
    pendingClear?.let { handler.removeCallbacks(it) }
    val delayMs = (expireSeconds.coerceAtLeast(1.0) * 1000).toLong()
    val task = Runnable {
      pendingClear = null
      val cm = clipboard ?: return@Runnable
      clipListener?.let { cm.removePrimaryClipChangedListener(it) }
      clipListener = null
      // Android 10+ only lets the app in front read the clipboard. If we can
      // read it, compare; if we can't, clear only if nothing replaced our copy
      // while we were watching.
      val current: String? = try {
        cm.primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.text?.toString()
      } catch (_: Exception) {
        null
      }
      val stillOurs = if (current != null) current == text else !clipReplaced
      if (!stillOurs) return@Runnable
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
          cm.clearPrimaryClip()
        } else {
          cm.setPrimaryClip(ClipData.newPlainText("", ""))
        }
      } catch (_: Exception) {
        // nothing more we can do
      }
    }
    pendingClear = task
    handler.postDelayed(task, delayMs)
  }
}
