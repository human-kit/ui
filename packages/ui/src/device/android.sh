#!/bin/bash
# Starts an Android emulator with the keyboard and the Chrome of its image, and runs `android.mjs`.
# It is for a Linux runner of GitHub, which has the Android tools. Usage: android.sh [API level]
set -e
cd "$(dirname "$0")"
mkdir -p out
export ANDROID_AVD_HOME="$HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
IMAGE="system-images;android-${1:-36};google_apis;x86_64"

# The user of the runner cannot use the virtual machine of the kernel without this.
echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm4all.rules >/dev/null
sudo udevadm control --reload-rules
sudo udevadm trigger --name-match=kvm

(yes || true) | sdkmanager --install emulator platform-tools "$IMAGE" >out/sdk.log 2>&1
echo no | avdmanager create avd -f -n phone -k "$IMAGE" -d pixel_7
printf 'hw.keyboard=no\nhw.ramSize=4096\nhw.mainKeys=no\n' >>"$ANDROID_AVD_HOME/phone.avd/config.ini"
emulator -avd phone -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -port 5554 >out/emulator.log 2>&1 &
timeout 420 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 1; done'

for app in com.android.chrome com.google.android.inputmethod.latin; do
	adb shell dumpsys package $app | grep versionName | head -1
done
for scale in window_animation_scale transition_animation_scale animator_duration_scale; do
	adb shell settings put global $scale 0
done
adb shell settings put secure show_ime_with_hard_keyboard 1
# Chrome opens with no welcome page, and with no question about notifications over the page.
adb shell 'echo "chrome --disable-fre --no-default-browser-check --no-first-run --disable-notifications --remote-allow-origins=*" > /data/local/tmp/chrome-command-line'
adb shell am set-debug-app --persistent com.android.chrome
adb shell pm grant com.android.chrome android.permission.POST_NOTIFICATIONS || true

node android.mjs
