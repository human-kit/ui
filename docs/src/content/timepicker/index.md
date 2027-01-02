---
title: TimePicker
description: A composable time picker pairing a segmented time input with a popover of wheel-based spinbutton columns.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Bounds from './demos/bounds.svelte';
	import boundsSource from './demos/bounds.svelte?highlight';
	import TwelveHour from './demos/twelve-hour.svelte';
	import twelveHourSource from './demos/twelve-hour.svelte?highlight';
	import api from './api.json';
</script>

# TimePicker

This is a time picker that you assemble from parts. It puts a time input with segments together with a popover of wheel columns. Each value is an `HH:mm` string or an `HH:mm:ss` string. The empty state is `null`.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

`TimePicker.Root` holds the value and the open state. `TimePicker.Input` makes the segments for the locale. `TimePicker.Trigger` opens the popover. `TimePicker.Clock` calculates the wheel columns from the state of the root (`granularity` and `hourCycle`). The sequence is always the same: the hour, then the minute, then the second, then the day period. The `column` snippet changes each wheel. `TimePicker.Axis` draws a band across all of the columns, for example on the selected items. Put it inside `TimePicker.Clock`. If you give no `column` snippet, the component makes the default columns.

```svelte
<script>
	import { TimePicker } from '@human-kit/ui/timepicker';
</script>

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

## On a phone

On a phone, the panel can be a sheet at the bottom of the screen. The demos on this page do this. Put `TimePicker.Popover` in a `Drawer.Content` with `positioning={false}`, and give `TimePicker.Root` and `Drawer.Root` the same `bind:open` value. The drawer then gives the swipe, the focus trap, and the scroll lock. Set `role="group"` on the panel, because the drawer is the dialog.

```svelte
<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { TimePicker, Drawer } from '@human-kit/ui';

	const phone = new MediaQuery('(pointer: coarse) and (max-width: 40rem)');
	let open = $state(false);
	let trigger = $state<HTMLButtonElement | null>(null);
</script>

{#snippet panel()}
	<TimePicker.Clock>...</TimePicker.Clock>
{/snippet}

<TimePicker.Root bind:open openOnTouch>
	<TimePicker.Input aria-label="Time" />
	<TimePicker.Trigger bind:element={trigger} />
	{#if phone.current}
		<Drawer.Root bind:open triggerRef={trigger}>
			<Drawer.Portal>
				<Drawer.Overlay />
				<Drawer.Content>
					<Drawer.Title>Time</Drawer.Title>
					<Drawer.Close>Done</Drawer.Close>
					<TimePicker.Popover positioning={false} role="group">{@render panel()}</TimePicker.Popover>
				</Drawer.Content>
			</Drawer.Portal>
		</Drawer.Root>
	{:else}
		<TimePicker.Popover>{@render panel()}</TimePicker.Popover>
	{/if}
</TimePicker.Root>
```

Set `openOnTouch` on the root. A press of a finger on the input then opens the sheet, and the on-screen keyboard stays closed. A mouse, a hardware keyboard, and a screen reader continue to use the segments, so the user can always type the time.

The panel is closed when the page loads, so the page does not move when the browser finds the size of the screen. Give the `element` of the trigger to the `triggerRef` of the drawer. The focus then goes back to the trigger when the sheet closes.

The wheels always show a time, also while the value is `null`. Use `placeholderValue` to select that time. It is not the value: a sheet that closes with no change leaves the picker empty. The first change of a wheel takes the other units from it. In your `Done` button, set the value to the same time if it is `null`, because the user sees that time. A drag on a wheel turns the wheel, and it never moves the sheet.

## Minimum and maximum

The `minValue` and `maxValue` props set the limits for the text that the user types and for the wheels. The component shows a wheel item that is out of the limits with `data-disabled`. If the user types a time that is out of the limits, the input becomes invalid. Its segments get `aria-invalid` and the component publishes no value. The component does not correct the time. The arrow keys, the `Home` key, the `End` key, and the wheels stay in the limits.

A time that your application sets can be out of the limits. The component shows it, marks it invalid, and keeps it in your `value` binding. It does not call `onChange`. A range that goes through midnight is not possible.

<Demo source={boundsSource}><Bounds /></Demo>

## 12-hour cycle

Set `hourCycle={12}` to add an AM/PM segment and a day-period wheel column. In the code, the value is always a 24-hour string. The 12-hour cycle changes only the parts that the user sees.

<Demo source={twelveHourSource}><TwelveHour /></Demo>

## Forms

Give `TimePicker.Input` a `name`. The form then sends the time as `HH:mm`, or as `HH:mm:ss` with seconds.

With `required` on the root, the browser refuses to send the form while the picker has no time. It shows its message at the input, and the focus goes to the first empty segment. A text that is not a valid time is no value, and it stops the form. A picker that is disabled or read-only never stops the form.

## Right to left

In a right-to-left page, the segments are in the order of the text of the locale. The hour stays at the left of the minutes, `9:30`, and the day period is at the left of the hour. The left and right arrow keys go to the segment at that side.

This order needs `display: flex` or `inline-flex` on `TimePicker.Input`. Separators of your own keep their place between the segments. A `dir` of your own on `TimePicker.Input` wins over the one of the page.

## Usage guidelines

- When your own code controls the state, use `value` with `onChange`. When the component controls the state, use `defaultValue`. The empty state is `null`.
- The `granularity` prop sets the units that the user can edit: `'hour'`, `'minute'` (the default), or `'second'`. With `granularity="hour"`, the value is `HH:00`.
- Use `hourStep`, `minuteStep`, and `secondStep` to limit the values to given increments.
- Use `open`, `defaultOpen`, and `onOpenChange` to control the popover. When a wheel stops on a value, the component immediately makes that value the new value.
- `TimePicker.Popover` accepts the props of `Popover.Content`, for example `placement` (the default is `bottom-start`), `offset`, and `shouldFlip`. The popover hangs from `TimePicker.Input`. When the trigger is beside the input, the two together are the field. A `start` placement starts where the field starts, and an `end` placement ends where it ends. If there is no input, it hangs from the trigger. Use `anchorRef` to choose another element, for example the box with the border.
- Put the picker in a `LocaleProvider` to localize the sequence of the segments, the day-period names, and the default hour cycle.

## Accessibility

- The accessible name of each segment comes from the active locale.
- With `required`, each segment gets `aria-required`.
- `TimePicker.Input` gets `aria-invalid` and `data-invalid` when the segments do not make a valid time.
- Each wheel column has `role="spinbutton"` with `aria-valuenow`, `aria-valuetext`, `aria-valuemin`, and `aria-valuemax`.
- In the popover, the `ArrowUp` key and the `ArrowDown` key change the column with the focus. The `ArrowLeft` key and the `ArrowRight` key move the focus between the columns. The `Home` key and the `End` key move to the first value and to the last value of the column.
- When the popover opens, the focus goes to the first wheel column. The `Escape` key and a press outside the popover close it.

## API reference

<ApiReference api={api} />
