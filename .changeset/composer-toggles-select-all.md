---
'@human-kit/ui': patch
---

pr: #297

Fix the block toggles of `Composer` after `Select all`. A list, a quote or a code block did not look pressed, and the same button did not take it off: the quote went into a second quote. In a list in a quote, the quote button now takes off the quote. A list button makes lists in a quote, and makes one list of lists and paragraphs next to each other, which keeps the number of a numbered list. The code button also takes the code off when a paragraph of a list item must stay a paragraph. A list button also makes one list when the selected blocks start with a quote or a code block, or are a list with one after it: these blocks leave their quote or code block. Before, the button did nothing there, or changed only the first list. The quote button over a quote and the text next to it makes one quote. A toggle of a list, a quote or a code block is its own step of the undo.
