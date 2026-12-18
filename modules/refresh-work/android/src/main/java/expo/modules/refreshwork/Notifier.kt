package expo.modules.refreshwork

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

object Notifier {
  private const val CHANNEL_ID = "product-refresh"

  /** Posts "Refresh complete". Returns false (and does nothing) if notifications aren't allowed. */
  fun refreshComplete(ctx: Context, id: Int, title: String): Boolean {
    if (Build.VERSION.SDK_INT >= 33 &&
      ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    ) return false
    val manager = NotificationManagerCompat.from(ctx)
    if (!manager.areNotificationsEnabled()) return false

    if (Build.VERSION.SDK_INT >= 26) {
      ctx.getSystemService(NotificationManager::class.java).createNotificationChannel(
        NotificationChannel(CHANNEL_ID, "Product refresh", NotificationManager.IMPORTANCE_DEFAULT)
      )
    }

    // Tapping opens wishlist://product/<id>; App.tsx routes it to the details screen,
    // both when the app is running and when this cold-starts it.
    val open = Intent(Intent.ACTION_VIEW, Uri.parse("wishlist://product/$id"))
      .setPackage(ctx.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    val tap = PendingIntent.getActivity(ctx, id, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    val notification = NotificationCompat.Builder(ctx, CHANNEL_ID)
      .setSmallIcon(android.R.drawable.stat_notify_sync_noanim)
      .setContentTitle("Refresh complete")
      .setContentText(title)
      .setContentIntent(tap)
      .setAutoCancel(true)
      .build()
    return try {
      manager.notify(id, notification)
      true
    } catch (e: SecurityException) {
      false
    }
  }
}
