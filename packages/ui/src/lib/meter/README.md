# Meter

## Description

`Meter` shows a value in a known range, such as the disk in use or the strength of a password. It tells how good the value is, and a screen reader reads its name and its value.

## Anatomy

- `Meter.Root`
- `Meter.Label`
- `Meter.Track`
- `Meter.Indicator`
- `Meter.Segment`
- `Meter.Value`

```svelte
<Meter.Root value={212} max={512} low={384} high={461} optimum={0}>
	<Meter.Label>Documents</Meter.Label>
	<Meter.Value />
	<Meter.Track>
		<Meter.Indicator />
	</Meter.Track>
</Meter.Root>
```

## Usage guidelines

- Give the meter a name with `Meter.Label`, or with `aria-label` on the root.
- Use a meter for a measurement, and `Progress` for a task that moves to its end.
- Give `low`, `high` or `optimum` for a status. Style the parts with `data-status`. Without them, there is no status.
- Tell the status in words too, with `getValueText` and with the children of `Meter.Value`.
- Use `Meter.Segment` in place of the indicator for a track with pieces.
- Use the CSS variable `--meter-percent` for a shape of your own in CSS, such as a ring or a marker. For other shapes, read `percent` and `status` from `bind:context`.

## API reference

- `Meter.Root`
  - `value: number`
  - `min?: number` (0), `max?: number` (100)
  - `low?: number` (`min`), `high?: number` (`max`), `optimum?: number` (the middle)
  - `format?: Intl.NumberFormatOptions`
  - `getValueText?: (formattedValue, value, status) => string`
  - `aria-valuetext?: string`
  - `orientation?: 'horizontal' | 'vertical'` (horizontal)
  - `element?`, `context?`
- `Meter.Segment`
  - `from: number`, `to: number`
- `Meter.Value`
  - `children?: Snippet<[{ formattedValue, value, status }]>`

## Accessibility

- `Meter.Root` has `role="meter"` with `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and `aria-valuetext`.
- `Meter.Label` writes `aria-labelledby` on the meter. An `aria-labelledby` that you give stands.
- `Meter.Value` is `aria-hidden`: the meter already gives the value to the screen reader.
- The meter takes no focus, and it has no focus state. It is not in the focus contract.
- The indicator fills from the start edge of the text direction: a right-to-left page fills from the right.
