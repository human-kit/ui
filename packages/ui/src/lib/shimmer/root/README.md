# Shimmer Root

## API reference

### Shimmer.Root

Name: `Shimmer.Root`  
Description: The `role="status"` live region of the shimmer. It holds the state of the run, and it shows the state in data attributes on each part. It has no styles.

| Prop           | Type                              | Default     | Description                                                                         |
| -------------- | --------------------------------- | ----------- | ----------------------------------------------------------------------------------- |
| `active`       | `boolean`                         | `true`      | The work runs. When it goes off, the sweep ends its pass and settles.               |
| `duration`     | `number`                          | `2000`      | The time of one pass of the sweep, in milliseconds, as `--shimmer-duration`.        |
| `children`     | `Snippet`                         | `undefined` | `Shimmer.Text`, `Shimmer.Status` and `Shimmer.Elapsed`.                             |
| `class`        | `string`                          | `undefined` | The CSS class names of the element.                                                 |
| `style`        | `string`                          | `undefined` | Your inline styles. They come after `--shimmer-duration`.                           |
| `element`      | `HTMLSpanElement \| null`         | `undefined` | The root element. Use `bind:element` to read it.                                    |
| `...restProps` | `HTMLAttributes<HTMLSpanElement>` | `-`         | Other attributes go to the `<span>`. `role`, `aria-live` and `aria-atomic` are set. |

Data attributes, on the root and on each part:

- `data-active`: the work runs.
- `data-settled`: the sweep is at rest. It comes after `data-active` goes, at the end of the pass.
- `data-reduced-motion`: the user asks for less motion.

### Context utilities

- `useShimmerContext(part?)` gives the context of the closest `Shimmer.Root`, or throws.
- `getShimmerContext()` gives the context, or `undefined`.
- `setShimmerContext(context)` sets a context for the parts.

```svelte
<Shimmer.Root active={thinking} duration={1600}>
	<Shimmer.Text>Thinking</Shimmer.Text>
</Shimmer.Root>
```
