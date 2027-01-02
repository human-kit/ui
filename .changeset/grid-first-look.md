---
'@human-kit/ui': patch
---

`Grid`: a page with many grids starts at once. All the styles go in the page with one change, the server sends only the rows that the height shows, and a grid far from the view starts when the view comes near it. The HTML of the server now looks as the grid: small charts, groups, trees, pages, joined cells, pinned rows, footer, sort order, titles of groups and the buttons of the header. A `cell` renderer can have `first` for it.

On a phone, a second tap on a cell opens its editor, a tap shows the frame of the cell and no handle covers a value. The tabs of `GridSideBar` are above the grid in a narrow place, and the column chooser is a sheet at the bottom. `--hkg-touch` sets the height of the controls, and `data-overflow` tells which edge has more columns.

The panels of the modules are out of the flow of the page: in a flex container, the first menu, note or tooltip no longer makes the grid narrow. A tap on a cell shows its note, or its full text when it is cut.

All the controls of the modules have one look: the look that the components of the library have in the documentation. Each module had its own buttons, lists, menus and dialogs. `--hkg-ink`, `--hkg-paper` and `--hkg-control` are new and change all of them. On a phone, the menus, the panels and `GridSideBar` are sheets at the bottom of the screen.

The scroll is smooth on a slow phone. Each pinned cell had its own layer in the browser all the time. Now it has one only while the grid scrolls sideways, and only in the rows that show. A grid out of the view is not painted.
