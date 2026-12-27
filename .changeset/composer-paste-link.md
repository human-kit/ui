---
'@human-kit/ui': patch
---

Fix a paste of one URL over selected text in `Composer`: it replaced the text. It now links the selected text, less the spaces at its ends, and one undo takes the link off. The URL must have a protocol, such as `https://` or `mailto:`, or start with `www.`, or be the one link of the pasted HTML. A `handlePaste` of your plugins goes first.
