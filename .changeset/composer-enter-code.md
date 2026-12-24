---
'@human-kit/ui': patch
---

fix(composer): with `submitOn="enter"`, the Enter key of an on-screen keyboard no longer sends the message when the keyboard gives a `code` to that key. An Enter with a `code` proved a real keyboard before. Now a covered page always means an on-screen keyboard, also when the browser makes the window shorter, and on Android only the letters prove a real one. In doubt, Enter starts a new line: on Android, a real keyboard sends after its first letter.
