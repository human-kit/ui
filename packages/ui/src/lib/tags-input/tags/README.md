# TagsInput Tags

## API reference

### TagsInput.Tags

Name: `TagsInput.Tags`
Description: The list of the tags. It is not in the page while there is no tag. A tag that goes out stays until its motion ends.

| Prop           | Type                                           | Default     | Description                                                                                                    |
| -------------- | ---------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------- |
| `children`     | `Snippet<[{ item: { value, label }, index }]>` | required    | The snippet for each tag. It has the same `item` as the one of `ComboBox.Tags`.                                |
| `aria-label`   | `string`                                       | `Tags`      | The accessible name of the list. The default is in the language of `LocaleProvider`, or in English without it. |
| `class`        | `string`                                       | `undefined` | The CSS class names of the list.                                                                               |
| `element`      | `HTMLDivElement \| null`                       | `null`      | The element. Use `bind:element` to read it.                                                                    |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`               | `-`         | Other attributes go to the `<div>`.                                                                            |

Data attributes:

- `data-tags-input-tags`: always present.
