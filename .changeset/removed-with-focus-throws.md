---
'@human-kit/ui': patch
---

Fix an error of Svelte, `state_unsafe_mutation`, when an element that has the focus leaves the page. Chromium sends `blur` during the removal, and the component then changed its state. This occurred for a `Composer`, also with its mention list open, for a `Tooltip.Trigger`, where the tooltip then stayed on the screen, and for a `Menu` item while `Enter` or the space bar was down on it.
