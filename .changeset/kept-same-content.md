---
'@human-kit/ui': patch
---

fix: a new array, `Set` or object with the same content does not undo what the user did. `<ListBox.Root value={['one']}>` inside a spread, or keys that come again from a server, gave a new array at each change, and the component went back to it. Now `Accordion`, `Calendar`, `ComboBox`, `DataGrid`, `DateRangePicker`, `ListBox`, `Select`, `Slider`, `Table`, `TransferList` and `Tree` follow the parent only when it passes a different content. `CheckboxGroup` and `ToggleGroup` keep their documented rule: a new array is a new value there.

`CheckboxGroup` keeps the selection when another prop of a spread changes after the parent gave a second value.
