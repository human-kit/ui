---
'@human-kit/ui': patch
---

`ComboBox.Input` renders its `<input>` itself instead of through `Input`, with the same attributes, the same state attributes (`data-input-root`, `data-hovered`, `data-focused`, `data-focus-visible`, `data-invalid`, …) and the same handling of text typed before hydration. A page with a combobox and no plain input ships about 0.4 kB (gzip) less, and the input mounts with fewer effects. It also accepts `invalid`, as `Input` does.
