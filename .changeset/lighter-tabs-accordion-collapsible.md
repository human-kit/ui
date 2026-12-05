---
'@human-kit/ui': patch
---

Tabs, Accordion and Collapsible ship less code to the browser. A page with Tabs loads about 45% less code for them, a page with an Accordion about 30% less, and a page with a Collapsible about 28% less.

- Tabs.Root, Tabs.List, Tabs.Tab and Tabs.Panel render their elements without a spread on the client, as Collapsible and Accordion do. The server renders the same markup.
- Tabs.Panel renders its content inside the panel element, without a block of its own.
- The tabs and the accordion keep their lists of parts in plain collections with one version signal each.
- Collapsible.Panel and Accordion.Panel set their `style` (yours, then `--collapsible-panel-height` or `--accordion-panel-height` and the width) themselves.
- Collapsible.Panel and Accordion.Panel ask the browser for the transitions and animations of a closing panel, and remove its content when they end. An animation that repeats without end does not delay the removal.
- Accordion.Item, Accordion.Trigger and Accordion.Panel read their state through getters, so an item no longer makes a derived for each of its attributes. 100 accordions mount with about a third less memory.
- Collapsible.Panel and Accordion.Panel follow `open` in the effect that renders them, instead of an effect of their own.
