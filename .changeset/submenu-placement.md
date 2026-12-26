---
'@human-kit/ui': minor
---

`Menu`: the first row of a submenu is on the same line as the row that opened it. It was lower by the padding and the border of the panel. An explicit `offset` gives the same position as before. A submenu with no room at the two sides, as on a phone, opens under its row, or above it. It went over its parent and cut the text of the rows. A tap on the row closes the submenu. An explicit `placement` keeps it at the side.

`Menu` and its context menu from right to left: a submenu opens to the left with `ArrowLeft`, and `ArrowRight` closes it. The sides and the keys were the ones of left to right. A panel gets the direction of its trigger, also when only a part of the page is from right to left.

`Menu.Content` with a `style` keeps its position. The `style` replaced the position styles of the component, and the panel was not at its trigger.
