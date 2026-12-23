---
'@human-kit/ui': patch
---

Fix the reset of a form. After a press on a `<button type="reset">`, most controls showed one value and sent a different one, and some did not go back at all.

- Each control goes back to its first value: the one of `value`, or the one of `defaultValue`. The screen, the ARIA state, the bound variable and the `FormData` agree.
- This applies to `Input`, `TextArea`, `NumberField`, `SearchField`, `Select`, `ComboBox`, `Autocomplete`, `Checkbox`, `CheckboxGroup`, `RadioGroup`, `Switch`, `Slider`, `PinInput`, `Rating`, `ColorPicker`, `DatePicker`, `DateRangePicker`, `TimePicker`, `TransferList` and `Mention`.
- The values are right in the line after `form.reset()`, as they are with a native field. A handler that calls `preventDefault()` stops them all.
- A control calls `onChange` when the reset changes its value. `TransferList` gives it the new type `form-reset` in the details.
- `Input` takes `defaultValue`. Before, it wrote an attribute with that name, and the input was empty.
