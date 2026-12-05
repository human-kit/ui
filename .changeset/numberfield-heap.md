---
'@human-kit/ui': patch
---

NumberField takes less memory and mounts faster: 200 fields with their buttons hold about 40 % less memory and mount about a quarter faster. The root, the group, the input and the increment and decrement buttons render their elements without a prop spread, the state attributes of the field are read from one signal, and the input listens for the wheel only while it has the focus and `allowWheelScrub` is on. Nothing changes in the DOM. The `onfocus` and `onblur` handlers of `NumberField.Input` now get the `focusin` and `focusout` events, which happen at the same moments.
