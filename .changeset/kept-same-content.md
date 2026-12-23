---
'@human-kit/ui': patch
---

A new array, `Set` or object with the same content does not undo what the user did. `<ListBox.Root value={['one']}>` inside a spread, or keys that come again from a server, gave a new array at each change, and the component went back to it. Now `Accordion`, `Calendar`, `CheckboxGroup`, `ComboBox`, `DataGrid`, `DateRangePicker`, `ListBox`, `Select`, `Slider`, `Table`, `ToggleGroup`, `TransferList` and `Tree` follow the parent only when it passes a different content. To refuse a change of the user, use a binding or the controlled mode of the component.

`CheckboxGroup` also keeps the selection when another prop of a spread changes after the parent gave a second value.
