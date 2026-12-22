---
title: Gantt
description: An accessible Gantt chart and timeline for Svelte. Groups, milestones, progress, dependencies and zoom from hours to years, with drag and resize by mouse, finger and keyboard.
---

<script>
	import { Demo, ApiReference } from '$lib/docs/components/index.js';
	import Hero from './demos/hero.svelte';
	import heroSource from './demos/hero.svelte?highlight';
	import Timeline from './demos/timeline.svelte';
	import timelineSource from './demos/timeline.svelte?highlight';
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

## Timeline

Give `rows` to put many tasks in one row, such as the bookings of a room. `rowId` gives the row of a task. The user can also move a task to a different row.

A row gets higher when its tasks are at the same time.

<Demo source={timelineSource}><Timeline /></Demo>

## Changes

With `bind:tasks`, the component writes each change for you. Use these props to control the changes:

- `canChange` runs while the user drags. Return `false` for a bad place. The preview gets `data-invalid`, and the drop does nothing.
- `onTaskChange` runs on the drop. Return `false` to refuse the change.
- `onTaskChange` can return a promise, for example a save on your server. The bar stays at its new place with `data-pending`, and it goes back when the promise fails or gives `false`.
- `controlledTasks` is for a state that you hold. The component writes nothing.

A task moves by full days, and by 15 minutes with the `hour` scale. `snapMinutes` changes the step of a task with a time.

Give `readonly` to stop all of the changes, or `disabled` to one task. The user can still press a task.

## Time zones

`timeZone` is the zone of the screen. Each time that you get in a callback has the offset of this zone. Without the prop, the component uses the zone of the browser.

A server does not know the zone of the user. Give `timeZone` for a page that a server renders with tasks that have a time.

The scale shows the real length of a day. A day with a clock change has 23 or 25 hours.

## Styling

Each part is plain. The chart takes a class for each element in it, and you can also use the data attributes. `rowHeight` and `barHeight` are props in pixels, because the chart draws only the rows on the screen.

Give a background to `headerClass`, `labelHeaderClass` and `labelClass`. The bars go behind these elements.

| Variable              | Default   | Size                                              |
| --------------------- | --------- | ------------------------------------------------- |
| `--gantt-label-width` | `14rem`   | The width of the column of names.                 |
| `--gantt-unit-height` | `1.75rem` | The height of one row of the time scale.          |
| `--gantt-indent`      | `1rem`    | The space before a name for each level.           |
| `--gantt-resize-size` | `0.5rem`  | The width of the edge that resizes a bar.         |

The chart sets `--gantt-level` on each row, and `--gantt-progress` on each bar with progress.

## Usage guidelines

- Give `title` to each task. A screen reader reads it with the dates.
- Do not use only a color for the state of a task. Put the state in the content of the bar or of the name.
- Use `onTaskPress` to open the details of a task. It gives you the element, for example to anchor a [Popover](/docs/popover).
- Make `--gantt-label-width` small on a phone.

## Accessibility

- The chart is a `role="treegrid"`. A screen reader hears the level, the place and the state of each group.
- The chart is one tab stop. The up key and the down key go between the rows.
- The right key opens a group, and then it goes to the bars of the row. The left key comes back, and then it closes the group.
- `Home` and `End` go to the first and the last row. `Page Up` and `Page Down` go one screen.
- `Enter` opens a task. `Space` picks it up. The arrow keys then move it, and `Shift` with the arrow keys changes its end.
- `Page Up` and `Page Down` move a picked up task by a longer step. `Space` drops the task, and `Escape` cancels.
- A screen reader hears the dates for each move, each drop and each refused change. The name of a task tells its dependencies.
- A finger drags a bar after a short press. A swipe before that scrolls the chart.

## API reference

<ApiReference api={api} />
