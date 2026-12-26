---
title: Scheduler
description: An accessible event calendar for Svelte with day, week, month and agenda views. Drag, resize and create events with a mouse, a finger or the keyboard, with resources, blocked ranges and real time zones.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Overlap from './demos/overlap.svelte';
	import overlapSource from './demos/overlap.svelte?highlight';
	import Resources from './demos/resources.svelte';
	import resourcesSource from './demos/resources.svelte?highlight';
	import api from './api.json';
</script>

# Scheduler

`Scheduler` is an event calendar with a day, a week, a month and an agenda view. The user moves, resizes and creates events with a mouse, a finger or the keyboard.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

Put the views that you want in the root. Each view draws only when it is the `view` of the root, thus you need no condition.

```svelte
<script>
	import { Scheduler } from '@human-kit/ui';

	let events = $state.raw([
		{
			id: 1,
			title: 'Team sync',
			start: '2026-03-09T14:00:00Z',
			end: '2026-03-09T15:00:00Z'
		}
	]);
	let view = $state('week');
</script>

<Scheduler.Root bind:events bind:view timeZone="America/Bogota">
	<Scheduler.TriggerPrevious />
	<Scheduler.TriggerToday />
	<Scheduler.TriggerNext />
	<Scheduler.Heading />

	<Scheduler.TimeGrid class="h-96" />
	<Scheduler.MonthGrid />
	<Scheduler.Agenda />

	{#snippet event(item)}
		<Scheduler.Event {item} class="bg-blue-100">{item.event.title}</Scheduler.Event>
	{/snippet}
</Scheduler.Root>
```

- `Scheduler.Root` holds the events, the date and the view.
- `Scheduler.TimeGrid` is the day view and the week view. Give it a height: it scrolls.
- `Scheduler.MonthGrid` is the month view, and `Scheduler.Agenda` is the list.
- `Scheduler.Event` is one event. The `event` snippet of the root gives its look in each view.
- `Scheduler.Heading`, `Scheduler.TriggerPrevious`, `Scheduler.TriggerNext` and `Scheduler.TriggerToday` are optional.

## Events

An event has an `id`, a `start` and an `end`. Other fields are yours, and you get them back in each callback and snippet.

- **With a time.** Give a date and a time with its zone: `2026-03-09T14:00:00Z` or `2026-03-09T09:00:00-05:00`.
- **For full days.** Give two dates: `2026-03-09`. The `end` is the last day of the event.

A time without a zone, such as `2026-03-09T09:00:00`, throws an error. It is a different moment on each computer, thus the component does not guess.

Hold a long list in `$state.raw`. The component makes a new array for each change, and it reads only the events of the dates on the screen again.

## Time zones

`timeZone` is the zone of the screen. Each date that you get in a callback has the offset of this zone. Without the prop, the component uses the zone of the browser.

A server does not know the zone of the user. Give `timeZone` for a page that a server renders, or the events come after the page starts.

A day can have 23 or 25 hours. The grid always shows the 24 hours of a clock on the wall, and `data-scheduler-clock-change` marks the hour that goes or comes back. An event keeps its exact length when it moves over such a day.

An event of full days has no zone. It stays on its dates in each zone.

## Changes

With `bind:events`, the component writes each change for you. Use these props to control the changes:

- `canChange` runs while the user drags. Return `false` for a bad place. The preview gets `data-invalid`, and the drop does nothing.
- `onEventChange` runs on the drop. Return `false` to refuse the change.
- `onEventChange` can return a promise, for example a save on your server. The event stays at its new place with `data-pending`, and it goes back when the promise fails or gives `false`.
- `controlledEvents` is for a state that you hold. The component writes nothing.

```svelte
<Scheduler.Root
	bind:events
	onEventChange={async ({ event, start, end }) => {
		const response = await fetch(`/events/${event.id}`, {
			method: 'PATCH',
			body: JSON.stringify({ start, end })
		});
		return response.ok;
	}}
>
```

The user cannot select empty time until you give `onCreate`. Add the event to your data in it, or open a form first.

Give `readonly` to stop all of the changes, or `disabled` to one event. The user can still press an event.

## Resources

Give `resources` for the people, rooms or machines. Each one gets its own columns, and `resourceId` puts an event in them. An event without a `resourceId` shows in each resource.

`ranges` puts a color behind the events, and the user cannot put an event there. Give `blocked: false` for a color only.

<Demo source={resourcesSource}><Resources /></Demo>

Set `--scheduler-column-width` to give each column a smallest width. The grid then scrolls to the side, and the hours stay in place. The first demo and this one use it on a small screen.

A grid that scrolls to the side shows the date of the root at its start. This is true when the page opens, and after each change of the date or the view. A user who scrolls keeps the place.

Use the width of the root to size the columns, thus the same page works on each screen. For one day at a time, give `calc(100cqw - var(--scheduler-axis-width) - 1.5rem)` to `--scheduler-column-width`. The rest of the next day stays at the edge, and it tells the user that the grid scrolls. A script that sets the `view` or `days` after the page opens makes the page jump, and it cannot run on the server.

For a swipe that stops at the start of a day, give the grid `scroll-snap-type: x mandatory` and `scroll-padding-inline-start: var(--scheduler-axis-width)`. Give each column `scroll-snap-align: start`. The first demo does this on a small screen. While you drag, the scroll snap is off, thus the grid can scroll at its edges. After the drag, the grid moves smoothly to a snap position.

The grid scrolls while a drag stays near one of its edges. It starts after the pointer goes toward that edge, thus a press near an edge does not scroll. It scrolls only in a direction that can change the event. New hours scroll the grid up and down, not to the side. A resize of the hours scrolls to the side only after the pointer goes to another day.

## Dates and hours

- `days` sets the number of days in the week view. Seven days start at the first day of the week. Use `days={3}` on a small screen.
- `hiddenWeekdays` hides days, such as `['sat', 'sun']`.
- `firstDayOfWeek` comes from the locale when you do not give it.
- `dayStart` and `dayEnd` set the hours of the grid. `scrollTime` of the time grid sets the hour at the top.
- `slotMinutes` sets the lines of the grid, and `snapMinutes` sets the step of a drag.
- `onRangeChange` gives the first and the last date on the screen. Load your events there.

On a page that the server renders, the time grid writes a small inline script. It scrolls the grid to `scrollTime` and to the date of the root before the first paint. A strict `Content-Security-Policy` blocks this script, and nothing fails: the grid then scrolls when the page hydrates, and the page moves one time.

The language of the dates and of the texts is the locale of `LocaleProvider`.

## Styling

Each part is plain. The root takes `classes`, an object with one key for each element that the scheduler makes. You can also use the data attributes.

```svelte
<Scheduler.Root classes={{ header: 'bg-white', slot: 'border-t', now: 'h-0.5 bg-red-500' }}>
```

| Key              | Element                                                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `event`          | Each event, together with the class of `Scheduler.Event`.                                                                      |
| `eventTitle`     | The title in an event without your own content.                                                                                |
| `eventTime`      | The time in an event without your own content.                                                                                 |
| `resizeHandle`   | The two edges that resize an event. An event has them only while a mouse or a pen is over it, or while its handles are active. |
| `header`         | The box that stays at the top of the time grid. Give it a background.                                                          |
| `columnHeader`   | The header of a column of the time grid.                                                                                       |
| `resourceHeader` | The header of a resource.                                                                                                      |
| `allDayRow`      | The row of the events that take full days.                                                                                     |
| `allDayCell`     | One day of that row.                                                                                                           |
| `allDayLabel`    | The label of that row. It stays at the side, thus give it a background.                                                        |
| `axis`           | The column of the hours, and the corner above it. It stays at the side, thus give it a background.                             |
| `timeLabel`      | The label of an hour.                                                                                                          |
| `slot`           | A line of the time grid, across all of the columns.                                                                            |
| `column`         | A column of the time grid.                                                                                                     |
| `range`          | A range of `ranges`.                                                                                                           |
| `clockChange`    | The hour that goes or comes back when the clock changes.                                                                       |
| `now`            | The line of the current time.                                                                                                  |
| `nowLabel`       | The label of the current time, with `nowLabel` of the time grid.                                                               |
| `hover`          | The empty slot under the pointer, with `onCreate`.                                                                             |
| `selection`      | The empty time that the user selects.                                                                                          |
| `weekdays`       | The row of the names of the days in the month view.                                                                            |
| `weekday`        | The name of a day of the week.                                                                                                 |
| `week`           | The row of a week in the month view.                                                                                           |
| `day`            | A day of the month view.                                                                                                       |
| `dayLabel`       | The number of a day.                                                                                                           |
| `more`           | The button for the events that do not fit.                                                                                     |
| `agendaDay`      | A day of the agenda.                                                                                                           |
| `agendaHeader`   | The header of a day of the agenda.                                                                                             |

A change of one key changes only its elements. `event` joins the class of `Scheduler.Event`, and the two apply.

A `slot` goes across all of the columns. For the cell under the pointer, use `hover`.

These CSS variables set the sizes:

| Variable                       | Default                | Size                                                                                                                                                                                                                                                                     |
| ------------------------------ | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `--scheduler-slot-height`      | `1.5rem`               | The height of one slot in the time grid.                                                                                                                                                                                                                                 |
| `--scheduler-axis-width`       | `4rem`                 | The width of the column of hours.                                                                                                                                                                                                                                        |
| `--scheduler-column-width`     | `0rem`                 | The smallest width of a day in the time grid.                                                                                                                                                                                                                            |
| `--scheduler-event-height`     | `1.5rem`               | The height of an event in the month view and the all-day row.                                                                                                                                                                                                            |
| `--scheduler-day-label-height` | `2rem`                 | The room for the number of a day in the month view.                                                                                                                                                                                                                      |
| `--scheduler-event-gap`        | `1px`                  | The space between two events, at their side and at the end of an event in the time grid.                                                                                                                                                                                 |
| `--scheduler-resize-size`      | `0.375rem` or `0.5rem` | The size of the edge that resizes an event. The smaller size is for the top and the bottom of a block. A bar across days uses the larger size. Your value applies to the two. An edge is a quarter of the event at the most, thus a short event keeps a part to move it. |

The time grid sets `--scheduler-header-height`: the height of the box that stays at the top. Use it for a line or a shadow below that box.

The browser measures this height, thus the page of a server does not have it. Give a fallback near the real height:

```css
.header-edge {
	top: var(--scheduler-header-height, 3.5rem);
}
```

### Events at the same time

The time grid puts events at the same time side by side, with equal widths. Each event has three CSS variables that tell its place:

| Variable                    | Value                                                        |
| --------------------------- | ------------------------------------------------------------ |
| `--scheduler-event-column`  | The number of the column of the event. The first one is `0`. |
| `--scheduler-event-columns` | The number of columns at that time.                          |
| `--scheduler-event-span`    | The number of columns that the event takes.                  |

Set two variables in the class of the event to put it at a different place:

| Variable                  | Default                                                                            |
| ------------------------- | ---------------------------------------------------------------------------------- |
| `--scheduler-event-inset` | The space before the event: `column / columns`.                                    |
| `--scheduler-event-width` | The width: `span / columns`, less the gap. Use `auto` to go to the end of the day. |

On a phone, equal columns are too narrow for a title. This style puts each event partly over the one before it:

```css
.event {
	--scheduler-event-inset: calc(
		55% * var(--scheduler-event-column) / max(var(--scheduler-event-columns) - 1, 1)
	);
	--scheduler-event-width: auto;
	z-index: var(--scheduler-event-column);
	box-shadow: 0 0 0 1px white;
}

.event:is(:active, :focus-visible, [data-dragging], [data-preview]) {
	z-index: 20;
}
```

<Demo source={overlapSource}><Overlap /></Demo>

- Set the two variables on the event, and not on an element around it. They read the place of the event.
- Use `z-index` with the column. An event can start later and have a column before the others.
- A high `z-index` does not put an event over the header or over the hours. The line of the current time is in the same column as the events, thus give it a `z-index` too.
- The event of a drag and the empty time that the user selects have one column. Thus they take the full width with the same class.
- The month view, the all-day row and the agenda do not use these variables.

### A card that follows its room

Each event of the time grid is a size container with the name `scheduler-event`. A container query in your CSS can then change the content of a card with its width and its height. Show less when there is less room:

```css
/* A short event: the title only. */
@container scheduler-event (height < 2.25rem) {
	.time {
		display: none;
	}
}
/* A narrow card: the start time, and not the whole range. */
@container scheduler-event (width < 6.5rem) {
	.range {
		display: none;
	}
}
```

The first demo does this, and it lets a long title use two lines. Do not use `overflow: hidden` on the event itself when it has an active edge, because the edge goes 0.5rem outside of the event. Let the title and the time clip themselves with `truncate`.

Events that touch keep a gap of `--scheduler-event-gap` between them. While the user drags an event, show the new time in a label that is bigger than the card, such as the demo does. A card that is small can then not hide it.

### The edges of an event

The edges that resize an event (`data-scheduler-resize`) exist only for one event at a time. This is the event under a mouse or a pen, or the event with active handles. A page with many events builds none of them until the pointer comes, thus it loads faster. A press on an edge always works. This is true also when the pointer did not move before the press, for example when a view opens under it. A pen that touches the screen with no hover before it acts as a finger.

CSS that selects `[data-scheduler-resize]` shows only for that event. The edge has no look of its own: it is only the place that takes the press. For a grip that is always on the screen, use a pseudo-element of the event. Each event that the user can resize has `data-resizable`. `data-continues-before` and `data-continues-after` tell which edge the event does not have:

```css
/* A grip at the bottom of a block in the day and week views. */
[data-scheduler-event][data-resizable]:not([data-bar]):not([data-continues-after])::after {
	content: '';
	position: absolute;
	inset-inline: 0;
	bottom: 2px;
	margin-inline: auto;
	width: 1.5rem;
	height: 3px;
	border-radius: 2px;
	background: currentColor;
	opacity: 0.4;
	pointer-events: none;
}

/* A grip at the end of a bar over several days. */
[data-scheduler-event][data-resizable][data-bar]:not([data-continues-after])::after {
	content: '';
	position: absolute;
	inset-inline-end: 2px;
	top: 0;
	bottom: 0;
	margin-block: auto;
	width: 3px;
	height: 1rem;
	border-radius: 2px;
	background: currentColor;
	opacity: 0.4;
	pointer-events: none;
}
```

### The handles for a finger

A swipe that starts on the edge of an event scrolls the grid, as it does anywhere else. A tap on the event, or a press that starts a drag, sets `data-handles-active` on it. The edges of the event then resize it at once, and they stop a scroll.

An active edge takes 1.5rem of the event at the most, and a third of it at the most. The two edges leave 24 px of the event free to move it, or all of a shorter event. Each edge also goes 0.5rem outside of the event, and farther on a short event, thus a finger can hit it. A press on a different place, or `Escape`, removes the attribute.

Use the attribute to show a grip on the line of the event. Do not paint all of the edge. It is larger than the line, and a band of color over the event looks like a second event. The demos draw a circle of 0.875rem. The edge goes outside of the event, thus the grip is 1px from the outer side of it:

```css
[data-scheduler-event][data-handles-active] [data-scheduler-resize]::after {
	content: '';
	position: absolute;
	left: 50%;
	translate: -50% 0;
	width: 0.875rem;
	height: 0.875rem;
	border: 2px solid rgb(37 99 235);
	border-radius: 9999px;
	background: white;
	pointer-events: none;
}
[data-scheduler-resize='start']::after {
	top: 1px;
}
[data-scheduler-resize='end']::after {
	bottom: 1px;
}
```

The handles of an active event have `z-index: 1000` in the day and week views. Thus its edges stay over the events near it, also when your CSS puts events over one another. The body of the event keeps its own order, thus an event that is over it stays visible and can be pressed.

The mouse and the keyboard do not use the attribute.

### The press

An event has `data-pressed` from the moment that a finger, a mouse or a pen goes down on it until it goes up. A finger has no hover, thus use it for the feedback of a touch. A touch that becomes a scroll ends the press at once.

### The dates in the heading

`Scheduler.Heading` writes the dates in the form that fits the view. Give `format` for a different form, for each view: it takes the options of `Intl.DateTimeFormat`. A short form keeps the heading on one line in a small box:

```svelte
<Scheduler.Heading
	format={{
		day: { weekday: 'short', month: 'short', day: 'numeric' },
		week: { month: 'short', day: 'numeric' }
	}}
/>
```

### The number of a day

The number of a day in the month view is at least 1.5rem wide and high, thus a finger can tap it. On a screen with a finger, make it larger in your class, and give `--scheduler-day-label-height` a larger value for the room above the events. The first demo uses 2.5rem for a finger.

### The empty time under the pointer

With `onCreate`, the slot under a mouse or a pen shows the `hover` class. It is the slot that a click creates. In the month view and in the all-day row, use the `:hover` style of `day` and `allDayCell`.

### The time of an event

`item.timeText` is short. When an event goes over midnight, the side on a different day has its weekday: `10:00 PM – Thu 6:00 AM` on Wednesday, and `Wed 10:00 PM – 6:00 AM` on Thursday. A day that is a week away has its date. The accessible name always has the two full days.

A narrow event has no room for the whole time. Each event of the time grid is a size container with the name `scheduler-event`. Use a container query to show only the start time when it is narrow, and no time when it is short or very narrow. Then no time is cut in the middle of a letter. The demos do this.

### The current time

Give `nowLabel` to the time grid to show the current time on the column of the hours. It is in the zone of the scheduler and in the language of `LocaleProvider`, or in English without it. Give a snippet for your own content.

### The animation of a drop

An event that the user drops at a new place gets `data-dropped`. It keeps the attribute until its CSS animations end, thus you need no timer.

```css
[data-scheduler-event][data-dropped] {
	animation: land 200ms ease-out;
}
```

## Usage guidelines

- Give `title` to each event. A screen reader reads it with the day and the time.
- Use `onEventPress` to open the details of an event. It gives you the element, for example to anchor a [Popover](/docs/popover).
- Put no button in an event when you can put it in the details. A button in a small event is hard to press.
- Do not show the change of a server as final before it is final. Return the promise from `onEventChange`.

## Accessibility

- All of the events are one tab stop. The arrow keys go to the next event. In the day and week views and in the agenda, `Home` and `End` go to the first and the last event of the same day. In the month view, they go to the first and the last day of the same week.
- `Page Up` and `Page Down` go to a different day, week or month.
- `Enter` opens an event. `Space` picks it up. The arrow keys then move it, and `Shift` with the arrow keys changes its end. `Space` drops the event, and `Escape` cancels.
- `Page Up` and `Page Down` move a picked up event to a different page.
- With `onCreate`, the empty time of the time grid is a second tab stop. The arrow keys move it, `Shift` with the arrow keys selects more, and `Enter` creates the event.
- The month view is a grid. The arrow keys go to a day, and the down key goes through the events of the day first. With `onCreate`, `Enter` or `Space` on an empty day creates an event on that day. Without `onCreate`, they open the day view.
- A screen reader hears each move, each drop and each refused change.
- A drop 96px or more outside of the view cancels the change. The preview shows `data-invalid` while the pointer is there. A drop that is less than 96px outside goes to the nearest day and time. Above the hours, in the header, it goes to the all-day row.
- A finger drags an event after a short press. A swipe before that scrolls the page.
- A finger that stays on an event and lifts with no move is a tap. It gives `onEventPress` and drags nothing.
- The views set `touch-action: manipulation`: a double tap does not zoom the page, and a swipe still scrolls. A finger cannot select the text of an event that the user can change. A long press does not open the menu of the system.
- A tap, or a press that starts a drag, selects the event, and its edges then resize it at once. Before that, a swipe on an edge scrolls.

## API reference

<ApiReference api={api} />
