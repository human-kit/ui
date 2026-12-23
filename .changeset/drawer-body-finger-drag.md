---
'@human-kit/ui': patch
---

A finger drags a drawer from `Drawer.Body`, as the docs say. Before, the body stopped a drag for every pointer, so a drawer with a long list could not be dragged closed from the list. Now only a mouse is ignored in the body, because a mouse drag selects text there. The scroll of the body still comes first: while the body can scroll in the direction of the finger, the finger scrolls it, and the drawer moves from the end of that scroll. A control in the body that takes the press for its own gesture, such as a slider, the color area or a sortable item, keeps it: the drawer does not follow a finger whose press or moves were handled with `preventDefault`.
