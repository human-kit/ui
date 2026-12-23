#!/bin/bash
# usage: android.sh <scenario file>. Starts an emulator of API $VERSION and runs the file on it.
mkdir -p out
export ANDROID_AVD_HOME="$HOME/avd"; mkdir -p "$ANDROID_AVD_HOME"
echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm4all.rules >/dev/null
sudo udevadm control --reload-rules && sudo udevadm trigger --name-match=kvm
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
IMAGE="system-images;android-${VERSION:-36};google_apis;x86_64"
yes | sdkmanager --install emulator platform-tools "$IMAGE" > out/sdk.log 2>&1
echo no | avdmanager create avd -f -n phone -k "$IMAGE" -d pixel_7
INI="$ANDROID_AVD_HOME/phone.avd/config.ini"
printf 'hw.keyboard=no\nhw.ramSize=4096\nhw.mainKeys=no\n' >> "$INI"
emulator -avd phone -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -port 5554 > out/emulator.log 2>&1 &
timeout 420 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 1; done' || { cat out/emulator.log; exit 1; }
adb shell getprop ro.build.version.release; adb shell getprop ro.build.fingerprint
adb shell dumpsys package com.android.chrome | grep versionName | head -1 | tee out/versions.txt
adb shell dumpsys package com.google.android.inputmethod.latin | grep versionName | head -1 | tee -a out/versions.txt
adb shell ime list -s | tee -a out/versions.txt
for s in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global $s 0; done
adb shell settings put secure show_ime_with_hard_keyboard 1
adb shell 'echo "chrome --disable-fre --no-default-browser-check --no-first-run --disable-notifications" > /data/local/tmp/chrome-command-line'
adb shell am set-debug-app --persistent com.android.chrome
# Chrome asks for this permission with a sheet that covers the page.
adb shell pm grant com.android.chrome android.permission.POST_NOTIFICATIONS
adb reverse tcp:4700 tcp:4700
node device/run.mjs android "$1"
code=$?
adb logcat -d -t 2000 > out/logcat.txt 2>&1
adb emu kill
exit $code
