# Shimmer Status

## API reference

### Shimmer.Status

Name: `Shimmer.Status`  
Description: Labels that come one after the other, such as "Searching" and "Reading". The text changes once per label, thus the live region reads each label once.

| Prop           | Type                                          | Default     | Description                                                        |
| -------------- | --------------------------------------------- | ----------- | ------------------------------------------------------------------ |
| `labels`       | `string[]`                                    | required    | The labels to show one after the other.                            |
| `interval`     | `number`                                      | `3000`      | The time that each label stays on the screen, in milliseconds.     |
| `loop`         | `boolean`                                     | `true`      | Goes back to the first label after the last. Without it, it stops. |
| `children`     | `Snippet<[{ label: string; index: number }]>` | `undefined` | The content in place of the label.                                 |
| `class`        | `string`                                      | `undefined` | The CSS class names of the element.                                |
| `element`      | `HTMLSpanElement \| null`                     | `undefined` | The status element. Use `bind:element` to read it.                 |
| `...restProps` | `HTMLAttributes<HTMLSpanElement>`             | `-`         | Other attributes go to the `<span>`.                               |

Data attributes: `data-text` (the label) and `data-index` (its position), with the state of the root.

## Notes

- The cycle stops while `active` is off, and when the user asks for less motion. The current label then stays.
- A new run starts again from the first label.

```svelte
<Shimmer.Root active={working}>
	<Shimmer.Status labels={['Searching', 'Reading', 'Writing']} interval={2500} />
</Shimmer.Root>
```
