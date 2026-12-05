---
'@human-kit/ui': patch
---

Smaller and faster text fields, number fields, pin inputs, combo boxes and lists.

- Input, Label, PinInput: on the client, the extra attributes and handlers that you pass go to the element by hand instead of with a spread. A page with one text field ships about 3 kB less JavaScript (gzip), a pin input about 2.4 kB less. The server still renders a spread.
- Input: `onmouseenter` and `onmouseleave` reach the element with the other attributes. Your `oninput`, `onfocus`, `onblur`, `onkeydown`, `onmousedown` and `onpointerdown` still run after the handler of the input.
- NumberField: the increment and decrement buttons are lighter, and the parser of localized numbers is smaller. The locale of a `LocaleProvider` is read without `fromStore`.
- ComboBox: the panel of the list no longer brings the code of the modal mode (focus trap, scroll lock, hiding of the page from a screen reader) into the bundle, about 1.9 kB less. `nonModal` on `ComboBox.Popover` is deprecated and has no effect: the list of a combo box is never modal, because a modal panel would hide the input from a screen reader and keep the focus away from it. `Popover.Content` and the pickers keep the modal mode.
- ListBox.Item, and the items of Autocomplete, Select and ComboBox: an item mounts with fewer signals and effects. 50 autocompletes of 8 items mount about 15 % faster with about 28 % less memory, and 100 list boxes about 20 % faster.
- Autocomplete.Item passes its attributes to the item element without a spread of its props. `ListBox.Item` has a new prop for this kind of composition, `forwardedProps`.
- Some props no longer have a default in the destructuring (for example `disabled`, `class`, `offset`, `nonModal` and `length`): the behavior is the same. `class` on `PinInput` parts and `Popover.Content` no longer renders an empty `class` attribute when you pass none.
