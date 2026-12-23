---
'@human-kit/ui': minor
---

fix: a new array, `Set` or object with the same content does not undo what the user did. `<ListBox.Root value={['one']}>` inside a spread, or keys that come again from a server, gave a new array at each change, and the component went back to it. Now `Accordion`, `Calendar`, `CheckboxGroup`, `ComboBox`, `DataGrid`, `DateRangePicker`, `ListBox`, `Select`, `Slider`, `Table`, `ToggleGroup`, `TransferList` and `Tree` follow the parent only when it passes a different content. To refuse a change of the user, use a binding or the controlled mode of the component.

`ToggleGroup` and `CheckboxGroup` had the opposite rule in their docs: a parent refused a change with a new array of the old content. If you use this, change `value={value}` to `bind:value` and write the old value back in `onChange`.

`CheckboxGroup` also keeps the selection when another prop of a spread changes after the parent gave a second value.
