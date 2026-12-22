---
'@human-kit/ui': minor
---

Add Meter, a value in a known range, such as the disk in use or the strength of a password. `Meter.Root` is the `role="meter"` element. It takes `low`, `high` and `optimum`, and every part gets the result as `data-status`: `optimum`, `suboptimum` or `critical`. The text of the value follows the locale, and `getValueText` can tell the status in words. `Meter.Segment` divides the track into pieces. For a shape of your own, the root gives the CSS variable `--meter-percent`, and `bind:context` gives the numbers.
