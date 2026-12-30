# Gantt

## Description

`Gantt` shows tasks as bars on a time scale, with groups, milestones, progress and dependencies. The user moves and resizes the bars with a mouse, a finger or the keyboard. With `rows`, many tasks share one row, such as the bookings of a room.

## Anatomy

- `Gantt.Root`
- `Gantt.TriggerZoomIn`
- `Gantt.TriggerZoomOut`
- `Gantt.TriggerToday`
- `Gantt.Chart`
- `Gantt.Bar`
- `Gantt.Toggle`

```svelte
<Gantt.Root bind:tasks bind:scale dependencies={[{ from: 1, to: 2 }]}>
	<Gantt.TriggerZoomOut />
	<Gantt.TriggerZoomIn />
	<Gantt.TriggerToday />
	<Gantt.Chart class="h-96">
		{#snippet bar(item)}
			<Gantt.Bar {item}>{item.task.title}</Gantt.Bar>
		{/snippet}
	</Gantt.Chart>
</Gantt.Root>
```

## Usage guidelines

- Give `title` to each task. A screen reader reads it with the dates.
- Give a height to `Gantt.Chart` for a long list. It scrolls, and it draws only the rows on the screen.
- Give `timeZone` for a page that a server renders with tasks that have a time.
- Hold a long list of tasks in `$state.raw`.

## Behavior

- Each task has its own row. With `rows`, the `rowId` of a task gives its row, and tasks at the same time go on different lines.
- A date with a time must name its zone. A time without a zone throws an error. A date without a time is for full days, and `end` is the last day.
- A group without a `start` takes its dates and its progress from its tasks. The user cannot move its bar.
- The dates of the chart come from the tasks. The chart grows with a bar that goes past its side.
- The middle of the screen stays in place when the zoom changes. A zoom out and in comes back to the same date, also at the two ends of the chart.
- A release far outside the chart changes nothing. A release near it takes the date at that side.
- `onTaskChange` can return `false` or a promise. The bar goes back when the change is refused.
- `classes` of the root has one key for each element that the chart makes. A change of one key changes only its elements.
- `--gantt-row-height` and `--gantt-bar-height` set the heights in CSS. The chart follows a media query, and the row at the top stays in place.
- The title of a bar is sticky. To change this, set `--gantt-bar-title-position` and `--gantt-bar-title-inset` in a class, for example to `relative` and `auto`.
- A bar that the user drops at a new place shows `data-dropped` until its animations end.
- The component does not move the tasks that depend on a task. `data-broken` marks the line.

## Accessibility

- The chart is a `role="treegrid"` with one tab stop. The arrow keys go between the rows and the bars.
- When the focused task goes away, the focus goes to the name of its row, or of the row that takes its place.
- `Enter` presses a task, and `Space` picks it up. The arrow keys move it, and `Shift` with the arrow keys changes its end.
- A shared live region tells each move, each drop and each refused change.
- The lines of the dependencies are hidden from a screen reader. The name of a task tells them.

## API reference

- `Gantt.Root` data: `tasks` (bindable), `controlledTasks`, `rows`, `dependencies`, `expandedKeys` (bindable), `readonly`, `element` (bindable)
- `Gantt.Root` time: `scale` (bindable), `scales`, `unitWidth`, `timeZone`, `firstDayOfWeek`, `start`, `end`, `defaultDate`, `snapMinutes`
- `Gantt.Root` look: `classes`
- `Gantt.Root` callbacks: `canChange`, `onTaskChange`, `onTaskPress`, `onScaleChange`, `onExpandedKeysChange`
- `Gantt.Chart`: `bar`, `label`, `labelHeader`, `nowLabel`, `element` (bindable)
- `Gantt.Bar`: `item`
- `Gantt.Toggle`: `row`
