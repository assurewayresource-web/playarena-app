package expo.modules.downloads

import android.content.ContentValues
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

/** Copies a file the app made into the phone's shared Downloads folder. */
class DownloadsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("Downloads")

    // Returns the name the file was saved under (Android adds "(1)" if it is taken),
    // or null below Android 10, where this would need the storage permission.
    AsyncFunction("save") { sourceUri: String, fileName: String, mimeType: String ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return@AsyncFunction null

      val resolver = (appContext.reactContext ?: throw Exceptions.ReactContextLost()).contentResolver
      val source = File(requireNotNull(Uri.parse(sourceUri).path) { "Not a file: $sourceUri" })
      val values = ContentValues().apply {
        put(MediaStore.Downloads.DISPLAY_NAME, fileName)
        put(MediaStore.Downloads.MIME_TYPE, mimeType)
        put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
        put(MediaStore.Downloads.IS_PENDING, 1)
      }
      val target = requireNotNull(resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)) {
        "Downloads is not available"
      }

      try {
        requireNotNull(resolver.openOutputStream(target)) { "Cannot write to Downloads" }.use { out ->
          source.inputStream().use { it.copyTo(out) }
        }
        resolver.update(target, ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }, null, null)
      } catch (e: Exception) {
        // Removes only the half-written entry created just above.
        resolver.delete(target, null, null)
        throw e
      }

      resolver.query(target, arrayOf(MediaStore.Downloads.DISPLAY_NAME), null, null, null)?.use {
        if (it.moveToFirst()) it.getString(0) else null
      } ?: fileName
    }
  }
}
