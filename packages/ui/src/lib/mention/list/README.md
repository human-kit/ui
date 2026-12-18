# Mention List

## API reference

### Mention.List

Name: `Mention.List`  
Description: The listbox of the suggestions. It makes one row for each item of the current trigger. The field points at the active option with `aria-activedescendant`.

| Prop           | Type             | Default         | Description                                       |
| -------------- | ---------------- | --------------- | ------------------------------------------------- |
| `children`     | `Snippet<[T]>`   | `undefined`     | Makes the row of one item, with a `Mention.Item`. |
| `aria-label`   | `string`         | `'Suggestions'` | The accessible name of the listbox.               |
| `class`        | `string`         | `''`            | The CSS class names of the listbox.               |
| `...restProps` | `HTMLAttributes` | `-`             | The other attributes of the listbox.              |
