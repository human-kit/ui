# Mention Textarea

## API reference

### Mention.Textarea

Name: `Mention.Textarea`  
Description: A native textarea with mentions. It keeps its textbox role, and it gets the other combobox attributes while the suggestions show.

| Prop            | Type                                     | Default             | Description                                                  |
| --------------- | ---------------------------------------- | ------------------- | ------------------------------------------------------------ |
| `value`         | `string`                                 | `undefined`         | The value with the markup. Use `bind:value`.                 |
| `defaultValue`  | `string`                                 | `undefined`         | The value at the start, for when you give no `value`.        |
| `onValueChange` | `(value, details) => void`               | `undefined`         | Called with the value, the plain text and the token ranges.  |
| `serialize`     | `(segments: MentionSegment[]) => string` | `serializeMentions` | Writes the segments as the value.                            |
| `parse`         | `(value: string) => MentionSegment[]`    | `parseMentions`     | Reads a value back into segments.                            |
| `getTokenText`  | `(token: MentionToken) => string`        | trigger and label   | The text of a token in the field.                            |
| `atomicDelete`  | `boolean`                                | `false`             | The first delete selects the token, and the next deletes it. |
| `name`          | `string`                                 | `undefined`         | The name of a hidden input with the value, for a form.       |
| `element`       | `HTMLTextAreaElement \| null`            | `null`              | The textarea element. Use `bind:element`.                    |
| `...restProps`  | `HTMLTextareaAttributes`                 | `-`                 | The other attributes of the textarea.                        |
