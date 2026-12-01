---
'@human-kit/ui': patch
---

A window splitter (Separator with a `value`) keeps the line under the pointer during a drag. The drag measures the pane that `aria-controls` names to turn pixels into value, and `min` and `max` only clamp. Before, it spread the parent over the range, thus with `min={20}` and `max={80}` the line moved 60 px for a pointer move of 100 px. Without a controlled pane, the drag uses the parent as before.
