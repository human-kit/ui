# TimePicker

## Description

`TimePicker` composes a segmented time input with a popover containing wheel-based spinbutton columns.

## Anatomy

- `TimePicker.Root`
- `TimePicker.Input`
- `TimePicker.Segment`
- `TimePicker.Trigger`
- `TimePicker.Popover`
- `TimePicker.Clock`
- `TimePicker.WheelColumn`
- `TimePicker.WheelItem`
- `TimePicker.Axis`

```svelte
<TimePicker.Root>
	<TimePicker.Input aria-label="Time input">
		{#snippet children(segment)}
			<TimePicker.Segment {segment} />
		{/snippet}
	</TimePicker.Input>
	<TimePicker.Trigger />

	<TimePicker.Popover>
		<TimePicker.Clock />
	</TimePicker.Popover>
</TimePicker.Root>
```

```svelte
<TimePicker.Popover>
	<TimePicker.Clock class="flex gap-2">
		{#snippet column(col)}
			<TimePicker.WheelColumn type={col.type} class="h-44 rounded-md">
				{#snippet children(option)}
					<TimePicker.WheelItem type={col.type} {option} class="..." />
				{/snippet}
			</TimePicker.WheelColumn>
		{/snippet}
	</TimePicker.Clock>
</TimePicker.Popover>
```

## Root API

- `value?: string | null` (`HH:mm` or `HH:mm:ss`)
- `defaultValue?: string | null` (`HH:mm` or `HH:mm:ss`)
- `onChange?: (value: string | null) => void`
- `minValue?: string`
- `maxValue?: string`
- `hourCycle?: 12 | 24`
- `granularity?: 'hour' | 'minute' | 'second'`
- `placeholderValue?: string`: the time that the wheels show while there is no value. It is never the value. The first change of a wheel takes the other units from it. Outside the limits, the nearest limit replaces it. It must be on the steps of the wheels.
- `hourStep?: number`
- `minuteStep?: number`
- `secondStep?: number`
- `disabled?: boolean`
- `readonly?: boolean`
- `required?: boolean`
- `open?: boolean`
- `defaultOpen?: boolean`
- `onOpenChange?: (open: boolean, details: { reason, event?, cancel(), isCanceled }) => void`
- `openOnTouch?: boolean` (default `false`)
- `openOnTouch`: a finger on the input opens the panel, and no segment gets the focus, thus the on-screen keyboard stays closed. A mouse, a hardware keyboard, and the press of a screen reader (it has no size) use the segments as before. Set it when the panel is a sheet in a `Drawer`. A disabled or read-only picker ignores it.
- `TimePicker.Trigger` has a bindable `element`. Give it to the `triggerRef` of a `Drawer`, thus the focus goes back to the trigger when the sheet closes.
- Null-first empty contract: when `value` and `defaultValue` are omitted, the empty state is `null`.
- `TimePicker.Input` exposes `aria-invalid` and `data-invalid` when the current segment draft is not committeable, or when the consumer passes `aria-invalid`.
- `TimePicker.Input` accepts `id` and `name`. Either one renders a hidden but focusable proxy input that carries them. Thus a `<label for>` reaches the segments, and a native form submit reads the committed value. The group keeps `${id}-group`. Autofill is not supported on the proxy (`autocomplete="off"`).
- `required`: a form refuses a submit while there is no time, as it does for an empty required `Select`. The message of the browser is at the input, and the focus goes to the first empty segment. Each segment gets `aria-required`. With `required`, the hidden input for the form is there also without `id` and `name`. A disabled or read-only picker never refuses a form. A text that is not a valid time is no value, and the form refuses it.

## Popover API

- `TimePicker.Popover` forwards `Popover.Content` props (for example `placement`, `offset`, `shouldFlip`, `boundaryElement`, `isNonModal`, and close behavior props).
- The following are controlled internally by `TimePicker` and are not accepted on `TimePicker.Popover`: `open`, `triggerRef`, `onOpenChange`, `id`.
- Defaults:
  - `placement` defaults to `bottom-start`, against the input. The anchor is as wide as the input and the trigger together, thus an `end` placement ends at the trigger. Without an input, the anchor is the trigger. `anchorRef` sets another anchor.
  - `aria-label` defaults to `Time picker`.
  - `initialFocus` defaults to the first wheel column (`role="spinbutton"`).

## Wheel API

- `TimePicker.WheelColumn` renders one wheel (`role="spinbutton"`) for one editable segment (`hour`, `minute`, `second`, or `dayPeriod`).
- `TimePicker.WheelItem` is headless: it renders one item (`data-wheel-item`) with state attributes (`data-selected`, `data-disabled`, `data-centered`) and leaves all visual styling to consumers.

## Clock API

- `TimePicker.Clock` resolves visible wheel columns from root state (`granularity`, `hourCycle`) in stable order: `hour → minute? → second? → dayPeriod?`.
- `class?: string` uses default layout (`flex gap-2`) when omitted.
- `column?: Snippet<[ClockColumnInfo]>` lets you make your own content for each column.
- `ClockColumnInfo` shape:
  - `type: 'hour' | 'minute' | 'second' | 'dayPeriod'`
  - `label?: string`

## Right to left

In a right-to-left page, the segments are in the order of the text of the locale. The hour stays at the left of the minutes, `9:30`, and the day period is at the left of the hour. The left and right arrow keys go to the segment at that side.

This order needs `display: flex` or `inline-flex` on `TimePicker.Input`. Separators of your own keep their place between the segments. A `dir` of your own on `TimePicker.Input` wins over the one of the page.

## Notes

- Locale is read from `LocaleProvider` when available.
- Internally, values are normalized to 24-hour representation; 12-hour rendering only affects UI segments.
- `granularity='hour'` emits `HH:00` values.
- A typed time that is out of `minValue`/`maxValue` stays as typed, is invalid, and publishes no value. A `value` or `defaultValue` that is out of the limits stays in its binding and is shown as invalid. Steps (arrows, Home, End) and the wheels stay inside the limits.
- Min/max comparisons do not support midnight-wrapping ranges (`minValue > maxValue` is treated as out-of-range).
- Wheel selection commits immediately on snap; popover close is controlled by standard popover interactions (escape, outside press, programmatic close).
