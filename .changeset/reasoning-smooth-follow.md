---
'@human-kit/ui': patch
---

pr: #396

Fix `Reasoning.Content` with `scroll-behavior: smooth`. Each new word started the smooth scroll again, and the view stayed far behind the end of the text. The follow now moves at once, and only the jump to the latest text is smooth. That jump now ends at the end of the text, also when the run ends on its way, and a scroll of the user stops it.
