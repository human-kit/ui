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

## On a phone

On a phone, the panel can be a sheet at the bottom of the screen. The demos on this page do this. Put `DatePicker.Popover` in a `Drawer.Content` with `positioning={false}`, and give `DatePicker.Root` and `Drawer.Root` the same `bind:open` value. The drawer then gives the swipe, the focus trap, and the scroll lock. Set `role="group"` on the panel, because the drawer is the dialog.

```svelte
<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { DatePicker, Drawer } from '@human-kit/ui';

	const phone = new MediaQuery('(pointer: coarse) and (max-width: 40rem)');
	let open = $state(false);
	let trigger = $state<HTMLButtonElement | null>(null);
</script>

{#snippet panel()}
	<DatePicker.Calendar>...</DatePicker.Calendar>
{/snippet}

<DatePicker.Root bind:open openOnTouch>
	<DatePicker.Input aria-label="Date" />
	<DatePicker.Trigger bind:element={trigger} />
	{#if phone.current}
		<Drawer.Root bind:open triggerRef={trigger}>
			<Drawer.Portal>
				<Drawer.Overlay />
				<Drawer.Content>
					<Drawer.Title>Date</Drawer.Title>
					<Drawer.Close>Done</Drawer.Close>
					<DatePicker.Popover positioning={false} role="group">{@render panel()}</DatePicker.Popover>
				</Drawer.Content>
			</Drawer.Portal>
		</Drawer.Root>
	{:else}
		<DatePicker.Popover>{@render panel()}</DatePicker.Popover>
	{/if}
</DatePicker.Root>
```

Set `openOnTouch` on the root. A press of a finger on the input then opens the sheet, and the on-screen keyboard stays closed. A mouse, a hardware keyboard, and a screen reader continue to use the segments, so the user can always type the date.

The panel is closed when the page loads, so the page does not move when the browser finds the size of the screen. Give the `element` of the trigger to the `triggerRef` of the drawer. The focus then goes back to the trigger when the sheet closes.

## Minimum and maximum

The `minValue` and `maxValue` props set the limits for the calendar and for the text that the user types. The component never corrects a date that is out of the limits. The input gets `aria-invalid` and `data-invalid`, and the value stays `null`. Thus the user sees the exact text that the user typed.

<Demo source={boundsSource}><Bounds /></Demo>

## Forms

Give `DatePicker.Input` a `name`. The form then sends the date as `YYYY-MM-DD`.

With `required` on the root, the browser refuses to send the form while the picker has no date. It shows its message at the input, and the focus goes to the first empty segment. A date that the limits refuse is a value, and it does not stop the form. Your own validation must examine it. A picker that is disabled or read-only never stops the form.

## Right to left

In a right-to-left page, the segments are in the order of the text of the locale. In Hebrew the day is at the left, `14.12.2026`. In Arabic the day is at the right. The left and right arrow keys go to the segment at that side.

This order needs `display: flex` or `inline-flex` on `DatePicker.Input`. Separators of your own keep their place between the segments. A `dir` of your own on `DatePicker.Input` wins over the one of the page.

## Usage guidelines

- When your own code controls the state, use `value` with `onChange`. When the component controls the state, use `defaultValue`. The empty state is `null`.
- Use `open`, `defaultOpen`, and `onOpenChange` to control the popover. Use `closeOnSelect` to keep the popover open after a selection.
- The `isDateUnavailable` prop makes specified days unavailable in the input and in the calendar.
- `DatePicker.Popover` accepts the props of `Popover.Content`, for example `placement` (the default is `bottom-start`), `offset`, and `shouldFlip`. The popover hangs from `DatePicker.Input`. When the trigger is beside the input, the two together are the field. A `start` placement starts where the field starts, and an `end` placement ends where it ends. If there is no input, it hangs from the trigger. Use `anchorRef` to choose another element, for example the box with the border.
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
