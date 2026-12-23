---
title: DatePicker
description: A composable date picker pairing a segmented date input with a calendar popover, with locale-aware formatting and no-auto-correct validation.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import BirthDate from './demos/birth-date.svelte';
	import birthDateSource from './demos/birth-date.svelte?highlight';
	import Bounds from './demos/bounds.svelte';
	import boundsSource from './demos/bounds.svelte?highlight';
	import api from './api.json';
</script>

# DatePicker

This is a date picker that you assemble from parts. It puts a date input with segments together with a calendar in a popover. The user selects a date in the format `YYYY-MM-DD`.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`DatePicker.Root` holds the value and the open state. `DatePicker.Input` makes the segments for the locale. `DatePicker.Trigger` opens the popover. `DatePicker.Popover` contains a full calendar, and that calendar uses the same parts as the standalone `Calendar`.

```svelte
<script>
	import { DatePicker } from '@human-kit/ui/datepicker';
</script>

<DatePicker.Root>
	<DatePicker.Input aria-label="Date input">
		{#snippet children(segment)}
			<DatePicker.Segment {segment} />
		{/snippet}
	</DatePicker.Input>
	<DatePicker.Trigger />

	<DatePicker.Popover>
		<DatePicker.Calendar>
			<div>
				<DatePicker.TriggerPrevious />
				<DatePicker.Heading />
				<DatePicker.TriggerNext />
			</div>
			<DatePicker.Grid>
				<DatePicker.GridHeader />
				<DatePicker.GridBody />
			</DatePicker.Grid>
		</DatePicker.Calendar>
	</DatePicker.Popover>
</DatePicker.Root>
```

## Month and year

The calendar in the popover has the same view parts as the standalone `Calendar`. Add `DatePicker.ViewTrigger`, `DatePicker.YearGrid`, and `DatePicker.MonthGrid` to let the user select a year and a month, for example for a birth date. Read the page of the `Calendar` for the rules of the parts.

<Demo source={birthDateSource}><BirthDate /></Demo>

A press on a year or on a month never changes the value, and it never closes the popover. The first `Escape` goes back from the year list or from the month grid to the days. The next `Escape` closes the popover. The popover starts in the day view each time that it opens.

## Minimum and maximum

The `minValue` and `maxValue` props set the limits for the calendar and for the text that the user types. The component never corrects a date that is out of the limits. The input gets `aria-invalid` and `data-invalid`, and the value stays `null`. Thus the user sees the exact text that the user typed.

<Demo source={boundsSource}><Bounds /></Demo>

## Forms

Give `DatePicker.Input` a `name`. The form then sends the date as `YYYY-MM-DD`.

With `required` on the root, the browser refuses to send the form while the picker has no date. It shows its message at the input, and the focus goes to the first empty segment. A date that the limits refuse is a value, and it does not stop the form. Your own validation must examine it. A picker that is disabled or read-only never stops the form.

## Usage guidelines

- When your own code controls the state, use `value` with `onChange`. When the component controls the state, use `defaultValue`. The empty state is `null`.
- Use `open`, `defaultOpen`, and `onOpenChange` to control the popover. Use `closeOnSelect` to keep the popover open after a selection.
- The `isDateUnavailable` prop makes specified days unavailable in the input and in the calendar.
- `DatePicker.Popover` accepts the props of `Popover.Content`, for example `placement` (the default is `bottom-start`), `offset`, and `shouldFlip`. The popover hangs from the start edge of `DatePicker.Input`. If there is no input, it hangs from the trigger. Use `anchorRef` to choose another element.
- `DatePicker.Calendar` accepts the props of `Calendar.Root`. It does not accept the props that the root controls, for example `value`, `selectionMode`, and `disabled`.
- Put the picker in a `LocaleProvider` to localize the sequence of the segments, the placeholders, and the names in the calendar. The placeholders of an empty segment have the letters of the language, for example `dd/mm/aaaa` for `es-CO`. A language that has no letters in the package shows `dd`, `mm`, and `yyyy`.

## Accessibility

- The accessible name of each segment comes from the active locale.
- With `required`, each segment gets `aria-required`.
- When the segments make a full date that the picker rejects, `DatePicker.Input` gets `data-invalid`. Each segment gets `aria-invalid`. The picker rejects a date outside the limits and an unavailable date. The component shows the text of the user, and it never corrects the text.
- A disabled date in the calendar keeps the focus. Thus a screen reader can find it and announce it as disabled.
- When the popover opens, the focus goes to the day cell of the current date. If the user closes the popover with the keyboard, the focus goes back to the trigger.
- In the read-only mode, the calendar trigger is not in the DOM.

## API reference

<ApiReference api={api} />
