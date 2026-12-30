package expo.modules.securesurface

import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.database.MatrixCursor
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.os.PersistableBundle
import android.os.SystemClock
import android.provider.OpenableColumns
import java.io.FileNotFoundException
import java.io.IOException
import java.util.UUID

/** A read-only clipboard URI. No screenshot file survives process death or expiry. */
class FeedbackImageProvider : ContentProvider() {
  companion object {
    private const val TTL = 120_000L
    private data class Image(val uri: Uri, val data: ByteArray, val expires: Long)
    @Volatile private var image: Image? = null

    fun copy(context: Context, clipboard: ClipboardManager, bytes: ByteArray) {
      val uri = Uri.parse("content://${context.packageName}.feedbackimage/${UUID.randomUUID()}/screenshot.jpg")
      image = Image(uri, bytes, SystemClock.elapsedRealtime() + TTL)
      Handler(Looper.getMainLooper()).postDelayed({
        if (image?.uri == uri) image = null
      }, TTL)
      val clip = ClipData.newUri(context.contentResolver, "Screenshot", uri)
      clip.description.extras = PersistableBundle().apply {
        putBoolean("android.content.extra.IS_SENSITIVE", true)
      }
      clipboard.setPrimaryClip(clip)
    }
  }

  private fun bytes(uri: Uri) = image?.takeIf {
    it.uri == uri && SystemClock.elapsedRealtime() < it.expires
  }?.data

  override fun onCreate() = true
  override fun getType(uri: Uri) = "image/jpeg"

  override fun openFile(uri: Uri, mode: String): ParcelFileDescriptor {
    if (mode != "r") throw FileNotFoundException()
    val data = bytes(uri) ?: throw FileNotFoundException()
    return openPipeHelper(uri, "image/jpeg", null, data) { pipe, _, _, _, contents ->
      try {
        ParcelFileDescriptor.AutoCloseOutputStream(pipe).use { it.write(contents) }
      } catch (_: IOException) {
        // The receiving application closed the pipe.
      }
    }
  }

  override fun query(uri: Uri, projection: Array<out String>?, selection: String?,
                     selectionArgs: Array<out String>?, sortOrder: String?): MatrixCursor {
    val columns = projection ?: arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE)
    val cursor = MatrixCursor(columns)
    val data = bytes(uri) ?: return cursor
    cursor.addRow(columns.map {
      when (it) {
        OpenableColumns.DISPLAY_NAME -> "screenshot.jpg"
        OpenableColumns.SIZE -> data.size
        else -> null
      }
    })
    return cursor
  }

  override fun insert(uri: Uri, values: ContentValues?): Uri? = null
  override fun update(uri: Uri, values: ContentValues?, selection: String?, args: Array<out String>?) = 0
  override fun delete(uri: Uri, selection: String?, args: Array<out String>?) = 0
}
