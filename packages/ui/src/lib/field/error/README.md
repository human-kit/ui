# Field Error

## API reference

### Field.Error

Name: `Field.Error`  
Description: What is wrong with the value. It is a polite live region that is always in the page.

| Prop           | Type                                   | Default           | Description                             |
| -------------- | -------------------------------------- | ----------------- | --------------------------------------- |
| `children`     | `Snippet<[errors: readonly string[]]>` | `the first error` | Draws the errors.                       |
| `class`        | `string`                               | `undefined`       | The CSS class names of the element.     |
| `element`      | `HTMLDivElement \| null`               | `null`            | A bindable reference to the element.    |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`       | `-`               | The other attributes go to the element. |

It shows `data-field-error`, `data-invalid`, `data-required` and `data-disabled`. Do not hide the empty element with `display: none`.
