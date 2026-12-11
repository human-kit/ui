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

The item shows `data-dragging`, `data-placeholder`, `data-drop-position`, `data-disabled`, `data-focused` and `data-focus-visible`. During a pointer drag it carries `--sortable-drag-x` and `--sortable-drag-y`: the distance of the pointer from the press.

```svelte
<Sortable.Item id={task.id} class="data-[dragging=true]:opacity-50">
	{task.title}
</Sortable.Item>
```
