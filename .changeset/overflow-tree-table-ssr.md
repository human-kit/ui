---
'@human-kit/ui': patch
---

OverflowRow: when `items` change, the row keeps its layout and its overflow chip until the hidden copy measures again. Before, the row showed every item for one pass and then made a new chip, so the focus or an open tooltip on the chip went away. An item that has no width yet counts as an item that does not fit.

Tree: a row does not play its `itemTransition` exit when something around the tree removes the tree, for example a page change or an `{#if}` block. Before, the exit held the old markup on the screen, and after a client navigation the tree could stay on the new page.

Table: a column with a width of its own now makes the table layout fixed in the server markup too. Before, only hydration set the fixed layout, so the server table had different widths from the hydrated table.
