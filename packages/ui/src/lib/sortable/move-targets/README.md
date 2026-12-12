# Sortable MoveTargets

## API reference

### Sortable.MoveTargets

Name: `Sortable.MoveTargets`  
Description: A second way to move an item, without a drag. It makes no element. It gives its content the places that the item can move to, with labels in the locale. You make a menu item or a button for each place.

| Prop           | Type                                        | Default     | Description                                                               |
| -------------- | ------------------------------------------- | ----------- | ------------------------------------------------------------------------- |
| `itemId`       | `SortableKey`                               | `undefined` | The id of the item to move. The default is the `Sortable.Item` around it. |
| `listPosition` | `'start' \| 'end'`                          | `'end'`     | Where a move to a different list puts the item.                           |
| `children`     | `Snippet<[SortableMoveTargetsRenderState]>` | `undefined` | The content. It receives `targets`, `itemLabel` and `triggerLabel`.       |

Each target has `key`, `kind` (`previous`, `next`, `first`, `last` or `list`), `label`, `to`, `disabled` and `move()`. A choice moves the item as a drop does: `onMove` and `onDragEnd` receive the reason `menu`, the live region says the move, and the item takes the focus after the move.

A list that is disabled, or whose `accepts` refuses the item, is not in the targets. A full list is in the targets, with `disabled`. In a horizontal list the labels say left, right, start and end, in the text direction.

### Context utilities

- `getSortableMoveTargets(context, itemId, options)` gives the same targets from the root context, for a composition of your own.

```svelte
<Sortable.Item id={task.id} label={task.title}>
	{task.title}
	<Sortable.MoveTargets>
		{#snippet children({ targets, triggerLabel })}
			<Menu.Root>
				<Menu.Trigger aria-label={triggerLabel}>…</Menu.Trigger>
				<Menu.Content>
					{#each targets as target (target.key)}
						<Menu.Item disabled={target.disabled} onAction={target.move}>{target.label}</Menu.Item>
					{/each}
				</Menu.Content>
			</Menu.Root>
		{/snippet}
	</Sortable.MoveTargets>
</Sortable.Item>
```
