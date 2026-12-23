---
'@human-kit/ui': patch
---

Fix a dialog, a drawer or a group that lost its name when its title or label was replaced. For example, `{#if own}<Drawer.Title>Own</Drawer.Title>{:else}<Drawer.Title>Default</Drawer.Title>{/if}` left the drawer with no `aria-labelledby`. The same fix covers the labels of CheckboxGroup, ColorPicker, PinInput, Rating and Select, the title and the description of Dialog and Drawer, and `Sortable.List`.

- The root keeps each registered id as its own entry. A part that leaves no longer removes the id of the part that replaced it, also when the two parts have the same id.
- A part that leaves before its first effect runs now unregisters.
