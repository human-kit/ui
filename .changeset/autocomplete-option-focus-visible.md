---
'@human-kit/ui': patch
---

Autocomplete: show the keyboard focus on the active option. When Tab moved the focus to the input, or when the user typed after a click, the option had `data-focused` but not `data-focus-visible`, and the input shows no focus while an option is active. Thus nothing had `data-focus-visible`.
