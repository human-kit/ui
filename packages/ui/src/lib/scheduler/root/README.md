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
| `event`            | `Snippet<[SchedulerItem]>`               | `a plain event`           | The look of an event.                                    |
| `class`            | `string`                                 | `undefined`               | The CSS class names.                                     |
| `element`          | `HTMLDivElement \| null`                 | `null`                    | A bindable reference to the element.                     |
| `...restProps`     | `HTML attributes`                        | `-`                       | The other attributes go to the div element.              |

It shows `data-scheduler-root`, `data-view`, `data-readonly` and `data-dragging` (`create`, `move` or `resize`).
