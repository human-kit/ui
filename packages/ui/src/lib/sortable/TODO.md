# Sortable TODO

## Goal

Track Sortable work with the repository TODO format.

## Backlog

- [x] [M][P0][Area: Architecture][Owner: Unassigned][Target: Done] Create the `Root`, `List`, `Item`, `Handle`, `DropIndicator` and `Overlay` parts with namespace exports.
- [x] [M][P0][Area: Pointer][Owner: Unassigned][Target: Done] Move items with a mouse, a pen and a finger, with a threshold, a touch delay, an autoscroll and a cancel on Escape.
- [x] [M][P0][Area: Keyboard][Owner: Unassigned][Target: Done] Pick up, move, drop and cancel with the keyboard, also across lists, and keep the focus on the item.
- [x] [M][P0][Area: Accessibility][Owner: Unassigned][Target: Done] Give the lists and the items their roles, the instructions and the basic announcements in the locale.
- [x] [M][P1][Area: Accessibility][Owner: Unassigned][Target: Done] Add `Sortable.MoveTargets`, a second way to move an item with a menu or with buttons, for a screen reader in browse mode and for users who cannot drag.
- [ ] [S][P1][Area: Accessibility][Owner: Unassigned][Target: TBD] Test the announcements with NVDA, JAWS, VoiceOver and TalkBack, and tune the texts.
- [x] [S][P2][Area: Architecture][Owner: Unassigned][Target: Done] Build a Kanban component on the lists, with nested lists and `delayTouch` on a handle.
- [ ] [C][P3][Area: Pointer][Owner: Unassigned][Target: Later] Support lists that wrap to more than one line, with a hit test on two axes. Not planned now.
- [x] [S][P2][Area: Pointer][Owner: Unassigned][Target: Done] Cancel a release outside the lists, hide the indicator at the place of the item, and add `haptics`. Document the overlay in a `Portal`.
- [x] [S][P2][Area: Motion][Owner: Unassigned][Target: Done] Call `onMove` and `onDragEnd` before the page changes, for a motion of your own, and show one in the docs demos.
- [x] [M][P1][Area: Motion][Owner: Unassigned][Target: Done] Give each item the distance to its place with the target in `--sortable-shift`, with the same projection for the keyboard, and use the overlay and the shift in all the docs demos.
