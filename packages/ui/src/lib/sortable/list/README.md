# Sortable List

## API reference

### Sortable.List

Name: `Sortable.List`  
Description: One list of items. It makes a `div` with `role="list"`. The list reads the order of its items from the document. It is one tab stop, and the arrows move the focus between its items.

| Prop              | Type                                                | Default      | Description                                                             |
| ----------------- | --------------------------------------------------- | ------------ | ----------------------------------------------------------------------- |
| `id`              | `string \| number`                                  | `required`   | The id of the list. A move reports it.                                  |
| `items`           | `T[]`                                               | `undefined`  | The data of the list. When you bind it, the component writes each move. |
| `getItemKey`      | `(item: T) => string \| number`                     | `item.id`    | The key of an entry of `items`: the `id` of its item.                   |
| `orientation`     | `'vertical' \| 'horizontal'`                        | `'vertical'` | The direction of the items, for the keyboard and the drop line.         |
| `accepts`         | `string[] \| ((item: SortableItemInfo) => boolean)` | `undefined`  | The items that the list takes from other lists.                         |
| `maxItems`        | `number`                                            | `undefined`  | The most items the list holds. A full list refuses new items.           |
| `disabled`        | `boolean`                                           | `false`      | Its items do not move, and it takes no item.                            |
| `label`           | `string`                                            | `undefined`  | The accessible name of the list, and its name in the announcements.     |
| `aria-label`      | `string`                                            | `undefined`  | The accessible name, when you give no `label`.                          |
| `aria-labelledby` | `string`                                            | `undefined`  | The id of the element that names the list.                              |
| `class`           | `string`                                            | `undefined`  | The CSS class names of the list.                                        |
| `element`         | `HTMLDivElement \| null`                            | `null`       | A bindable reference to the list element.                               |
| `...restProps`    | `HTMLAttributes<HTMLDivElement>`                    | `-`          | The other attributes go to the list element.                            |

The list always takes its own items back. An array in `accepts` refuses an item without a `type`.

The list shows `data-orientation`, `data-dragging`, `data-over`, `data-drop-target`, `data-empty`, `data-full` and `data-disabled`. When an item goes to a different list, the list that takes it carries `--sortable-list-shift`: one step, in pixels. The list that gives it carries the negative step. Add it to the padding of the list to make room for the item. The other lists carry `0px`, thus a Sortable inside the list does not get its shift. `--sortable-list-shift-y` is the height that the target adds. In a vertical list it is the same value. In a row that wraps, it is the height of the new lines. Such a row has `0px` in `--sortable-list-shift`: room along its lines would change them.

```svelte
<Sortable.List
	id="done"
	label="Done"
	bind:items={done}
	accepts={['task']}
	maxItems={5}
	class="relative"
>
	{#each done as task (task.id)}
		<Sortable.Item id={task.id} type="task">{task.title}</Sortable.Item>
	{/each}
	<Sortable.DropIndicator class="h-0.5 bg-blue-500" />
</Sortable.List>
```
