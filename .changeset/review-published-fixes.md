---
'@human-kit/ui': patch
---

Fix problems that a review of the published components found.

- Tooltip: with `followPointer`, a keyboard focus after a hover no longer opens the tooltip at the old position of the pointer. It opens at the center of the trigger.
- ColorPicker: a press on the area or on a channel slider now gives the focus to the thumb, with no focus ring. The arrow keys then work.
- Clock and TimePicker: the name of the day period wheel is now in the language of the page.
- Checkbox and CheckboxGroup: this changes a published behavior. The `Enter` key no longer toggles a checkbox, because a native checkbox does not toggle on `Enter`. Use `Space` to toggle. In a form, `Enter` now does what it does for a native checkbox. It presses the first submit button of the form. A form without a submit button is submitted when it has at most one text field. A handler that calls `preventDefault` on the key stops the submission. Switch keeps `Enter` as a toggle key, and its docs now say so. `Table.Checkbox` and `DataGrid.Checkbox` keep `Enter` as a selection key.
- Toast: a `Tab` past the last button, or an `F6`, now leaves the toast when the focus was on the page body before.
- Reasoning: with `autoCollapse`, the content no longer closes while the focus is in it. It closes when the focus leaves, so the focus is not lost.
- Autocomplete: with `autoHighlight`, the first enabled match gets the highlight when the first match is disabled by `disabledKeys` of the list.
- NumberField: with an own `id` on `NumberField.Input`, `aria-controls` of the steppers points to that id.
- Popover: a non-modal popover closes only for a scroll that moves its trigger: the page, or a scroller that holds the trigger. The scroll of another element no longer closes it.
- Docs: the ComboBox open modes, the Popover scroll close, the row stop of DataGrid, TransferList focus, the Tooltip toolbar demo and the locked column of Kanban now match the code.
