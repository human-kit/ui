import { getContext, setContext } from 'svelte';

const TREE_ITEM_BUILD_KEY = Symbol('tree-item-build');

export type TreeItemBuildContext = {
	/**
	 * Records that a `Tree.Children` (or a nested item) sits in the item. The returned function
	 * lets go of it when that part unmounts.
	 */
	retainChildren: () => () => void;
	/** Whether the nested items mount now. Only the hidden registration pass mounts them. */
	shouldMountChildren?: () => boolean;
};

export function setTreeItemBuildContext(context: TreeItemBuildContext) {
	setContext(TREE_ITEM_BUILD_KEY, context);
	return context;
}

export function getTreeItemBuildContext() {
	return getContext<TreeItemBuildContext | undefined>(TREE_ITEM_BUILD_KEY);
}

export function useTreeItemBuildContext() {
	const context = getTreeItemBuildContext();
	if (!context) {
		throw new Error('Tree.Children must be used within Tree.Item');
	}
	return context;
}
