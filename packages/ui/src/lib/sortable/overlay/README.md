# Sortable Overlay

## API reference

### Sortable.Overlay

Name: `Sortable.Overlay`  
Description: A copy of the item that follows the pointer. It is in the document only during a pointer drag. It has `position: fixed`, the size of the item, `aria-hidden` and `inert`.

| Prop           | Type                                    | Default     | Description                                          |
| -------------- | --------------------------------------- | ----------- | ---------------------------------------------------- |
| `children`     | `Snippet<[SortableOverlayRenderState]>` | `undefined` | What it shows. Without it, the overlay holds a copy. |
| `class`        | `string`                                | `undefined` | The CSS class names of the overlay.                  |
| `...restProps` | `HTMLAttributes<HTMLDivElement>`        | `-`         | The other attributes go to the overlay element.      |

The overlay moves with `--sortable-overlay-x` and `--sortable-overlay-y`, and it shows `data-can-drop`. With an overlay, the item at its place shows `data-placeholder`: hide it, and the other items close its place with `--sortable-shift`. A keyboard drag shows no overlay: the item moves with `--sortable-drag-x` and `--sortable-drag-y`. The overlay has the `z-index` of a popover, thus a column or a row with a `z-index` does not cover it. To change it, set the `z-index` in `style`, not in a class. An ancestor with a `transform`, a `filter` or `contain` moves a fixed element. In that case, put the overlay in a `Portal` inside the root. The context of the root goes through the portal:

```svelte
<Sortable.Root>
	<!-- the lists -->
	<Portal>
		<Sortable.Overlay class="rounded shadow-lg" />
	</Portal>
</Sortable.Root>
```

Without `children`, the overlay holds a copy of the element of the item. The copy has the same markup and classes, thus the same size, content and scroll. The copy loses `id`, `name`, `tabindex` and the data attributes of the drag, the focus and the press. It has `data-sortable-copy`: use it for the look of the lifted item, for example a shadow. The text styles of the list go to the copy. A style that needs a selector from outside the item does not.

```svelte
<Sortable.Item id={task.id} class="data-sortable-copy:shadow-lg">{task.title}</Sortable.Item>
<!-- after the lists -->
<Sortable.Overlay />
```

Give `children` for a different view. The snippet receives `itemId`, `listId` and `canDrop`. Make it the size of the overlay, which is the size of the item.

```svelte
<Sortable.Overlay class="rounded shadow-lg">
	{#snippet children({ itemId })}
		{tasks.find((task) => task.id === itemId)?.title}
	{/snippet}
</Sortable.Overlay>
```
