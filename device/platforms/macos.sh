#!/bin/bash
# usage: macos.sh <scenario file>. Runs the file in Safari on this Mac.
mkdir -p out
sw_vers | tee out/versions.txt; defaults read /Applications/Safari.app/Contents/Info CFBundleShortVersionString | tee -a out/versions.txt
defaults write -g NSAutomaticSpellingCorrectionEnabled -bool true; defaults write -g WebAutomaticSpellingCorrectionEnabled -bool true
swiftc -O device/platforms/keys.swift -o out/keys || exit 1
swiftc -O device/platforms/scroll.swift -o out/scroll || echo 'NO SYSTEM SCROLL: the helper does not compile'
node device/run.mjs macos "$1"
