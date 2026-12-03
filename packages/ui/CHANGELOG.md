# @human-kit/ui

## 1.9.5

### Patch Changes

- [#194](https://github.com/human-kit/ui/pull/194) [`7a66fee`](https://github.com/human-kit/ui/commit/7a66fee6bb696cb3ff7b2f18d400eb8696e56919) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - OverflowRow: when `items` change, the row keeps its layout and its overflow chip until the hidden copy measures again. Before, the row showed every item for one pass and then made a new chip, so the focus or an open tooltip on the chip went away. An item that has no width yet counts as an item that does not fit.

  Tree: a row does not play its `itemTransition` exit when something around the tree removes the tree, for example a page change or an `{#if}` block. Before, the exit held the old markup on the screen, and after a client navigation the tree could stay on the new page.

  Table: a column with a width of its own now makes the table layout fixed in the server markup too. Before, only hydration set the fixed layout, so the server table had different widths from the hydrated table.

## 1.9.4

### Patch Changes

- [#192](https://github.com/human-kit/ui/pull/192) [`aff9d1d`](https://github.com/human-kit/ui/commit/aff9d1dd5da12e9fb61268c344a4ad2a25961c64) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - OverflowRow: the row shows its measured layout at the first paint of a server-rendered page. An inline script after the row measures the server markup before the browser paints it. The script hides the items that do not fit and shows the correct chip. The server markup holds a hidden chip for each possible count, so the snippet must be render-pure. The row sets `data-measured` when it has a measure, thus a style for the page without JavaScript can use it.

## 1.9.3

### Patch Changes

- [#190](https://github.com/human-kit/ui/pull/190) [`b97dced`](https://github.com/human-kit/ui/commit/b97dced3c78730754f458595d48aa4d9752086de) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Tree: with `selectionPropagation="descendants"`, a branch is now checked when all of its selectable children are checked one by one. Before, it stayed mixed. Its key goes into `selectedKeys`, the same as when you check the branch itself. When you clear one of these children, the branch becomes mixed again and its key goes out. This also applies at deeper levels, to branches that are closed and not mounted yet, and around disabled children. A disabled branch never goes into `selectedKeys`, but it passes the state to its parent.

## 1.9.2

### Patch Changes

- [#188](https://github.com/human-kit/ui/pull/188) [`47c2011`](https://github.com/human-kit/ui/commit/47c2011b16036e3bb0a4b7dffe60a3cce16b3a93) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Tree: with `selectionPropagation="descendants"`, the children of a closed branch are no longer mounted on the first render either. Checking or unchecking a closed branch mounts only that branch, hidden, and emits the same keys as before. After the first paint, the rest of the tree registers in small steps while the browser is idle, so a closed branch with selected nodes deep inside it turns mixed. The new `partiallySelectedKeys` prop renders such branches mixed on the server. On a tree of 5406 nodes with every branch closed, the server sends 12 KB of HTML instead of 1135 KB, and the tree hydrates in 17 ms instead of 720 ms.

## 1.9.1

### Patch Changes

- [#186](https://github.com/human-kit/ui/pull/186) [`4b35578`](https://github.com/human-kit/ui/commit/4b35578481157714d3b9047d080bff0eea71f45a) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Tree: the children of a closed branch are no longer mounted until it opens, and each item now mounts once instead of twice. A tree of 5400 nodes with every branch closed sends 859 KB of HTML instead of 1815 KB, hydrates in about a third of the time, and mounts 600 item contents instead of 6000. A virtualized tree only renders the rows near the viewport on the server too, and no longer jumps 2px per row when it hydrates. Selected and expanded keys under a closed branch are kept. With `selectionPropagation="descendants"` every branch stays mounted, as before, so a selection still reaches descendants that were never shown.

## 1.9.0

### Minor Changes

- [#184](https://github.com/human-kit/ui/pull/184) [`cd66aee`](https://github.com/human-kit/ui/commit/cd66aee8badc5da437098b0eae3031f6ace624c5) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Tree: `Tree.ItemContent` wraps the markup of a row that is not a Tree part, such as an icon or a badge. `Tree.Item` renders its content twice, once hidden to register the nodes and once on the visible row. `Tree.ItemContent` renders only on the visible row, so a virtualized tree of thousands of nodes no longer holds a hidden copy of every icon.

### Patch Changes

- [#184](https://github.com/human-kit/ui/pull/184) [`cd66aee`](https://github.com/human-kit/ui/commit/cd66aee8badc5da437098b0eae3031f6ace624c5) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - ListBox (virtualized): a jump past the window with Home, End or typeahead no longer logs Svelte's `derived_inert` warning. The row that had the focus is gone by the time the key reaches it, so it now ignores the key.

## 1.8.0

### Minor Changes

- [#182](https://github.com/human-kit/ui/pull/182) [`dc2200d`](https://github.com/human-kit/ui/commit/dc2200d8cb573cec56306c7d9e7757654ea97689) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Autocomplete: `Autocomplete.List` takes an opt-in `virtualizer`. Give the root its `items` (and `getItemKey` / `getItemText`) and only the rows near the viewport are rendered, while filtering, navigation and typeahead still cover the whole list.

- [#182](https://github.com/human-kit/ui/pull/182) [`dc2200d`](https://github.com/human-kit/ui/commit/dc2200d8cb573cec56306c7d9e7757654ea97689) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Tree: `Tree.Root` takes an opt-in `virtualizer={{ rowHeight }}`. The visible nodes are rendered as a window of fixed-height rows. Arrow keys, Home, End, typeahead, expansion and Ctrl+A work on the whole tree, and a row outside the window is scrolled in before it takes the focus.

### Patch Changes

- [#182](https://github.com/human-kit/ui/pull/182) [`dc2200d`](https://github.com/human-kit/ui/commit/dc2200d8cb573cec56306c7d9e7757654ea97689) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Combobox (virtualized): reopening the list scrolls back to the selected value, and a change of filter puts the list back at the top.

- [#182](https://github.com/human-kit/ui/pull/182) [`dc2200d`](https://github.com/human-kit/ui/commit/dc2200d8cb573cec56306c7d9e7757654ea97689) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - ListBox (virtualized): Home, End, the arrows, typeahead and Ctrl+A walk the whole collection, not only the rendered rows. A target outside the window is scrolled in and then takes the focus. A new `getItemText` prop gives typeahead the text of rows that are not rendered.

- [#182](https://github.com/human-kit/ui/pull/182) [`dc2200d`](https://github.com/human-kit/ui/commit/dc2200d8cb573cec56306c7d9e7757654ea97689) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Select (virtualized): the list opens on the selected option, centred, even when it is far down the list. Home, End, PageUp, PageDown and typeahead reach every option.

- [#182](https://github.com/human-kit/ui/pull/182) [`dc2200d`](https://github.com/human-kit/ui/commit/dc2200d8cb573cec56306c7d9e7757654ea97689) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Table (virtualized): Home, End, Ctrl+Home, Ctrl+End, PageUp and PageDown reach rows that are not rendered. Shift+click extends the selection from the anchor in the `toggle` selection behavior too, across rows outside the window.

- [#182](https://github.com/human-kit/ui/pull/182) [`dc2200d`](https://github.com/human-kit/ui/commit/dc2200d8cb573cec56306c7d9e7757654ea97689) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Transfer List (virtualized): after a bulk move with Ctrl+Enter, the focus lands on the next row even when it was outside the rendered window.

## 1.7.2

### Patch Changes

- [#180](https://github.com/human-kit/ui/pull/180) [`ea953c9`](https://github.com/human-kit/ui/commit/ea953c9678ab629c3df65c1e0bc856f9a96d7367) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - A window splitter (Separator with a `value`) keeps the line under the pointer during a drag. The drag measures the pane that `aria-controls` names to turn pixels into value, and `min` and `max` only clamp. Before, it spread the parent over the range, thus with `min={20}` and `max={80}` the line moved 60 px for a pointer move of 100 px. Without a controlled pane, the drag uses the parent as before.

## 1.7.1

### Patch Changes

- [#178](https://github.com/human-kit/ui/pull/178) [`d1d62c9`](https://github.com/human-kit/ui/commit/d1d62c93f6edfc6591bc9e5fb4a816c8a53e1b09) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Floating panels (tooltip, popover, menu, select, the pickers and the anchored toast) and their arrows are placed on whole device pixels. A fractional position painted one way while the enter animation held the panel on its own layer and another once it settled, so the panel jumped a pixel as it finished opening.

## 1.7.0

### Minor Changes

- [#171](https://github.com/human-kit/ui/pull/171) [`6d087b7`](https://github.com/human-kit/ui/commit/6d087b799d8d07bfebdab6441134f4bb0b41c972) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `Chart.Rule`, a reference line across the plot at a fixed value, for example a target or an average. The keyboard does not stop on a rule. Its label and its value go into the description of the plot and into a footer row of the data table. `compare` adds a comparison with the rule to the name of each point.

## 1.6.0

### Minor Changes

- [#170](https://github.com/human-kit/ui/pull/170) [`008c4dc`](https://github.com/human-kit/ui/commit/008c4dc3ab0c58a7ecfaa30c3785cc6f0ad831f7) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `Chart`, a set of headless chart parts: `Chart.Root`, `Chart.Title`, `Chart.Plot`, the marks (`Line`, `Area`, `Bar`, `Dot`, `Arc`), the guides (`Axis`, `Grid`, `Legend`), `Chart.Tooltip` and `Chart.DataTable`. A chart is one tab stop, the arrow keys move the focus over the data, and each point has an accessible name. Import the parts from `@human-kit/ui` or `@human-kit/ui/chart`, and the scales from `@human-kit/ui/chart/scales/linear`, `/time` and `/band`.

  This code was the package `@human-kit/charts`. That package gets no new versions. To move, change the import of `Chart` to `@human-kit/ui`, and change `@human-kit/charts/scales/` to `@human-kit/ui/chart/scales/`.

  The charts are a preview: their API can change in a minor version until a release note tells you that it is stable.

### Patch Changes

- [#167](https://github.com/human-kit/ui/pull/167) [`0a55801`](https://github.com/human-kit/ui/commit/0a558010427ac26bab02ded8e0874af2785b590b) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Write the file extension on each relative import of the package. `@human-kit/ui/primitives` and `@human-kit/ui/utils` now load in Node without a bundler, and the types resolve with `moduleResolution: node16` and `nodenext`, where props and helpers were typed as `any` before.

## 1.5.3

### Patch Changes

- [#165](https://github.com/human-kit/ui/pull/165) [`bd66cef`](https://github.com/human-kit/ui/commit/bd66cef6f8212a7c8b5a5a7d40ee2e19ee906851) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix an effect loop in the `DatePicker`, `DateRangePicker`, and `TimePicker` triggers. With Svelte 5.57, the trigger made the error `effect_update_depth_exceeded` when it mounted and when the value changed. Many pickers on one page can then stop the page.

## 1.5.2

### Patch Changes

- [#161](https://github.com/human-kit/ui/pull/161) [`4fa9591`](https://github.com/human-kit/ui/commit/4fa9591ebf467e9df562102ac58ff4dabba24359) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Make `Table.Cell` and `Table.Row` cheaper. `Table.Root` now listens one time for double clicks. Before, each body cell added its own `dblclick` listener. All rows of a table now share one `MutationObserver`. Before, each body row created its own. A cell that is not pinned no longer reads the column widths. A column drag does not ask it again at each move. A column drag that has no width to freeze no longer measures all headers at each move. A `Table.Body` with `recycle` keeps its window at one length, so the rows that leave one edge are the rows that enter the other.

## 1.5.1

### Patch Changes

- [#159](https://github.com/human-kit/ui/pull/159) [`2af6d5c`](https://github.com/human-kit/ui/commit/2af6d5ccf992664de7bc4602c3cca90634255e76) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Button: a button makes a `MutationObserver` only when it has `data-pressed-when-expanded="true"`. Before, every button made one to watch `aria-expanded`. A page with 1000 buttons made 1000 observers, and so did each trigger of Menu, Popover, Dialog and Tooltip.

- [#159](https://github.com/human-kit/ui/pull/159) [`2af6d5c`](https://github.com/human-kit/ui/commit/2af6d5ccf992664de7bc4602c3cca90634255e76) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - ListBox: the items share one set of `pointerup`, `pointercancel` and `mouseup` listeners on `window`. Before, each item added its own three listeners. A list of 1000 items ran 3000 handlers at the end of each pointer press, in the whole page. The affected components are ListBox, Select, ComboBox, Autocomplete and any list that uses `ListBox.Item`.

## 1.5.0

### Minor Changes

- [#157](https://github.com/human-kit/ui/pull/157) [`9a7b1de`](https://github.com/human-kit/ui/commit/9a7b1ded44d1b39c419b66efc7f1419666e4ef99) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Table: two new options for a wide table that draws only the cells near the screen.

  - `Table.Cell` takes a `columnIndex` prop. Before, a cell found its column from its place among the cells of its row, so a row with a `colspan` filler cell mapped each cell to the wrong column. The prop also skips the scan of the row that each cell did.
  - `Table.Body` takes `virtualizer.recycle`. When the window moves, a row that leaves it is given to an item that enters. Before, the body destroyed that row and built another. A cell that keeps its own state must reset it when its item changes.

  Both options are off by default, so a table that does not set them does not change.

## 1.4.9

### Patch Changes

- [#155](https://github.com/human-kit/ui/pull/155) [`c3f69a6`](https://github.com/human-kit/ui/commit/c3f69a6014fb5d1ee02caab90d31fa74363e54b8) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Menu: a submenu stays open while a mouse moves at an angle to it. Before, the browser sent a pointer move at the same point as the pointer enter on a sibling item, and this closed the submenu during the movement. A submenu now also closes 100 ms after the pointer stops on a sibling item, not after 300 ms. One stray movement does not close it. A touch or pen on a sibling item highlights it immediately.

## 1.4.8

### Patch Changes

- [#153](https://github.com/human-kit/ui/pull/153) [`ea731b0`](https://github.com/human-kit/ui/commit/ea731b0c828448bf4f3cf8c66979c2390dc6e9ab) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - fix(menu): a context menu leaves from the point it opened at. Closing dropped the pointer's point at once, so for the frames of its exit animation the menu was placed against its whole surface and flashed somewhere else.

## 1.4.7

### Patch Changes

- [#151](https://github.com/human-kit/ui/pull/151) [`eaa8f61`](https://github.com/human-kit/ui/commit/eaa8f618686b51d959cab252ea4a3ee1e8e8d767) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - fix(table): the body no longer calls `flushSync` from inside its measuring effect. Svelte forbids it, and outside async mode it flushed the batch the effect ran in, so the effects after it in the same pass ran without one and a self-invalidating one crashed with "Cannot read properties of null (reading 'schedule')".

## 1.4.6

### Patch Changes

- [#149](https://github.com/human-kit/ui/pull/149) [`61b358c`](https://github.com/human-kit/ui/commit/61b358cad41444ae983d2a0eff783bf1b0c73356) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Tabs no longer report a change of selection while the whole strip is being taken off the page. Each tab torn down handed the selection to the next one, the last one to `null`, so a page that writes the bound tab into its URL navigated back to itself when it was left. A single tab removed while the strip stays still hands the selection on.

## 1.4.5

### Patch Changes

- [#147](https://github.com/human-kit/ui/pull/147) [`6c7036a`](https://github.com/human-kit/ui/commit/6c7036a2552cb5124279809c936560e6d6a6e1c8) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix an overlay that closed, showed again for a moment, and closed again. Dialog, Drawer, Popover, Menu, Select, Combobox, Tooltip and Toast end their exit animation on its end event. The end event counted only when the time from the start of the tracking was the full duration, and that time starts a frame after the animation. When that frame was late, the end event did not count and the exit ended on the fallback timer, 50ms or more after the animation. An exit animation without a fill mode, such as `animate-out` of tw-animate-css, then showed the panel at full opacity until it left the DOM. Now the end event counts when no other animation or transition on the element is in progress.

## 1.4.4

### Patch Changes

- [#144](https://github.com/human-kit/ui/pull/144) [`9159d11`](https://github.com/human-kit/ui/commit/9159d11c757ffa0ec6fd0c2cd4c9a90dbcb13252) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add npm keywords for the search of the package: `humankit`, `headless-ui`, `svelte-components`, `svelte-ui`, `sveltekit`, `aria` and `wai-aria`.

- [#145](https://github.com/human-kit/ui/pull/145) [`b1d3c66`](https://github.com/human-kit/ui/commit/b1d3c668eed9d38efee8663427bb192122ecdbed) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - `Table`: the server renders the column widths that the browser uses after hydration. A `%` or `fr` column, and a column with no width in a table that has resizers, now gets its `minWidth` in px in the server markup. Before, a `%` column took all the remaining width and the last flexible column had no width, and both changed size on hydration. In the browser, a `%` column that the table resolved now gets that width in px, so each column keeps its `minWidth`. Before, the browser divided the remaining width between the `%` columns by their ratio and ignored their `minWidth`.

- [#145](https://github.com/human-kit/ui/pull/145) [`b1d3c66`](https://github.com/human-kit/ui/commit/b1d3c668eed9d38efee8663427bb192122ecdbed) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Keep the text that a person types into a server-rendered field before hydration. `Input`, `TextArea`, `SearchField.Input`, `NumberField.Input` and `Autocomplete.Input` now keep the value from the element, as a native `bind:value` does, and send it to the owner of the value as an `input` event. Before, hydration wrote the value from the server over the text, and the state did not get it.

## 1.4.3

### Patch Changes

- [#142](https://github.com/human-kit/ui/pull/142) [`6fd722e`](https://github.com/human-kit/ui/commit/6fd722ef22f32089ffe60575aadda44fefc1ce38) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Reverts 1.4.2: DatePicker, DateRangePicker and TimePicker place their popover against the trigger again, as in 1.4.1, and `Popover.Content` no longer takes `anchorRef`. The doubled border it was meant to fix came from elsewhere, and the new anchor moved the panel a few pixels.

## 1.4.2

### Patch Changes

- [#140](https://github.com/human-kit/ui/pull/140) [`91ac2b5`](https://github.com/human-kit/ui/commit/91ac2b519169ad256a2a1bb4109e3681ec35f7c9) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - DatePicker, DateRangePicker and TimePicker place their popover against the whole field (the root) instead of the small trigger inside it. Anchored to the button, the panel's edge landed a pixel under the field's bottom border and drew it twice while the panel faded in. `Popover.Content` takes an `anchorRef` for this: the element the panel is placed against, while the trigger keeps the focus and the open state.

## 1.4.1

### Patch Changes

- [#138](https://github.com/human-kit/ui/pull/138) [`1ae834c`](https://github.com/human-kit/ui/commit/1ae834cb2fe9d5dc2e93c5942891f8d77b1d2503) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix: the screen reader live regions of `Button`, `Dropzone` and `TimePicker` wheel columns now use `position: fixed`, not `position: absolute`. An absolute live region inside a scroll container that is not positioned is laid out against an ancestor outside the container. Chrome then puts the sticky content near it, such as a page header, in its own compositing layer, and the text of that content loses subpixel anti-aliasing. All the live regions of the library now use one shared style.

## 1.4.0

### Minor Changes

- [#132](https://github.com/human-kit/ui/pull/132) [`b539fcd`](https://github.com/human-kit/ui/commit/b539fcd9363efd674832946dbdfe68ed33f41876) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - TimePicker: typed and stepped times are held inside `minValue`/`maxValue` as they change. A time past the max becomes the max and one before the min becomes the min, at once rather than being left invalid; a first digit waiting for its pair is held once it is completed or its segment is left.

## 1.3.0

### Minor Changes

- [#130](https://github.com/human-kit/ui/pull/130) [`ec99e9b`](https://github.com/human-kit/ui/commit/ec99e9b04e9f99e20b435add8fe820995417c61c) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Table: `sectionRowHeight` of the body's virtualizer also takes a function of the item, so section rows of different kinds (a group's header, the header of an expanded row's children) can each keep their own height.

## 1.2.1

### Patch Changes

- [#128](https://github.com/human-kit/ui/pull/128) [`9600a44`](https://github.com/human-kit/ui/commit/9600a44d4fdea4b0e96399a97dcde4e13173d73d) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Table: a change in the body's rows no longer throws away the column layout and the measured widths. Adding or removing a row used to force a synchronous layout of the whole table, which grew with the number of rows.

## 1.2.0

### Minor Changes

- [#126](https://github.com/human-kit/ui/pull/126) [`26686ec`](https://github.com/human-kit/ui/commit/26686ec35f3969bee944ca44573b5fb7b6fe5e10) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Table: add `selectionBehavior="checkbox"`. A press on a row only performs its action, even while rows are selected; the selection changes only through the selection checkbox, `Space` and the select-all shortcut.

## 1.1.3

### Patch Changes

- [#123](https://github.com/human-kit/ui/pull/123) [`9ecfb2f`](https://github.com/human-kit/ui/commit/9ecfb2fc128c7c4482beacfacbd93501dfd7bb69) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Scrolling a wide virtualized table no longer stalls. A row kept the order of its cells in a `SvelteSet` and a `SvelteMap`, and rewrote the index of every cell after one that left, so a row of fourteen columns leaving the viewport made around a hundred reactive writes. The order now lives in a plain array, read with `indexOf`, and the row's existing epoch announces when a removal moves the cells after it.

## 1.1.2

### Patch Changes

- [#121](https://github.com/human-kit/ui/pull/121) [`cb2f700`](https://github.com/human-kit/ui/commit/cb2f700cc997f4b5555d2b7a880833365f039b80) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - A collapsible panel opens to its content's exact size instead of the whole pixels `scrollHeight` rounds to. Content 57.5px tall used to open a 58px panel, half a pixel taller than the same page rendered on the server, so everything under the panel moved when the page hydrated.

## 1.1.1

### Patch Changes

- [#119](https://github.com/human-kit/ui/pull/119) [`5356f1c`](https://github.com/human-kit/ui/commit/5356f1cf2f64170d0a04a03b1c9b39fd7364bc95) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - `Table.ColumnResizer` on a column pinned to the right now sits on the column's free, inline-start edge, and pulling it towards the start widens the column (pointer and arrow keys alike). On the inline-end edge it was half covered by the next pinned column, or by the table's own edge, and the drag found nothing to grab.

## 1.1.0

### Minor Changes

- [#116](https://github.com/human-kit/ui/pull/116) [`dd42d27`](https://github.com/human-kit/ui/commit/dd42d274f29854cd778a99cef43b4d1e9c93b1a5) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `Table.SectionRow` to show a table in groups. A section row is a full-width header row between the body rows, with one cell that covers all the visible columns. The arrow keys move into it and out of it as on a row. It is not in the selection, it has no checkbox, and it does not call `onRowAction`: a click, `Enter` or `Space` calls its own `onAction`. `Table.Body` gets `isSectionItem`, and the virtualizer gets `sectionRowHeight`, so that a virtualized list knows its section rows and their height.

## 1.0.0

### Major Changes

- [#1](https://github.com/human-kit/ui/pull/1) [`635fdc1`](https://github.com/human-kit/ui/commit/635fdc15efc0349df8d89d4079dda5ba28ff3586) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Initial release of @human-kit/ui

  - ComboBox (single & multi-select with tags, virtual focus, filtering)
  - Dialog (modal with portal, overlay, nested dialogs, focus trap)
  - ListBox (keyboard navigation, single selection)
  - Popover (floating UI positioning, click outside, trigger)
  - Input, Label, Portal primitives
  - Utility primitives (aria-hide-outside, scroll-lock, focus-trap, keyboard-navigation)

- [#79](https://github.com/human-kit/ui/pull/79) [`029028f`](https://github.com/human-kit/ui/commit/029028fdd241d8d74b728ae6270d44b2e41a924e) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - **Breaking:** remove `ToggleGroup.Root`'s `controlledValue` prop, and stop the group from reporting a selection change while it is unmounting.

  - `value` is the source of truth whenever it is supplied, with `bind:value` or without — there is no longer a flag to declare which. `onChange` always fires on a real interaction, and the write-back still reaches a binding.
  - A parent that owns `value` and rejects a change still sees the group move; the supplied `value` takes the selection back on the parent's next render.
  - Unmounting the whole group no longer fires `onChange`. Previously the selected toggle unregistered during teardown, `disallowEmptySelection` picked a fallback, and the consumer heard a press the user never made — enough to navigate a URL-backed group straight back to the screen being left. Removing a single `Toggle.Root` from a group that stays mounted still falls back and reports.

  Migration: delete `controlledValue`. `value` + `onChange` without a binding already is the controlled case.

### Minor Changes

- [#101](https://github.com/human-kit/ui/pull/101) [`d9ab263`](https://github.com/human-kit/ui/commit/d9ab26362be045437a3fb46ae968a7d39000ac5d) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the Avatar primitive with `Root`, `Image` and `Fallback`. The image loads off the screen first, and the `<img>` renders once it is there, thus a broken image icon never shows. The fallback shows while the image is not on the screen, at once for a failure or a missing `src`, and after `delay` milliseconds while a slow image loads. The root has `data-status` and `onStatusChange` for `loading`, `loaded` and `error`. The fallback takes the name of the image as a `role="img"`, and `loading="lazy"` starts the load when the avatar comes into view. `Avatar.Group` is a named `role="group"` with a `max`, and `Avatar.Count` says how many avatars are past it, as `+N` on the screen and "N more" for the screen reader.

- [#16](https://github.com/human-kit/ui/pull/16) [`fa904e3`](https://github.com/human-kit/ui/commit/fa904e359589044409dbc0a4a7e0b97f016da381) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `Table.Checkbox` and `Table.CheckboxIndicator` for explicit row selection controls in body cells and select-all behavior in header cells, including keyboard navigation integration with the table grid.

  Add `hiddenColumns` (bindable) and `defaultHiddenColumns` props to `Table.Root` for controlled and uncontrolled column visibility. Hidden columns are excluded from grid navigation, visible column counts (`aria-colcount`), and resize interactions while preserving their registered widths.

  Add `aria-colindex` to header and body cells for accurate screen reader column position announcements.

- [#101](https://github.com/human-kit/ui/pull/101) [`d9ab263`](https://github.com/human-kit/ui/commit/d9ab26362be045437a3fb46ae968a7d39000ac5d) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the Breadcrumbs primitive with `Root`, `List`, `Item`, `Link` and `Separator`. The root is a `<nav>` landmark named "Breadcrumb" in the locale of `LocaleProvider`, the list is an `<ol>` of `<li>`, and `current` gives the last link `aria-current="page"`. A link without an `href`, or with `disabled`, is a `<span>` out of the tab order. The separator is `aria-hidden`, in the item after the link, thus the list holds pages only. `maxItems` folds the middle of a long trail behind `Breadcrumbs.Ellipsis`, a button named "Show N more pages" that unfolds it and moves the focus to the first page that comes into view.

- [#13](https://github.com/human-kit/ui/pull/13) [`7f2dc3e`](https://github.com/human-kit/ui/commit/7f2dc3e198a5a17374d2cad605370b21ebe077fc) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Refactor TimePicker panel to Apple-like wheel architecture.

  - Replace `TimePicker.Column`/`TimePicker.ColumnCell` with `TimePicker.WheelColumn`/`TimePicker.WheelItem`.
  - Migrate panel semantics from `listbox/option` to `spinbutton` per wheel column.
  - Remove `shouldCloseOnSelect` and `closeOnSelect` from `TimePicker.Root`; wheel selection now commits on snap without auto-close.
  - Replace root context column APIs with wheel APIs: `getWheelOptions`, `getSelectedWheelValue`, `selectWheelValue`.
  - Update docs and tests for wheel interaction and focus behavior.

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the new `Toggle` primitive with a single `Root` part.

  - support controlled and uncontrolled selected state with `selected`, `defaultSelected`, and `onChange`
  - expose native button semantics with `aria-pressed`, disabled behavior, and keyboard activation
  - add styling hooks for selected, unselected, pressed, hover, focus, and focus-visible states
  - expose the `./toggle` package entry and add docs/demo coverage

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add a `filter` prop to `ComboBox.Root` so consumers can customize local option filtering or pass `null` to disable it for externally filtered lists.

- [#28](https://github.com/human-kit/ui/pull/28) [`d6e4d57`](https://github.com/human-kit/ui/commit/d6e4d5749198946bbc03651cf53ec8c5af0055da) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add new ComboBox trigger and clear parts, plus pending and scroll improvements.

  - Add `ComboBox.Trigger` as the primary trigger part while keeping `ComboBox.Button` as a compatibility alias.
  - Add `ComboBox.Clear` to reset the input and clear the current selection without stealing focus.
  - Reflect `isPending` on trigger and clear affordances while keeping the root as the main async state source.
  - Clear the selected value when a single-select combobox input is fully emptied.
  - Allow wheel events to stay inside the combobox when a descendant scroll container can continue scrolling.
  - Prevent page scroll when neither the popover nor a descendant scroll container can scroll further.
  - Forward `Popover.Content` configuration props through `ComboBox.Popover`, including positioning options like `offset`.
  - Add docs coverage for pending state and the pattern where overflow is applied to `ComboBox.List` instead of `ComboBox.Popover`.

- [#87](https://github.com/human-kit/ui/pull/87) [`bf27987`](https://github.com/human-kit/ui/commit/bf279879cac2f39962316c1b832205aa665d50f0) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the CheckboxGroup primitive with `Root`, `Item` and `Indicator`: one array value for a set of checkboxes, a shared `name` for form submission, group-wide disabled, read-only and required state, `allSelected` and `someSelected` for a parent select-all checkbox, SSR-safe default selection, documentation, and demo coverage. `CheckboxGroup.Item` and `CheckboxGroup.Indicator` are `Checkbox.Root` and `Checkbox.Indicator` under the namespace of the group, so every group in the library reads the same way; a checkbox still works on its own under its own name.

- [#106](https://github.com/human-kit/ui/pull/106) [`6442a6d`](https://github.com/human-kit/ui/commit/6442a6d80b6f2579945ab8feacae270b16a2414f) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the ColorPicker primitive with `Root`, `Label`, `Area`, `AreaThumb`, `Slider`, `SliderThumb`, `HexField`, `ChannelField`, `SwatchList`, `Swatch`, `Preview` and `EyeDropper`. The color is held as hue, saturation and brightness. The square keeps its shape at each hue, and a color that goes to black keeps the hue it had. The value is text: a hex color, `rgb()`, `hsl()` and `hsb()` come in, and `format` decides what goes out. `alpha` adds the fourth number and the `alpha` channel. `ColorPicker.AreaThumb` holds one native slider for each axis, each with the name of its channel and with `aria-valuetext`. The arrows move both axes from either of them. `ColorPicker.SwatchList` is a listbox of options. The parts paint nothing: `--color-picker-value`, `--color-picker-hue-color`, `--color-picker-area-x`, `--color-picker-slider-start` and `--color-picker-swatch-color` give your CSS what it needs.

- [#61](https://github.com/human-kit/ui/pull/61) [`2e4778c`](https://github.com/human-kit/ui/commit/2e4778c79da0059dbd48fd36e11aaf961cf1d89f) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `Drawer`, an edge-anchored panel dismissed by swiping it away.

  - Compose `Drawer.Root`, `Drawer.Trigger`, `Drawer.Portal`, `Drawer.Overlay` and `Drawer.Content`, plus `Drawer.Body` (the scrolling region), `Drawer.Title`, `Drawer.Description` and `Drawer.Close`. `Drawer.Viewport` is an optional positioning layer; without it the panel pins itself to its edge.
  - `side` anchors the panel to any of the four edges. `modal` accepts `true`, `'trap-focus'` (keyboard captured, page still scrollable) or `false`. Drawers register in the same layer stack as `Dialog`, so Escape and outside presses only ever dismiss the topmost layer and z-indexes interleave correctly.
  - Swipe-to-dismiss with velocity-aware release and deference to any scrollable region between the finger and the panel — a sheet with a scrolling body no longer drags itself off screen when you try to scroll it. The panel publishes `--drawer-swipe-movement-x/y`, `--drawer-swipe-progress` and `--drawer-swipe-strength`; appearance stays with the consumer's CSS.
  - `--drawer-swipe-progress` measures progress toward **dismissal**, staying at `0` for the whole trip between snap points. A backdrop tied to raw movement brightened the page while a sheet travelled from one snap point to another and snapped dark again on release, for a drawer that never left.
  - Pulling a drawer further open than it can go stretches it against heavy resistance, capped at 40px and published as `--drawer-overdrag`. The strip of page the panel moves off is covered in the panel's own background, so the drawer never looks like it is coming apart from its edge.
  - Only the drawer at the back of the stack paints a backdrop. Each root brings its own overlay, so stacking two dimmed the page twice — darkening the drawer underneath along with everything else. The ones above get `data-nested` on their overlay and stand down.
  - `data-starting-style` marks the first painted frame after the panel mounts, giving a CSS transition a value to animate from. Without it a drawer built on `transition` has an exit animation and no entrance.
  - `snapPoints` / `snapPoint` / `defaultSnapPoint` / `onSnapPointChange` / `snapToSequentialPoints`, resolved from fractions, pixels or CSS lengths, with releases settling on the point the flick was heading for. Exposed through `--drawer-snap-point-offset` and `data-expanded`.
  - Nested drawers expose `data-nested-drawer-open`, `data-nested-drawer-swiping`, `--nested-drawers` and `--drawer-frontmost-height`; `Drawer.Indent` and `Drawer.IndentBackground` let the app behind pull back with the gesture.
  - `Drawer.SwipeArea` opens the drawer from a viewport edge with the panel following the finger, and `Drawer.VirtualKeyboardProvider` publishes `--drawer-keyboard-inset` so a bottom sheet's footer clears the software keyboard.
  - `createDrawerHandle()` drives a drawer from triggers anywhere in the tree, passing a `payload` to the root's `children` snippet and returning focus to the trigger that actually opened it.

  Add `Dialog.Title`, `Dialog.Description` and `Dialog.Close`.

  `Dialog.Title` and `Dialog.Description` register their ids and wire `aria-labelledby` / `aria-describedby` on `Dialog.Content`. A `role="dialog"` takes its name from `aria-labelledby`, never from the text inside it, so a dialog built with a bare heading had no accessible name. The new parts are additive — existing dialogs are unchanged.

  Move the layer z-index math from `dialog/root/dialog-stack.ts` into `primitives/layer-stack.ts`, so `Menu` and `Popover` no longer import from `Dialog` to place themselves. The public helpers keep their names and values.

- [#58](https://github.com/human-kit/ui/pull/58) [`9ce8713`](https://github.com/human-kit/ui/commit/9ce8713a1fc8b77e2cc740c2cd233b404fe63e0b) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Promote the library to its first public beta, exiting the alpha prerelease line.

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the new `Tabs` primitive with `Root`, `List`, `Tab`, `Indicator`, and `Panel` parts.

  - support controlled and uncontrolled selection, including `null` values
  - add automatic and manual keyboard activation with horizontal and vertical roving focus
  - include accessible tab and tabpanel wiring, SSR-ready default selection, disabled tabs, and indicator positioning hooks
  - expose the `./tabs` package entry and add docs/demo coverage

- [#37](https://github.com/human-kit/ui/pull/37) [`dbad0a6`](https://github.com/human-kit/ui/commit/dbad0a69d654c561793cb81d92ce0149697e2c7b) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add table row actions and selection-only disabled behavior.

  - add `onRowAction` to `Table.Root` with RAC-style interaction rules across `selectionMode` and `selectionBehavior`
  - add `disabledBehavior="selection" | "all"` to split selection disabling from fully disabled rows
  - expose actionable and selection-disabled row/cell state through data attributes for styling
  - document and demo manual testing flows for toggle-mode actions, replace-mode double click actions, and disabled row behavior

- [#94](https://github.com/human-kit/ui/pull/94) [`47bd47c`](https://github.com/human-kit/ui/commit/47bd47c9ec7e069ac551835f5099add6f0a0115a) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `CheckboxGroup.Label` and `RadioGroup.Label`. The part names its group: it registers its id with the root, which gives it to the group element as `aria-labelledby`. Two labels read as one name, in the order they appear, and an `aria-labelledby` that the caller gives stands. It renders a `<span>` and not a `<label>`, because a `<label>` names one control and cannot name a set. This also corrects the API reference of `RadioGroup.Item`, which listed the props of `RadioGroup.Root`.

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add an `autofocus` prop to `Input` that reliably focuses the element on mount.

  Native `autofocus` only focuses the first autofocus element inserted per document, so it silently fails for inputs that mount inside an already-open popover/dialog or that remount as a view swaps. The prop focuses the underlying input on mount instead, so it works every time the input appears.

- [#6](https://github.com/human-kit/ui/pull/6) [`9a72432`](https://github.com/human-kit/ui/commit/9a72432ef238e79834b07cb42cc22b471c229094) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the new Calendar component as a public feature release.

  - introduce single and range selection modes
  - add keyboard navigation and accessibility improvements
  - include docs/demo integration and supporting tests

- [#73](https://github.com/human-kit/ui/pull/73) [`d969f94`](https://github.com/human-kit/ui/commit/d969f94d5e0df3e64c17b3f45b198fb4dc36a29e) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `Menu.ContextTrigger`, a surface that opens the menu on right click, on long press for touch and pen, and with `Shift+F10` or the `ContextMenu` key. Everything below the trigger — items, groups, submenus, keyboard navigation — is unchanged, so a context menu is the same menu with a different opener.

  The panel is anchored at the pointer (and `Menu.Content` drops its default `offset` to `0` for a context menu), or to the surface itself when opened from the keyboard, where no pointer position exists.

  Two new primitives back it and are exported for reuse: `createPointAnchor`, which lets any floating panel anchor to a viewport point instead of an element, and the `longPress` action.

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `Menu`, an accessible dropdown / action menu following the WAI-ARIA menu button pattern.

  - Compose `Menu.Root`, `Menu.Trigger`, and `Menu.Content` (portal + floating + `role="menu"` panel), built on the same positioning/presence primitives as `Popover`.
  - `Menu.Item` with `onSelect`, `disabled`, `closeOnSelect`, and `textValue`; arrow-key navigation, typeahead, Home/End, and hover highlighting via roving focus.
  - `Menu.Separator`, plus `Menu.Group` + `Menu.GroupLabel` with `aria-labelledby` wiring.
  - `Menu.SubmenuRoot` + `Menu.SubmenuTrigger` for nested submenus, with a layer stack so only the topmost menu handles Escape / outside-press, `ArrowRight`/`ArrowLeft` open/close, and sibling submenus collapse on hover.
  - `Menu.Root` exposes `open`/`defaultOpen`/`onOpenChange` (with cancelable `details`), `loop`, `typeahead`, and `closeOnSelect`. Escape and selection return focus to the trigger; Tab and outside interaction close the whole chain.

- [#31](https://github.com/human-kit/ui/pull/31) [`2263415`](https://github.com/human-kit/ui/commit/2263415e56ad61747821473a121058e67699a3e8) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add follow-up ComboBox and Popover improvements after the previous prerelease changeset was already consumed.

  - Forward `Popover.Content` configuration props through `ComboBox.Popover`, including positioning options like `offset`, `placement`, `shouldFlip`, `shouldCloseOnEscape`, and `shouldCloseOnBlur`.
  - Ensure `ComboBox` virtual focus marks the active `ListBox.Item` with `data-focus-visible` during keyboard navigation.
  - Keep the interactive ComboBox docs aligned with the shared popover positioning behavior.

- [#106](https://github.com/human-kit/ui/pull/106) [`6442a6d`](https://github.com/human-kit/ui/commit/6442a6d80b6f2579945ab8feacae270b16a2414f) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the PinInput primitive with `Root`, `Label` and `Cell`. Each cell is a real input with its own name, its `inputmode` and its `autocomplete`. A telephone shows the correct keyboard, and a code from a message fills the cells with one touch. A paste goes across the cells from the cell it starts in, and the characters that `type` or `pattern` refuses are dropped. The value has no holes. The characters fill the cells from the first one, and a press on a cell past the first empty one goes to that one. A character that goes away takes the ones after it one cell to the left. `onComplete` runs when the last cell takes a character, `mask` hides the characters, and `name` sends the whole value in a form.

- [#98](https://github.com/human-kit/ui/pull/98) [`04d92e8`](https://github.com/human-kit/ui/commit/04d92e8f47978b9bbdd2d907c84107bef5a53d16) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the Progress primitive with `Root`, `Label`, `Track`, `Indicator` and `Value`. The root is the `role="progressbar"` element with `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and `aria-valuetext`; `value={null}` makes it indeterminate, with no number for the screen reader. The label names the bar through `aria-labelledby`, the value is `aria-hidden` because the bar already gives it, and the text follows the locale of `LocaleProvider` as a percentage of the range or in a unit through `format`. The indicator fills from the start edge of the text direction, or from the bottom of a vertical track, and `bind:context` gives `percent` and `status` for a shape of your own.

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the ToggleGroup primitive with single and multiple selection, roving focus, disabled reconciliation, SSR-safe default selection, documentation, and demo coverage.

- [#89](https://github.com/human-kit/ui/pull/89) [`8daa1ae`](https://github.com/human-kit/ui/commit/8daa1ae67681beed87e61b12aabaee871aa5cafd) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the RadioGroup primitive with `Root`, `Item` and `Indicator`: one value for a set of radio buttons, a shared `name` for form submission, group-wide disabled, read-only and required state, and the keyboard the WAI-ARIA APG asks for — a single tab stop on the checked button, and arrow keys that move the focus and the selection together, with wrapping. Includes documentation and demo coverage.

- [#106](https://github.com/human-kit/ui/pull/106) [`6442a6d`](https://github.com/human-kit/ui/commit/6442a6d80b6f2579945ab8feacae270b16a2414f) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the Rating primitive with `Root`, `Label`, `Output` and `Item`. With whole items the root is a radio group, and each item is a radio with its own name, because each value is one item. With `precision={0.5}` the root is a slider with `aria-valuenow` and `aria-valuetext`, because a radio group cannot say 3.5. The keyboard is the same in the two shapes. The arrows step by the precision, `Home` and `End` go to the ends, and `Delete` clears the value. The value follows the pointer before a press, in `Rating.Output` and in `--rating-display-value`. Each item carries `--rating-item-fill`, from 0 to 1, thus one shape over the item gives you a half star. `name` sends the value in a form, and a `<form>` reset takes the first value back.

- [#112](https://github.com/human-kit/ui/pull/112) [`728810e`](https://github.com/human-kit/ui/commit/728810ebb375777ae405ada947460cde080afa1e) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the `SearchField` component with `Root`, `Label`, `Input` and `Clear`. The input is a native `<input type="search">`. The `Escape` key empties the text and stops the key, but an empty field lets the key go on, thus a dialog around the field can close. The `Enter` key calls `onSubmit`, and the form also submits. Keys in an IME composition do neither. The clear button is not in the tab order, keeps the focus in the input, and has a localized name. A form reset puts back `defaultValue`.

- [#95](https://github.com/human-kit/ui/pull/95) [`ffac2c1`](https://github.com/human-kit/ui/commit/ffac2c17344084e189bcc1ddfc26e225e0bce4e2) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the Select primitive with `Root`, `Label`, `Trigger`, `Value`, `Popover`, `List`, `Item` and `ItemIndicator`: a form field with one value from a list of options, or more than one with `selectionMode="multiple"`. The trigger is a `role="combobox"` button named by the label and the value together, the list is a `ListBox` in a popover that takes the focus on the selected option, and a hidden native `<select>` sends the value with the form. It has the keyboard of the WAI-ARIA select-only combobox: the arrows, `Home`, `End`, `PageUp`, `PageDown` and typed characters open the list and move through it, `Enter`, `Space` and `Alt+ArrowUp` select, and `Escape` and `Tab` close. Includes documentation and demo coverage.

  The keyboard-navigation primitive gains a `typeahead(char)` method, for a widget that opens on a character typed outside the list.

- [#101](https://github.com/human-kit/ui/pull/101) [`d9ab263`](https://github.com/human-kit/ui/commit/d9ab26362be045437a3fb46ae968a7d39000ac5d) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the Separator primitive: a `role="separator"` line with `aria-orientation="vertical"` for a vertical one, and `role="none"` with `decorative` for a line the content already makes. With a `value`, it is a window splitter: a tab stop with `aria-valuenow`, which the arrow keys, `Home`, `End`, `Enter` and a pointer drag move.

- [#16](https://github.com/human-kit/ui/pull/16) [`fa904e3`](https://github.com/human-kit/ui/commit/fa904e359589044409dbc0a4a7e0b97f016da381) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Table Column Resizing

  Add column resizing support to `Table`.

  - add `Table.ColumnResizer` as a public part
  - add column width and resize APIs to `Table.Root` and `Table.Column`
  - render managed column widths through `colgroup`
  - document and demo resizable table columns

- [#96](https://github.com/human-kit/ui/pull/96) [`4bea04d`](https://github.com/human-kit/ui/commit/4bea04d89373f81c373f186bd9aeda028e87f403) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the `Slider` component: a number, or a range of numbers, on a track. Each thumb holds a native range input for the form and for screen readers, the keyboard follows the text direction, and the text of the value comes from `Intl.NumberFormat` in the locale.

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add short helper types to the public `table` module for column-driven wrappers and consumer-defined table abstractions.

  - export `RowData`, `Row`, `ColumnDef`, `CellContext`, `CellProps`, and `CellRenderer`
  - keep these helpers generic so consumers can build any wrapper shape on top of the existing table primitives

- [#16](https://github.com/human-kit/ui/pull/16) [`fa904e3`](https://github.com/human-kit/ui/commit/fa904e359589044409dbc0a4a7e0b97f016da381) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add a new `Table` component with composable parts, grid-style keyboard navigation, row selection, sorting support, docs, and tests.

- [#16](https://github.com/human-kit/ui/pull/16) [`fa904e3`](https://github.com/human-kit/ui/commit/fa904e359589044409dbc0a4a7e0b97f016da381) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add a new headless Checkbox component with Root and Indicator parts.

  - Add tri-state checkbox behavior with checked and indeterminate bindings.
  - Sync a hidden native input for form submission and label targeting.
  - Export Checkbox from the root library entrypoint and package subpath exports.
  - Add baseline docs and browser tests for checkbox interaction.

- [#67](https://github.com/human-kit/ui/pull/67) [`96882a7`](https://github.com/human-kit/ui/commit/96882a7afb3677a64c127cc9a56af7b916e6ddb3) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `keyboardNavigation` to `Table.Root` (`'grid' | 'row' | 'none'`, defaulting to `'grid'`), which decides how far the roving tab stop reaches into the body.

  Cell navigation is not free: every body cell registers itself with the focus registry and derives its own focus state, and a virtualized table pays that again for every row it mounts while scrolling. `'row'` keeps the body keyboard-reachable at one focus target per row — arrows walk rows, `Enter` presses one, `Space` toggles its selection — and `'none'` leaves the body inert. In both, focusable content inside a body cell (`Table.Checkbox`, links) becomes a regular tab stop, since no roving focus reaches it any more.

  The header keeps its own cell navigation in every mode, so sorting and column resizing stay reachable.

- [#51](https://github.com/human-kit/ui/pull/51) [`f96b102`](https://github.com/human-kit/ui/commit/f96b102f3c50e2401f695c92abd59788ec723f70) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Replace implicit table header sorting with an explicit `Table.SortTrigger` part. `Table.Column` no longer accepts `allowsSorting`; columns become sortable by composing `Table.SortTrigger` inside `Table.ColumnHeaderCell`.

  This change prevents nested header actions like filter popovers from triggering sort through click bubbling and lets sortable headers take DOM focus directly through the trigger while keeping the table grid navigation contract.

- [#78](https://github.com/human-kit/ui/pull/78) [`dcd627c`](https://github.com/human-kit/ui/commit/dcd627cdaa2d3774e87802d3404e69f86b1bb825) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - `TimePicker.Input` accepts `id` and `name`, matching `DatePicker.Input`.

  Either one renders a visually hidden, focusable proxy input that carries them, so a `<label for>` reaches the segments and a native form submit reads the committed value. The segment group keeps an id of its own (`${id}-group`). An `aria-invalid` passed by the consumer is now combined with the invalid segment draft instead of being dropped.

- [#99](https://github.com/human-kit/ui/pull/99) [`2fd296f`](https://github.com/human-kit/ui/commit/2fd296f95fac9448b195febd692f9bec490b9aec) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the Toast primitive with `Provider`, `Viewport`, `Positioner`, `Root`, `Content`, `Title`, `Description`, `Action` and `Close`. The manager on `useToastManager()` or `bind:manager` has `add`, `update`, `close` and `promise`. The viewport is a `role="region"` landmark named with the count of toasts, with `F6` in and out, and two live regions beside it announce each toast without its buttons. Each toast is a `dialog` that is not modal, or an `alertdialog` for a high priority, with `Escape` to close, a swipe that follows the finger, and an exit animation from its CSS. `Toast.Positioner` puts a toast with an `anchor` against that element. The timers stop on hover, on keyboard focus and in a hidden tab, the newest toasts stay up to a limit, and the viewport stays reachable behind a modal dialog. The `ariaHideOutside` primitive learned `data-hk-hide-outside-exempt`, and the focus trap leaves `Tab` to a surface with that attribute while the focus is in it.

- [#90](https://github.com/human-kit/ui/pull/90) [`3ad5d14`](https://github.com/human-kit/ui/commit/3ad5d14e2b1fd747b2bfdb7fe1d016f4258ba5bf) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `ToggleGroup.Item`, which is `Toggle.Root` under the namespace of the group. Every group in the library now reads the same way — `Group.Root` with `Group.Item` inside — and `Toggle.Root` keeps working on its own and inside a group, so nothing that is already written changes.

  The props of `Toggle.Root` also move from `api.json` into JSDoc, so the reference of the toggle and the reference of the group both read them from one place.

- [#97](https://github.com/human-kit/ui/pull/97) [`fb50754`](https://github.com/human-kit/ui/commit/fb50754d30488910e026e28d4cfda3c40c0c1408) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the `Tooltip` component: a short description of a control on hover or on keyboard focus, with `role="tooltip"` and `aria-describedby` on the trigger, a delay that the next tooltip in a row skips, content the pointer can cross to and rest on, a long press for touch that `openOnLongPress={false}` turns off, a panel that follows the pointer with `followPointer`, and an arrow. The `floating` primitive learned to position an arrow.

- [#74](https://github.com/human-kit/ui/pull/74) [`9926296`](https://github.com/human-kit/ui/commit/9926296ea03970beed79184b33014c6bcab9d839) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - `TransferList` gains filtering, ordering, form submission and a keyboard shortcut:

  - **`filter` per side.** A predicate decides what each list shows; the input driving it stays yours. With a filter applied, "move all" means the rows on screen rather than the whole side — moving items the user cannot see would be invisible work.
  - **`TransferList.MoveUp` / `MoveDown`.** They shift the right-hand selection one position within `value`, keeping a contiguous block together and disabling at the ends instead of doing nothing quietly. Reordering exists only on the right, where the order is state the user is building.
  - **`name` on the Root** renders one hidden input per key, in order, so `value` submits with a form without any wiring.
  - **`Ctrl`/`Cmd`+`Enter`** sends the focused list's selection to the other one. Each list has exactly one destination, so the shortcut carries no direction and stays correct in a mirrored layout; each list advertises it with `aria-keyshortcuts`, and `moveShortcut={false}` turns it off.

  `onChange` details now carry a `type` of `'move'` or `'reorder'`, plus the `direction` of a reorder, and reorders are announced too — otherwise they are completely silent, since the rows are all still there and only their order changed.

  Two accessibility fixes came out of auditing it. The Root renders `role="group"` once it has an `aria-label` or `aria-labelledby`, so the two lists and the buttons reach assistive technology as one control rather than unrelated ones. And a **virtualized `ListBox` now carries `aria-setsize` and `aria-posinset`** on its rows: only a window of options exists in the DOM, so a screen reader was announcing the size of the window — "1 of 8" for a list of two thousand.

  `ListBox` also gains `getItemKey`, which lets a Shift range be measured over the whole collection rather than over the options in the DOM: with `virtualizer`, a range now spans rows that were never rendered, and the anchor survives scrolling away. It composes `onkeydown`, `onmousedown`, `onfocusin`, `onfocusout` and `onscroll` with its own handlers instead of letting a consumer's replace them.

- [#74](https://github.com/human-kit/ui/pull/74) [`f6630f7`](https://github.com/human-kit/ui/commit/f6630f7f8a2ec98b1f7866281752f53a1fc315b8) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `TransferList`: two selectable lists with buttons that move items between them. There is one source of truth — `items` is the whole collection and `value` is the ordered list of keys on the right — so `value` is exactly what a form submits, and the right-hand list keeps the order things were moved in.

  Both sides are `ListBox`es, so selection, arrow-key navigation, typeahead and virtualization come from there unchanged. Double click moves a row; `Enter` deliberately does not, because in a multi-select listbox it toggles selection. Focus is placed explicitly after every move rather than left to fall on the `<body>`, and `TransferList.Status` announces what moved.

  `ListBox` gains **range selection** in `selectionMode="multiple"`: Shift+click, Shift+Arrow and Shift+Home/End select a range from an anchor, and Ctrl/Cmd+click toggles a single option even under `selectionBehavior="replace"`. It also accepts `aria-labelledby`, and now forwards unknown props to its element like every other component.

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add a new headless `Tree` component with hierarchical keyboard navigation, controlled and uncontrolled expansion state, configurable selection propagation, section headers, and docs/demo coverage.

### Patch Changes

- [#86](https://github.com/human-kit/ui/pull/86) [`10a45de`](https://github.com/human-kit/ui/commit/10a45de9a2ba41491d2040ebb21baf3c7a1a212b) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Let the pointer take the virtual focus in `Autocomplete`, the same as in `ComboBox`.

  The keys moved the virtual focus and the pointer only marked `data-hovered`, so the row the keys left behind and the row under the pointer were both current at the same time. A style bound to `data-focused` and one bound to `data-hovered` then painted two rows, and an item cannot correct that on its own: it sees only its own attributes. `Autocomplete.Item` now moves the focus to the option the pointer enters, and clears the keyboard ring, so exactly one option is current.

- [#39](https://github.com/human-kit/ui/pull/39) [`f4462ff`](https://github.com/human-kit/ui/commit/f4462ff4d3556dc8133cb7e90e350fd0e770ea77) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Summary

  Clean up the Table contract by removing the legacy `Table.Column.allowsResizing` prop, exporting explicit public prop types for `Table.Root`, `Table.Column`, `Table.ColumnHeaderCell`, and `Table.ColumnResizer`, and documenting the intended composition model separately from internal normalized column metadata.

- [#43](https://github.com/human-kit/ui/pull/43) [`0faed71`](https://github.com/human-kit/ui/commit/0faed71ed19aed40955351bae0159b904f29ba24) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # RAC-style Table Widths

  Add `%` and `fr` support to table width state, and preserve a flexible trailing column during resize so RAC-style resizable tables can keep filling the available width.

- [#83](https://github.com/human-kit/ui/pull/83) [`6d525d2`](https://github.com/human-kit/ui/commit/6d525d2ad6db2476c1d81840660271c9240b276a) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix the focus return of `Dialog` when the panel has an exit animation.

  The animation keeps the content mounted after the close. The `inert` attribute that hides the page from the open dialog is thus still on the trigger, and `focus()` on an inert element does nothing. The focus stayed on the `<body>`, which sent the keyboard user back to the top of the page. `Dialog` now tries again after the update, in the same way as `Drawer`.

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Bias `Table.Body` virtualization overscan toward the current scroll direction when no explicit `overscan` distribution is provided, reducing the chance of visible blanking ahead of the viewport during fast scrolling.

- [#16](https://github.com/human-kit/ui/pull/16) [`fa904e3`](https://github.com/human-kit/ui/commit/fa904e359589044409dbc0a4a7e0b97f016da381) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Update `Table.ColumnResizer` keyboard interaction to use an explicit Enter-to-resize mode.

  - Focused resize handles now enter keyboard resize mode with `Enter` and exit with `Enter`.
  - `Escape` cancels keyboard resizing, restores the starting width, and returns focus to the header cell.
  - Update table docs, demo styling, and tests to reflect the new focus and resize flow.

- [#88](https://github.com/human-kit/ui/pull/88) [`230d7b2`](https://github.com/human-kit/ui/commit/230d7b2722051814a5de6cda665607af32e44630) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Bring the focus ring back when a key press follows a pointer press. `Button`, `Checkbox`, `Switch` and `Toggle` read the interaction modality only when they take focus, so the ring stayed off for the rest of that focus, while the browser had already flipped `:focus-visible` back on. They now follow the modality for as long as they hold focus, which is what React Aria and Base UI do.

- [#93](https://github.com/human-kit/ui/pull/93) [`18488d4`](https://github.com/human-kit/ui/commit/18488d4f99afeb98aa1e4c091fcb74efb41fe731) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Bring the focus ring back on `RadioGroup.Item`, `Table` and `Calendar.BodyCell` when a key press follows a pointer press. These read the interaction modality only when they take focus, thus the ring stayed off for the rest of that focus. They now follow the modality for as long as they hold focus, the same as `Button`, `Checkbox`, `Switch` and `Toggle`. `Table` keeps one focus-visible value for every part, thus the watch is on the table and it serves the cell, the row and the header cell together.

- [#20](https://github.com/human-kit/ui/pull/20) [`896bbf0`](https://github.com/human-kit/ui/commit/896bbf0c020c419e1f5a8e543caf9201db912c9e) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Summary

  Add a new headless `Button` component with modality-aware focus state, pressed and hovered data attributes, and RAC-style pending semantics.

- [#41](https://github.com/human-kit/ui/pull/41) [`74af45c`](https://github.com/human-kit/ui/commit/74af45cf6e3809ee508a95abd93282efbcb0f936) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix table accessibility helper nodes so the sort live region and selection-unavailable description stay visually hidden without contributing to page overflow.

- [#46](https://github.com/human-kit/ui/pull/46) [`c68dd08`](https://github.com/human-kit/ui/commit/c68dd083c93bfcb36a383eec1a68150ecbc3002d) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix `Table` column sizing and ordering edge cases by keeping trailing flexible columns in sync during resize recovery, recomputing relative widths after viewport or container size changes, avoiding one-pixel width loss from relative-column rounding, and updating body cell column indices correctly when keyed columns reorder.

- [#75](https://github.com/human-kit/ui/pull/75) [`03d5428`](https://github.com/human-kit/ui/commit/03d5428678052781be4f286a78645314dc203413) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix non-modal popovers refusing to scroll when opened from inside a modal. A `ComboBox` listbox, a `Select` menu or any `Popover.Content` with `modal={false}` is portalled to the body, so it sits outside the dialog that holds the scroll lock — and that lock cancels wheel and touch events everywhere but its own node. The list rendered with a scrollbar that would not move.

  Non-modal popover content now registers itself as a live scroll region for as long as it is open, through a new `allowScrollWithin` action. It never takes the lock, so it cannot keep the page frozen on its own.

- [#49](https://github.com/human-kit/ui/pull/49) [`db8c1ce`](https://github.com/human-kit/ui/commit/db8c1ce376864d6ab6d7b298f3a80279fd2b7413) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix `Table` minimum width calculations so relative and resizable columns preserve measured minimum widths more reliably during layout and resize updates.

- [#83](https://github.com/human-kit/ui/pull/83) [`6d525d2`](https://github.com/human-kit/ui/commit/6d525d2ad6db2476c1d81840660271c9240b276a) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix the wheel inside a modal popover, and let the browser zoom again.

  `Popover.Content` puts two actions on one element: `scrollLock` while it is modal, and `allowScrollWithin` while it is not. The disabled action removed the registration that the enabled one had just made. The panel thus held the scroll lock with no live scroll region of its own, and every wheel event inside it was cancelled. The `TimePicker` wheels did not turn, and no list in a modal popover could scroll. The registry now counts the registrations, so an action releases only what it took.

  A wheel with the `Ctrl` key also goes through now. That gesture is the browser zoom, not a scroll, and cancelling it took page zoom away from the user for as long as an overlay was open.

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Summary

  Add the composable `NumberField` component with locale-aware formatting, spinbutton semantics, steppers, wheel scrubbing, and pointer scrubbing.

- [#18](https://github.com/human-kit/ui/pull/18) [`6197af7`](https://github.com/human-kit/ui/commit/6197af7d4289fee17ce8681bb5548784c26f7717) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix published package entrypoints so generated ESM files no longer import sibling TypeScript source paths.

- [#95](https://github.com/human-kit/ui/pull/95) [`ffac2c1`](https://github.com/human-kit/ui/commit/ffac2c17344084e189bcc1ddfc26e225e0bce4e2) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - After an outside press on nothing focusable, Popover, Menu, Dialog, Drawer, DatePicker and Select return the focus to the trigger, with no focus ring. Dialog and Drawer restored it too early: the press moved the focus to the body right after. The focus fell to the body before, and a keyboard user had nowhere to continue from. A press on a focusable element keeps the focus there, and the trigger no longer shows a `data-focused` it does not have.

- [#11](https://github.com/human-kit/ui/pull/11) [`9189203`](https://github.com/human-kit/ui/commit/918920301f9d9bc34ee80047ff73ccbcd4dbd6c8) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Standardize focus-visible modality behavior across overlay flows.

  - Remove DatePicker local interaction modality state and rely on shared input-modality primitive.
  - Restore DatePicker trigger focus via `focusWithModality` for consistent pointer/keyboard semantics.
  - Unify close-modality resolution between Popover and Dialog through shared primitive helper.
  - Align DatePicker input modality handling with shared focus-visible contract.
  - Expand input-modality tests and document primitive usage in the focus-state contract.

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix nested popovers dismissing together: add a popover layer stack so only the topmost open popover handles Escape, outside-press, outside-scroll, and focus-out. Closing a nested popover (e.g. a date picker calendar inside a filter popover) no longer closes its ancestors.

- [#35](https://github.com/human-kit/ui/pull/35) [`222642b`](https://github.com/human-kit/ui/commit/222642b4f73475d1912598a9724e148d80f73f4a) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix ComboBox and ListBox interaction regressions around input behavior, focus handling, and virtual focus scrolling.

  This disables native browser autocomplete on ComboBox inputs, prevents the reused ListBox root from stealing DOM focus, avoids filtering flashes during popover close animations, and keeps hover-driven virtual focus from auto-scrolling overflowed option lists.

- [#53](https://github.com/human-kit/ui/pull/53) [`d26a8cd`](https://github.com/human-kit/ui/commit/d26a8cd141a855d13d57d952a66f3c72543ab1b0) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Table Body typing and overscan

  Improve `Table.Body` item-driven typings and virtualization defaults.

  - Infer the `children(item)` snippet parameter from the `items` element type in item-driven mode.
  - Make body virtualization derive `overscan` automatically from the current viewport row count when it is not provided.

- [#43](https://github.com/human-kit/ui/pull/43) [`0faed71`](https://github.com/human-kit/ui/commit/0faed71ed19aed40955351bae0159b904f29ba24) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Width Contract

  Treat `Table.Column.width` as a fixed width that disables user resizing, while keeping `defaultWidth` as the uncontrolled resizable initial width.

- [#33](https://github.com/human-kit/ui/pull/33) [`b339fe2`](https://github.com/human-kit/ui/commit/b339fe278d56040be2e2284c00f7505fe8c3b85c) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix ListBox and ComboBox interaction state issues so keyboard focus, hover, and virtual focus stay in sync.

  This includes clearing item `data-focus-visible` on pointer hover, tightening ListBox focus ownership, skipping disabled ComboBox options during keyboard navigation, and continuing keyboard navigation from the clicked option in multiselect flows.

- [#22](https://github.com/human-kit/ui/pull/22) [`b6cba01`](https://github.com/human-kit/ui/commit/b6cba01f4cd8788ad75a4df26f756e277b9ece98) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Summary

  Upgrade `Input` to a focus-aware native input primitive with RAC-style disabled, read-only, invalid, and required state props.

- [#114](https://github.com/human-kit/ui/pull/114) [`c09486c`](https://github.com/human-kit/ui/commit/c09486cfa31f1aa8a6776f53f6a3c730e6043ad2) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - The first stable release. The library leaves the beta, and it follows semantic versioning from this version: only a major version can change the public API in a way that breaks your code.

- [#82](https://github.com/human-kit/ui/pull/82) [`cd5d4cd`](https://github.com/human-kit/ui/commit/cd5d4cd0b6923b750c58e3d7636fed46d136c090) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Rewrite every prop description in ASD-STE100 (Simplified Technical English), the
  writing standard the rest of the documentation now follows. The text ships in the
  `.d.ts` files, so it is what an editor shows on hover — the wording changes, the
  API does not. No prop, type, default or behaviour was touched.

- [#25](https://github.com/human-kit/ui/pull/25) [`6f70e98`](https://github.com/human-kit/ui/commit/6f70e98ae5a9e33a0cbc9ccb44ad285b1db07b91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Summary

  Make `ComboBox.Input` render through the shared `Input` primitive while preserving existing combobox behavior and accessibility semantics.

- [#67](https://github.com/human-kit/ui/pull/67) [`96882a7`](https://github.com/human-kit/ui/commit/96882a7afb3677a64c127cc9a56af7b916e6ddb3) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Keep `left`/`right`-placed floating panels on screen when they fit on neither side.

  `shift`'s main axis is the one running along the placement edge, and its cross axis is off by
  default. For `top`/`bottom` placements that main axis is horizontal, so a dropdown too wide for
  the viewport is pulled back into view. For `left`/`right` it is vertical — nothing pulled the
  panel back horizontally, so one that fit on neither side stayed wherever the placement left it.

  Submenus are exactly that case: they open `right-start` and flip to `left-start`, and on a phone
  neither side has room, which put the panel off the edge of the screen entirely. The cross axis is
  now enabled for the horizontal placements only — on `top`/`bottom` it is vertical, where shifting
  would slide a dropdown over its own trigger and `flip` already does better — with `limitShift` so
  a panel never slides far enough to detach from its anchor.

- [#64](https://github.com/human-kit/ui/pull/64) [`5cf5441`](https://github.com/human-kit/ui/commit/5cf544138842fd0bf3861a1c3be2d1c6bfed0f62) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Export the table cell context, `TableRowItem` and `TableRowFocusEdge` from `@human-kit/ui/table`.

  `useTableCellContext` (and its `get`/`set` pair, plus the `TableCellContext` type) were defined
  alongside the table, row and column contexts but left out of the subpath's barrel. Every other
  level of the grid was reachable; the cell was the one that forced consumers to deep-import
  `table/root/context.svelte.js`, a path outside the package's `exports` map — so it typechecked
  only against the source, never against the published package.

  Two type-level gaps of the same kind are closed with it. `TableRowItem` is the constraint on the
  already-exported `TableBodyProps<T extends TableRowItem>`, and `TableRowFocusEdge` is the second
  parameter of `focusRowByToken` and `setFocusedRow` on the already-exported `TableContext`. Both
  were unnameable from outside the package, which made the surfaces that use them impossible to
  annotate or wrap.

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Summary

  Add the headless `TextArea` primitive with native textarea semantics, shared focus state attributes, RAC-style state props, and opt-in auto-resize.

- [#16](https://github.com/human-kit/ui/pull/16) [`fa904e3`](https://github.com/human-kit/ui/commit/fa904e359589044409dbc0a4a7e0b97f016da381) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix table column resizing so keyboard interactions use the same resize lifecycle as pointer input, add Pointer Events support for touch and pen resizing, announce committed width changes to screen readers, respect RTL keyboard controls, support cancelling pointer drags with Escape, and reduce resize overhead with cached column lookups plus animation-frame batched drag updates. Also make table cell and header column indices react correctly when keyed column order changes and replace module-level table instance counters with per-root token generation to avoid shared SSR and test state.

- [#87](https://github.com/human-kit/ui/pull/87) [`bf27987`](https://github.com/human-kit/ui/commit/bf279879cac2f39962316c1b832205aa665d50f0) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Rewrite the `TimePicker.Input` `name` description in ASD-STE100, so the generated API reference passes the documentation style check.

- [#110](https://github.com/human-kit/ui/pull/110) [`7b1433d`](https://github.com/human-kit/ui/commit/7b1433da656a339457577ae8efa9471bee52c657) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix a tooltip that stayed open after the pointer crossed the corner of a rounded panel. While the pointer was in the gap between the trigger and the panel, a move inside the panel's bounding box counted as landing on it, and tracking stopped to let the panel's `pointerenter` take over. The corner of a rounded panel is inside its box but not on it, so that `pointerenter` never came and the tooltip never closed. The gap now asks what the pointer is on, as the browser hit-tests it.

- [#108](https://github.com/human-kit/ui/pull/108) [`35b9f27`](https://github.com/human-kit/ui/commit/35b9f27a0ad498c017f5ef705a2f55935c45a37a) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix a tooltip that stayed open after the pointer left. A pointer that crossed the panel while it played its exit animation was counted as resting on it, and the panel then left the DOM under the pointer with no `pointerleave`: from there on, every close waited for a pointer that was no longer there. The content now ignores a pointer that lands on it while closed, and forgets the pointer whenever the tooltip closes.

## 1.0.0-beta.11

### Patch Changes

- [#110](https://github.com/human-kit/ui/pull/110) [`7b1433d`](https://github.com/human-kit/ui/commit/7b1433da656a339457577ae8efa9471bee52c657) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix a tooltip that stayed open after the pointer crossed the corner of a rounded panel. While the pointer was in the gap between the trigger and the panel, a move inside the panel's bounding box counted as landing on it, and tracking stopped to let the panel's `pointerenter` take over. The corner of a rounded panel is inside its box but not on it, so that `pointerenter` never came and the tooltip never closed. The gap now asks what the pointer is on, as the browser hit-tests it.

## 1.0.0-beta.10

### Patch Changes

- [#108](https://github.com/human-kit/ui/pull/108) [`35b9f27`](https://github.com/human-kit/ui/commit/35b9f27a0ad498c017f5ef705a2f55935c45a37a) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix a tooltip that stayed open after the pointer left. A pointer that crossed the panel while it played its exit animation was counted as resting on it, and the panel then left the DOM under the pointer with no `pointerleave`: from there on, every close waited for a pointer that was no longer there. The content now ignores a pointer that lands on it while closed, and forgets the pointer whenever the tooltip closes.

## 1.0.0-beta.9

### Minor Changes

- [#99](https://github.com/human-kit/ui/pull/99) [`2fd296f`](https://github.com/human-kit/ui/commit/2fd296f95fac9448b195febd692f9bec490b9aec) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the Toast primitive with `Provider`, `Viewport`, `Positioner`, `Root`, `Content`, `Title`, `Description`, `Action` and `Close`. The manager on `useToastManager()` or `bind:manager` has `add`, `update`, `close` and `promise`. The viewport is a `role="region"` landmark named with the count of toasts, with `F6` in and out, and two live regions beside it announce each toast without its buttons. Each toast is a `dialog` that is not modal, or an `alertdialog` for a high priority, with `Escape` to close, a swipe that follows the finger, and an exit animation from its CSS. `Toast.Positioner` puts a toast with an `anchor` against that element. The timers stop on hover, on keyboard focus and in a hidden tab, the newest toasts stay up to a limit, and the viewport stays reachable behind a modal dialog. The `ariaHideOutside` primitive learned `data-hk-hide-outside-exempt`, and the focus trap leaves `Tab` to a surface with that attribute while the focus is in it.

## 1.0.0-beta.8

### Minor Changes

- [#101](https://github.com/human-kit/ui/pull/101) [`d9ab263`](https://github.com/human-kit/ui/commit/d9ab26362be045437a3fb46ae968a7d39000ac5d) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the Avatar primitive with `Root`, `Image` and `Fallback`. The image loads off the screen first, and the `<img>` renders once it is there, thus a broken image icon never shows. The fallback shows while the image is not on the screen, at once for a failure or a missing `src`, and after `delay` milliseconds while a slow image loads. The root has `data-status` and `onStatusChange` for `loading`, `loaded` and `error`. The fallback takes the name of the image as a `role="img"`, and `loading="lazy"` starts the load when the avatar comes into view. `Avatar.Group` is a named `role="group"` with a `max`, and `Avatar.Count` says how many avatars are past it, as `+N` on the screen and "N more" for the screen reader.

- [#101](https://github.com/human-kit/ui/pull/101) [`d9ab263`](https://github.com/human-kit/ui/commit/d9ab26362be045437a3fb46ae968a7d39000ac5d) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the Breadcrumbs primitive with `Root`, `List`, `Item`, `Link` and `Separator`. The root is a `<nav>` landmark named "Breadcrumb" in the locale of `LocaleProvider`, the list is an `<ol>` of `<li>`, and `current` gives the last link `aria-current="page"`. A link without an `href`, or with `disabled`, is a `<span>` out of the tab order. The separator is `aria-hidden`, in the item after the link, thus the list holds pages only. `maxItems` folds the middle of a long trail behind `Breadcrumbs.Ellipsis`, a button named "Show N more pages" that unfolds it and moves the focus to the first page that comes into view.

- [#98](https://github.com/human-kit/ui/pull/98) [`04d92e8`](https://github.com/human-kit/ui/commit/04d92e8f47978b9bbdd2d907c84107bef5a53d16) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the Progress primitive with `Root`, `Label`, `Track`, `Indicator` and `Value`. The root is the `role="progressbar"` element with `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and `aria-valuetext`; `value={null}` makes it indeterminate, with no number for the screen reader. The label names the bar through `aria-labelledby`, the value is `aria-hidden` because the bar already gives it, and the text follows the locale of `LocaleProvider` as a percentage of the range or in a unit through `format`. The indicator fills from the start edge of the text direction, or from the bottom of a vertical track, and `bind:context` gives `percent` and `status` for a shape of your own.

- [#95](https://github.com/human-kit/ui/pull/95) [`ffac2c1`](https://github.com/human-kit/ui/commit/ffac2c17344084e189bcc1ddfc26e225e0bce4e2) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the Select primitive with `Root`, `Label`, `Trigger`, `Value`, `Popover`, `List`, `Item` and `ItemIndicator`: a form field with one value from a list of options, or more than one with `selectionMode="multiple"`. The trigger is a `role="combobox"` button named by the label and the value together, the list is a `ListBox` in a popover that takes the focus on the selected option, and a hidden native `<select>` sends the value with the form. It has the keyboard of the WAI-ARIA select-only combobox: the arrows, `Home`, `End`, `PageUp`, `PageDown` and typed characters open the list and move through it, `Enter`, `Space` and `Alt+ArrowUp` select, and `Escape` and `Tab` close. Includes documentation and demo coverage.

  The keyboard-navigation primitive gains a `typeahead(char)` method, for a widget that opens on a character typed outside the list.

- [#101](https://github.com/human-kit/ui/pull/101) [`d9ab263`](https://github.com/human-kit/ui/commit/d9ab26362be045437a3fb46ae968a7d39000ac5d) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the Separator primitive: a `role="separator"` line with `aria-orientation="vertical"` for a vertical one, and `role="none"` with `decorative` for a line the content already makes. With a `value`, it is a window splitter: a tab stop with `aria-valuenow`, which the arrow keys, `Home`, `End`, `Enter` and a pointer drag move.

- [#96](https://github.com/human-kit/ui/pull/96) [`4bea04d`](https://github.com/human-kit/ui/commit/4bea04d89373f81c373f186bd9aeda028e87f403) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the `Slider` component: a number, or a range of numbers, on a track. Each thumb holds a native range input for the form and for screen readers, the keyboard follows the text direction, and the text of the value comes from `Intl.NumberFormat` in the locale.

- [#97](https://github.com/human-kit/ui/pull/97) [`fb50754`](https://github.com/human-kit/ui/commit/fb50754d30488910e026e28d4cfda3c40c0c1408) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the `Tooltip` component: a short description of a control on hover or on keyboard focus, with `role="tooltip"` and `aria-describedby` on the trigger, a delay that the next tooltip in a row skips, content the pointer can cross to and rest on, a long press for touch that `openOnLongPress={false}` turns off, a panel that follows the pointer with `followPointer`, and an arrow. The `floating` primitive learned to position an arrow.

### Patch Changes

- [#95](https://github.com/human-kit/ui/pull/95) [`ffac2c1`](https://github.com/human-kit/ui/commit/ffac2c17344084e189bcc1ddfc26e225e0bce4e2) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - After an outside press on nothing focusable, Popover, Menu, Dialog, Drawer, DatePicker and Select return the focus to the trigger, with no focus ring. Dialog and Drawer restored it too early: the press moved the focus to the body right after. The focus fell to the body before, and a keyboard user had nowhere to continue from. A press on a focusable element keeps the focus there, and the trigger no longer shows a `data-focused` it does not have.

## 1.0.0-beta.7

### Minor Changes

- [#87](https://github.com/human-kit/ui/pull/87) [`bf27987`](https://github.com/human-kit/ui/commit/bf279879cac2f39962316c1b832205aa665d50f0) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the CheckboxGroup primitive with `Root`, `Item` and `Indicator`: one array value for a set of checkboxes, a shared `name` for form submission, group-wide disabled, read-only and required state, `allSelected` and `someSelected` for a parent select-all checkbox, SSR-safe default selection, documentation, and demo coverage. `CheckboxGroup.Item` and `CheckboxGroup.Indicator` are `Checkbox.Root` and `Checkbox.Indicator` under the namespace of the group, so every group in the library reads the same way; a checkbox still works on its own under its own name.

- [#94](https://github.com/human-kit/ui/pull/94) [`47bd47c`](https://github.com/human-kit/ui/commit/47bd47c9ec7e069ac551835f5099add6f0a0115a) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `CheckboxGroup.Label` and `RadioGroup.Label`. The part names its group: it registers its id with the root, which gives it to the group element as `aria-labelledby`. Two labels read as one name, in the order they appear, and an `aria-labelledby` that the caller gives stands. It renders a `<span>` and not a `<label>`, because a `<label>` names one control and cannot name a set. This also corrects the API reference of `RadioGroup.Item`, which listed the props of `RadioGroup.Root`.

- [#89](https://github.com/human-kit/ui/pull/89) [`8daa1ae`](https://github.com/human-kit/ui/commit/8daa1ae67681beed87e61b12aabaee871aa5cafd) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the RadioGroup primitive with `Root`, `Item` and `Indicator`: one value for a set of radio buttons, a shared `name` for form submission, group-wide disabled, read-only and required state, and the keyboard the WAI-ARIA APG asks for — a single tab stop on the checked button, and arrow keys that move the focus and the selection together, with wrapping. Includes documentation and demo coverage.

- [#90](https://github.com/human-kit/ui/pull/90) [`3ad5d14`](https://github.com/human-kit/ui/commit/3ad5d14e2b1fd747b2bfdb7fe1d016f4258ba5bf) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `ToggleGroup.Item`, which is `Toggle.Root` under the namespace of the group. Every group in the library now reads the same way — `Group.Root` with `Group.Item` inside — and `Toggle.Root` keeps working on its own and inside a group, so nothing that is already written changes.

  The props of `Toggle.Root` also move from `api.json` into JSDoc, so the reference of the toggle and the reference of the group both read them from one place.

### Patch Changes

- [#86](https://github.com/human-kit/ui/pull/86) [`10a45de`](https://github.com/human-kit/ui/commit/10a45de9a2ba41491d2040ebb21baf3c7a1a212b) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Let the pointer take the virtual focus in `Autocomplete`, the same as in `ComboBox`.

  The keys moved the virtual focus and the pointer only marked `data-hovered`, so the row the keys left behind and the row under the pointer were both current at the same time. A style bound to `data-focused` and one bound to `data-hovered` then painted two rows, and an item cannot correct that on its own: it sees only its own attributes. `Autocomplete.Item` now moves the focus to the option the pointer enters, and clears the keyboard ring, so exactly one option is current.

- [#88](https://github.com/human-kit/ui/pull/88) [`230d7b2`](https://github.com/human-kit/ui/commit/230d7b2722051814a5de6cda665607af32e44630) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Bring the focus ring back when a key press follows a pointer press. `Button`, `Checkbox`, `Switch` and `Toggle` read the interaction modality only when they take focus, so the ring stayed off for the rest of that focus, while the browser had already flipped `:focus-visible` back on. They now follow the modality for as long as they hold focus, which is what React Aria and Base UI do.

- [#93](https://github.com/human-kit/ui/pull/93) [`18488d4`](https://github.com/human-kit/ui/commit/18488d4f99afeb98aa1e4c091fcb74efb41fe731) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Bring the focus ring back on `RadioGroup.Item`, `Table` and `Calendar.BodyCell` when a key press follows a pointer press. These read the interaction modality only when they take focus, thus the ring stayed off for the rest of that focus. They now follow the modality for as long as they hold focus, the same as `Button`, `Checkbox`, `Switch` and `Toggle`. `Table` keeps one focus-visible value for every part, thus the watch is on the table and it serves the cell, the row and the header cell together.

- [#87](https://github.com/human-kit/ui/pull/87) [`bf27987`](https://github.com/human-kit/ui/commit/bf279879cac2f39962316c1b832205aa665d50f0) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Rewrite the `TimePicker.Input` `name` description in ASD-STE100, so the generated API reference passes the documentation style check.

## 1.0.0-beta.6

### Minor Changes

- [#78](https://github.com/human-kit/ui/pull/78) [`dcd627c`](https://github.com/human-kit/ui/commit/dcd627cdaa2d3774e87802d3404e69f86b1bb825) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - `TimePicker.Input` accepts `id` and `name`, matching `DatePicker.Input`.

  Either one renders a visually hidden, focusable proxy input that carries them, so a `<label for>` reaches the segments and a native form submit reads the committed value. The segment group keeps an id of its own (`${id}-group`). An `aria-invalid` passed by the consumer is now combined with the invalid segment draft instead of being dropped.

### Patch Changes

- [#83](https://github.com/human-kit/ui/pull/83) [`6d525d2`](https://github.com/human-kit/ui/commit/6d525d2ad6db2476c1d81840660271c9240b276a) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix the focus return of `Dialog` when the panel has an exit animation.

  The animation keeps the content mounted after the close. The `inert` attribute that hides the page from the open dialog is thus still on the trigger, and `focus()` on an inert element does nothing. The focus stayed on the `<body>`, which sent the keyboard user back to the top of the page. `Dialog` now tries again after the update, in the same way as `Drawer`.

- [#83](https://github.com/human-kit/ui/pull/83) [`6d525d2`](https://github.com/human-kit/ui/commit/6d525d2ad6db2476c1d81840660271c9240b276a) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix the wheel inside a modal popover, and let the browser zoom again.

  `Popover.Content` puts two actions on one element: `scrollLock` while it is modal, and `allowScrollWithin` while it is not. The disabled action removed the registration that the enabled one had just made. The panel thus held the scroll lock with no live scroll region of its own, and every wheel event inside it was cancelled. The `TimePicker` wheels did not turn, and no list in a modal popover could scroll. The registry now counts the registrations, so an action releases only what it took.

  A wheel with the `Ctrl` key also goes through now. That gesture is the browser zoom, not a scroll, and cancelling it took page zoom away from the user for as long as an overlay was open.

- [#82](https://github.com/human-kit/ui/pull/82) [`cd5d4cd`](https://github.com/human-kit/ui/commit/cd5d4cd0b6923b750c58e3d7636fed46d136c090) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Rewrite every prop description in ASD-STE100 (Simplified Technical English), the
  writing standard the rest of the documentation now follows. The text ships in the
  `.d.ts` files, so it is what an editor shows on hover — the wording changes, the
  API does not. No prop, type, default or behaviour was touched.

## 1.0.0-beta.5

### Major Changes

- [#79](https://github.com/human-kit/ui/pull/79) [`029028f`](https://github.com/human-kit/ui/commit/029028fdd241d8d74b728ae6270d44b2e41a924e) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - **Breaking:** remove `ToggleGroup.Root`'s `controlledValue` prop, and stop the group from reporting a selection change while it is unmounting.

  - `value` is the source of truth whenever it is supplied, with `bind:value` or without — there is no longer a flag to declare which. `onChange` always fires on a real interaction, and the write-back still reaches a binding.
  - A parent that owns `value` and rejects a change still sees the group move; the supplied `value` takes the selection back on the parent's next render.
  - Unmounting the whole group no longer fires `onChange`. Previously the selected toggle unregistered during teardown, `disallowEmptySelection` picked a fallback, and the consumer heard a press the user never made — enough to navigate a URL-backed group straight back to the screen being left. Removing a single `Toggle.Root` from a group that stays mounted still falls back and reports.

  Migration: delete `controlledValue`. `value` + `onChange` without a binding already is the controlled case.

## 1.0.0-beta.4

### Minor Changes

- [#73](https://github.com/human-kit/ui/pull/73) [`d969f94`](https://github.com/human-kit/ui/commit/d969f94d5e0df3e64c17b3f45b198fb4dc36a29e) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `Menu.ContextTrigger`, a surface that opens the menu on right click, on long press for touch and pen, and with `Shift+F10` or the `ContextMenu` key. Everything below the trigger — items, groups, submenus, keyboard navigation — is unchanged, so a context menu is the same menu with a different opener.

  The panel is anchored at the pointer (and `Menu.Content` drops its default `offset` to `0` for a context menu), or to the surface itself when opened from the keyboard, where no pointer position exists.

  Two new primitives back it and are exported for reuse: `createPointAnchor`, which lets any floating panel anchor to a viewport point instead of an element, and the `longPress` action.

- [#74](https://github.com/human-kit/ui/pull/74) [`9926296`](https://github.com/human-kit/ui/commit/9926296ea03970beed79184b33014c6bcab9d839) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - `TransferList` gains filtering, ordering, form submission and a keyboard shortcut:

  - **`filter` per side.** A predicate decides what each list shows; the input driving it stays yours. With a filter applied, "move all" means the rows on screen rather than the whole side — moving items the user cannot see would be invisible work.
  - **`TransferList.MoveUp` / `MoveDown`.** They shift the right-hand selection one position within `value`, keeping a contiguous block together and disabling at the ends instead of doing nothing quietly. Reordering exists only on the right, where the order is state the user is building.
  - **`name` on the Root** renders one hidden input per key, in order, so `value` submits with a form without any wiring.
  - **`Ctrl`/`Cmd`+`Enter`** sends the focused list's selection to the other one. Each list has exactly one destination, so the shortcut carries no direction and stays correct in a mirrored layout; each list advertises it with `aria-keyshortcuts`, and `moveShortcut={false}` turns it off.

  `onChange` details now carry a `type` of `'move'` or `'reorder'`, plus the `direction` of a reorder, and reorders are announced too — otherwise they are completely silent, since the rows are all still there and only their order changed.

  Two accessibility fixes came out of auditing it. The Root renders `role="group"` once it has an `aria-label` or `aria-labelledby`, so the two lists and the buttons reach assistive technology as one control rather than unrelated ones. And a **virtualized `ListBox` now carries `aria-setsize` and `aria-posinset`** on its rows: only a window of options exists in the DOM, so a screen reader was announcing the size of the window — "1 of 8" for a list of two thousand.

  `ListBox` also gains `getItemKey`, which lets a Shift range be measured over the whole collection rather than over the options in the DOM: with `virtualizer`, a range now spans rows that were never rendered, and the anchor survives scrolling away. It composes `onkeydown`, `onmousedown`, `onfocusin`, `onfocusout` and `onscroll` with its own handlers instead of letting a consumer's replace them.

- [#74](https://github.com/human-kit/ui/pull/74) [`f6630f7`](https://github.com/human-kit/ui/commit/f6630f7f8a2ec98b1f7866281752f53a1fc315b8) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `TransferList`: two selectable lists with buttons that move items between them. There is one source of truth — `items` is the whole collection and `value` is the ordered list of keys on the right — so `value` is exactly what a form submits, and the right-hand list keeps the order things were moved in.

  Both sides are `ListBox`es, so selection, arrow-key navigation, typeahead and virtualization come from there unchanged. Double click moves a row; `Enter` deliberately does not, because in a multi-select listbox it toggles selection. Focus is placed explicitly after every move rather than left to fall on the `<body>`, and `TransferList.Status` announces what moved.

  `ListBox` gains **range selection** in `selectionMode="multiple"`: Shift+click, Shift+Arrow and Shift+Home/End select a range from an anchor, and Ctrl/Cmd+click toggles a single option even under `selectionBehavior="replace"`. It also accepts `aria-labelledby`, and now forwards unknown props to its element like every other component.

### Patch Changes

- [#75](https://github.com/human-kit/ui/pull/75) [`03d5428`](https://github.com/human-kit/ui/commit/03d5428678052781be4f286a78645314dc203413) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix non-modal popovers refusing to scroll when opened from inside a modal. A `ComboBox` listbox, a `Select` menu or any `Popover.Content` with `modal={false}` is portalled to the body, so it sits outside the dialog that holds the scroll lock — and that lock cancels wheel and touch events everywhere but its own node. The list rendered with a scrollbar that would not move.

  Non-modal popover content now registers itself as a live scroll region for as long as it is open, through a new `allowScrollWithin` action. It never takes the lock, so it cannot keep the page frozen on its own.

## 1.0.0-beta.3

### Minor Changes

- [#67](https://github.com/human-kit/ui/pull/67) [`96882a7`](https://github.com/human-kit/ui/commit/96882a7afb3677a64c127cc9a56af7b916e6ddb3) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `keyboardNavigation` to `Table.Root` (`'grid' | 'row' | 'none'`, defaulting to `'grid'`), which decides how far the roving tab stop reaches into the body.

  Cell navigation is not free: every body cell registers itself with the focus registry and derives its own focus state, and a virtualized table pays that again for every row it mounts while scrolling. `'row'` keeps the body keyboard-reachable at one focus target per row — arrows walk rows, `Enter` presses one, `Space` toggles its selection — and `'none'` leaves the body inert. In both, focusable content inside a body cell (`Table.Checkbox`, links) becomes a regular tab stop, since no roving focus reaches it any more.

  The header keeps its own cell navigation in every mode, so sorting and column resizing stay reachable.

### Patch Changes

- [#67](https://github.com/human-kit/ui/pull/67) [`96882a7`](https://github.com/human-kit/ui/commit/96882a7afb3677a64c127cc9a56af7b916e6ddb3) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Keep `left`/`right`-placed floating panels on screen when they fit on neither side.

  `shift`'s main axis is the one running along the placement edge, and its cross axis is off by
  default. For `top`/`bottom` placements that main axis is horizontal, so a dropdown too wide for
  the viewport is pulled back into view. For `left`/`right` it is vertical — nothing pulled the
  panel back horizontally, so one that fit on neither side stayed wherever the placement left it.

  Submenus are exactly that case: they open `right-start` and flip to `left-start`, and on a phone
  neither side has room, which put the panel off the edge of the screen entirely. The cross axis is
  now enabled for the horizontal placements only — on `top`/`bottom` it is vertical, where shifting
  would slide a dropdown over its own trigger and `flip` already does better — with `limitShift` so
  a panel never slides far enough to detach from its anchor.

## 1.0.0-beta.2

### Patch Changes

- [#64](https://github.com/human-kit/ui/pull/64) [`5cf5441`](https://github.com/human-kit/ui/commit/5cf544138842fd0bf3861a1c3be2d1c6bfed0f62) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Export the table cell context, `TableRowItem` and `TableRowFocusEdge` from `@human-kit/ui/table`.

  `useTableCellContext` (and its `get`/`set` pair, plus the `TableCellContext` type) were defined
  alongside the table, row and column contexts but left out of the subpath's barrel. Every other
  level of the grid was reachable; the cell was the one that forced consumers to deep-import
  `table/root/context.svelte.js`, a path outside the package's `exports` map — so it typechecked
  only against the source, never against the published package.

  Two type-level gaps of the same kind are closed with it. `TableRowItem` is the constraint on the
  already-exported `TableBodyProps<T extends TableRowItem>`, and `TableRowFocusEdge` is the second
  parameter of `focusRowByToken` and `setFocusedRow` on the already-exported `TableContext`. Both
  were unnameable from outside the package, which made the surfaces that use them impossible to
  annotate or wrap.

## 1.0.0-beta.1

### Minor Changes

- [#61](https://github.com/human-kit/ui/pull/61) [`2e4778c`](https://github.com/human-kit/ui/commit/2e4778c79da0059dbd48fd36e11aaf961cf1d89f) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `Drawer`, an edge-anchored panel dismissed by swiping it away.

  - Compose `Drawer.Root`, `Drawer.Trigger`, `Drawer.Portal`, `Drawer.Overlay` and `Drawer.Content`, plus `Drawer.Body` (the scrolling region), `Drawer.Title`, `Drawer.Description` and `Drawer.Close`. `Drawer.Viewport` is an optional positioning layer; without it the panel pins itself to its edge.
  - `side` anchors the panel to any of the four edges. `modal` accepts `true`, `'trap-focus'` (keyboard captured, page still scrollable) or `false`. Drawers register in the same layer stack as `Dialog`, so Escape and outside presses only ever dismiss the topmost layer and z-indexes interleave correctly.
  - Swipe-to-dismiss with velocity-aware release and deference to any scrollable region between the finger and the panel — a sheet with a scrolling body no longer drags itself off screen when you try to scroll it. The panel publishes `--drawer-swipe-movement-x/y`, `--drawer-swipe-progress` and `--drawer-swipe-strength`; appearance stays with the consumer's CSS.
  - `--drawer-swipe-progress` measures progress toward **dismissal**, staying at `0` for the whole trip between snap points. A backdrop tied to raw movement brightened the page while a sheet travelled from one snap point to another and snapped dark again on release, for a drawer that never left.
  - Pulling a drawer further open than it can go stretches it against heavy resistance, capped at 40px and published as `--drawer-overdrag`. The strip of page the panel moves off is covered in the panel's own background, so the drawer never looks like it is coming apart from its edge.
  - Only the drawer at the back of the stack paints a backdrop. Each root brings its own overlay, so stacking two dimmed the page twice — darkening the drawer underneath along with everything else. The ones above get `data-nested` on their overlay and stand down.
  - `data-starting-style` marks the first painted frame after the panel mounts, giving a CSS transition a value to animate from. Without it a drawer built on `transition` has an exit animation and no entrance.
  - `snapPoints` / `snapPoint` / `defaultSnapPoint` / `onSnapPointChange` / `snapToSequentialPoints`, resolved from fractions, pixels or CSS lengths, with releases settling on the point the flick was heading for. Exposed through `--drawer-snap-point-offset` and `data-expanded`.
  - Nested drawers expose `data-nested-drawer-open`, `data-nested-drawer-swiping`, `--nested-drawers` and `--drawer-frontmost-height`; `Drawer.Indent` and `Drawer.IndentBackground` let the app behind pull back with the gesture.
  - `Drawer.SwipeArea` opens the drawer from a viewport edge with the panel following the finger, and `Drawer.VirtualKeyboardProvider` publishes `--drawer-keyboard-inset` so a bottom sheet's footer clears the software keyboard.
  - `createDrawerHandle()` drives a drawer from triggers anywhere in the tree, passing a `payload` to the root's `children` snippet and returning focus to the trigger that actually opened it.

  Add `Dialog.Title`, `Dialog.Description` and `Dialog.Close`.

  `Dialog.Title` and `Dialog.Description` register their ids and wire `aria-labelledby` / `aria-describedby` on `Dialog.Content`. A `role="dialog"` takes its name from `aria-labelledby`, never from the text inside it, so a dialog built with a bare heading had no accessible name. The new parts are additive — existing dialogs are unchanged.

  Move the layer z-index math from `dialog/root/dialog-stack.ts` into `primitives/layer-stack.ts`, so `Menu` and `Popover` no longer import from `Dialog` to place themselves. The public helpers keep their names and values.

## 1.0.0-beta.0

### Minor Changes

- [`e197413`](https://github.com/human-kit/ui/commit/e197413f9c398fdf9c489f92f6490b3d7be09b0b) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Promote the library to its first public beta, exiting the alpha prerelease line.

## 1.0.0-alpha.22

### Minor Changes

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the new `Toggle` primitive with a single `Root` part.
  - support controlled and uncontrolled selected state with `selected`, `defaultSelected`, and `onChange`
  - expose native button semantics with `aria-pressed`, disabled behavior, and keyboard activation
  - add styling hooks for selected, unselected, pressed, hover, focus, and focus-visible states
  - expose the `./toggle` package entry and add docs/demo coverage

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add a `filter` prop to `ComboBox.Root` so consumers can customize local option filtering or pass `null` to disable it for externally filtered lists.

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the new `Tabs` primitive with `Root`, `List`, `Tab`, `Indicator`, and `Panel` parts.
  - support controlled and uncontrolled selection, including `null` values
  - add automatic and manual keyboard activation with horizontal and vertical roving focus
  - include accessible tab and tabpanel wiring, SSR-ready default selection, disabled tabs, and indicator positioning hooks
  - expose the `./tabs` package entry and add docs/demo coverage

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add an `autofocus` prop to `Input` that reliably focuses the element on mount.

  Native `autofocus` only focuses the first autofocus element inserted per document, so it silently fails for inputs that mount inside an already-open popover/dialog or that remount as a view swaps. The prop focuses the underlying input on mount instead, so it works every time the input appears.

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `Menu`, an accessible dropdown / action menu following the WAI-ARIA menu button pattern.
  - Compose `Menu.Root`, `Menu.Trigger`, and `Menu.Content` (portal + floating + `role="menu"` panel), built on the same positioning/presence primitives as `Popover`.
  - `Menu.Item` with `onSelect`, `disabled`, `closeOnSelect`, and `textValue`; arrow-key navigation, typeahead, Home/End, and hover highlighting via roving focus.
  - `Menu.Separator`, plus `Menu.Group` + `Menu.GroupLabel` with `aria-labelledby` wiring.
  - `Menu.SubmenuRoot` + `Menu.SubmenuTrigger` for nested submenus, with a layer stack so only the topmost menu handles Escape / outside-press, `ArrowRight`/`ArrowLeft` open/close, and sibling submenus collapse on hover.
  - `Menu.Root` exposes `open`/`defaultOpen`/`onOpenChange` (with cancelable `details`), `loop`, `typeahead`, and `closeOnSelect`. Escape and selection return focus to the trigger; Tab and outside interaction close the whole chain.

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the ToggleGroup primitive with single and multiple selection, roving focus, disabled reconciliation, SSR-safe default selection, documentation, and demo coverage.

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add short helper types to the public `table` module for column-driven wrappers and consumer-defined table abstractions.
  - export `RowData`, `Row`, `ColumnDef`, `CellContext`, `CellProps`, and `CellRenderer`
  - keep these helpers generic so consumers can build any wrapper shape on top of the existing table primitives

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add a new headless `Tree` component with hierarchical keyboard navigation, controlled and uncontrolled expansion state, configurable selection propagation, section headers, and docs/demo coverage.

### Patch Changes

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Bias `Table.Body` virtualization overscan toward the current scroll direction when no explicit `overscan` distribution is provided, reducing the chance of visible blanking ahead of the viewport during fast scrolling.

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Summary

  Add the composable `NumberField` component with locale-aware formatting, spinbutton semantics, steppers, wheel scrubbing, and pointer scrubbing.

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix nested popovers dismissing together: add a popover layer stack so only the topmost open popover handles Escape, outside-press, outside-scroll, and focus-out. Closing a nested popover (e.g. a date picker calendar inside a filter popover) no longer closes its ancestors.

- [#53](https://github.com/human-kit/ui/pull/53) [`d26a8cd`](https://github.com/human-kit/ui/commit/d26a8cd141a855d13d57d952a66f3c72543ab1b0) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Table Body typing and overscan

  Improve `Table.Body` item-driven typings and virtualization defaults.
  - Infer the `children(item)` snippet parameter from the `items` element type in item-driven mode.
  - Make body virtualization derive `overscan` automatically from the current viewport row count when it is not provided.

- [#55](https://github.com/human-kit/ui/pull/55) [`6661958`](https://github.com/human-kit/ui/commit/6661958b309bafb2f3189aa6197017f739d4d563) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Summary

  Add the headless `TextArea` primitive with native textarea semantics, shared focus state attributes, RAC-style state props, and opt-in auto-resize.

## 1.0.0-alpha.21

### Patch Changes

- [#53](https://github.com/human-kit/ui/pull/53) [`d26a8cd`](https://github.com/human-kit/ui/commit/d26a8cd141a855d13d57d952a66f3c72543ab1b0) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Table Body typing and overscan

  Improve `Table.Body` item-driven typings and virtualization defaults.
  - Infer the `children(item)` snippet parameter from the `items` element type in item-driven mode.
  - Increase the default body virtualization `overscan` from `6` to `18` rows when it is not provided.

## 1.0.0-alpha.20

### Minor Changes

- [#51](https://github.com/human-kit/ui/pull/51) [`f96b102`](https://github.com/human-kit/ui/commit/f96b102f3c50e2401f695c92abd59788ec723f70) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Replace implicit table header sorting with an explicit `Table.SortTrigger` part. `Table.Column` no longer accepts `allowsSorting`; columns become sortable by composing `Table.SortTrigger` inside `Table.ColumnHeaderCell`.

  This change prevents nested header actions like filter popovers from triggering sort through click bubbling and lets sortable headers take DOM focus directly through the trigger while keeping the table grid navigation contract.

## 1.0.0-alpha.19

### Patch Changes

- [#49](https://github.com/human-kit/ui/pull/49) [`db8c1ce`](https://github.com/human-kit/ui/commit/db8c1ce376864d6ab6d7b298f3a80279fd2b7413) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix `Table` minimum width calculations so relative and resizable columns preserve measured minimum widths more reliably during layout and resize updates.

## 1.0.0-alpha.18

### Patch Changes

- [#46](https://github.com/human-kit/ui/pull/46) [`c68dd08`](https://github.com/human-kit/ui/commit/c68dd083c93bfcb36a383eec1a68150ecbc3002d) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix `Table` column sizing and ordering edge cases by keeping trailing flexible columns in sync during resize recovery, recomputing relative widths after viewport or container size changes, avoiding one-pixel width loss from relative-column rounding, and updating body cell column indices correctly when keyed columns reorder.

## 1.0.0-alpha.17

### Patch Changes

- [#43](https://github.com/human-kit/ui/pull/43) [`0faed71`](https://github.com/human-kit/ui/commit/0faed71ed19aed40955351bae0159b904f29ba24) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # RAC-style Table Widths

  Add `%` and `fr` support to table width state, and preserve a flexible trailing column during resize so RAC-style resizable tables can keep filling the available width.

- [#43](https://github.com/human-kit/ui/pull/43) [`0faed71`](https://github.com/human-kit/ui/commit/0faed71ed19aed40955351bae0159b904f29ba24) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Width Contract

  Treat `Table.Column.width` as a fixed width that disables user resizing, while keeping `defaultWidth` as the uncontrolled resizable initial width.

## 1.0.0-alpha.16

### Patch Changes

- [#41](https://github.com/human-kit/ui/pull/41) [`74af45c`](https://github.com/human-kit/ui/commit/74af45cf6e3809ee508a95abd93282efbcb0f936) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix table accessibility helper nodes so the sort live region and selection-unavailable description stay visually hidden without contributing to page overflow.

## 1.0.0-alpha.15

### Patch Changes

- [#39](https://github.com/human-kit/ui/pull/39) [`f4462ff`](https://github.com/human-kit/ui/commit/f4462ff4d3556dc8133cb7e90e350fd0e770ea77) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Summary

  Clean up the Table contract by removing the legacy `Table.Column.allowsResizing` prop, exporting explicit public prop types for `Table.Root`, `Table.Column`, `Table.ColumnHeaderCell`, and `Table.ColumnResizer`, and documenting the intended composition model separately from internal normalized column metadata.

## 1.0.0-alpha.14

### Minor Changes

- [#37](https://github.com/human-kit/ui/pull/37) [`dbad0a6`](https://github.com/human-kit/ui/commit/dbad0a69d654c561793cb81d92ce0149697e2c7b) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add table row actions and selection-only disabled behavior.
  - add `onRowAction` to `Table.Root` with RAC-style interaction rules across `selectionMode` and `selectionBehavior`
  - add `disabledBehavior="selection" | "all"` to split selection disabling from fully disabled rows
  - expose actionable and selection-disabled row/cell state through data attributes for styling
  - document and demo manual testing flows for toggle-mode actions, replace-mode double click actions, and disabled row behavior

## 1.0.0-alpha.13

### Patch Changes

- [#35](https://github.com/human-kit/ui/pull/35) [`222642b`](https://github.com/human-kit/ui/commit/222642b4f73475d1912598a9724e148d80f73f4a) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix ComboBox and ListBox interaction regressions around input behavior, focus handling, and virtual focus scrolling.

  This disables native browser autocomplete on ComboBox inputs, prevents the reused ListBox root from stealing DOM focus, avoids filtering flashes during popover close animations, and keeps hover-driven virtual focus from auto-scrolling overflowed option lists.

## 1.0.0-alpha.12

### Patch Changes

- [#33](https://github.com/human-kit/ui/pull/33) [`b339fe2`](https://github.com/human-kit/ui/commit/b339fe278d56040be2e2284c00f7505fe8c3b85c) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix ListBox and ComboBox interaction state issues so keyboard focus, hover, and virtual focus stay in sync.

  This includes clearing item `data-focus-visible` on pointer hover, tightening ListBox focus ownership, skipping disabled ComboBox options during keyboard navigation, and continuing keyboard navigation from the clicked option in multiselect flows.

## 1.0.0-alpha.11

### Minor Changes

- [#31](https://github.com/human-kit/ui/pull/31) [`2263415`](https://github.com/human-kit/ui/commit/2263415e56ad61747821473a121058e67699a3e8) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add follow-up ComboBox and Popover improvements after the previous prerelease changeset was already consumed.
  - Forward `Popover.Content` configuration props through `ComboBox.Popover`, including positioning options like `offset`, `placement`, `shouldFlip`, `shouldCloseOnEscape`, and `shouldCloseOnBlur`.
  - Ensure `ComboBox` virtual focus marks the active `ListBox.Item` with `data-focus-visible` during keyboard navigation.
  - Keep the interactive ComboBox docs aligned with the shared popover positioning behavior.

## 1.0.0-alpha.10

### Minor Changes

- [#28](https://github.com/human-kit/ui/pull/28) [`d6e4d57`](https://github.com/human-kit/ui/commit/d6e4d5749198946bbc03651cf53ec8c5af0055da) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add new ComboBox trigger and clear parts, plus pending and scroll improvements.
  - Add `ComboBox.Trigger` as the primary trigger part while keeping `ComboBox.Button` as a compatibility alias.
  - Add `ComboBox.Clear` to reset the input and clear the current selection without stealing focus.
  - Reflect `isPending` on trigger and clear affordances while keeping the root as the main async state source.
  - Clear the selected value when a single-select combobox input is fully emptied.
  - Allow wheel events to stay inside the combobox when a descendant scroll container can continue scrolling.
  - Prevent page scroll when neither the popover nor a descendant scroll container can scroll further.
  - Add docs coverage for pending state and the pattern where overflow is applied to `ComboBox.List` instead of `ComboBox.Popover`.

## 1.0.0-alpha.9

### Patch Changes

- [#25](https://github.com/human-kit/ui/pull/25) [`6f70e98`](https://github.com/human-kit/ui/commit/6f70e98ae5a9e33a0cbc9ccb44ad285b1db07b91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Summary

  Make `ComboBox.Input` render through the shared `Input` primitive while preserving existing combobox behavior and accessibility semantics.

## 1.0.0-alpha.8

### Patch Changes

- [#22](https://github.com/human-kit/ui/pull/22) [`b6cba01`](https://github.com/human-kit/ui/commit/b6cba01f4cd8788ad75a4df26f756e277b9ece98) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Summary

  Upgrade `Input` to a focus-aware native input primitive with RAC-style disabled, read-only, invalid, and required state props.

## 1.0.0-alpha.7

### Patch Changes

- [#20](https://github.com/human-kit/ui/pull/20) [`896bbf0`](https://github.com/human-kit/ui/commit/896bbf0c020c419e1f5a8e543caf9201db912c9e) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Summary

  Add a new headless `Button` component with modality-aware focus state, pressed and hovered data attributes, and RAC-style pending semantics.

## 1.0.0-alpha.6

### Patch Changes

- [#18](https://github.com/human-kit/ui/pull/18) [`6197af7`](https://github.com/human-kit/ui/commit/6197af7d4289fee17ce8681bb5548784c26f7717) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix published package entrypoints so generated ESM files no longer import sibling TypeScript source paths.

## 1.0.0-alpha.5

### Minor Changes

- [#16](https://github.com/human-kit/ui/pull/16) [`fa904e3`](https://github.com/human-kit/ui/commit/fa904e359589044409dbc0a4a7e0b97f016da381) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `Table.Checkbox` and `Table.CheckboxIndicator` for explicit row selection controls in body cells and select-all behavior in header cells, including keyboard navigation integration with the table grid.

  Add `hiddenColumns` (bindable) and `defaultHiddenColumns` props to `Table.Root` for controlled and uncontrolled column visibility. Hidden columns are excluded from grid navigation, visible column counts (`aria-colcount`), and resize interactions while preserving their registered widths.

  Add `aria-colindex` to header and body cells for accurate screen reader column position announcements.

- [#16](https://github.com/human-kit/ui/pull/16) [`fa904e3`](https://github.com/human-kit/ui/commit/fa904e359589044409dbc0a4a7e0b97f016da381) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - # Table Column Resizing

  Add column resizing support to `Table`.
  - add `Table.ColumnResizer` as a public part
  - add column width and resize APIs to `Table.Root` and `Table.Column`
  - render managed column widths through `colgroup`
  - document and demo resizable table columns

- [#16](https://github.com/human-kit/ui/pull/16) [`fa904e3`](https://github.com/human-kit/ui/commit/fa904e359589044409dbc0a4a7e0b97f016da381) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add a new `Table` component with composable parts, grid-style keyboard navigation, row selection, sorting support, docs, and tests.

- [#16](https://github.com/human-kit/ui/pull/16) [`fa904e3`](https://github.com/human-kit/ui/commit/fa904e359589044409dbc0a4a7e0b97f016da381) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add a new headless Checkbox component with Root and Indicator parts.
  - Add tri-state checkbox behavior with checked and indeterminate bindings.
  - Sync a hidden native input for form submission and label targeting.
  - Export Checkbox from the root library entrypoint and package subpath exports.
  - Add baseline docs and browser tests for checkbox interaction.

### Patch Changes

- [#16](https://github.com/human-kit/ui/pull/16) [`fa904e3`](https://github.com/human-kit/ui/commit/fa904e359589044409dbc0a4a7e0b97f016da381) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Update `Table.ColumnResizer` keyboard interaction to use an explicit Enter-to-resize mode.
  - Focused resize handles now enter keyboard resize mode with `Enter` and exit with `Enter`.
  - `Escape` cancels keyboard resizing, restores the starting width, and returns focus to the header cell.
  - Update table docs, demo styling, and tests to reflect the new focus and resize flow.

- [#16](https://github.com/human-kit/ui/pull/16) [`fa904e3`](https://github.com/human-kit/ui/commit/fa904e359589044409dbc0a4a7e0b97f016da381) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix table column resizing so keyboard interactions use the same resize lifecycle as pointer input, add Pointer Events support for touch and pen resizing, announce committed width changes to screen readers, respect RTL keyboard controls, support cancelling pointer drags with Escape, and reduce resize overhead with cached column lookups plus animation-frame batched drag updates. Also make table cell and header column indices react correctly when keyed column order changes and replace module-level table instance counters with per-root token generation to avoid shared SSR and test state.

## 1.0.0-alpha.4

### Minor Changes

- [#13](https://github.com/human-kit/ui/pull/13) [`7f2dc3e`](https://github.com/human-kit/ui/commit/7f2dc3e198a5a17374d2cad605370b21ebe077fc) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Refactor TimePicker panel to Apple-like wheel architecture.
  - Replace `TimePicker.Column`/`TimePicker.ColumnCell` with `TimePicker.WheelColumn`/`TimePicker.WheelItem`.
  - Migrate panel semantics from `listbox/option` to `spinbutton` per wheel column.
  - Remove `shouldCloseOnSelect` and `closeOnSelect` from `TimePicker.Root`; wheel selection now commits on snap without auto-close.
  - Replace root context column APIs with wheel APIs: `getWheelOptions`, `getSelectedWheelValue`, `selectWheelValue`.
  - Update docs and tests for wheel interaction and focus behavior.

## 1.0.0-alpha.3

### Patch Changes

- [#11](https://github.com/human-kit/ui/pull/11) [`9189203`](https://github.com/human-kit/ui/commit/918920301f9d9bc34ee80047ff73ccbcd4dbd6c8) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Standardize focus-visible modality behavior across overlay flows.
  - Remove DatePicker local interaction modality state and rely on shared input-modality primitive.
  - Restore DatePicker trigger focus via `focusWithModality` for consistent pointer/keyboard semantics.
  - Unify close-modality resolution between Popover and Dialog through shared primitive helper.
  - Align DatePicker input modality handling with shared focus-visible contract.
  - Expand input-modality tests and document primitive usage in the focus-state contract.

## 1.0.0-alpha.2

### Minor Changes

- [#6](https://github.com/human-kit/ui/pull/6) [`9a72432`](https://github.com/human-kit/ui/commit/9a72432ef238e79834b07cb42cc22b471c229094) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the new Calendar component as a public feature release.
  - introduce single and range selection modes
  - add keyboard navigation and accessibility improvements
  - include docs/demo integration and supporting tests

## 1.0.0-alpha.1

### Major Changes

- [#1](https://github.com/human-kit/ui/pull/1) [`635fdc1`](https://github.com/human-kit/ui/commit/635fdc15efc0349df8d89d4079dda5ba28ff3586) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Initial release of @human-kit/ui
  - ComboBox (single & multi-select with tags, virtual focus, filtering)
  - Dialog (modal with portal, overlay, nested dialogs, focus trap)
  - ListBox (keyboard navigation, single selection)
  - Popover (floating UI positioning, click outside, trigger)
  - Input, Label, Portal primitives
  - Utility primitives (aria-hide-outside, scroll-lock, focus-trap, keyboard-navigation)
