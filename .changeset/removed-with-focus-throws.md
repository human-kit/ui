---
'@human-kit/ui': patch
---

pr: #397

Fix an error of Svelte, `state_unsafe_mutation`, when an element that has the focus leaves the page. Chromium sends `blur` during the removal, and the component then changed its state. This occurred for a `Composer`, also with its mention list open, for a `Tooltip.Trigger`, and for a `Menu` item while `Enter` or the space bar was down on it.

A tooltip now also closes when its trigger leaves the page and no other trigger takes its place. Before, its content stayed on the screen. `onOpenChange` gets one `false`.

A tooltip also works now when one `Tooltip.Trigger` takes the place of another. Before, it did not open for the new one.
