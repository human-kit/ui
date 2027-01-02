---
'@human-kit/ui': patch
---

A chart no longer stops the page for values that differ only by the rounding error of a calculation, as `0.3` and `0.1 + 0.2`. The search for the ticks of such an axis did not end: the page did not respond, and then the chart failed. The axis now shows one tick. The same applies to `bin`.
