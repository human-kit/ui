---
'@human-kit/ui': patch
---

Dialog, Drawer, Menu, Popover and the components that open a popover use less memory while they are open. Svelte 5.62 deprecated `use:`: these panels now use an attachment, and the controls that show `data-pressed` have no directive at all. The actions that you import from `@human-kit/ui/primitives` stay as they are.
