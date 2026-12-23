# DateRangePicker

## Description

`DateRangePicker` composes two segmented date inputs — start and end — with a popover hosting a range calendar. The committed value is a `{ start, end }` pair of `YYYY-MM-DD` strings, or `null` while the range is empty or incomplete.

## Anatomy

- `DateRangePicker.Root`
- `DateRangePicker.Input` (one with `part="start"`, one with `part="end"`)
- `DateRangePicker.Segment`
- `DateRangePicker.Trigger`
- `DateRangePicker.Popover`
- `DateRangePicker.Calendar`
- `DateRangePicker.TriggerPrevious`
- `DateRangePicker.Heading`
- `DateRangePicker.TriggerNext`
- `DateRangePicker.Grid`
- `DateRangePicker.GridHeader`
- `DateRangePicker.HeaderCell`
- `DateRangePicker.GridBody`
- `DateRangePicker.BodyCell`
- `DateRangePicker.ViewTrigger` (optional)
- `DateRangePicker.YearGrid` (optional)
- `DateRangePicker.MonthGrid` (optional)

```svelte
<DateRangePicker.Root>
	<DateRangePicker.Input part="start" aria-label="Start date">
		{#snippet children(segment)}
			<DateRangePicker.Segment part="start" {segment} />
		{/snippet}
	</DateRangePicker.Input>
	<DateRangePicker.Input part="end" aria-label="End date">
		{#snippet children(segment)}
			<DateRangePicker.Segment part="end" {segment} />
		{/snippet}
	</DateRangePicker.Input>
	<DateRangePicker.Trigger />

	<DateRangePicker.Popover>
		<DateRangePicker.Calendar>
			<div>
				<DateRangePicker.TriggerPrevious />
				<DateRangePicker.Heading />
				<DateRangePicker.TriggerNext />
			</div>
			<DateRangePicker.Grid>
				<DateRangePicker.GridHeader />
				<DateRangePicker.GridBody />
			</DateRangePicker.Grid>
		</DateRangePicker.Calendar>
	</DateRangePicker.Popover>
</DateRangePicker.Root>
```

## Usage guidelines

- Use `value` and `onChange` when your own code controls the state. Use `defaultValue` when the component controls it. The value is a `{ start, end }` pair, and the empty state is `null`. `DatePicker` uses the same contract.
- Always render one input with `part="start"` and one with `part="end"`, and pass the same `part` to their segments.
- Use `open` / `defaultOpen` / `onOpenChange` to control the popover, and `closeOnSelect` to keep it open after the range is confirmed.
- Use `minValue` / `maxValue` (`YYYY-MM-DD`) to constrain both the calendar and the typed inputs, and `isDateUnavailable` to mark specific days as non-selectable.
- `required`: a form refuses a submit while there is no range, as it does for an empty required `Select`. The message of the browser is at the input, and the focus goes to the first empty segment. Each segment gets `aria-required`. With `required`, the hidden input for the form is there also without `id` and `name`. A disabled or read-only picker never refuses a form. With only one of the two dates, the message is at the other input.
- Set `visibleMonths` on `DateRangePicker.Calendar` to show more than one month, which makes range selection easier.
- `DateRangePicker.Popover` forwards `Popover.Content` props (`placement`, `offset`, `shouldFlip`, …). `placement` defaults to `bottom-start`, against the start input. `anchorRef` sets another anchor. The component controls `open`, `triggerRef`, `onOpenChange`, and `id` itself.
- `DateRangePicker.Calendar` forwards `Calendar.Root` props except those controlled by `DateRangePicker.Root` (`selectionMode`, `value`, `defaultValue`, `onChange`, `disabled`, `readonly`, `isDateUnavailable`).

## Accessibility

- Give each input its own accessible name (for example `aria-label="Start date"` and `aria-label="End date"`).
- Segment accessible names are resolved automatically from the active locale.
- Each input has its own validity. The text in the segments of one input can be an invalid date. Those segments then get `aria-invalid`, and assistive technology announces it on the spinbuttons. The input group gets `data-invalid`, for the styles. Empty text is never invalid. The component shows the text of the user and never corrects it. The DatePicker README has the same contract.
- A disabled date in the calendar keeps the focus. Thus a screen reader can find it and announce it as disabled.
- In the range calendar, the first selection starts the range, arrow keys extend the preview, and `Enter` or `Space` confirms it.

## Notes

- Locale is read from `LocaleProvider` when available.
- Shares the segmented-input engine, popover composition, and focus behavior decisions with `DatePicker` (see `../datepicker/README.md` and `FOCUS_STATE_CONTRACT.md`).
