# Sortable Item

## API reference

### Sortable.Item

Name: `Sortable.Item`  
Description: One item of a list. It makes a `div` with `role="listitem"`. Without a handle the whole item starts a drag and takes the focus.

| Prop           | Type                                            | Default     | Description                                                         |
| -------------- | ----------------------------------------------- | ----------- | ------------------------------------------------------------------- |
| `id`           | `string \| number`                              | `required`  | The id of the item. A move reports it in `itemId`.                  |
| `type`         | `string`                                        | `undefined` | The type of the item, for the `accepts` of a list.                  |
| `disabled`     | `boolean`                                       | `false`     | Stops the drag of this item. The item stays in the tab order.       |
| `label`        | `string`                                        | `content`   | The text of the item, for the announcements and its handle.         |
| `children`     | `Snippet<[SortableItemRenderState]> \| Snippet` | `undefined` | The content. A snippet with one argument receives the render state. |
| `class`        | `string`                                        | `undefined` | The CSS class names of the item.                                    |
| `element`      | `HTMLDivElement \| null`                        | `null`      | A bindable reference to the item element.                           |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`                | `-`         | The other attributes go to the item element.                        |

The item shows `data-dragging`, `data-placeholder`, `data-drop-position`, `data-shifted`, `data-disabled`, `data-focused` and `data-focus-visible`. During a pointer drag it carries `--sortable-drag-x` and `--sortable-drag-y`: the distance of the pointer from the press. During a keyboard drag the same variables give the distance to its target. During a drag, each other item carries `--sortable-shift`: the distance in pixels to move it along its list. `--sortable-shift-x` and `--sortable-shift-y` give the exact move on the two axes. Use them for a row that wraps, where an item can change its line. Thus it makes room for the item. The step is the size of the item of the drag and the `gap` of the list. Without a shift the value is `0px`, thus a Sortable inside the item does not get its shift.

```svelte
<Sortable.Item
	id={task.id}
	class="translate-y-(--sortable-shift) in-data-[dragging=true]:transition-[translate] data-[placeholder=true]:opacity-0"
>
	{task.title}
</Sortable.Item>
```
