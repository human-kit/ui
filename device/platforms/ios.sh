#!/bin/bash
# usage: ios.sh <scenario file>. Starts an iPhone simulator of iOS $VERSION and runs the file on it.
mkdir -p out
step() { echo "$(date +%H:%M:%S) $1"; }
step 'install Appium'
( npm install -g appium@3; appium driver install xcuitest ) > out/npm.log 2>&1 &
INSTALL=$!
IOS="$VERSION"; export IOS
xcodebuild -version | tee out/versions.txt
UDID=$(xcrun simctl list devices available -j | node -e '
const d=JSON.parse(require("fs").readFileSync(0)).devices;const k=Object.keys(d).filter(k=>/iOS-/.test(k)&&d[k].length&&(process.env.IOS?k.includes("iOS-"+process.env.IOS):true)).sort((a,b)=>parseFloat(a.split("iOS-")[1].replace("-","."))-parseFloat(b.split("iOS-")[1].replace("-","."))).pop();
const p=d[k].find(x=>(process.env.IPAD?/^iPad (Air|Pro) 1[13]/:/^iPhone 1[67]$/).test(x.name))??d[k][0];console.error(k,p.name);console.log(p.udid)' 2>> out/versions.txt)
cat out/versions.txt
defaults write com.apple.iphonesimulator ConnectHardwareKeyboard -bool ${HARDWARE:-false}
step 'boot'
xcrun simctl boot "$UDID"; xcrun simctl bootstatus "$UDID" -b | tail -2
step 'booted'
prefs() { xcrun simctl spawn "$UDID" defaults write "$@"; }
prefs com.apple.keyboard.preferences DidShowContinuousPathIntroduction -bool true
prefs com.apple.Preferences DidShowContinuousPathIntroduction -bool true
prefs com.apple.Preferences UIKeyboardDidShowInternationalInfoIntroduction -bool true
prefs com.apple.keyboard.preferences DidShowGestureKeyboardIntroduction -bool true
prefs -g AppleKeyboards -array 'en_US@sw=QWERTY;hw=Automatic' 'ja_JP-Romaji@sw=QWERTY-Japanese;hw=Automatic' 'zh_Hans-Pinyin@sw=Pinyin-Simplified;hw=Automatic' 'emoji@sw=Emoji'
xcrun simctl shutdown "$UDID"; xcrun simctl boot "$UDID"; xcrun simctl bootstatus "$UDID" -b | tail -1
prefs -g AppleKeyboardsExpanded -int 1
open -a Simulator --args -CurrentDeviceUDID "$UDID"
step 'booted with the keyboards'
swiftc -O device/platforms/keys.swift -o out/keys
wait $INSTALL; tail -3 out/npm.log
appium --address 127.0.0.1 --port 4723 --keep-alive-timeout 3600 --log-level info > out/appium.log 2>&1 &
for _ in $(seq 90); do curl -sf http://127.0.0.1:4723/status > /dev/null && break; sleep 2; done
step 'Appium is ready'
UDID="$UDID" node device/run.mjs ios "$1"
code=$?
step 'end'
exit $code
