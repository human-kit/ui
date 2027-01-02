---
'@human-kit/ui': patch
---

A part that a press makes smaller no longer moves what is placed from it. A floating panel takes the
box of its anchor without the `scale` of the anchor, as a property or in `transform`, so a trigger
that sinks under the finger keeps its panel in place. `Tabs.Indicator` and
`NavigationMenu.Indicator` do the same with the tab and the trigger that they mark.
