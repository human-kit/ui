# Sortable Handle

## API reference

### Sortable.Handle

Name: `Sortable.Handle`  
Description: The part of an item that starts a drag. It makes a `div` with `role="button"`, and it is the tab stop of the item. The rest of the item keeps its clicks, its text selection and its scroll.

| Prop           | Type                             | Default     | Description                                              |
| -------------- | -------------------------------- | ----------- | -------------------------------------------------------- |
| `aria-label`   | `string`                         | `localized` | The accessible name. The default is "Move" and the item. |
| `delayTouch`   | `boolean`                        | `false`     | Makes a finger wait for `touchDelay`, as on an item.     |
| `children`     | `Snippet`                        | `undefined` | The content, for example an icon.                        |
| `class`        | `string`                         | `undefined` | The CSS class names of the handle.                       |
| `element`      | `HTMLDivElement \| null`         | `null`      | A bindable reference to the handle element.              |
| `...restProps` | `HTMLAttributes<HTMLDivElement>` | `-`         | The other attributes go to the handle element.           |

The handle has `touch-action: none`, thus a drag from it starts at once on a touch screen. With `delayTouch`, a finger waits for the `touchDelay` of the root, and a swipe on the handle scrolls the page. Use it for a large handle, for example the header of a column. It shows `data-dragging`, `data-disabled`, `data-focused` and `data-focus-visible`.

```svelte
<Sortable.Item id={task.id} label={task.title}>
	<Sortable.Handle><GripIcon /></Sortable.Handle>
	{task.title}
</Sortable.Item>
```
