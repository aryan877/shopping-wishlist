# Release builds are shrunk by R8. WorkManager builds several classes by reflection (its Room
# database, input mergers, workers), and R8 strips or renames them, which crashes at runtime.
# Keep WorkManager, Room's generated databases and this module whole.
-keep class androidx.work.** { *; }
-keep class * extends androidx.room.RoomDatabase { *; }
-keep class expo.modules.refreshwork.** { *; }
