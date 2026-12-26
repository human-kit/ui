# Clock

## Description

`Clock` is a time picker with wheels. Each wheel is a spinbutton column for the hour, the minute, the second, or the day period. Use it alone, or put it in a `TimePicker` with `TimePicker.Clock`.

## Anatomy

- `Clock.Root`
- `Clock.Axis`
- `Clock.WheelColumn`
- `Clock.WheelItem`

```svelte
<Clock.Root value="14:30" granularity="minute" hourCycle={24} class="flex gap-2">
	{#snippet column(col)}
		<Clock.WheelColumn type={col.type} class="h-44 w-16">
			{#snippet children(option)}
				<Clock.WheelItem type={col.type} {option} class="..." />
			{/snippet}
		</Clock.WheelColumn>
	{/snippet}
	<Clock.Axis class="rounded-md ring-1 ring-inset" />
</Clock.Root>
```

If you give no `column` snippet, the component makes the default columns:

```svelte
<Clock.Root value="09:00" granularity="minute" hourCycle={24} />
```

## Root API

- `value?: string | null` (`HH:mm` or `HH:mm:ss`)
- `defaultValue?: string | null` (`HH:mm` or `HH:mm:ss`)
- `onChange?: (value: string | null) => void`
- `minValue?: string`
- `maxValue?: string`
- `hourCycle?: 12 | 24` (defaults to locale)
- `granularity?: 'hour' | 'minute' | 'second'` (defaults to `'minute'`)
- `placeholderValue?: string`: the time that the wheels show while there is no value. It is never the value. The first change of a wheel takes the other units from it. Outside the limits, the nearest limit replaces it. It must be on the steps of the wheels.
- `hourStep?: number`
- `minuteStep?: number`
- `secondStep?: number`
- `disabled?: boolean`
- `column?: Snippet<[ClockColumnInfo]>` — custom per-column rendering
- `children?: Snippet` — arbitrary children. When `column` is used, children render after columns (useful for overlays like `Clock.Axis`).
- `class?: string`
- `element?: HTMLDivElement | null` (bindable)
- `aria-label?: string`

Visible columns are resolved automatically in stable order: `hour → minute? → second? → dayPeriod?`.

## Wheel API

- `Clock.Axis` renders a root-level visual overlay (for example, a central selection band) across all columns.
- `Clock.WheelColumn` renders one wheel (`role="spinbutton"`) for one editable segment (`hour`, `minute`, `second`, or `dayPeriod`).
- `Clock.WheelItem` is headless: it renders one item (`data-wheel-item`) with state attributes (`data-selected`, `data-disabled`, `data-centered`) and leaves all visual styling to consumers.
- `ClockColumnInfo` shape:
  - `type: 'hour' | 'minute' | 'second' | 'dayPeriod'`
  - `label?: string`

## Right to left

In a right-to-left page, the columns are in the order of the time as a text. The hour stays at the left of the minutes, and the day period is at the left of the hour. The left and right arrow keys go to the column at that side.

This order needs `display: flex` on `Clock.Root`, and the columns directly in it.

## Accessibility

- Each wheel column exposes `role="spinbutton"` with `aria-valuenow`, `aria-valuetext`, `aria-valuemin`, and `aria-valuemax`.
- `ArrowUp/ArrowDown`: change value by one step.
- `ArrowLeft/ArrowRight`: move focus between columns.
- `Home/End`: jump to first/last value in the column.

## Notes

- `Clock.WheelColumn` needs an explicit height (it is an `overflow-y: auto` scroll container). Without a height class, it uses the Tailwind utility `h-55` (`13.75rem`). That class works only in a Tailwind project. Without Tailwind, set the height yourself. Read the WheelColumn README.
- Locale is read from `LocaleProvider` when available.
- Internally, values are normalized to 24-hour representation; 12-hour rendering only affects UI segments.
- `granularity='hour'` emits `HH:00` values.
- Min/max comparisons do not support midnight-wrapping ranges.
- A wheel controls its own drag (`data-hk-swipe-ignore`). A `Drawer` around it does not move when the finger drags the wheel past its first or last item.
- Wheel selection commits immediately on snap.
