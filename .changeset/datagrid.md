---
'@human-kit/ui': minor
---

Add `DataGrid`, a headless data grid for large collections. It has the same parts as `Table`, and `Table` does not change.

- `DataGrid` uses `div` elements with ARIA grid roles, not native table elements.
- A cell is a light element, and the root listens once for the events of all of its cells.
- The grid writes one CSS width rule for each column through the CSSOM, thus a resize changes one rule.
- Virtualized rows have an absolute position, and a cell registers with fewer effects.
- A `span` filler cell fills the space at the end of a row.
- The column resizer sets `touch-action` only on coarse pointers.
- The `./datagrid` entry point exports the parts, and the package root exports `DataGrid`.
