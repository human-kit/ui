---
'@human-kit/ui': patch
---

Collapsible, Accordion and Select triggers, and the NumberField increment and decrement buttons, are lighter buttons. Each one keeps the same attributes (`data-button-root`, `data-hovered`, `data-pressed`, `data-focused`, `data-focus-visible`) and calls your event handlers as before, but it is not a `Button` component inside the part: it has no effects, and its events are delegated. It also has no empty `role="status"` element next to it: that live region was for the `pending` state, which these buttons do not have. The transition of a Collapsible or Accordion panel uses one effect, and not three. 200 collapsibles mount in about 35% less time, 100 accordion items in about 33% less time, and 200 number fields in about 35% less time.
