---
'@human-kit/ui': patch
---

pr: #401

`Sortable` now supports a horizontal list that wraps to more than one line. Before, the target came from the horizontal axis only, and it was very hard to make an item the last one.

In such a list the center of the item gives the line, then its place in the line. The free space after a line is the end of that line, and the space under the last line is the end of the list. The items move to the places that the drop gives them, also to another line.

Each item now has `--sortable-shift-x` and `--sortable-shift-y`, and each list has `--sortable-list-shift-y`, the height that the target adds to it. A list that wraps has `0px` in `--sortable-list-shift`: room along its lines would change them. For a list that wraps, move the items with the two variables: `translate: var(--sortable-shift-x) var(--sortable-shift-y)`. `--sortable-shift` keeps its meaning, one step along the list, and lists with one line work as before.
