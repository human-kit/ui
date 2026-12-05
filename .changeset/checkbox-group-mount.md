---
'@human-kit/ui': patch
---

`Checkbox` and `CheckboxGroup` mount faster and use less memory. A checkbox renders its root and its indicator without a prop spread or an effect of its own, joins its group from the template update instead of an effect, and no longer reads the registry of the group to know whether it is disabled. The group tracks its selection with one signal instead of one per value. The rendered markup and the behavior are unchanged.
