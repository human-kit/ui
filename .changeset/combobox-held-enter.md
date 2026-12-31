---
'@human-kit/ui': patch
---

pr: #394

`ComboBox`: one press of `Enter` now does one thing. A key that stayed down opened the list and then selected the first row, toggled a row again and again in the multiple mode, and ran an action many times. The repeats of `Enter` now do nothing.
