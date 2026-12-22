# Scheduler

## Description

`Scheduler` is an event calendar with a day, a week, a month and an agenda view. The user moves, resizes and creates events with a mouse, a finger or the keyboard.

## Anatomy

- `Scheduler.Root`
- `Scheduler.Heading`
- `Scheduler.TriggerPrevious`
- `Scheduler.TriggerNext`
- `Scheduler.TriggerToday`
- `Scheduler.TimeGrid`
- `Scheduler.MonthGrid`
- `Scheduler.Agenda`
- `Scheduler.Event`

```svelte
<Scheduler.Root bind:events bind:view timeZone="America/Bogota">
	<Scheduler.TriggerPrevious />
	<Scheduler.Heading />
	<Scheduler.TriggerNext />
	<Scheduler.TimeGrid class="h-96" />
	<Scheduler.MonthGrid />
	<Scheduler.Agenda />
	{#snippet event(item)}
		<Scheduler.Event {item}>{item.event.title}</Scheduler.Event>
	{/snippet}
</Scheduler.Root>
```

## Usage guidelines

- Give `title` to each event. A screen reader reads it with the day and the time.
- Give a height to `Scheduler.TimeGrid`. It scrolls.
- Give `timeZone` for a page that a server renders.
- Hold a long list of events in `$state.raw`.

## Behavior

- A view draws only when it is the `view` of the root.
- A date with a time must name its zone. A time without a zone throws an error. A date without a time is an event of full days, and its `end` is the last day.
- The dates in a callback have the offset of `timeZone`.
- An event keeps its exact length when it moves over a clock change.
- An event of 24 hours or more goes to the row at the top of the time grid.
- A drop on a blocked range, or where `canChange` gives `false`, does nothing.
- `onEventChange` can return `false` or a promise. The event goes back when the change is refused.
- The user can select empty time only with `onCreate`.
- `classes` of the root has one key for each element that the scheduler makes. A change of one key changes only its elements.
- The time of an event over midnight has the weekday of the side on a different day: `10:00 PM – Thu 6:00 AM`. The accessible name has the two full days.
- Events at the same time are side by side. Each one has `--scheduler-event-column`, `--scheduler-event-columns` and `--scheduler-event-span`. Set `--scheduler-event-inset` and `--scheduler-event-width` in its class to put one partly over the other.
- An event that the user drops at a new place shows `data-dropped` until its animations end.
- Only the events of the dates on the screen are in the document.

## Accessibility

- All of the events are one tab stop, and the arrow keys go between them.
- `Enter` presses an event, and `Space` picks it up. The arrow keys move it, and `Shift` with the arrow keys changes its end.
- The month view is a `role="grid"`. The time grid and the agenda are groups, with one group for each day.
- A shared live region tells each move, each drop and each refused change.

## API reference

- `Scheduler.Root` data: `events` (bindable), `controlledEvents`, `resources`, `ranges`, `readonly`, `event`, `classes`, `element` (bindable)
- `Scheduler.Root` dates: `date` (bindable), `view` (bindable), `timeZone`, `days`, `agendaDays`, `firstDayOfWeek`, `hiddenWeekdays`, `dayStart`, `dayEnd`, `slotMinutes`, `snapMinutes`
- `Scheduler.Root` callbacks: `canChange`, `onEventChange`, `onCreate`, `onEventPress`, `onMorePress`, `onDateChange`, `onViewChange`, `onRangeChange`
- `Scheduler.TimeGrid`: `hideAllDay`, `scrollTime`, `columnHeader`, `resourceHeader`, `timeLabel`, `allDayLabel`, `nowLabel`
- `Scheduler.MonthGrid`: `maxEvents`, `dayLabel`, `more`
- `Scheduler.Agenda`: `empty`, `dayHeader`
- `Scheduler.Event`: `item`
