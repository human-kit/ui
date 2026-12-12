<script lang="ts">
	import {
		SORTABLE_MOVE_OPTIONS,
		SORTABLE_MOVE_OPTIONS_FOR,
		localize
	} from '../../internal/localized-strings.js';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import { getSortableItemContext, useSortableRootContext } from '../root/context.js';
	import type { SortableMoveTargetsProps, SortableMoveTargetsRenderState } from '../types.js';
	import { getSortableMoveTargets } from './move-targets.js';

	/**
	 * Sortable.MoveTargets — a second way to move an item, without a drag.
	 *
	 * It makes no element. It gives its content the places that the item can move to, with a label
	 * in the locale, and you make a menu item or a button for each. A choice moves the item as a
	 * drop does: `onMove` and `onDragEnd` with the reason `menu`, an announcement, and the focus on
	 * the item after the move. It is a separate part, thus a page without it does not load it.
	 */
	let { itemId, listPosition = 'end', children }: SortableMoveTargetsProps = $props();

	const root = useSortableRootContext('Sortable.MoveTargets');
	const item = getSortableItemContext();

	const localeStore = getLocaleContext()?.locale;
	const locale = $derived($localeStore);

	const id = $derived(itemId ?? item?.id);

	// Each value is a lazy derived behind a getter: a closed menu reads only `triggerLabel`, thus
	// the targets of an item are found only when its menu shows them.
	const targets = $derived(
		id === undefined ? [] : getSortableMoveTargets(root, id, { locale, listPosition })
	);
	const itemLabel = $derived.by(() => {
		if (id === undefined) return '';
		if (item?.id === id && item.label) return item.label;
		for (const list of root.getLists()) {
			const registration = list.getItem(id);
			if (registration) return registration.label();
		}
		return '';
	});
	const triggerLabel = $derived(
		itemLabel
			? localize(locale, SORTABLE_MOVE_OPTIONS_FOR, { item: itemLabel })
			: localize(locale, SORTABLE_MOVE_OPTIONS)
	);

	const renderState: SortableMoveTargetsRenderState = {
		get targets() {
			return targets;
		},
		get itemLabel() {
			return itemLabel;
		},
		get triggerLabel() {
			return triggerLabel;
		}
	};
</script>

{@render children?.(renderState)}
