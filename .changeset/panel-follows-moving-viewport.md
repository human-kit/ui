---
'@human-kit/ui': patch
---

A panel (`ComboBox`, `Autocomplete`, `Mention`, date pickers, menus) no longer stays cut by the top of the screen for a moment when the keyboard comes up in Safari on iOS. Safari changes the height and the offset of the visible part of the page before it sends the events, and the keyboard can delay them by a quarter of a second or more, so the panel kept the place that the old values gave. On a device with a touch screen, a timer now reads the height and the offset for two seconds and a half after the panel opens, after the focus moves and after the viewport resizes, and the panel follows each change. There is no timer at rest, and none on a desktop.
