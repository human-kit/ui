---
'@human-kit/ui': patch
---

A character that the user types before the character of a `PinInput.Cell` replaces that one only. Before, a second press on a cell could put the caret at its start, and the next key then also wrote over the cell after it.
