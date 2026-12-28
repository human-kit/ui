---
'@human-kit/ui': patch
---

Fix `Reasoning.Content` with `scroll-behavior: smooth`. Each new word started the smooth scroll again, and the view stayed far behind the end of the text. The follow now moves at once, and only the jump to the latest text is smooth.
