---
'@human-kit/ui': minor
---

Remove the `@floating-ui/dom` dependency. The package now has its own positioning code for the popover, the menu, the select, the combobox, the tooltip, the pickers, the mention popup and the anchored toast. The position of each panel does not change, and each of these entries is approximately 3 kB smaller (gzip).

- The props do not change: `placement`, `offset`, `shouldFlip`, `boundaryElement` and `collisionPadding` have the same values and the same effect.
- `FloatingAnchor`, `createPointAnchor` and `onPositionUpdate` of `@human-kit/ui/primitives` now use the types of the package. The new `VirtualElement` type has the same shape as before.
- The `floating` action computes the position one time for all the changes of one update.
