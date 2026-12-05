---
'@human-kit/ui': patch
---

Button, Toggle and ToggleGroup mount faster and hold less memory. 1000 buttons mount in about a sixth less time and take a fifth less memory; 1000 toggles mount in about a sixth less time and take less than a third of the memory; 200 toggle groups take about a tenth less memory. The client code of a page with a button is about 0.5 kB smaller (gzip). A press on a button or a toggle runs about half the code it did once the page is warm, which also shortens the open of a dialog or popover from its trigger.

- `bind:element` on `Button.Root` and `Toggle.Root`, and `bind:selected` on `Toggle.Root`, no longer cost a prop signal per instance. The bindings work as before, and binding `element` to a variable that starts as `undefined` no longer throws.
- The hover, press and focus attributes (`data-hovered`, `data-pressed`, `data-focused`, `data-focus-visible`) and the selected state of a toggle (`aria-pressed`, `data-selected`) change during the event that changes them, instead of at the next update of the page.
- A `selected` that you pass to `Toggle.Root` without `bind:` behaves as before: a click shows the new state until you pass another value.
