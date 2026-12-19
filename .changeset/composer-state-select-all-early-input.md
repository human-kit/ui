---
'@human-kit/ui': patch
---

fix(composer): accept a plain `$state` as the bound value with no proxy warning, link the text of a whole-document selection, and keep the text typed into the server element before the editor mounts

- `Composer.Root` no longer compares a `$state` proxy with its own value by identity. Svelte showed `state_proxy_equality_mismatch` on each keystroke. A plain `$state` now syncs both ways, with no warning and no update loop.
- With `Mod+A`, `composer.link.canSet` is `true` when the selection holds text. `setLink` links the text in each block, and skips images, chips and code. Bold, italic and strikethrough apply to a selection with some code, and leave the code as it is.
- The server element of `Composer.Content` is editable. When the editor mounts, it keeps the text that the user typed, puts the caret at its end and keeps the focus. A running input method composition ends, and its text stays.
