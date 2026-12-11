# Sortable Overlay

## API reference

### Sortable.Overlay

Name: `Sortable.Overlay`  
Description: A copy of the item that follows the pointer. It is in the document only during a pointer drag. It has `position: fixed`, the size of the item, `aria-hidden` and `inert`.

| Prop           | Type                                    | Default     | Description                                             |
| -------------- | --------------------------------------- | ----------- | ------------------------------------------------------- |
| `children`     | `Snippet<[SortableOverlayRenderState]>` | `undefined` | The copy. It receives `itemId`, `listId` and `canDrop`. |
| `class`        | `string`                                | `undefined` | The CSS class names of the overlay.                     |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`        | `-`         | The other attributes go to the overlay element.         |

The overlay moves with `--sortable-overlay-x` and `--sortable-overlay-y`, and it shows `data-can-drop`. With an overlay, the item at its place shows `data-placeholder`. A `transform` on an ancestor moves a fixed element, thus put the overlay in a `Portal` in that case.

```svelte
<Sortable.Overlay class="rounded shadow-lg">
	{#snippet children({ itemId })}
		{tasks.find((task) => task.id === itemId)?.title}
	{/snippet}
</Sortable.Overlay>
```
