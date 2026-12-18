# Mention Item

## API reference

### Mention.Item

Name: `Mention.Item`  
Description: One option of the suggestions. A press on it, or `Enter` or `Tab` while it is active, inserts the token of its item.

| Prop           | Type                             | Default     | Description                                              |
| -------------- | -------------------------------- | ----------- | -------------------------------------------------------- |
| `item`         | `T`                              | `required`  | The item of this option, from the `items` of a trigger.  |
| `textValue`    | `string`                         | the label   | The text of the option.                                  |
| `disabled`     | `boolean`                        | `false`     | The keyboard skips the option, and a press does nothing. |
| `class`        | `string`                         | `undefined` | The CSS class names of the option.                       |
| `children`     | `Snippet`                        | `undefined` | The content of the option.                               |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | The other attributes of the option.                      |
