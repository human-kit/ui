---
'@human-kit/ui': patch
---

A pointer at rest does not take the highlight from the keyboard in `ListBox`, `Select`, `ComboBox`, `Autocomplete`, `Menu`, `Mention`, `TransferList` and `Tree`. When a list opened under a pointer at rest, the row under the pointer got the highlight. The same occurred when the arrow keys scrolled a list. Then `Enter` acted on a row that the user did not select with the keyboard.

A key press also ends `data-hovered` in these lists. The row under the pointer and the row of the keyboard had the same look. The next move or press of the pointer starts the hover again. In a test of yours, a hover at the position that the pointer already has starts no hover after a key press or an open: move the pointer first.
