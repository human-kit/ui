# Shimmer Elapsed

## API reference

### Shimmer.Elapsed

Name: `Shimmer.Elapsed`  
Description: The time of the run, such as `12s`. It counts up each second while the work runs, and it keeps its last value when the work stops.

| Prop           | Type                                                            | Default         | Description                                                       |
| -------------- | --------------------------------------------------------------- | --------------- | ----------------------------------------------------------------- |
| `startedAt`    | `Date \| number`                                                | `undefined`     | The start of the run. Without it, the count starts with the run.  |
| `endedAt`      | `Date \| number`                                                | `undefined`     | The end of a run that ended before the page loaded.               |
| `format`       | `(seconds: number) => string`                                   | `formatElapsed` | Makes the text from the whole seconds: `12s`, `1m 5s` or `1h 2m`. |
| `children`     | `Snippet<[{ seconds: number; text: string; active: boolean }]>` | `undefined`     | The content in place of the text.                                 |
| `class`        | `string`                                                        | `undefined`     | The CSS class names of the element.                               |
| `element`      | `HTMLSpanElement \| null`                                       | `undefined`     | The elapsed element. Use `bind:element` to read it.               |
| `...restProps` | `HTMLAttributes<HTMLSpanElement>`                               | `-`             | Other attributes go to the `<span>`.                              |

## Notes

- The part is `aria-hidden` while it counts, thus a screen reader does not hear a new value each second.
- When the count stops, the part comes back to the screen reader, and the live region reads the last value once.
- The root is `aria-atomic`, thus the live region reads the text of all the parts together: "Thought for 12s".

```svelte
<Shimmer.Root active={thinking}>
	<Shimmer.Text>{thinking ? 'Thinking' : 'Thought for'}</Shimmer.Text>
	<Shimmer.Elapsed />
</Shimmer.Root>
```
