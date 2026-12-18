---
'@human-kit/ui': minor
---

Add the Shimmer primitive with `Root`, `Text`, `Status` and `Elapsed`, for the status of work in progress, such as "Thinking" or "Searching". The root is a polite `role="status"` live region with no styles: your CSS draws the sweep with `--shimmer-duration`, `data-active`, `data-settled` and `data-reduced-motion`. When `active` goes off, the sweep ends its pass before `data-settled` comes. `Shimmer.Text` copies its text to `data-text`. `Shimmer.Status` shows its `labels` one after the other, one text change per label, and it stops when the user asks for less motion. `Shimmer.Elapsed` counts the seconds of the run as `12s` or `1m 5s`, and it is `aria-hidden` while it counts, thus the screen reader reads only the last value.
