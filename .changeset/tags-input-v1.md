---
'@human-kit/ui': minor
---

pr: #292

Add the TagsInput component, a text field that makes tags from free text: `Root`, `Label`, `Control`, `Tags`, `Tag`, `TagRemove`, `Input` and `Clear`. `Enter`, a delimiter, a paste or a blur makes tags. `validate`, `max` and the check for duplicates refuse a tag, and `onReject` and the `rejection` of the `children` snippet give the reason and a message. The arrow keys go through the tags, `Backspace` and `Delete` remove them, and with `editable` the user changes a tag in its place. It works in a form with `name`, `required` and a reset, and in a `Field`, and it announces each change. For suggestions, put a `ComboBox` or an `Autocomplete` around `TagsInput.Input` and give `add` to its `onChange`.
