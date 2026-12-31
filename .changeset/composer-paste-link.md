---
'@human-kit/ui': patch
---

pr: #297

Fix a paste of one URL over selected text in `Composer`: it replaced the text. It now links the selected text, less the spaces at its ends, and one undo takes the link off. The URL must have a protocol, such as `https://` or `mailto:`, or start with `www.`. A `handlePaste` of your plugins goes first.
