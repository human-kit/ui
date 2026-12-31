---
'@human-kit/ui': patch
---

pr: #297

Fix a `Composer` that the user could not leave a code block of. On a phone, no key and no press went out of a code block at the end of the text. A new line after two empty lines at the end of the block now goes to a new paragraph, also with an on-screen keyboard, and a press below the last block does the same. An `Enter` that sends does not leave the block: it sends.
