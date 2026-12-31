---
'@human-kit/ui': patch
---

pr: #292

The keys of the tags of a `ComboBox` are now the same as in `TagsInput`:

- On a tag, `Home` and `End` go to the first and to the last tag.
- An arrow key, `Backspace` or `Delete` with `Ctrl`, `Alt` or `Meta` goes to the browser. It does not move between the tags or remove one.
- `Shift` with the arrow key selects text and does not go to the tags.
- A held `Backspace` empties the input and keeps the tags.
- An empty `type="email"` input also goes to the tags with the arrow key.
