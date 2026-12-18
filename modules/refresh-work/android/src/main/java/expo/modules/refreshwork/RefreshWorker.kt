package expo.modules.refreshwork

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/** A 4xx answer: retrying won't help, so the job fails straight away. */
class PermanentError(message: String) : Exception(message)

/**
 * Runs under Android WorkManager, outside React Native: it survives the screen closing,
 * the app being swiped away, and reboots. WorkManager calls doWork() again on Result.retry(),
 * waiting longer each time (exponential backoff set in RefreshWorkModule).
 */
class RefreshWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {

  override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
    val id = inputData.getInt(KEY_ID, -1)
    val url = inputData.getString(KEY_URL)
    if (id <= 0 || url == null || !url.startsWith("http")) return@withContext fail(id, "Invalid job input")

    RefreshWorkModule.emit(id, "running", null, runAttemptCount + 1)
    try {
      val json = fetchProduct(id, url)
      val title = JSONObject(json).optString("title").ifBlank { "Product $id" }
      RefreshStore.saveResult(applicationContext, id, json) // durable before we report success
      val notified = Notifier.refreshComplete(applicationContext, id, title)
      RefreshWorkModule.emit(id, "succeeded", null, runAttemptCount + 1)
      Result.success(workDataOf(KEY_TITLE to title, KEY_NOTIFIED to notified))
    } catch (e: PermanentError) {
      fail(id, e.message ?: "Request rejected")
    } catch (e: Exception) {
      val attempt = runAttemptCount + 1
      if (attempt >= MAX_ATTEMPTS) {
        fail(id, "Failed after $attempt attempts: ${e.message ?: e.javaClass.simpleName}")
      } else {
        RefreshWorkModule.emit(id, "retrying", e.message, attempt)
        Result.retry()
      }
    }
  }

  private fun fail(id: Int, message: String): Result {
    RefreshWorkModule.emit(id, "failed", message, runAttemptCount + 1)
    return Result.failure(workDataOf(KEY_ERROR to message))
  }

  // The URL comes from JS (productUrl in src/data/api.ts), so the API address lives in one place.
  private fun fetchProduct(id: Int, url: String): String {
    val conn = URL(url).openConnection() as HttpURLConnection
    conn.connectTimeout = 10_000
    conn.readTimeout = 10_000
    try {
      val code = conn.responseCode
      if (code in 400..499) throw PermanentError("Server answered HTTP $code")
      if (code !in 200..299) throw IOException("Server answered HTTP $code")
      val body = conn.inputStream.bufferedReader().use { it.readText() }
      if (JSONObject(body).optInt("id", -1) != id) throw IOException("Unexpected response")
      return body
    } finally {
      conn.disconnect()
    }
  }

  companion object {
    const val KEY_ID = "productId"
    const val KEY_URL = "url"
    const val KEY_TITLE = "title"
    const val KEY_ERROR = "error"
    const val KEY_NOTIFIED = "notified"
    // Mirrors REFRESH.maxAttempts in src/rules.ts: attempts 1..3, then the job fails for good.
    const val MAX_ATTEMPTS = 3
  }
}
