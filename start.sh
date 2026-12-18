#!/bin/zsh
# Boots the Interview_API36 phone, starts live reload, opens the app.
export JAVA_HOME=$HOME/Library/Java/JavaVirtualMachines/temurin-17.0.9.jdk/Contents/Home
export ANDROID_HOME=$HOME/Library/Android/sdk
ADB=$ANDROID_HOME/platform-tools/adb; cd $HOME/interview-app
serial() { for s in $($ADB devices | awk '/^emulator-.*device$/{print $1}'); do [ "$($ADB -s $s emu avd name 2>/dev/null | head -1 | tr -d '\r')" = Interview_API36 ] && echo $s && return; done; }
S=$(serial)
if [ -z "$S" ]; then
  nohup $ANDROID_HOME/emulator/emulator -avd Interview_API36 >/tmp/interview-emulator.log 2>&1 &!
  for i in {1..90}; do S=$(serial); [ -n "$S" ] && [ "$($ADB -s $S shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break; sleep 1; done
fi
[ -z "$S" ] && { echo "Phone did not start. See /tmp/interview-emulator.log"; exit 1; }
if ! curl -s -m 2 localhost:8099/status | grep -q running; then
  nohup npx expo start --port 8099 </dev/null >/tmp/interview-metro.log 2>&1 &!
  for i in {1..40}; do curl -s -m 1 localhost:8099/status | grep -q running && break; sleep 1; done
fi
$ADB -s $S reverse tcp:8099 tcp:8099 >/dev/null; $ADB -s $S reverse tcp:8081 tcp:8099 >/dev/null
$ADB -s $S shell pm path com.aryan.interviewapp | grep -q package || $ADB -s $S install -r android/app/build/outputs/apk/debug/app-debug.apk
$ADB -s $S shell am force-stop com.aryan.interviewapp; $ADB -s $S shell am start -n com.aryan.interviewapp/.MainActivity >/dev/null
echo "Ready on $S. Edit ~/interview-app/App.tsx and the phone updates."
