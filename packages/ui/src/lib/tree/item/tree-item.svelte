<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import {
		setTreeLevelContext,
		useTreeContext,
		useTreeLevelContext,
		type TreeNodeId
	} from '../root/context.svelte.js';
	import { getTreeRenderMode } from '../root/render-mode.js';
	import { getTreeItemBuildContext, setTreeItemBuildContext } from './build-context.js';
	import type { TreeItemProps } from '../types.js';

	let {
		id,
		value,
		title,
		textValue,
		disabled = false,
		children,
		class: className = '',
		...restProps
	}: TreeItemProps = $props();

	const tree = useTreeContext();
	const levelContext = useTreeLevelContext();
	const renderMode = getTreeRenderMode();
	const parentItem = getTreeItemBuildContext();
	// The item registers in the tree's hidden pass. Inside a visible row it only tells the row it
	// has children: the row itself is drawn by the root.
	const registers = renderMode === 'collect';

	const releaseParent = parentItem?.retainChildren();

	const resolvedId: TreeNodeId = untrack(() =>
		id !== undefined
			? id
			: value && typeof value === 'object' && 'id' in value
				? (value as { id: TreeNodeId }).id
				: tree.createGeneratedId('tree-item')
	);
	const parentId = untrack(() => levelContext.parentId);
	const sectionId = untrack(() => levelContext.sectionId);
	const level = untrack(() => levelContext.level);
	function getTextValue() {
		return (
			textValue ?? title ?? (typeof value === 'string' ? value : undefined) ?? String(resolvedId)
		);
	}

	let destroyed = false;
	// The item's markup runs in the hidden pass only to find what sits under it, and its row
	// draws it again. So it runs there on the first render, where the server needs to know which
	// rows are branches before it writes them, and while the branch is open, to mount the
	// children. A closed branch mounts nothing below it, unless descendant propagation needs its
	// subtree: for a selection that reaches it, or once the background registration gets there.
	const firstRenderPass = registers && untrack(() => tree.claimInitialProbe());
	const childMountFlag = registers
		? untrack(() => tree.claimChildMountFlag(resolvedId, parentId, firstRenderPass))
		: undefined;
	const mountsChildren = $derived(
		registers &&
			(tree.isExpanded(resolvedId) ||
				(tree.selectionPropagation === 'descendants' && !!childMountFlag?.value))
	);
	const runsMarkup = $derived(firstRenderPass || mountsChildren);

	function getRegistration() {
		return {
			id: resolvedId,
			parentId,
			sectionId,
			level,
			textValue: getTextValue(),
			disabled,
			hasChildren: false,
			render: children,
			className,
			domProps: restProps
		};
	}

	if (registers) {
		setTreeLevelContext({ parentId: resolvedId, sectionId, level: level + 1 });
		setTreeItemBuildContext({
			retainChildren: () => {
				const release = tree.retainChildren(resolvedId);
				// Read once the current update settles: a part that leaves with the hidden pass
				// of a closed branch says nothing about whether the node still has children.
				return () => queueMicrotask(() => release(!destroyed && runsMarkup));
			},
			shouldMountChildren: () => mountsChildren
		});
		tree.registerNode(untrack(getRegistration));

		$effect(() => {
			tree.registerNode(getRegistration());
			// Children that closed with this branch and did not come back with it are gone.
			if (mountsChildren) queueMicrotask(() => tree.pruneHiddenChildren(resolvedId));
		});
	}

	onDestroy(() => {
		destroyed = true;
		releaseParent?.();
		if (registers) tree.releaseNode(resolvedId);
	});
</script>

{#if runsMarkup}
	{@render children?.()}
{/if}
