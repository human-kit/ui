---
'@human-kit/ui': patch
---

Collapsible and Accordion: the trigger is a lighter button. It keeps the same attributes (`data-button-root`, `data-hovered`, `data-pressed`, `data-focused`, `data-focus-visible`) and calls your event handlers as before, but it has no effects and no event listener of its own. It also has no empty `role="status"` element next to it: that live region was for the `pending` state, which these triggers do not have. The transition of a panel uses one effect, and not three. 200 collapsibles mount in about 30% less time, and 100 accordion items in about 25% less time.
