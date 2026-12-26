---
'@human-kit/ui': patch
---

The server HTML has the final layout, thus these parts do not move or change on the screen when the page hydrates:

- ListBox, Autocomplete, ComboBox and TransferList: a virtualized list has its full height before the first measurement. The list was as high as its first rows.
- Clock and TimePicker: the wheels show the selected time in the center. They started at the first item.
- Breadcrumbs: a trail longer than `maxItems` is folded. It was complete, then it folded.
- Avatar: a group that is longer than `max` has `data-overflow`.
- CheckboxGroup and Progress: `bind:context` gives the state to the parent on the server too, for a "select all" checkbox or a ring.
- Accordion: a disabled item has its disabled state.
- Autocomplete: the first item has its highlight, and the status does not say "No results" before the items.
- NumberField: without a `name` there is no hidden input. Its removal took the margin of a parent with `space-y-*`.
- TextArea: `autoResize` uses `rows` and `field-sizing` before the first measurement.
- Mention: `Mention.Highlight` is hidden until it has the styles of the field. The marks were in a wrong place.
- Table and DataGrid: a body with rows in its children does not have `data-empty`.
- TimePicker: the space before the day period is the same on the server and in the browser.
- Calendar, DatePicker and DateRangePicker: in Firefox the week starts on the day of the locale. Firefox has no week information, thus each week started on Sunday there, and the days changed column.
