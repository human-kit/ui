#!/bin/bash
mkdir -p out
sw_vers | tee out/versions.txt; defaults read /Applications/Safari.app/Contents/Info CFBundleShortVersionString | tee -a out/versions.txt
defaults write -g NSAutomaticSpellingCorrectionEnabled -bool true; defaults write -g WebAutomaticSpellingCorrectionEnabled -bool true
swiftc -O device/driver/keys.swift -o out/keys || exit 1
node device/driver/${1:-run-macos.mjs}
