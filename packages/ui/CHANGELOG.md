# @human-kit/ui

## 1.22.4

### Patch Changes

- fix(composer): security. Update if you use `toHTML` or the server render of `Composer.Content` with documents from other people.

  - `toHTML`, and the server render of `Composer.Content`, always keep the text of a link out of the attributes of its tag.
  - `fromMarkdown` and a paste of HTML read a long text with many openers and no closers in a time that grows with its length. A very deep nest of quotes or lists gives no error.

## 1.22.3

### Patch Changes

- [#279](https://github.com/human-kit/ui/pull/279) [`94998e4`](https://github.com/human-kit/ui/commit/94998e4072dc0361dfd68e26ebd23e14402272eb) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - perf(sortable): less work for each item at mount and during a drag

  - The root and the list now write the state of a drag on the items that show it. Before, each `Sortable.Item` read the drag, the tab stop of its list and the pending focus, and each change ran a check in every item. A list of 200 items mounts in about 25% less time and keeps about 35% less memory.
  - A pointer drag asks for an animation frame only while the item is near an edge that can scroll, and one time after a scroll. Before, it asked for every frame, and on a busy page the browser held each pointer move until the next frame. Auto-scroll now starts on the next pointer move, scroll or resize that puts the item near an edge.
  - The move that picks an item up finds the target and paints one time, not two. A release at the place of the last move does not find the target again, and a drop reads the rect of the item only when `onDragEnd` is set.
  - No change to the props, to the HTML or to the keyboard and screen reader behaviour. `Kanban` gets the same gains.

## 1.22.2

### Patch Changes

- [#277](https://github.com/human-kit/ui/pull/277) [`9b20a3e`](https://github.com/human-kit/ui/commit/9b20a3e31d370b91e7ca5a4905d27ab09b55ff70) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - fix(accordion, collapsible, reasoning, tree): start the open and the close of one interaction in the same frame, and reverse an interrupted transition from where it is

  - `Accordion.Panel`, `Collapsible.Panel` and the `Reasoning` panels started to open two frames after the click, and started to close with the click. In an accordion with one open item, the list lost about 17px for those frames and the page below moved. The two panels now start in the frame of the click. With the same duration and easing, the height of the list stays constant.
  - A panel that opens again in the middle of its close goes back from the height it has. Before, the close continued for two frames. A close in those two frames hid the panel with no transition.
  - `Tree.Root`: a branch that changes again in the middle of its `itemTransition` goes back from where it is, in the time that is left. Before, its rows jumped to 0 or to their full height and started again. `itemTransition` is now one transition that Svelte can reverse. It gets `direction: 'in'` or `'out'` as before.
  - Many toggles in a short time end in the correct state. The panel or the rows stay in the DOM until the last close ends.

## 1.22.1

### Patch Changes

- [#273](https://github.com/human-kit/ui/pull/273) [`9650858`](https://github.com/human-kit/ui/commit/9650858aec6ab2a67a84dd4d40565c26f42db1cb) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - fix(composer): accept a plain `$state` as the bound value with no proxy warning, link the text of a whole-document selection, and keep the text typed into the server element before the editor mounts

  - `Composer.Root` no longer compares a `$state` proxy with its own value by identity. Svelte showed `state_proxy_equality_mismatch` on each keystroke. A plain `$state` now syncs both ways, with no warning and no update loop.
  - With `Mod+A`, `composer.link.canSet` is `true` when the selection holds text. `setLink` links the text in each block, and skips images, chips and code. Bold, italic and strikethrough apply to a selection with some code, and leave the code as it is.
  - The server element of `Composer.Content` is editable. When the editor mounts, it keeps the text that the user typed, puts the caret at its end and keeps the focus. A running input method composition ends, and its text stays.

- [#274](https://github.com/human-kit/ui/pull/274) [`7a21925`](https://github.com/human-kit/ui/commit/7a219259d6252008c5ea1f54ec3c061885eaf32f) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Remove the `esm-env` dependency. The package now picks its browser flag with a `#env` subpath import and the same export conditions. Browser bundles still drop the server copy of each part, and server bundles drop the browser copy. No API change.

## 1.22.0

### Minor Changes

- [#271](https://github.com/human-kit/ui/pull/271) [`b41995f`](https://github.com/human-kit/ui/commit/b41995f1972de329a84e18842ec2407df92e5cf8) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `positioning` to `Menu.Content` and `Popover.Content`. Set `positioning={false}` to render the panel in place, for example as an action sheet or a bottom sheet in a `Drawer.Content`. Then the panel has no position style and no portal.

  - The overlay around the panel holds the focus trap. The menu and the popover do not add a second trap, scroll lock or hidden page.
  - A press or the focus in that overlay does not close the panel. Thus the user can drag the sheet.
  - The focus trap no longer moves a focus that a part in the panel already placed when the trap starts, unless you give `initialFocus`.

### Patch Changes

- [#269](https://github.com/human-kit/ui/pull/269) [`33b3a4c`](https://github.com/human-kit/ui/commit/33b3a4c3163f9751f6247386af4c10e673cac35c) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix three problems of the overlays on touch screens and with the focus.

  - `Menu.ContextTrigger`: after a long press, the phone sends `mousedown`, `mouseup` and `click` for the same finger. These events closed the menu that the long press opened. The long press now ignores them until the `click`, or until the next press.
  - `Menu`: a press with a mouse, a finger or a pen opened the menu with the first item highlighted, and on a touch screen that item looked pressed. The focus now goes to the menu, and no item is highlighted. The arrow keys then go to the first or the last item. A keyboard open still highlights the first or the last item.
  - `Dialog`, `Drawer`, `Popover` and `Menu`: when the parent set a bound `open` to `false`, the focus did not go back to the trigger. It now goes back as it does after `Escape`. The focus stays where it is when the user moved it to a different element.

## 1.21.0

### Minor Changes

- [#268](https://github.com/human-kit/ui/pull/268) [`df0066c`](https://github.com/human-kit/ui/commit/df0066c8f45aff02e2e11ad20f8a6771f8b534b8) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `Composer.Mention`, which connects the composer to `Mention.Root`. A trigger opens the suggestions at the caret, from editor transactions and not from `keydown`, and an IME composition reads no trigger. While the list shows, the arrow keys, `Enter`, `Tab` and `Escape` go to it before the keys of the composer, so `Enter` picks and does not send. A pick puts an atomic `mention` chip (`trigger`, `id`, `label`, `data`) and a space in the text. One `Backspace` or `Delete` removes a whole chip, the arrow keys move over it in one step, and copy and paste keep it. A paste of the mention markup (`@[Ana](user:42)`) makes chips. The content keeps `role="textbox"` and gets `aria-haspopup`, `aria-controls` and `aria-activedescendant` while the list shows. A `chip` snippet renders custom chip content on the client.

  `mentionNodeSpec` now has a `data` attribute and renders `<span data-mention-token>` with `data-trigger`, `data-id` and `data-label`. `toMarkdown` writes a chip in the markup of `Mention`, and `fromMarkdown` reads it (`mentionTriggers`, `@` and `#` by default). The context has `addPlugins`, and `createMentionPlugin` makes the plugin for a custom setup. `readMentionToken` reads one token of the markup. The server render now writes the separator image that the editor puts after a non-editable leaf at the end of a block, so such a block does not change when the editor mounts.

- [#261](https://github.com/human-kit/ui/pull/261) [`dd3d4c7`](https://github.com/human-kit/ui/commit/dd3d4c7fc249d685b378c5b49c8902f8cd153ef8) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `Composer`, a headless rich-text editor on ProseMirror, at the new entry point `@human-kit/ui/composer`. The root entry does not export it, so an application that does not import it does not get ProseMirror.

  It has bold, italic, strikethrough, inline code, links, bullet and numbered lists, quotes, code blocks, images and hard breaks. Its parts are `Root`, `Content`, `Toolbar` with a roving focus, `Toggle`, `Button`, `UploadTrigger` and `Attachments`. It has Markdown shortcuts, `submitOn` with `onSubmit` (an input method composition never sends), `maxLength`, a clean paste, and uploads with progress, errors, retry and remove. The server writes the document in the markup of the editor, so the text does not move when the editor mounts.

  Two separate helpers convert the JSON value: `@human-kit/ui/composer/markdown` (`toMarkdown`, `fromMarkdown`, with no Markdown library) and `@human-kit/ui/composer/html` (`toHTML`, `fromHTML`). `mentionNodeSpec` and the `plugins` prop are the extension points for mentions.

- [#263](https://github.com/human-kit/ui/pull/263) [`b586360`](https://github.com/human-kit/ui/commit/b586360cbe15f2afdc2a3de12570d73fb93b63ae) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the Reasoning family, which shows the reasoning and the activity of an agent behind its status line. `Reasoning.Root`, `Reasoning.Trigger` and `Reasoning.Content` are a `Collapsible`, and the status line is a `Shimmer` live region around the trigger. `streaming` holds the run. `autoOpen` and `autoCollapse` with `collapseDelay` follow the run, and a toggle of the user during the run wins. The content is not a live region: it keeps the end of the text in view while the run streams, stops when the user scrolls up, and shows `data-at-bottom`. `Reasoning.JumpToLatest` scrolls back to the end. `Reasoning.Steps` and `Reasoning.Step` are a list of steps with `data-kind` and `data-status`, a label that sweeps while it runs, and a detail that opens. `Reasoning.StepInput` and `Reasoning.StepOutput` are blocks for a tool call, with `Reasoning.StepCopy` for `onCopy`. `Reasoning.StepRetry` calls `onRetry` on a step with an error. `Reasoning.Sources` shows a row of chips that opens the full list, with `data-expanded` and `data-count`.

- [#265](https://github.com/human-kit/ui/pull/265) [`6c8bf43`](https://github.com/human-kit/ui/commit/6c8bf4301e77f45f0de8bec990edbc9d1c9528c5) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Sortable and Kanban: `onDragEnd` gives `dropRect`, the last rect of the overlay, or of the item without an overlay, on the screen. The root reads it before the overlay goes, thus a settle animation starts there. A cancel gives it too, and a move without a drag gives null. At the pick-up, Sortable now measures each item at its place in the layout. The `transform` of the item itself does not change the target any more, for example a settle animation that still runs.

### Patch Changes

- [#266](https://github.com/human-kit/ui/pull/266) [`bcc84a1`](https://github.com/human-kit/ui/commit/bcc84a17cd428314c070b799917e744b663cf8b1) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - `DataGrid` and `Table` now keep `defaultSortDescriptor` after mount and after hydration. Before, the root cleared it on its second effect run: the sort went back to none, and `onSortChange` received `undefined`. The root also announced "Sorting cleared." in its live region at mount, with no change to the sort. Now it announces only a real sort change.

  On the server, the `ColumnResizer` of a fill column now gives the `minWidth` of its column as `aria-valuenow`. Before, it gave `0`, because the server has no header to measure. The browser writes the measured width after hydration.

- [#267](https://github.com/human-kit/ui/pull/267) [`91b7e1d`](https://github.com/human-kit/ui/commit/91b7e1d44c6cf804b6f8f9e1cc5aff7d68b5ceef) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - `DataGrid` and `Table` now write `aria-sort` on the server, so hydration does not change it. The sorted column gets `ascending` or `descending` from `sortDescriptor` or `defaultSortDescriptor`. Before, the server wrote no `aria-sort`, because a header cell writes its attributes before its `SortTrigger` registers.

  A column that is not sorted no longer has `aria-sort="none"`. WAI-ARIA advises `aria-sort` on one header at a time, and the server cannot know which other columns are sortable. Use `data-sortable` to style a sortable column. A sorted column now has `aria-sort` also when it has no `SortTrigger`.

## 1.20.0

### Minor Changes

- [#260](https://github.com/human-kit/ui/pull/260) [`2fd1a34`](https://github.com/human-kit/ui/commit/2fd1a3467491c21a29d35a7ed53adcc46696e0f4) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `Mention`: suggestions at a trigger in a text field, for example `@` for people and `#` for topics. Its parts are `Root`, `Input`, `Textarea`, `Highlight`, `Popup`, `List`, `Item`, `Empty` and `Loading`. Each trigger has its own rules (`boundary`, `maxLength`, `allowSpaces`) and its own `items`: an array, or a function that can give a promise, with a debounce and no stale answers. The field writes its value with a stable markup, `@[Ana Gómez](user:42)`, through the pure helpers `serializeMentions` and `parseMentions`. `Mention.Highlight` draws the tokens behind a textarea, and `atomicDelete` deletes a token in two steps. The core is independent of the host: a rich text editor can connect its own `MentionHostAdapter`.

- [#259](https://github.com/human-kit/ui/pull/259) [`a88250f`](https://github.com/human-kit/ui/commit/a88250f944f7b7d9a217a90403d11335f2e32225) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add the Shimmer primitive with `Root`, `Text`, `Status` and `Elapsed`, for the status of work in progress, such as "Thinking" or "Searching". The root is a polite `role="status"` live region with no styles: your CSS draws the sweep with `--shimmer-duration`, `data-active`, `data-settled` and `data-reduced-motion`. When `active` goes off, the sweep ends its pass before `data-settled` comes. `Shimmer.Text` copies its text to `data-text`. `Shimmer.Status` shows its `labels` one after the other, one text change per label, and it stops when the user asks for less motion. `Shimmer.Elapsed` counts the seconds of the run as `12s` or `1m 5s`, and it is `aria-hidden` while it counts, thus the screen reader reads only the last value.

### Patch Changes

- [#262](https://github.com/human-kit/ui/pull/262) [`9a4ccc5`](https://github.com/human-kit/ui/commit/9a4ccc5e67957b58f20c4f3c14fb45550e2fbbee) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - `DataGrid` and `Table` now render an `fr` column at its final width on the server. Before, the server gave it its `minWidth`, and the column grew at hydration. Now the server writes the same `calc()` rule that the browser writes after it measures the box. Thus the column fills the remaining space at the first paint, and hydration does not move the header or the cells. This applies to a column with an `fr` width, and to a column without a width in a grid that has a `ColumnResizer`.

  `defaultColumnWidths` now stays after hydration and after mount. Before, the root cleared it on its second effect run, and each column went back to its own width. On the server, the sum of `defaultColumnWidths` or `columnWidths` is now a minimum width for the grid, not its width. Before, a list with only some of the columns made the grid too narrow.

  A `%` column still has its `minWidth` on the server. In `Table`, an `fr` column also keeps its `minWidth` on the server when `ssrMinTableWidth` is set.

## 1.19.0

### Minor Changes

- [#257](https://github.com/human-kit/ui/pull/257) [`9dd69a9`](https://github.com/human-kit/ui/commit/9dd69a97a8d9fee8e2cade53f09ea11c8181d609) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - A press outside an open overlay that closes it now does nothing more. Before, the same press also activated the element under it: on Android, a tap outside a menu closed the menu and opened the card link under it. This applies to a mouse, a touch, and a pen, as in the native menus of desktop systems. It applies to `Menu`, the context menu of `Menu.ContextTrigger`, `Select`, `Popover`, `Dialog`, `Drawer`, and the popovers of `DatePicker`, `DateRangePicker`, and `TimePicker`. The press still moves the focus to where it lands. Only its `click` stops. A drag or a scroll that starts outside does not change, and the next press acts as usual. The `Escape` key, a `Tab` out, and a close by code do not change. A press on the trigger still closes the overlay once.

  The overlays that let the user operate the page do not stop the press: a `Popover.Content` with `nonModal`, a `Drawer` with `modal={false}`, and the list of a `ComboBox`. A press in a parent menu closes only its submenu, and it still activates the item that it hits.

  The `clickOutside` action has a new `consumePress` option, `true` by default. Its handler can return `false` when the press closed nothing.

## 1.18.1

### Patch Changes

- [#255](https://github.com/human-kit/ui/pull/255) [`63ae5b3`](https://github.com/human-kit/ui/commit/63ae5b34e0fccb85cdc2498dbb5b5e6629e3ceaf) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Sortable and Kanban: an item or a list without a shift now carries `--sortable-shift` or `--sortable-list-shift` of `0px`. Before, a Sortable inside an item or a list got the shift of its parent. Thus the cards of a Kanban column that makes room for a column moved out of their column.

## 1.18.0

### Minor Changes

- [#253](https://github.com/human-kit/ui/pull/253) [`703cfab`](https://github.com/human-kit/ui/commit/703cfabfe85a856cac2d35655a0d900f23076daa) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Sortable: the dragged item now aims, not the pointer. The target list is the list that the item covers most, and the center of the item gives the position in that list. Before, a card held at its edge stayed on its first column while most of it was over the next column. The target stays in its list until a different list covers clearly more of the item, thus it does not flicker between two lists. An item over no list, for example in the gap between two columns or under a short column, aims at the nearest list. Before, it had no target there. This occurs only inside the area of the lists: a release with the item further out still cancels the drag. Autoscroll now starts from the center of the item. The keyboard drag does not change. This applies to `Kanban` too.

### Patch Changes

- [#251](https://github.com/human-kit/ui/pull/251) [`cd42854`](https://github.com/human-kit/ui/commit/cd42854b4f82d3627b18f1ff131b40304dc44b0c) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Charts draw, update and resize faster and use less memory, most of all with many points. The markup, the names, the keyboard and the server output stay the same.

- [#252](https://github.com/human-kit/ui/pull/252) [`70a5d76`](https://github.com/human-kit/ui/commit/70a5d769cadc8faba763e208b416c91cddf0de48) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - A double click acts only when both presses landed on the same element. Chrome on Android merges two quick taps on adjacent rows into one double click on the second row. Before this fix, `TransferList.Item` then moved that row to the other list. The same check is now in `Table.ColumnResizer`, `DataGrid.ColumnResizer`, `Table.InteractiveCell` and the row action of `Table.Root` and `DataGrid.Root`. The mouse and the keyboard work as before.

- [#250](https://github.com/human-kit/ui/pull/250) [`9c723f3`](https://github.com/human-kit/ui/commit/9c723f3a759b92b96dc09d13026dcb00c428c5ac) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Progress: the parts take the names of the attributes they set from the attributes themselves instead of a list in each part, so a progress bar ships less code. Attributes and rendering are unchanged.

- [#250](https://github.com/human-kit/ui/pull/250) [`9c723f3`](https://github.com/human-kit/ui/commit/9c723f3a759b92b96dc09d13026dcb00c428c5ac) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Rating: `Rating.Root`, `Rating.Label` and `Rating.Item` render without a props spread, and the items share one handler for their events instead of listeners per item, so a rating ships less code and costs less to mount. Attributes, keyboard, pointer, drag and touch behavior are unchanged.

- [#250](https://github.com/human-kit/ui/pull/250) [`9c723f3`](https://github.com/human-kit/ui/commit/9c723f3a759b92b96dc09d13026dcb00c428c5ac) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Sortable: a drag costs less. The list reads the order of its items in one pass, the shifts of the items are computed once for each change of the target, and the items and handles take their focus through delegated events. Autoscroll now looks for a container under the pointer only near an edge of the window or of a scrollable container around the lists or the item of the drag. Only those containers scroll; a scrollable area without a list in it no longer scrolls during a drag, since its scroll cannot show a place for the item.

## 1.17.0

### Minor Changes

- [#244](https://github.com/human-kit/ui/pull/244) [`b73a313`](https://github.com/human-kit/ui/commit/b73a3137ea936f46c82719cc4ac76d325bc6b8f3) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `Kanban`: a board of columns with cards, on `Sortable`. Its parts are `Root`, `Board`, `Column`, `ColumnHeader`, `CardList`, `Card`, `CardHandle`, `Overlay` and `MoveTargets`. The user moves a card in its column or to a different column, and moves a column by its header, with a mouse, a finger or the keyboard. A column takes `accepts`, `maxCards` (a limit of the work in progress, with `data-full`) and `locked`. Bind `columns`, an array of `{ id, cards }`, or use `onMove` with `controlledColumns` and `applyKanbanMove`. `Sortable` gets three changes for nested lists: a press on an inner item starts the drag of that item, a list that refuses the item gives the pointer to the list around it, and `Sortable.Handle` gets `delayTouch`.

- [#240](https://github.com/human-kit/ui/pull/240) [`2c49284`](https://github.com/human-kit/ui/commit/2c4928433aef9d3637b175efc6c944b18ed28b71) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `Sortable`: drag and drop for lists. Its parts are `Root`, `List`, `Item`, `Handle`, `DropIndicator` and `Overlay`. An item moves to a new position in its list, or to a different list, with a mouse, a pen, a finger or the keyboard. The lists take constraints: `accepts`, `maxItems` and `disabled`. A drag scrolls the nearest container near an edge. `Escape` cancels it, and a release outside the lists cancels it too. The indicator does not show at the place of the item, where a drop moves nothing. `haptics` gives a short vibration at a touch pick-up. In a transformed page, put the overlay in a `Portal` inside the root. During a drag each other item gets the distance to its place with the target in `--sortable-shift`, thus you can make room for the item with CSS. A keyboard drag gives the item the distance to its target. The component finds the target in the measures of the pick-up, thus an item that moves does not change it. The drop indicator is optional. The component sets no motion, and `onMove` and `onDragEnd` come before the page changes, for an animation of your own. The keyboard picks up an item with `Space` or `Enter`, moves it with the arrows, also across lists, and keeps the focus on it after the drop. A polite live region says each step in the locale. Bind `items` on each list, or use `onMove` with `controlledItems` and `applySortableMove`.

- [#243](https://github.com/human-kit/ui/pull/243) [`a3738ff`](https://github.com/human-kit/ui/commit/a3738ffd0e883adbdf9993c23e1caed901846d0c) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `Sortable.MoveTargets`, a second way to move an item without a drag. It gives the places that an item can move to: one step back and forward, the two ends of its list, and each other list that takes the item. Each place has a label in the locale, a `disabled` state and a `move` function. Show the places in a `Menu`, with buttons or in a select. A choice moves the item as a drop does, with the new reason `menu`. The live region says "moved", and the item takes the focus after the move. `getSortableMoveTargets` gives the same places from the root context. A call of `moveItem` on the context now also calls `onDragEnd`, as a drop does, and the context has `moveCount`.

### Patch Changes

- [#248](https://github.com/human-kit/ui/pull/248) [`aec38e6`](https://github.com/human-kit/ui/commit/aec38e644ad192482ec3e6b5b4aaa8e4979cc6c9) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix a crash of a chart after a data change or a resize. With some fonts and widths, the margin for the axis labels changed the ticks, and the new ticks changed the margin back. The two layouts then replaced each other until the page stopped with the `effect_update_depth_exceeded` error. Now the chart keeps the larger margin and stops.

- [#240](https://github.com/human-kit/ui/pull/240) [`2c49284`](https://github.com/human-kit/ui/commit/2c4928433aef9d3637b175efc6c944b18ed28b71) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix a focus ring after a programmatic focus with a pointer modality. When the focus came more than 50 ms after the last input, the `focusin` listener read it as a focus from an assistive technology and showed the ring. A touch drop in `Sortable` showed this problem on Android.

## 1.16.0

### Minor Changes

- [#241](https://github.com/human-kit/ui/pull/241) [`a8b8ad7`](https://github.com/human-kit/ui/commit/a8b8ad739330f1cec129bf1443216feab9cc5fa5) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Menu: a `Menu.Content` can hold a list in place of menu items, for example a searchable submenu with an `Autocomplete`.

  - When the panel opens, the focus goes to the input of an `Autocomplete` or a `ComboBox` in it. Before, the focus stayed on the panel, and the typed text went to the typeahead of the menu and did not filter the list. A panel without menu items moves the focus to its first focusable element, for example the option of a `ListBox`.
  - A pick in a `ListBox` or an `Autocomplete` in the panel closes all of the menus and moves the focus back to the trigger, as a `Menu.RadioItem` does. The new `closeOnSelect` prop of `ListBox` and `Autocomplete.List` controls this. The default for a single selection is the `closeOnSelect` value of the menu, and a multiple selection keeps the menu open. A `Select` or a `ComboBox` in a menu closes only its own list.
  - In a text input that contains text, `ArrowLeft` moves the caret. Before, it closed the submenu.

## 1.15.0

### Minor Changes

- [#238](https://github.com/human-kit/ui/pull/238) [`7d4d35c`](https://github.com/human-kit/ui/commit/7d4d35ca4b28f0fb131100d705a4f4948b3ab886) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Rating: during a drag, each `Rating.Item` now carries `--rating-item-proximity`, from 0 to 1. The item under the pointer has 1, the items next to it have 0.5, and the items two items away have 0. The value follows the pointer smoothly, thus a scale from it gives a dock-style magnification: the star under the finger grows the most, and its neighbors less. The property is not set on a hover without a press.

## 1.14.0

### Minor Changes

- [#177](https://github.com/human-kit/ui/pull/177) [`5280d86`](https://github.com/human-kit/ui/commit/5280d86fa755d72b5c4adc1eb9d668b4e3cef21d) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - The package now contains its documentation as markdown, in `docs/`: an index (`docs/README.md`) and one file for each page of the site. A coding agent in your project can read the docs of the version that you installed, with no network.

### Patch Changes

- [#236](https://github.com/human-kit/ui/pull/236) [`71577c2`](https://github.com/human-kit/ui/commit/71577c234d10f250bc3c268ab313eee5de159ac2) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Rating: a press on the star of the current value, followed by a drag, no longer clears the rating first. The value stays the same at the press. If the pointer moves to another value, the value follows it, with no change to 0 on the way. If the pointer comes up on the same value, the rating clears at the release, as before. A cancelled press does not clear the rating.

- [#235](https://github.com/human-kit/ui/pull/235) [`5146ad1`](https://github.com/human-kit/ui/commit/5146ad1a5b9aa134d4a98ed889a2b5c5a925a4f0) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Rating: a drag with a finger stays on the rating. The interactive root now has `touch-action: none`, `user-select: none` and `-webkit-touch-callout: none`, and it cancels the touch moves of a drag. Thus a swipe does not go back to the page before, and a long press does not select the text near the items. During a press, the rating also stops the menu of the page and the text selection. The root and the items show `data-dragging` from the press to the release. A disabled or read-only rating does not set these rules, thus a swipe on it scrolls the page.

## 1.13.0

### Minor Changes

- [#232](https://github.com/human-kit/ui/pull/232) [`885c5e7`](https://github.com/human-kit/ui/commit/885c5e7db33a13904eeb5d766941448735be3a0c) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Rating: a press on the items now starts a drag. A finger, a pen or the mouse moves the value across the items, with half items and the text direction, until the release. Each change reports `onChange`, as a slider drag does, and the release reports `onChangeEnd` one time. A pointer cancel removes the preview.

### Patch Changes

- [#231](https://github.com/human-kit/ui/pull/231) [`db9039d`](https://github.com/human-kit/ui/commit/db9039dd2347b61677d3aa82031d5d29e76c1ac6) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Collapsible and Accordion panels that are open when the client mounts them (`defaultOpen`, or inside a dialog or a drawer that renders them on each open) now appear at their full height. They measured their content before it was in the document, took 0 as their size, and then grew to the content under the panel's transition every time they mounted.

## 1.12.2

### Patch Changes

- [#229](https://github.com/human-kit/ui/pull/229) [`f466a22`](https://github.com/human-kit/ui/commit/f466a22ba61505c33074b3caaf634ce54eae8d3e) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Collapsible and Accordion panels finish opening again. Since 1.10, a panel that opened kept `data-starting-style` for good: mounting its content handed the panel element over again, and that cancelled the frame that ends the starting style, so a panel styled to collapse under `data-starting-style` stayed at zero height and transparent. The frame now survives the hand-over.

## 1.12.1

### Patch Changes

- [#227](https://github.com/human-kit/ui/pull/227) [`df3ff57`](https://github.com/human-kit/ui/commit/df3ff57d6b5666ada9355b7c535e503bd22193d6) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Menu and Popover: the focus returns to the trigger after a close only when the focus is on nothing or on the trigger. The fix also applies to Select, the date pickers and the time picker, which use a popover. Before, a press on a second trigger in the frame after `Escape` opened a second menu, and the late focus return then closed it again. A frame can be long in a background tab, so this occurred in real use.

## 1.12.0

### Minor Changes

- [#224](https://github.com/human-kit/ui/pull/224) [`519f42c`](https://github.com/human-kit/ui/commit/519f42c7fffead5487e428a10ea3bc0873113ace) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Menu: add `Menu.CheckboxItem`, `Menu.RadioGroup`, `Menu.RadioItem` and `Menu.ItemIndicator`. A checkbox item has `role="menuitemcheckbox"`, a bindable `checked` and `onCheckedChange`, and keeps the menu open by default. A radio group has a bindable `value` and `onValueChange`, and its items have `role="menuitemradio"` and close the menu as `Menu.Root` sets. Each checkable item sets `aria-checked`, `data-state` and `data-checked`. The items use the same keyboard, typeahead, pointer and submenu operation as `Menu.Item`, also in a context menu.

## 1.11.3

### Patch Changes

- [#210](https://github.com/human-kit/ui/pull/210) [`5d06c6d`](https://github.com/human-kit/ui/commit/5d06c6da7dec4a51647e5b6911df9c5f12317784) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix an axe `aria-allowed-attr` violation in the footer cells of Table and DataGrid. A footer cell has no role, and `aria-colindex` is not allowed on an element with no role, so the cell no longer has it.

- [#209](https://github.com/human-kit/ui/pull/209) [`2e28426`](https://github.com/human-kit/ui/commit/2e28426e49c27025cae94f68f989887f1ba847bb) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix an axe `aria-allowed-attr` violation in the required TimePicker. `aria-required` was on the `role="group"` element, which does not support it. Each segment, a spinbutton, now has it instead.

## 1.11.2

### Patch Changes

- [#202](https://github.com/human-kit/ui/pull/202) [`5326141`](https://github.com/human-kit/ui/commit/5326141f03a74654f1ca7ecc45e00650f73d464c) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Fix a ComboBox or Select list that was inert inside a modal Dialog or Drawer. Since 1.11.0 the list panel is `role="presentation"`, and the modal hide spared only surfaces with a dialog role, so the options could not be chosen. Every `Portal` now has a `data-hk-portal` marker, and the modal hide keeps each portal that is in the document after the modal. The exemption no longer depends on a role or on an attribute of the surface. `Popover.Content` also marks its panel `data-top-layer`. A surface that is already after the modal when the modal activates, such as an open tooltip, is no longer hidden.

## 1.11.1

### Patch Changes

- [#200](https://github.com/human-kit/ui/pull/200) [`2bd9832`](https://github.com/human-kit/ui/commit/2bd9832d3e4e0f0295f1ff5bbcceeb3b6e8a8b5f) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - DataGrid no longer measures the table again or restyles every cell when its section rows change. A grouped list that loads a page adds and removes a loading section row, and each change rebuilt the column layout. The column width rules are now written again only when their text changes. The container observer now refreshes the widths only when the container width changes.

## 1.11.0

### Minor Changes

- [#198](https://github.com/human-kit/ui/pull/198) [`bdaedb6`](https://github.com/human-kit/ui/commit/bdaedb61cffb4a12425b04612c99e96564094435) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Add `DataGrid`, a headless data grid for large collections. It has the same parts as `Table`, and `Table` does not change.

  - `DataGrid` uses `div` elements with ARIA grid roles, not native table elements.
  - A cell is a light element, and the root listens once for the events of all of its cells.
  - The grid writes one CSS width rule for each column through the CSSOM, thus a resize changes one rule.
  - Virtualized rows have an absolute position, and a cell registers with fewer effects.
  - A `span` filler cell fills the space at the end of a row.
  - The column resizer sets `touch-action` only on coarse pointers.
  - The `./datagrid` entry point exports the parts, and the package root exports `DataGrid`.

## 1.10.0

### Minor Changes

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Accessibility and mount cost of the buttons and the controls built on them: Checkbox, CheckboxGroup, Switch, RadioGroup, Button, Toggle, ToggleGroup, Tabs, Tooltip, Dialog, Popover, Drawer, ComboBox, Collapsible, Accordion, Select and NumberField. The axe violations of these components are gone, and they mount faster with less memory: 1000 checkboxes take less than half the memory of before, 1000 buttons about a quarter, 100 tab strips about a third, and 200 collapsibles, 100 accordion items and 200 number fields mount in about a third less time.

  DOM changes you can observe:

  - Checkbox, Switch, RadioGroup.Item: the hidden native input is no longer inside the `role="checkbox"` / `role="switch"` / `role="radio"` element. It is now its previous sibling (`[data-checkbox-input]`, `[data-switch-input]`, `[data-radio-group-input]`), still `aria-hidden`, `tabindex="-1"` and absolutely positioned against the same parent. A focusable input inside a widget role failed axe `nested-interactive`. Code that looked for the input with `root.querySelector('input')` must use `root.previousElementSibling`.
  - Checkbox, CheckboxGroup.Item, Switch, RadioGroup.Item: a `<label for>` that points to the hidden input, or a `<label>` that wraps it, now names the control as well. The component gives the label an id when it has none and sets `aria-labelledby` on the role element, unless you pass `aria-label` or `aria-labelledby`. Before, such a label named only the hidden input (axe `aria-toggle-field-name` in a CheckboxGroup).
  - Button: each button no longer renders a `role="status"` span (`[data-button-live-region]`) to announce `pending`. One shared polite live region per document (`[data-live-announcer]`, appended to `body`) announces it. The span made a `role="tablist"` or `role="menu"` fail axe `aria-required-children`, and cost one element per button.
  - Tabs.Tab, and the triggers of Collapsible, Accordion and Select and the NumberField increment and decrement buttons, render their own `<button>` instead of a `Button.Root`. They keep the same attributes (`data-button-root`, `data-hovered`, `data-pressed`, `data-focused`, `data-focus-visible`) and call your event handlers as before, without the `role="status"` span next to them. An `onfocusin` or `onfocusout` that you give a tab now runs: before, the handler of the tab replaced it.
  - ComboBox.Popover: the panel has `role="presentation"` and `data-combobox-popover`, as Select.Popover does, instead of an unnamed `role="dialog"` (axe `aria-dialog-name`). The listbox inside is the popup of the input. You can still pass `role`.
  - Checkbox, Switch, RadioGroup.Item, Button, Toggle, ToggleGroup, Tabs: `class` no longer defaults to `''`, so no empty `class` attribute renders when you pass none.
  - The buttons listen to `pointerover` / `pointerout` and `focusin` / `focusout`, which Svelte delegates, instead of `pointerenter` / `pointerleave`, `mouseenter` / `mouseleave` and `focus` / `blur`. Your own handlers for those events still run; a listener for them is added only when you pass one.
  - Tooltip: the trigger no longer gets listeners of its own. The tooltips of a document share five listeners on the document, in the capture phase, and a long press starts from them. A `pointerdown` on the trigger thus reaches the tooltip also when an element inside the trigger stops its propagation.

  Behavior changes:

  - Tabs.Tab and Tabs.Panel render, when no attribute is left to spread at mount, a copy of their element that names each attribute and mounts faster. ToggleGroup, Collapsible, Accordion and Slider apply the extra attributes of their parts by hand, without a spread. An attribute or handler whose name a parent spread adds later is still applied, and removed when the name goes away. The server always renders the spreading copy.
  - Button, Toggle, Tooltip.Trigger: the render state that the `children` snippet receives is one object whose properties always read the current state, instead of a new object on each change. Reading its properties in the snippet works as before.

  New:

  - `createLongPress` in `@human-kit/ui/primitives`: the long press of the `longPress` action, for a caller that already receives the `pointerdown` events.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Avatar: the `<img>` of `Avatar.Image` has `decoding="async"`. Give `decoding` to change it. An image that the browser has in its cache resolves during setup, thus mount does less work.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - DatePicker, DateRangePicker and TimePicker: Tab into the field now puts the focus on the first segment, and not on the first empty segment. Shift+Tab from after the field puts the focus on the last segment. A click on the empty area of the field still goes to the first empty segment.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - ListBox: typeahead is on by default, as the WAI-ARIA listbox pattern recommends. Type a character and the focus moves to the next option whose text starts with it. Give `typeahead={false}` to turn it off. With `disableFocusHandling`, the default stays `false`, because the characters go to the element that has the focus, for example a combobox input.

### Patch Changes

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Make `Accordion` lighter.

  - The parts read their props without a prop signal each, and write `bind:element`, `bind:value` and `bind:context` straight to the binding.
  - `Accordion.Header` renders the heading for its `level` without a block. A new `level` still replaces the element in place, with its content, its props and its binding.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Make `Avatar` lighter: `Avatar.Fallback`, and `Avatar.Root` in a group, show and hide their element without a block. Hydration still keeps the fallback of the server, and removes it when the image loaded before hydration.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Button, Toggle and ToggleGroup mount faster and hold less memory. 1000 buttons mount in about a sixth less time and take a fifth less memory; 1000 toggles mount in about a sixth less time and take less than a third of the memory; 200 toggle groups take about a tenth less memory. The client code of a page with a button is about 0.5 kB smaller (gzip). A press on a button or a toggle runs about half the code it did once the page is warm, which also shortens the open of a dialog or popover from its trigger.

  - `bind:element` on `Button.Root` and `Toggle.Root`, and `bind:selected` on `Toggle.Root`, no longer cost a prop signal per instance. The bindings work as before, and binding `element` to a variable that starts as `undefined` no longer throws.
  - The hover, press and focus attributes (`data-hovered`, `data-pressed`, `data-focused`, `data-focus-visible`) and the selected state of a toggle (`aria-pressed`, `data-selected`) change during the event that changes them, instead of at the next update of the page.
  - A `selected` that you pass to `Toggle.Root` without `bind:` behaves as before: a click shows the new state until you pass another value.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - `Checkbox` and `CheckboxGroup` mount faster and use less memory. A checkbox renders its root and its indicator without a prop spread or an effect of its own, joins its group from the template update instead of an effect, and no longer reads the registry of the group to know whether it is disabled. The group tracks its selection with one signal instead of one per value. The rendered markup and the behavior are unchanged.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Button, Toggle, Tabs.Tab and Tooltip.Trigger render a different `children` snippet that you pass after the mount, in place of the old one, on the same element. They no longer log a warning in development, and you no longer need `{#key}` to change the snippet.

  Button and Toggle set their attributes and handlers on the element without a spread in the browser: an attribute, a handler (also `on*capture`) or an `{@attach}` that you pass, or that a parent spread adds or removes later, is applied and removed as before. The server renders the same HTML as before. 1000 buttons take about 8% less memory and 1000 toggles about 17% less, and the bundle of a button or a toggle is about 4 kB gzip smaller. The package now depends on `esm-env`.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Mount `Collapsible`, `Accordion`, `Progress` and `Avatar` faster.

  - `Collapsible` and `Accordion`: the root, item, header, trigger and panel do less work per instance, and the panel content renders without a block of its own. The transition of the panel is lighter per panel.
  - `Accordion.Header` now hydrates without a mismatch warning: the server renders the same heading blocks as the client.
  - `Progress`: the root updates the attributes of its parts in one pass, and `Progress.Value` writes its text without an extra block.
  - `Avatar.Image` adds its `<img>` straight to the page once the image loads, and the avatars that share an image swap to it together before the next paint.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - `ComboBox.Input` renders its `<input>` itself instead of through `Input`, with the same attributes, the same state attributes (`data-input-root`, `data-hovered`, `data-focused`, `data-focus-visible`, `data-invalid`, …) and the same handling of text typed before hydration. A page with a combobox and no plain input ships about 0.4 kB (gzip) less, and the input mounts with fewer effects. It also accepts `invalid`, as `Input` does.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Smaller and faster text fields, number fields, pin inputs, combo boxes and lists.

  - Input, Label, PinInput: on the client, the extra attributes and handlers that you pass go to the element by hand instead of with a spread. A page with one text field ships about 3 kB less JavaScript (gzip), a pin input about 2.4 kB less. The server still renders a spread.
  - Input: `onmouseenter` and `onmouseleave` reach the element with the other attributes. Your `oninput`, `onfocus`, `onblur`, `onkeydown`, `onmousedown` and `onpointerdown` still run after the handler of the input.
  - NumberField: the increment and decrement buttons are lighter, and the parser of localized numbers is smaller. The locale of a `LocaleProvider` is read without `fromStore`.
  - ComboBox: the panel of the list no longer brings the code of the modal mode (focus trap, scroll lock, hiding of the page from a screen reader) into the bundle, about 1.9 kB less. `nonModal` on `ComboBox.Popover` is deprecated and has no effect: the list of a combo box is never modal, because a modal panel would hide the input from a screen reader and keep the focus away from it. `Popover.Content` and the pickers keep the modal mode.
  - ListBox.Item, and the items of Autocomplete, Select and ComboBox: an item mounts with fewer signals and effects. 50 autocompletes of 8 items mount about 15 % faster with about 28 % less memory, and 100 list boxes about 20 % faster.
  - Autocomplete.Item passes its attributes to the item element without a spread of its props. `ListBox.Item` has a new prop for this kind of composition, `forwardedProps`.
  - Some props no longer have a default in the destructuring (for example `disabled`, `class`, `offset`, `nonModal` and `length`): the behavior is the same. `class` on `PinInput` parts and `Popover.Content` no longer renders an empty `class` attribute when you pass none.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - NumberField and PinInput ship less code. Their hidden form inputs are kept up to date in place instead of through a template block, the visible inputs are written directly instead of with a two-way binding, and `class` reaches the element with the other props. Behavior, markup and the public API are unchanged.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Smaller bundles and faster mount for Button, Toggle, ToggleGroup, Collapsible, Accordion, Slider and Autocomplete:

  - A client build of Button and Toggle no longer contains the copy of the element that the server renders.
  - A Toggle outside a ToggleGroup no longer loads the code that a grouped toggle needs.
  - The parts of ToggleGroup, Collapsible, Accordion and Slider render their element without a spread, a binding or a block for their children, and apply the extra attributes that you pass by hand. An attribute that a parent adds later is still applied, and removed when it goes away. The server still renders a spread.
  - ComboBox, Select, Autocomplete and ListBox track their item labels, visible items and disabled keys with one signal per collection, in place of the reactive `Set` and `Map` of `svelte/reactivity`, and the keyboard navigation of a list keeps its focus stores without `svelte/store`: about 0.6 kB gzip less for each.
  - `Accordion.Header` renders one heading element per level, and keeps the attributes that you pass when the level changes.
  - `Autocomplete.Item` and the parts of Accordion and Slider compute their state when it is read, without a derived value per instance.
  - `ListBox.Item` (and the items of Select, ComboBox and Autocomplete built on it) reads enter, leave, focus and blur from the events that Svelte delegates, and adds no listener of its own; its state is computed when it is read, with one effect instead of three. An `onpointerover`, `onpointerout`, `onmouseover`, `onmouseout`, `onfocusin` or `onfocusout` that you give an item runs before the item's own handling.
  - `Slider.Thumb` adds no focus listeners and no effect to follow the focus ring; `Slider.Root` runs one effect, and the sliders of a page share one listener for the reset of a form.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Lighter pass-through props. The code that applies the extra props of a part to its element is about a third smaller, which takes 0.1 to 0.15 kB (gzip) off every component that uses it. `Select.Root`, `Select.Label`, `Select.Trigger`, `Select.Value`, `ListBox`, `ListBox.Item`, `ComboBox.Input`, `ComboBox.Trigger` and the popover panel no longer spread their props on the client: a select mounts faster, and the select, combo box, list box and popover pages ship 0.9 to 2 kB (gzip) less.

  A prop named like an attribute that one of these parts renders itself keeps the effect it had with the spread. On `ListBox`, `ListBox.Item` and the popover panel, and for the defaults of `ComboBox.Input` (`role`, `autocomplete`, `aria-haspopup`, `aria-expanded`, `aria-controls`, `aria-activedescendant`...), the prop replaces the attribute, and the attribute gets its own value back when the prop goes away. On `Select.Root`, `Select.Label`, `Select.Trigger`, `Select.Value`, `ComboBox.Trigger` and the state attributes of `ComboBox.Input` (`data-*`, `aria-readonly`, `aria-required`), the part keeps its own attribute, as before.

  A handler that a `ListBox.Item` gets through its other props (`onclick`, `onkeydown`, `onpointerdown`...) now runs next to the handler of the item. Before, it replaced the handler of the item: an `onclick` on an item stopped the click from selecting it. The other parts already run both.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - `Switch`, `Checkbox`, `CheckboxGroup`, `RadioGroup` and `ToggleGroup` ship less code. Their parts render without a prop spread or template attributes on the client: one effect per element applies the attributes and the props, as `Toggle` does, so an app with a switch or a checkbox no longer pulls the attribute, class and style handling of Svelte into its bundle. The server renders the same markup, and the behavior is unchanged.

  A `RadioGroup` and a `ToggleGroup` keep their registry in a plain map with one signal, rather than a reactive map. On the server, a `Toggle` now renders the `selected` state that its parent passes, rather than the default one.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Tabs, Accordion and Collapsible ship less code to the browser. A page with Tabs loads about 45% less code for them, a page with an Accordion about 30% less, and a page with a Collapsible about 28% less.

  - Tabs.Root, Tabs.List, Tabs.Tab and Tabs.Panel render their elements without a spread on the client, as Collapsible and Accordion do. The server renders the same markup.
  - Tabs.Panel renders its content inside the panel element, without a block of its own.
  - The tabs and the accordion keep their lists of parts in plain collections with one version signal each.
  - Collapsible.Panel and Accordion.Panel set their `style` (yours, then `--collapsible-panel-height` or `--accordion-panel-height` and the width) themselves.
  - Collapsible.Panel and Accordion.Panel ask the browser for the transitions and animations of a closing panel, and remove its content when they end. An animation that repeats without end does not delay the removal.
  - Accordion.Item, Accordion.Trigger and Accordion.Panel read their state through getters, so an item no longer makes a derived for each of its attributes. 100 accordions mount with about a third less memory.
  - Collapsible.Panel and Accordion.Panel follow `open` in the effect that renders them, instead of an effect of their own.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Less work on mount and smaller bundles:

  - Autocomplete and ListBox register their items during setup, and not in an effect after mount. 50 autocompletes mount in about 40% less time.
  - TimePicker, DatePicker, DateRangePicker and Calendar keep their segment labels, their date formatters and the locale of the runtime in a cache, and do not make them again for each instance. 100 time pickers mount in about 40% less time.
  - Collapsible and Accordion do not measure or observe a closed panel, and the transition of a panel uses one effect, and not three.
  - The labels of Progress, Rating, PinInput, Slider, Select and ColorPicker register with their root during setup, and not in an effect after mount. `Avatar.Image` uses one effect, and not three.
  - Progress, NumberField, Slider, Select, Rating and PinInput share their `Intl.NumberFormat` formatters, and do not make a locale store for each instance.
  - Each localized string is its own export, thus a bundle keeps only the strings that its components use. Select, Rating, PinInput, Slider and Combobox are about 3.5 kB gzip smaller.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - NumberField takes less memory and mounts faster: 200 fields with their buttons hold about 40 % less memory and mount about a quarter faster. The root, the group, the input and the increment and decrement buttons render their elements without a prop spread, the state attributes of the field are read from one signal, and the input listens for the wheel only while it has the focus and `allowWheelScrub` is on. Nothing changes in the DOM. The `onfocus` and `onblur` handlers of `NumberField.Input` now get the `focusin` and `focusout` events, which happen at the same moments.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Progress and Avatar mount faster, with less memory and less code.

  - The elements of `Progress.Root`, `Progress.Label`, `Progress.Value`, `Progress.Track`, `Progress.Indicator`, `Avatar.Root`, `Avatar.Image` and `Avatar.Fallback` no longer spread their props on the client. Each element sets its attributes and passes your other props on (attributes, handlers, `{@attach}`) from the one effect that updates it, and the children render without a block of their own. The server renders the same attributes.
  - Progress: the numbers are read from the props when needed, and only the formatted text is kept. A bar without a `LocaleProvider` subscribes to nothing.
  - Avatar: avatars that show the same image share one load. A page with the same picture many times makes one request and one update for all of them, instead of one per avatar. The load lets go of the avatars once the image loads or fails, thus nothing keeps an avatar in memory after it goes; a later avatar of an image that failed tries it again. 500 avatars take about 0.7 MB of memory.
  - `Progress.Label` follows a new `id`: the bar's `aria-labelledby` takes it.
  - The parts no longer render an empty `class` attribute when you pass no `class`.
  - `Progress.Root` treats a `min` or `max` of `null` as not set, like `undefined`.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Make `Progress` and `Avatar` lighter in the bundle, and mount `Progress` faster.

  - `Progress` writes a whole percentage ("31%") without a number formatter in the locales that write it that way (English, Japanese, Chinese, Portuguese and others): the first formatter of a page costs some 25 ms, which the first bar paid at mount. Other values and locales, and the `format` prop, still use `Intl.NumberFormat`, with the same text as before.
  - `Progress` and `Avatar` apply the attributes of their elements from an effect instead of a template attribute, and write `bind:element` and `bind:context` straight to the binding: an app with a progress bar or an avatar no longer bundles the attribute and prop code of Svelte for them (about 1.4 kB and 1.7 kB gzip less).

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Slider mounts faster and uses less memory: 200 sliders mount about a third faster and hold about 30 % less memory. A whole value below 1000 in a locale that writes Latin digits is formatted without building a number formatter, which spares the page the cost of the first one; the parts read the locale without a store subscription each, the thumb and the output render their content without a block, and the label registers without an effect. The rendered markup and the behavior are unchanged. The warning about passing both `value` and `defaultValue` no longer fires for a slider that only gets `defaultValue` and a `bind:value`.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Publish the JavaScript of the package without comments: the `.js` modules and the `.svelte` components in `dist` are about a fifth smaller (2.4 MB to 1.9 MB), and so is the unminified code that a bundler reads from them. The type declarations keep their docs, so editors still show them. Annotations that tools read (`@__PURE__`, `svelte-ignore`, legal comments) stay.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Make `Toast` lighter in the bundle: an app with a toast ships some 4.3 kB gzip less.

  - The parts render their elements without a spread, and apply the props they pass on from an effect (as `Button.Root` does): the attribute, class and style code of Svelte no longer comes with a toast.
  - `Toast.Viewport` renders each toast in an effect root of its own instead of a list block, and writes the announcements of its live regions by hand. A toast keeps its state and its motion when the order of the list changes.
  - `bind:element` and `bind:manager` write straight to the binding, without a prop signal.
  - `Portal` takes its wrapper without `bind:this`, and makes no prop signal for `target`.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - Lighter Toast, TimePicker and ComboBox. A page with a toast ships about 15 % less JavaScript (gzip), a time picker about 5 % less, and a combobox about 4 % less.

  - Toast.Close, Toast.Action, TimePicker.Trigger and ComboBox.Trigger render their own `<button>` instead of a `Button.Root`, as the triggers of Select, Collapsible and Accordion already do. They keep `data-button-root`, `data-disabled`, `data-hovered`, `data-pressed`, `data-focused` and `data-focus-visible`, and call your event handlers as before. ComboBox.Trigger keeps `data-pending`, `aria-busy` and the announcement of a pending combobox. Toast.Close, Toast.Action and ComboBox.Trigger no longer get a generated `id` when you pass none; TimePicker.Trigger keeps it.
  - A TimePicker without a `TimePicker.Clock`, and a field alone, no longer carry the code of the wheel. The wheel methods of the TimePicker context (`getWheelOptions`, `selectWheelValue`) work once a `TimePicker.Clock` is in the picker; before that, `getWheelOptions` returns an empty list.
  - Toast.Viewport reads the locale of a `LocaleProvider` without the store runtime, and Toast.Provider tracks the heights of the toasts without a reactive map.
  - Toast.Root measures its height from its `ResizeObserver` only, after the layout of the frame and before the paint, instead of forcing one more layout when it mounts.

- [#196](https://github.com/human-kit/ui/pull/196) [`aa0a02e`](https://github.com/human-kit/ui/commit/aa0a02ef7d3e8ab0191b9908470b85eb96e51f91) Thanks [@Agustin-Delgado](https://github.com/Agustin-Delgado)! - A lighter Tooltip, and less work on the first open of a Dialog:

  - `Tooltip.Trigger` renders its own `<button>` with the hover, press and focus state of `Button.Root` (the same `data-*` attributes), instead of a `Button.Root` component, and `Tooltip.Content` applies the extra attributes that you pass by hand instead of with a spread, with its `z-index` written on the element. An app with a tooltip is about 4 kB gzip smaller.
  - `Dialog.Content`, `Dialog.Overlay`, `Dialog.Title` and `Dialog.Description` render their element without a spread on the client: the first open no longer compiles and runs the attribute runtime of Svelte, and an app with a dialog is about 2 kB gzip smaller. A prop that you pass still wins over an attribute of the part with the same name, as before. The server still renders a spread.
  - `Dialog.Title` and `Dialog.Description` register their ids during setup, thus `Dialog.Content` has its `aria-labelledby` and `aria-describedby` in its first render.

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
