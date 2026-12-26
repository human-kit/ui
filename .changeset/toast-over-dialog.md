---
'@human-kit/ui': patch
---

Toast: a press on a toast over an open Dialog, Drawer, Popover, Menu, list or picker acts on the toast. Before, it closed the panel below, and the press was lost. The focus stays in the panel, or goes back to it when the toast goes. The viewport now draws above the scrim of each modal, unless your styles give it a `z-index`.
