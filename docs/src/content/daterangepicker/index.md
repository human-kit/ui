---
title: DateRangePicker
description: A composable date range picker pairing two segmented date inputs with a range calendar popover.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Bounds from './demos/bounds.svelte';
	import boundsSource from './demos/bounds.svelte?highlight';
	import api from './api.json';
</script>

# DateRangePicker

This is a date range picker that you assemble from parts. It has two date inputs with segments: one for the start and one for the end. A range calendar goes with them, in a popover. The value is a `{ start, end }` pair of `YYYY-MM-DD` strings. While the range is empty or incomplete, the value is `null`.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`DateRangePicker.Root` holds the range value and the open state. Two `DateRangePicker.Input` parts make the segments for the locale: one has `part="start"` and one has `part="end"`. `DateRangePicker.Popover` contains a calendar in the range mode, and that calendar uses the same parts as the standalone `Calendar`.

```svelte
<script>
	import { DateRangePicker } from '@human-kit/ui/daterangepicker';
</script>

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

## Month and year

The range calendar has the same view parts as the standalone `Calendar`: `DateRangePicker.ViewTrigger`, `DateRangePicker.YearGrid`, and `DateRangePicker.MonthGrid`. The user can select a year and a month to reach a range far away. The view never changes the range or the range that is in progress, and it never closes the popover. The first `Escape` goes back to the days, and the next `Escape` closes the popover. Read the page of the `Calendar` for the markup.

## On a phone

On a phone, the panel can be a sheet at the bottom of the screen. The demos on this page do this. Put `DateRangePicker.Popover` in a `Drawer.Content` with `positioning={false}`, and give `DateRangePicker.Root` and `Drawer.Root` the same `bind:open` value. The drawer then gives the swipe, the focus trap, and the scroll lock. Set `role="group"` on the panel, because the drawer is the dialog.

```svelte
<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { DateRangePicker, Drawer } from '@human-kit/ui';

	const phone = new MediaQuery('(pointer: coarse) and (max-width: 40rem)');
	let open = $state(false);
	let trigger = $state<HTMLButtonElement | null>(null);
</script>

{#snippet panel()}
	<DateRangePicker.Calendar>...</DateRangePicker.Calendar>
{/snippet}

<DateRangePicker.Root bind:open openOnTouch closeOnSelect={!phone.current}>
	<DateRangePicker.Input part="start" aria-label="Start date" />
	<DateRangePicker.Input part="end" aria-label="End date" />
	<DateRangePicker.Trigger bind:element={trigger} />
	{#if phone.current}
		<Drawer.Root bind:open triggerRef={trigger}>
			<Drawer.Portal>
				<Drawer.Overlay />
				<Drawer.Content>
					<Drawer.Title>Dates</Drawer.Title>
					<Drawer.Close>Done</Drawer.Close>
					<DateRangePicker.Popover positioning={false} role="group">{@render panel()}</DateRangePicker.Popover>
				</Drawer.Content>
			</Drawer.Portal>
		</Drawer.Root>
	{:else}
		<DateRangePicker.Popover>{@render panel()}</DateRangePicker.Popover>
	{/if}
</DateRangePicker.Root>
```

Set `openOnTouch` on the root. A press of a finger on the input then opens the sheet, and the on-screen keyboard stays closed. A mouse, a hardware keyboard, and a screen reader continue to use the segments, so the user can always type the dates.

The panel is closed when the page loads, so the page does not move when the browser finds the size of the screen. Give the `element` of the trigger to the `triggerRef` of the drawer. The focus then goes back to the trigger when the sheet closes.

The sheet covers the input, so show the two dates in the sheet. The `children` snippet of `DateRangePicker.Calendar` gets `range` and `isPickingEnd`. `range` has the dates while the user selects them. `isPickingEnd` is `true` while the range waits for its last day. Disable the `Done` button during that time, because a start with no end is not a value. With `closeOnSelect={false}`, the user can examine the range before the sheet closes.

## Minimum and maximum

The `minValue` and `maxValue` props set the limits for the calendar and for the text that the user types. If you give no `children` snippet, `DateRangePicker.Input` makes its segments with the default styles. This demo shows that.

<Demo source={boundsSource}><Bounds /></Demo>

## Forms

Give each `DateRangePicker.Input` a `name`. The form then sends the two dates as `YYYY-MM-DD`.

With `required` on the root, the browser refuses to send the form while the picker has no range. It shows its message at the input, and the focus goes to the first empty segment. If only one of the two dates is there, the message is at the other input. A picker that is disabled or read-only never stops the form.

## Right to left

In a right-to-left page, the segments are in the order of the text of the locale. In Hebrew the day is at the left, `14.12.2026`. In Arabic the day is at the right. The left and right arrow keys go to the segment at that side.

This order needs `display: flex` or `inline-flex` on `DateRangePicker.Input`. Separators of your own keep their place between the segments. A `dir` of your own on `DateRangePicker.Input` wins over the one of the page.

## Usage guidelines

- When your own code controls the state, use `value` with `onChange`. When the component controls the state, use `defaultValue`. The value is a `{ start, end }` pair, and the empty state is `null`.
- Always make one input with `part="start"` and one input with `part="end"`. Give the same `part` value to their segments.
- Use `open`, `defaultOpen`, and `onOpenChange` to control the popover. Use `closeOnSelect` to keep the popover open after the range is complete.
- The `isDateUnavailable` prop makes specified days unavailable in the inputs and in the calendar.
- Give the field a fixed width. The segments change their text while the user types, for example `mm` becomes `12`. A field that fits its text then changes its width and moves. A font with tabular numbers (`tabular-nums`) keeps the digits at the same width.
- `DateRangePicker.Popover` accepts the props of `Popover.Content`, for example `placement` (the default is `bottom-start`), `offset`, and `shouldFlip`. The popover hangs from the `DateRangePicker.Input` that has `part="start"`. The two inputs and the trigger in one row are the field. A `start` placement starts where the field starts, and an `end` placement ends where it ends. If there is no start input, it hangs from the trigger. Use `anchorRef` to choose another element, for example the box with the border.
- Set `visibleMonths` on `DateRangePicker.Calendar` to show more than one month. More than one month makes the range selection easier.
- Put the picker in a `LocaleProvider` to localize the sequence of the segments, the placeholders, and the names in the calendar. The placeholders of an empty segment have the letters of the language, for example `dd/mm/aaaa` for `es-CO`. A language that has no letters in the package shows `dd`, `mm`, and `yyyy`.

## Accessibility

- Give each input its own accessible name, for example `aria-label="Start date"` and `aria-label="End date"`.
- The accessible name of each segment comes from the active locale.
- With `required`, each segment gets `aria-required`.
- Each input gets `aria-invalid` and `data-invalid` when its segments do not make a valid date. The component shows the text of the user, and it never corrects the text. If the end is before the start, both inputs are invalid and the component publishes no value. It does not swap the two dates.
- A disabled date in the calendar keeps the focus. Thus a screen reader can find it and announce it as disabled.
- In the range calendar, the first selection starts the range. The arrow keys make the range longer or shorter. The `Enter` key and the `Space` key complete the range.

## API reference

<ApiReference api={api} />
