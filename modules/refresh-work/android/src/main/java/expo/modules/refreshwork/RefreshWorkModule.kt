package expo.modules.refreshwork

import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkInfo
import androidx.work.WorkManager
import androidx.work.workDataOf
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.lang.ref.WeakReference
import java.util.concurrent.TimeUnit

class RefreshWorkModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val workManager get() = WorkManager.getInstance(context)

  override fun definition() = ModuleDefinition {
    Name("RefreshWork")
    Events(EVENT)

    OnCreate { instance = WeakReference(this@RefreshWorkModule) }
    OnDestroy { if (instance?.get() === this@RefreshWorkModule) instance = null }

    // Queues one job per product. The unique name + KEEP means rapid taps reuse the pending job.
    AsyncFunction("enqueue") { id: Int, url: String ->
      val pending = latest(id)?.state?.isFinished == false
      if (!pending) {
        val request = OneTimeWorkRequestBuilder<RefreshWorker>()
          .setInputData(workDataOf(RefreshWorker.KEY_ID to id, RefreshWorker.KEY_URL to url))
          .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
          // Mirrors REFRESH.backoffStartSeconds in src/rules.ts (10s is WorkManager's minimum): 10s, 20s.
          .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 10, TimeUnit.SECONDS)
          .addTag("product-refresh")
          .build()
        workManager.enqueueUniqueWork(uniqueName(id), ExistingWorkPolicy.KEEP, request)
      }
      mapOf("queued" to !pending)
    }

    // Current job state, read from WorkManager's own database (works after a relaunch).
    AsyncFunction("status") { id: Int ->
      val info = latest(id) ?: return@AsyncFunction mapOf("state" to "none")
      mapOf(
        "state" to when (info.state) {
          WorkInfo.State.ENQUEUED, WorkInfo.State.BLOCKED -> if (info.runAttemptCount > 0) "retrying" else "queued"
          WorkInfo.State.RUNNING -> "running"
          WorkInfo.State.SUCCEEDED -> "succeeded"
          WorkInfo.State.FAILED, WorkInfo.State.CANCELLED -> "failed"
        },
        "error" to info.outputData.getString(RefreshWorker.KEY_ERROR),
        "attempts" to info.runAttemptCount
      )
    }

    // Products the worker fetched; JS writes them into SQLite.
    Function("takeResults") { RefreshStore.take(context) }
  }

  private fun latest(id: Int): WorkInfo? = workManager.getWorkInfosForUniqueWork(uniqueName(id)).get().lastOrNull()

  companion object {
    private const val EVENT = "onRefreshUpdate"
    @Volatile private var instance: WeakReference<RefreshWorkModule>? = null

    fun uniqueName(id: Int) = "refresh-product-$id"

    /** Tells JS about progress if the app is running. If it isn't, status() covers it on launch. */
    fun emit(id: Int, state: String, error: String?, attempt: Int) {
      runCatching {
        instance?.get()?.sendEvent(EVENT, mapOf("id" to id, "state" to state, "error" to error, "attempts" to attempt))
      }
    }
  }
}
