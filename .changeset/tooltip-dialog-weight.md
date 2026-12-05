---
'@human-kit/ui': patch
---

A lighter Tooltip, and less work on the first open of a Dialog:

- `Tooltip.Trigger` renders its own `<button>` with the hover, press and focus state of `Button.Root` (the same `data-*` attributes), instead of a `Button.Root` component, and `Tooltip.Content` applies the extra attributes that you pass by hand instead of with a spread, with its `z-index` written on the element. An app with a tooltip is about 4 kB gzip smaller.
- `Dialog.Content`, `Dialog.Overlay`, `Dialog.Title` and `Dialog.Description` render their element without a spread on the client: the first open no longer compiles and runs the attribute runtime of Svelte, and an app with a dialog is about 2 kB gzip smaller. A prop that you pass still wins over an attribute of the part with the same name, as before. The server still renders a spread.
- `Dialog.Title` and `Dialog.Description` register their ids during setup, thus `Dialog.Content` has its `aria-labelledby` and `aria-describedby` in its first render.
