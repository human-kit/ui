---
title: Gantt
description: An accessible Gantt chart and timeline for Svelte. Groups, milestones, progress, dependencies and zoom from hours to years, with drag and resize by mouse, finger and keyboard.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import SharedRows from './demos/shared-rows.svelte';
	import sharedRowsSource from './demos/shared-rows.svelte?highlight';
	import api from './api.json';
</script>

# Gantt

`Gantt` shows tasks as bars on a time scale. The user moves and resizes them with a mouse, a finger or the keyboard.

<Demo source={heroSource}><Hero /></Demo>

## Anatomy

```svelte
<script>
	import { Gantt } from '@human-kit/ui';

	let tasks = $state.raw([
		{ id: 1, title: 'Design', start: '2026-03-02', end: '2026-03-06', progress: 60 },
		{ id: 2, title: 'Build', start: '2026-03-09', end: '2026-03-20' }
	]);
	let scale = $state('day');
</script>

<Gantt.Root bind:tasks bind:scale dependencies={[{ from: 1, to: 2 }]}>
	<Gantt.TriggerZoomOut />
	<Gantt.TriggerZoomIn />
	<Gantt.TriggerToday />

	<Gantt.Chart class="h-96">
		{#snippet label(row)}
			<Gantt.Toggle {row} />
			{row.title}
		{/snippet}
		{#snippet bar(item)}
			<Gantt.Bar {item} class="bg-blue-100">{item.task.title}</Gantt.Bar>
		{/snippet}
	</Gantt.Chart>
</Gantt.Root>
```

- `Gantt.Root` holds the tasks and the zoom.
- `Gantt.Chart` draws the names, the time scale, the bars and the dependencies. Give it a height for a long list: it scrolls.
- `Gantt.Bar` is one task. The `bar` snippet of the chart gives its look.
- `Gantt.Toggle` opens and closes a group. You need it only with your own `label` snippet.
- `Gantt.TriggerZoomIn`, `Gantt.TriggerZoomOut` and `Gantt.TriggerToday` are optional.

## Tasks

A task has an `id`, a `start` and an `end`. Other fields are yours, and you get them back in each callback and snippet.

- **For full days.** Give two dates: `2026-03-09`. The `end` is the last day of the task.
- **With a time.** Give a date and a time with its zone: `2026-03-09T14:00:00Z`. A time without a zone throws an error.
- **A milestone.** Give `milestone: true` and a `start`. It shows one point in time.
- **Progress.** Give `progress` from 0 to 100. The bar gets `--gantt-progress` for your styles.
- **A task without dates.** It has a row and no bar.

Hold a long list in `$state.raw`. The component makes a new array for each change.

## Groups

`parentId` puts a task in a different task. A group without a `start` takes its dates and its progress from its tasks, and `data-summary` marks its bar. The user cannot move such a bar.

Each group is open at the start. Use `bind:expandedKeys` for the open groups.

## Dependencies

`dependencies` draws a line from one task to a different one. The `type` is `finish-start`, `start-start`, `finish-finish` or `start-finish`.

`data-broken` marks a line when its second task starts too early. The component does not move the other tasks. To do that, change them in `onTaskChange`.

A line to a task in a closed group goes to the bar of the group.

## Zoom

`scale` is the unit of one column: `hour`, `day`, `week`, `month`, `quarter` or `year`. The middle of the screen stays in place when it changes.

- `scales` limits the zooms of the two buttons.
- `unitWidth` sets the pixels of one unit.
- `start` and `end` set the dates of the chart. Without them, the dates come from the tasks, and the chart grows with a task that goes past them.
- `defaultDate` sets the date at the side when the chart opens. The default is today when the tasks are around it.

## Shared rows

Give `rows` to put many tasks in one row, such as the bookings of a room. `rowId` gives the row of a task. The user can also move a task to a different row.

A row gets higher when its tasks are at the same time.

<Demo source={sharedRowsSource}><SharedRows /></Demo>

## Changes

With `bind:tasks`, the component writes each change for you. Use these props to control the changes:

- `canChange` runs while the user drags. Return `false` for a bad place. The preview gets `data-invalid`, and the drop does nothing.
- `onTaskChange` runs on the drop. Return `false` to refuse the change.
- `onTaskChange` can return a promise, for example a save on your server. The bar stays at its new place with `data-pending`, and it goes back when the promise fails or gives `false`.
- `controlledTasks` is for a state that you hold. The component writes nothing.

A task moves by full days, and by 15 minutes with the `hour` scale. `snapMinutes` changes the step of a task with a time.

A release far outside the chart changes nothing. The preview shows `data-invalid` there. A release near the chart takes the date and the row at that side of it. After a drop, the chart scrolls only when you cannot see what you dropped. That is the bar after a move, or the side that you changed after a resize.

Give `readonly` to stop all of the changes, or `disabled` to one task. The user can still press a task.

## Time zones

`timeZone` is the zone of the screen. Each time that you get in a callback has the offset of this zone. Without the prop, the component uses the zone of the browser.

A server does not know the zone of the user. Give `timeZone` for a page that a server renders with tasks that have a time.

The scale shows the real length of a day. A day with a clock change has 23 or 25 hours.

## Styling

Each part is plain. The root takes `classes`, an object with one key for each element that the chart makes. You can also use the data attributes.

```svelte
<Gantt.Root classes={{ header: 'bg-white', label: 'bg-white', now: 'w-px bg-red-500' }}>
```

| Key | Element |
| --- | --- |
| `bar` | Each bar, together with the class of `Gantt.Bar`. |
| `barTitle` | The title in a bar without your own content. |
| `resizeHandle` | The two edges that resize a bar. A bar has them only while a mouse or a pen is over it, or while its handles are active. |
| `header` | The box that stays at the top of the chart. Give it a background. |
| `labelHeader` | The header of the names. Give it a background. |
| `axis` | The time scale, with all of its units. |
| `columnGroup` | A unit of the row at the top, such as a month. |
| `columnHeader` | A unit of the scale, such as a day. |
| `row` | A row. |
| `label` | The name of a row. It stays at the side. Give it a background. |
| `toggle` | The icon of each group, together with the class of `Gantt.Toggle`. |
| `column` | A column behind the bars. |
| `link` | A line between two tasks. |
| `now` | The line of the current time. |
| `nowLabel` | The label of the current time, with `nowLabel` of the chart. |

A change of one key changes only its elements. `bar` joins the class of `Gantt.Bar`, and `toggle` joins the class of `Gantt.Toggle`.

These CSS variables set the sizes:

| Variable              | Default   | Size                                              |
| --------------------- | --------- | ------------------------------------------------- |
| `--gantt-row-height` | `2.5rem` | The height of a row. A row with tasks at the same time takes more of them. |
| `--gantt-bar-height` | `1.5rem` | The height of a bar. You can also set it on one bar. |
| `--gantt-summary-height` | `--gantt-bar-height` | The height of the bar of a group. |
| `--gantt-label-width` | `14rem`   | The width of the column of names.                 |
| `--gantt-unit-height` | `1.75rem` | The height of one row of the time scale.          |
| `--gantt-indent`      | `1rem`    | The space before a name for each level.           |
| `--gantt-resize-size` | `0.5rem`  | The width of the edge that resizes a bar. An edge is a quarter of the bar at the most. |

A bar that is narrower than 24 px has no edges, because the two edges would cover the whole bar. The user can then only move it with the pointer. The keyboard and a zoom still resize it. `item.width` gives the width of a bar in pixels.

Set the two heights on the chart or around it, in a length such as `rem` or `px`. A media query or a density class can change them at any time. The row at the top of the screen stays in place, and the page of a server already has the correct sizes. There is one exception. The server draws a line to a milestone with a bar of `1.5rem`. With a different `--gantt-bar-height`, the end of that line moves by a pixel or two when the page opens. Keep the default bar height when the page must not move.

```css
.compact {
	--gantt-row-height: 1.75rem;
	--gantt-bar-height: 1.25rem;
}
```

The chart sets these variables for your styles:

- `--gantt-level` on each row.
- `--gantt-progress` on each bar with progress.
- `--gantt-header-height` on the chart: the height of the box that stays at the top. Use it for a line or a shadow below that box.

The page of a server has a first value for `--gantt-header-height`: the height of the time scale, without your borders and padding. The browser then measures the real height. Inside the chart, you do not need a fallback in `var()`.

### The title of a bar that is cut

When the user scrolls, the left of a bar goes under the names. The title of a bar without your own content stays at the right of the names, as long as the bar is wide enough.

For your own content, give the title `position: sticky`, `inset-inline-start: var(--gantt-label-width)` and `width: fit-content`. A title as wide as its bar has no room to move. Do not set `overflow: hidden` on the bar. The bar then becomes the scroll box of the title, and the title does not move. Let the title clip itself with `truncate`. The browser moves a sticky title, so the scroll costs nothing more.

### A row with no bar on the screen

A row has `data-offscreen="before"` or `data-offscreen="after"` when none of its bars is on the screen. The name of the row has the same attribute, and `item.offscreen` in the `label` snippet has its value. Use it to show an arrow. `before` and `after` are sides in time, not sides of the screen. In a right-to-left page, `after` is at the left, thus mirror the arrow:

```css
[data-gantt-label][data-offscreen='after']::after {
  content: '→';
}

[data-gantt-label]:dir(rtl)::after {
  display: inline-block;
  scale: -1 1;
}
```

A press on the name brings the nearest bar of the row into view in 200 ms. `Enter` on the name does it at once, and so does a user who wants less motion. A scroll of the user stops it.

The name of a group in the header stays whole at the start of its group, and the end of the group cuts it.

### The edges of a bar

The edges that resize a bar (`data-gantt-resize`) exist only for one bar at a time. This is the bar under a mouse or a pen, or the bar with active handles. A chart with many bars builds none of them until the pointer comes, thus it changes its scale faster. A press on an edge always works. This is true also when the pointer did not move before the press, for example when a chart opens under it. A pen that touches the screen with no hover before it acts as a finger.

CSS that selects `[data-gantt-resize]` shows only for that bar. The edge has no look of its own: it is only the place that takes the press. For a grip that is always on the screen, use a pseudo-element of the bar. Each bar that the user can resize has `data-resizable`:

```css
/* A grip at the end of each bar that the user can resize. */
[data-gantt-bar][data-resizable]::after {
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

A swipe that starts on the edge of a bar scrolls the chart, as it does anywhere else. A tap on the bar, or a press that starts a drag, sets `data-handles-active` on it. The edges of the bar then resize it at once, and they stop a scroll.

An active edge takes 1.5rem of the bar at the most, and a third of it at the most. The two edges leave 24 px of the bar free to move it. Each edge also goes 0.5rem outside of the bar, and farther on a short bar, thus a finger can hit it. Do not use `overflow: hidden` on the bar. A press on a different place, or `Escape`, removes the attribute.

Use the attribute to show a grip on the line of the bar. Do not paint all of the edge. It is larger than the line, and a band of color over the bar looks like a second bar. The demos draw a circle of 0.875rem. The edge goes outside of the bar, thus the grip is 1px from the outer side of it:

```css
[data-gantt-bar][data-handles-active] [data-gantt-resize]::after {
	content: '';
	position: absolute;
	top: 50%;
	translate: 0 -50%;
	width: 0.875rem;
	height: 0.875rem;
	border: 2px solid rgb(37 99 235);
	border-radius: 9999px;
	background: white;
	pointer-events: none;
}
[data-gantt-resize='start']::after {
	inset-inline-start: 1px;
}
[data-gantt-resize='end']::after {
	inset-inline-end: 1px;
}
```

The mouse and the keyboard do not use the attribute.

### The press

A bar has `data-pressed` from the moment that a finger, a mouse or a pen goes down on it until it goes up. A finger has no hover, thus use it for the feedback of a touch. A touch that becomes a scroll ends the press at once.

### A milestone

A milestone is a square with the height of a bar. To show a diamond, turn its `::before`. Your content in the bar then stays straight.

```css
[data-gantt-bar][data-milestone]::before {
	content: '';
	position: absolute;
	inset: 0;
	rotate: 45deg;
	background: orange;
}
```

### The current time

Give `nowLabel` to the chart to show the current time on the time scale. It is a time with the `hour` scale, and a date with the others. Give a snippet for your own content.

### The animation of a drop

A bar that the user drops at a new place gets `data-dropped`. It keeps the attribute until its CSS animations end, thus you need no timer.

```css
[data-gantt-bar][data-dropped] {
	animation: land 200ms ease-out;
}
```

## Usage guidelines

- Give `title` to each task. A screen reader reads it with the dates.
- Do not use only a color for the state of a task. Put the state in the content of the bar or of the name.
- Use `onTaskPress` to open the details of a task. It gives you the element, for example to anchor a [Popover](/docs/popover).
- Make `--gantt-label-width` small on a phone. Use the width of the root, for example `clamp(7rem, 42cqw, 11rem)` in a root with `@container`. The page then needs no script to know the screen, and it has no jump when it opens.
- Make `--gantt-indent` small on a phone too, thus the names of the levels keep their room.

## Accessibility

- The chart is a `role="treegrid"`. A screen reader hears the level, the place and the state of each group.
- The chart is one tab stop. The up key and the down key go between the rows.
- The right key opens a group, and then it goes to the bars of the row. The left key comes back, and then it closes the group.
- `Home` and `End` go to the first and the last row. `Page Up` and `Page Down` go one screen.
- `Enter` opens a task. `Space` picks it up. The arrow keys then move it, and `Shift` with the arrow keys changes its end.
- `Page Up` and `Page Down` move a picked up task by a longer step. `Space` drops the task, and `Escape` cancels.
- A screen reader hears the dates for each move, each drop and each refused change. The name of a task tells its dependencies.
- A finger drags a bar after a short press. A swipe before that scrolls the chart.
- A finger that stays on a bar and lifts with no move is a tap. It gives `onTaskPress` and drags nothing.
- A tap, or a press that starts a drag, selects the bar, and its edges then resize it at once. Before that, a swipe on an edge scrolls.
- When the focused task goes away, the focus goes to the name of its row, or of the row that takes its place.
- The chart sets `touch-action: manipulation`: a double tap does not zoom the page, and a swipe still scrolls. A finger cannot select the text of a bar that the user can change. A long press does not open the menu of the system.
- The icon of a group is a target of 24 px for a finger.

## API reference

<ApiReference api={api} />
