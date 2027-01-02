---
'@human-kit/ui': patch
---

A form now gets the value that the `Slider` shows. Before, the native input rounded a value that was not on a step, and a `max` that the steps do not reach. Thus a slider at `999` with a step of `50` sent `950`. It also kept the old limit when `max` came after the value.
