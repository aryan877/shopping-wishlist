package expo.modules.refreshwork

import android.content.Context

/**
 * Where the worker persists fetched products. SharedPreferences survives process death,
 * so the result is safe even if the app is closed. On next launch (or immediately, if it's
 * running) the JS side takes these and writes them into its SQLite database.
 */
object RefreshStore {
  private const val PREFS = "refresh_work_results"

  fun saveResult(ctx: Context, id: Int, json: String) {
    ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(id.toString(), json).commit()
  }

  /** Returns every pending product JSON and clears them. */
  @Synchronized
  fun take(ctx: Context): List<String> {
    val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val values = prefs.all.values.filterIsInstance<String>()
    if (values.isNotEmpty()) prefs.edit().clear().commit()
    return values
  }
}
