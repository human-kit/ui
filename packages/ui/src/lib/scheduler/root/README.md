# Scheduler Root

## API reference

### Scheduler.Root

Name: `Scheduler.Root`  
Description: The dates, the events and the changes of the scheduler. The views go in it.

| Prop               | Type                                     | Default                   | Description                                              |
| ------------------ | ---------------------------------------- | ------------------------- | -------------------------------------------------------- |
| `events`           | `SchedulerEvent[]`                       | `[]`                      | The events. You can bind them.                           |
| `controlledEvents` | `boolean`                                | `false`                   | The component writes nothing in `events`.                |
| `timeZone`         | `string`                                 | `the zone of the browser` | The time zone of the screen.                             |
| `date`             | `string`                                 | `today`                   | The date on the screen (`YYYY-MM-DD`). You can bind it.  |
| `view`             | `'day' \| 'week' \| 'month' \| 'agenda'` | `'week'`                  | The view. You can bind it.                               |
| `days`             | `number`                                 | `7`                       | The number of days in the week view.                     |
| `agendaDays`       | `number`                                 | `30`                      | The number of days in the agenda view.                   |
| `firstDayOfWeek`   | `CalendarFirstDayOfWeek`                 | `from the locale`         | The first day of the week.                               |
| `hiddenWeekdays`   | `CalendarFirstDayOfWeek[]`               | `undefined`               | The days of the week that the views do not show.         |
| `dayStart`         | `string`                                 | `'00:00'`                 | The first hour of the time grid.                         |
| `dayEnd`           | `string`                                 | `'24:00'`                 | The end of the time grid.                                |
| `slotMinutes`      | `number`                                 | `30`                      | The minutes of one slot.                                 |
| `snapMinutes`      | `number`                                 | `slotMinutes`             | The minutes of one step of a move or a resize.           |
| `resources`        | `SchedulerResource[]`                    | `undefined`               | The people, rooms or machines.                           |
| `ranges`           | `SchedulerRange[]`                       | `undefined`               | The ranges behind the events.                            |
| `readonly`         | `boolean`                                | `false`                   | The user cannot change the events.                       |
| `canChange`        | `(change) => boolean`                    | `undefined`               | Says whether a place is good during a drag.              |
| `onEventChange`    | `(change) => void \| boolean \| Promise` | `undefined`               | Called for a move or a resize. It can refuse the change. |
| `onCreate`         | `(change) => void`                       | `undefined`               | Called when the user selects empty time.                 |
| `onEventPress`     | `(event, details) => void`               | `undefined`               | Called when the user presses an event.                   |
| `onMorePress`      | `(date, events, element) => void`        | `opens the day`           | Called for the button of the events with no room.        |
| `onDateChange`     | `(date) => void`                         | `undefined`               | Called when the date changes.                            |
| `onViewChange`     | `(view) => void`                         | `undefined`               | Called when the component changes the view.              |
| `onRangeChange`    | `(range) => void`                        | `undefined`               | Called with the dates on the screen.                     |
| `classes`          | `SchedulerClasses`                       | `undefined`               | The class names of the elements in each view.            |
| `event`            | `Snippet<[SchedulerItem]>`               | `a plain event`           | The look of an event.                                    |
| `class`            | `string`                                 | `undefined`               | The CSS class names.                                     |
| `element`          | `HTMLDivElement \| null`                 | `null`                    | A bindable reference to the element.                     |
| `...restProps`     | `HTML attributes`                        | `-`                       | The other attributes go to the div element.              |

It shows `data-scheduler-root`, `data-view`, `data-readonly` and `data-dragging` (`create`, `move` or `resize`).

`classes` has these keys:

| Key              | Element                                                                                            |
| ---------------- | -------------------------------------------------------------------------------------------------- |
| `event`          | Each event, together with the class of `Scheduler.Event`.                                          |
| `eventTitle`     | The title in an event without your own content.                                                    |
| `eventTime`      | The time in an event without your own content.                                                     |
| `resizeHandle`   | The two edges that resize an event. They exist while a mouse or a pen is over it.                  |
| `header`         | The box that stays at the top of the time grid. Give it a background.                              |
| `columnHeader`   | The header of a column of the time grid.                                                           |
| `resourceHeader` | The header of a resource.                                                                          |
| `allDayRow`      | The row of the events that take full days.                                                         |
| `allDayCell`     | One day of that row.                                                                               |
| `allDayLabel`    | The label of that row. It stays at the side, thus give it a background.                            |
| `axis`           | The column of the hours, and the corner above it. It stays at the side, thus give it a background. |
| `timeLabel`      | The label of an hour.                                                                              |
| `slot`           | A line of the time grid, across all of the columns.                                                |
| `column`         | A column of the time grid.                                                                         |
| `range`          | A range of `ranges`.                                                                               |
| `clockChange`    | The hour that goes or comes back when the clock changes.                                           |
| `now`            | The line of the current time.                                                                      |
| `nowLabel`       | The label of the current time, with `nowLabel` of the time grid.                                   |
| `hover`          | The empty slot under the pointer, with `onCreate`.                                                 |
| `selection`      | The empty time that the user selects.                                                              |
| `weekdays`       | The row of the names of the days in the month view.                                                |
| `weekday`        | The name of a day of the week.                                                                     |
| `week`           | The row of a week in the month view.                                                               |
| `day`            | A day of the month view.                                                                           |
| `dayLabel`       | The number of a day.                                                                               |
| `more`           | The button for the events that do not fit.                                                         |
| `agendaDay`      | A day of the agenda.                                                                               |
| `agendaHeader`   | The header of a day of the agenda.                                                                 |
