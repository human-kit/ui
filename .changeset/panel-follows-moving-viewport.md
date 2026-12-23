---
'@human-kit/ui': patch
---

A panel (`ComboBox`, `Autocomplete`, `Mention`, date pickers, menus) no longer stays where the old offset put it for a moment when the keyboard comes up in Safari on iOS. Safari moves the visible part of the page before it sends the event, which the keyboard can delay by a quarter of a second or more, so the panel was cut by the top of the screen until then. After the visual viewport changes its size, on a device with a touch screen, a timer now reads its height and offset for a second and a half, and the panel follows each change. There is no timer at rest, and none on a desktop.
