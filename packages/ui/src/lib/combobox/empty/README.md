# ComboBox Empty

## API reference

### ComboBox.Empty

Name: `ComboBox.Empty`  
Description: The content of the list while no item agrees with the search text. Put it in `ComboBox.List`, after the items.

| Prop       | Type      | Default        | Description                                  |
| ---------- | --------- | -------------- | -------------------------------------------- |
| `children` | `Snippet` | `'No results'` | The content while the list is empty.         |
| `class`    | `string`  | `undefined`    | The CSS class names of the element.          |
| `...props` | `object`  | `-`            | The other attributes of the `<div>` element. |

| Data attribute | Values    | Description                      |
| -------------- | --------- | -------------------------------- |
| `data-empty`   | `present` | Always there. Use it in a style. |

## Notes

- The element is a disabled option that is not selected, because a listbox accepts only options. If you give a `role`, the component does not set these attributes.
- With this part in the list, the list does not show its default placeholder. An `emptyPlaceholder` that you give stays.
- `ComboBox.List` with a `virtualizer` makes its rows from a snippet. There, put this part in the `emptyPlaceholder` snippet.
- For a screen reader, use `ComboBox.Status`. It announces the number of the results.
