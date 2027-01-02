---
'@human-kit/ui': patch
---

Show the correct rows of a virtualized `Table` or `DataGrid` in each type of scroller:

- With a title or other content above it in the same scroller. The rows were empty before.
- On a page that scrolls, with no scroller around it. Only the first rows were there before.
- In a wrapper with only `overflow-x: auto`. The page had all the rows before, which is very slow for a large list.
- In a scroller with a smooth `scroll-behavior`. The `End` and `PageDown` keys now move the focus there.
