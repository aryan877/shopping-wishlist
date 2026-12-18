#!/bin/zsh
# Builds the release APK and copies it to the Desktop.
export JAVA_HOME=$HOME/Library/Java/JavaVirtualMachines/temurin-17.0.9.jdk/Contents/Home
export ANDROID_HOME=$HOME/Library/Android/sdk
cd $HOME/interview-app/android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a --console=plain > ../build.log 2>&1 || { grep -E "error|FAILED|What went wrong" -A4 ../build.log | head -30; exit 1; }
cp app/build/outputs/apk/release/app-release.apk $HOME/Desktop/wishlist.apk && ls -lh $HOME/Desktop/wishlist.apk
