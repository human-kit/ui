# Shimmer Text

## API reference

### Shimmer.Text

Name: `Shimmer.Text`  
Description: The text that the sweep moves over. It copies its text to `data-text`, for a pseudo-element that draws the text again. It has no styles.

| Prop           | Type                              | Default     | Description                                      |
| -------------- | --------------------------------- | ----------- | ------------------------------------------------ |
| `children`     | `Snippet`                         | `undefined` | The text, such as "Thinking".                    |
| `class`        | `string`                          | `undefined` | The CSS class names of the element.              |
| `element`      | `HTMLSpanElement \| null`         | `undefined` | The text element. Use `bind:element` to read it. |
| `...restProps` | `HTMLAttributes<HTMLSpanElement>` | `-`         | Other attributes go to the `<span>`.             |

## Notes

- `data-text` comes on the client, after mount. It follows each change of the text.
- Use `content: attr(data-text) / ""` in the pseudo-element. The empty text after the slash keeps the copy away from the screen reader.

```svelte
<Shimmer.Root>
	<Shimmer.Text>Thinking</Shimmer.Text>
</Shimmer.Root>
```
