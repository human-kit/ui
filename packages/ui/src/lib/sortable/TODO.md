# Sortable TODO

## Goal

Track Sortable work with the repository TODO format.

## Backlog

- [x] [M][P0][Area: Architecture][Owner: Unassigned][Target: Done] Create the `Root`, `List`, `Item`, `Handle`, `DropIndicator` and `Overlay` parts with namespace exports.
- [x] [M][P0][Area: Pointer][Owner: Unassigned][Target: Done] Move items with a mouse, a pen and a finger, with a threshold, a touch delay, an autoscroll and a cancel on Escape.
- [x] [M][P0][Area: Keyboard][Owner: Unassigned][Target: Done] Pick up, move, drop and cancel with the keyboard, also across lists, and keep the focus on the item.
- [x] [M][P0][Area: Accessibility][Owner: Unassigned][Target: Done] Give the lists and the items their roles, the instructions and the basic announcements in the locale.
- [ ] [M][P1][Area: Accessibility][Owner: Unassigned][Target: TBD] Add a "Move to" menu as a second way to move an item, for a screen reader in browse mode.
- [ ] [S][P1][Area: Accessibility][Owner: Unassigned][Target: TBD] Test the announcements with NVDA, JAWS, VoiceOver and TalkBack, and tune the texts.
- [ ] [S][P2][Area: Architecture][Owner: Unassigned][Target: TBD] Build a Kanban component on the lists.
- [ ] [C][P2][Area: Pointer][Owner: Unassigned][Target: TBD] Support lists that wrap to more than one line, with a hit test on two axes.
- [ ] [C][P3][Area: Motion][Owner: Unassigned][Target: TBD] Give the position of each item before a move, for a motion from the old position to the new one.
