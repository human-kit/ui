# Shimmer

## Description

`Shimmer` shows the status of work in progress, such as "Thinking" or "Searching". It is a `role="status"` live region: a screen reader reads a change of its text once. It has no styles. Your CSS draws the sweep of light over the text, and the component gives it the state and the time of one pass.

## Anatomy

- `Shimmer.Root`
- `Shimmer.Text`
- `Shimmer.Status`
- `Shimmer.Elapsed`

```svelte
<Shimmer.Root active={thinking}>
	<Shimmer.Text>{thinking ? 'Thinking' : 'Thought for'}</Shimmer.Text>
	<Shimmer.Elapsed />
</Shimmer.Root>

<Shimmer.Root active={working}>
	<Shimmer.Status labels={['Searching', 'Reading', 'Writing']} />
</Shimmer.Root>
```

## Usage guidelines

- Draw the sweep on `[data-shimmer-text]` or `[data-shimmer-status]`, and stop it on `[data-settled]`. Use `--shimmer-duration` for the time of one pass.
- Stop the sweep on `[data-reduced-motion]`, or in a `prefers-reduced-motion` media query.
- Set `active={false}` when the work stops. The sweep ends its pass, then the parts get `data-settled`.
- Put `aria-busy="true"` on the region that the work fills, such as the message. Do not put it on the root: a screen reader can hold the changes of a busy live region.
- Use `content: attr(data-text) / ""` for a pseudo-element that draws the text again. The empty text after the slash keeps the copy away from the screen reader.

## API reference

- `Shimmer.Root`
  - `active?: boolean` (`true`)
  - `duration?: number` (`2000`)
  - `element?: HTMLSpanElement | null` (bindable)
- `Shimmer.Text`
  - `element?: HTMLSpanElement | null` (bindable)
- `Shimmer.Status`
  - `labels: string[]`
  - `interval?: number` (`3000`), `loop?: boolean` (`true`)
  - `children?: Snippet<[{ label, index }]>`
- `Shimmer.Elapsed`
  - `startedAt?: Date | number`, `endedAt?: Date | number`
  - `format?: (seconds: number) => string`
  - `children?: Snippet<[{ seconds, text, active }]>`

## Accessibility

- `Shimmer.Root` is `role="status"` with `aria-live="polite"` and `aria-atomic="true"`. A change of its text is read once, and the focus stays where it is.
- The sweep is CSS only. It changes nothing in the page, thus it makes no announcement.
- `Shimmer.Status` changes its text once per label. The cycle stops when the user asks for less motion, and the current label stays.
- `Shimmer.Elapsed` is `aria-hidden` while it counts. When the count stops, it comes back to the screen reader, and the live region reads the last value once.
- The root sets no `aria-busy`. A screen reader can hold the changes of a busy live region, thus the labels of `Shimmer.Status` would not be read.
