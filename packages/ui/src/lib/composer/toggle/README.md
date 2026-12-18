# Composer Toggle

## API reference

### Composer.Toggle

Name: `Composer.Toggle`  
Description: A button that turns a mark or a block type on and off. It has `aria-pressed`, and it announces the change politely.

| Prop           | Type                                                           | Default     | Description                     |
| -------------- | -------------------------------------------------------------- | ----------- | ------------------------------- |
| `mark`         | `'bold' \| 'italic' \| 'strike' \| 'code'`                     | `undefined` | The mark to toggle.             |
| `node`         | `'bulletList' \| 'orderedList' \| 'blockquote' \| 'codeBlock'` | `undefined` | The block type to toggle.       |
| `element`      | `HTMLButtonElement \| null`                                    | `null`      | The element. Bindable.          |
| `...restProps` | `HTMLButtonAttributes`                                         | `-`         | Other attributes of the button. |

Data attributes: `data-active`, `data-disabled`, `data-focus-visible`. A toggle that does not apply here has `aria-disabled="true"`.
