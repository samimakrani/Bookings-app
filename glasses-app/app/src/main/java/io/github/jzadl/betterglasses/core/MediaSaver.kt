package io.github.jzadl.betterglasses.core

import android.content.ContentValues
import android.content.Context
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.webkit.MimeTypeMap
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Writes a live-view snapshot into the phone's gallery. */
object MediaSaver {
    suspend fun saveSnapshot(context: Context, bitmap: Bitmap): AppResult<Uri> =
        withContext(Dispatchers.IO) {
            val name = "better-glasses-${timestamp()}.png"
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    saveScoped(context, bitmap, name)
                } else {
                    saveLegacy(context, bitmap, name)
                }
            } catch (security: SecurityException) {
                AppResult.Failure(AppError.PermissionDenied)
            } catch (error: IOException) {
                AppResult.Failure(AppError.Io(error.message ?: "Could not save the snapshot."))
            }
        }

    private fun saveScoped(context: Context, bitmap: Bitmap, name: String): AppResult<Uri> {
        val resolver = context.contentResolver
        val values = ContentValues().apply {
            put(MediaStore.Images.Media.DISPLAY_NAME, name)
            put(MediaStore.Images.Media.MIME_TYPE, "image/png")
            put(
                MediaStore.Images.Media.RELATIVE_PATH,
                "${Environment.DIRECTORY_PICTURES}/Better Glasses",
            )
            put(MediaStore.Images.Media.IS_PENDING, 1)
        }
        val uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values)
            ?: return AppResult.Failure(AppError.Io("The gallery rejected the snapshot."))
        return try {
            resolver.openOutputStream(uri)?.use { stream ->
                if (!bitmap.compress(Bitmap.CompressFormat.PNG, 100, stream)) {
                    throw IOException("The snapshot could not be encoded.")
                }
            } ?: throw IOException("The gallery did not open a write stream.")
            val finished = ContentValues().apply { put(MediaStore.Images.Media.IS_PENDING, 0) }
            resolver.update(uri, finished, null, null)
            AppResult.Success(uri)
        } catch (security: SecurityException) {
            runCatching { resolver.delete(uri, null, null) }
            throw security
        } catch (error: Exception) {
            runCatching { resolver.delete(uri, null, null) }
            AppResult.Failure(AppError.Io(error.message ?: "Could not save the snapshot."))
        }
    }

    @Suppress("DEPRECATION")
    private fun saveLegacy(context: Context, bitmap: Bitmap, name: String): AppResult<Uri> {
        val url = MediaStore.Images.Media.insertImage(
            context.contentResolver,
            bitmap,
            name,
            "Better Glasses live snapshot",
        ) ?: return AppResult.Failure(AppError.Io("The gallery rejected the snapshot."))
        return AppResult.Success(Uri.parse(url))
    }

    /** Copies a downloaded photo, video or recording into the shared Gallery. */
    suspend fun exportToGallery(context: Context, file: File): AppResult<Uri> =
        withContext(Dispatchers.IO) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
                return@withContext AppResult.Failure(AppError.Io("Gallery export needs Android 10 or newer."))
            }
            val mime = MimeTypeMap.getSingleton()
                .getMimeTypeFromExtension(file.extension.lowercase(Locale.US))
                ?: "application/octet-stream"
            val (collection, folder) = when {
                mime.startsWith("image/") ->
                    MediaStore.Images.Media.EXTERNAL_CONTENT_URI to Environment.DIRECTORY_PICTURES
                mime.startsWith("video/") ->
                    MediaStore.Video.Media.EXTERNAL_CONTENT_URI to Environment.DIRECTORY_MOVIES
                mime.startsWith("audio/") ->
                    MediaStore.Audio.Media.EXTERNAL_CONTENT_URI to Environment.DIRECTORY_MUSIC
                else ->
                    MediaStore.Downloads.EXTERNAL_CONTENT_URI to Environment.DIRECTORY_DOWNLOADS
            }
            val resolver = context.contentResolver
            var uri: Uri? = null
            try {
                val target = resolver.insert(
                    collection,
                    ContentValues().apply {
                        put(MediaStore.MediaColumns.DISPLAY_NAME, file.name)
                        put(MediaStore.MediaColumns.MIME_TYPE, mime)
                        put(MediaStore.MediaColumns.RELATIVE_PATH, "$folder/My Glasses")
                        put(MediaStore.MediaColumns.IS_PENDING, 1)
                    },
                ) ?: throw IOException("The Gallery rejected ${file.name}.")
                uri = target
                val copied = resolver.openOutputStream(target)?.use { output ->
                    file.inputStream().use { it.copyTo(output) }
                } ?: throw IOException("The Gallery did not open a write stream.")
                if (copied != file.length()) throw IOException("The Gallery copy was incomplete.")
                val finished = ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }
                if (resolver.update(target, finished, null, null) != 1) {
                    throw IOException("The Gallery did not finish saving ${file.name}.")
                }
                AppResult.Success(target)
            } catch (error: Exception) {
                uri?.let { runCatching { resolver.delete(it, null, null) } }
                if (error is CancellationException) throw error
                AppResult.Failure(AppError.Io(error.message ?: "Could not save to the Gallery."))
            }
        }

    private fun timestamp(): String =
        SimpleDateFormat("yyyyMMdd-HHmmss", Locale.US).format(Date())
}
