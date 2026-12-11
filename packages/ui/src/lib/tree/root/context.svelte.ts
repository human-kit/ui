/* eslint-disable svelte/prefer-svelte-reactivity --
 * The Map/Set instances below are transient collections rebuilt inside `$derived`
 * getters. Svelte forbids mutating a reactive collection (SvelteMap/SvelteSet)
 * inside a derived (state_unsafe_mutation), and reactivity here is already driven
 * by a version signal + reassignment — so plain Map/Set is intentional and correct.
 */
import { flushSync, getContext, setContext } from 'svelte';
import type { Snippet } from 'svelte';
import { asCommand } from '../../internal/as-command.js';
import { dev } from '../../internal/environment.js';

const TREE_KEY = Symbol('tree');
const TREE_LEVEL_KEY = Symbol('tree-level');
const TREE_SECTION_KEY = Symbol('tree-section');

export type TreeNodeId = string | number;
export type TreeSelectionMode = 'none' | 'single' | 'multiple';
export type TreeSelectionBehavior = 'toggle' | 'replace';
export type TreeDisabledBehavior = 'selection' | 'all';
export type TreeActionHandler = (id: TreeNodeId) => void;
export type TreeSelectionState = 'none' | 'some' | 'all';
export type TreeNodePressSource = 'pointer' | 'keyboard-enter' | 'keyboard-space';

export type TreeNodeRegistration = {
	id: TreeNodeId;
	parentId: TreeNodeId | null;
	sectionId: TreeNodeId | null;
	level: number;
	textValue: string;
	disabled: boolean;
	hasChildren: boolean;
	render?: Snippet;
	className?: string;
	domProps?: Record<string, unknown>;
	element?: HTMLElement;
	order: number;
};

export type TreeSectionRegistration = {
	id: TreeNodeId | null;
	labelId?: string;
	ariaLabel?: string;
	header?: Snippet;
	headerClassName?: string;
	headerProps?: Record<string, unknown>;
	className?: string;
	domProps?: Record<string, unknown>;
	order: number;
};

export type TreeVisibleNode = TreeNodeRegistration & {
	isExpanded: boolean;
	isSelected: boolean;
	isFocused: boolean;
	setSize: number;
	posInSet: number;
};

export type TreeLevelContext = {
	parentId: TreeNodeId | null;
	sectionId: TreeNodeId | null;
	level: number;
};

export type TreeSectionContext = {
	sectionId: TreeNodeId | null;
	setHeader: (
		header:
			| {
					id: string;
					render?: Snippet;
					className?: string;
					domProps?: Record<string, unknown>;
			  }
			| undefined
	) => void;
	getHeaderId: () => string | undefined;
};

export type CreateTreeContextOptions = {
	/**
	 * Per-instance uid (Tree.Root passes `$props.id()`) used to prefix every
	 * generated DOM id so two trees on the same page never collide.
	 */
	instanceId?: string;
	selectionMode?: TreeSelectionMode;
	selectionBehavior?: TreeSelectionBehavior;
	disabledBehavior?: TreeDisabledBehavior;
	disallowEmptySelection?: boolean;
	selectionPropagation?: 'none' | 'descendants';
	initialSelectedKeys?: Iterable<TreeNodeId>;
	initialExpandedKeys?: Iterable<TreeNodeId>;
	disabledKeys?: Iterable<TreeNodeId>;
	/** See `TreeRootProps.partiallySelectedKeys`. */
	partiallySelectedKeys?: Iterable<TreeNodeId>;
	/**
	 * Set by `Tree.Root`: items mount the children of a closed branch only on demand, so with
	 * descendant propagation the subtrees a selection reaches are registered before it is read.
	 * A context built by hand registers every node itself and leaves it off.
	 */
	lazyRegistration?: boolean;
	onSelectionChange?: (keys: Set<TreeNodeId>) => void;
	onExpandedKeysChange?: (keys: Set<TreeNodeId>) => void;
	onAction?: TreeActionHandler;
};

type TreeSelectionInteraction = {
	shiftKey?: boolean;
	ctrlKey?: boolean;
	metaKey?: boolean;
	altKey?: boolean;
};

function idsEqual(left: TreeNodeId | null, right: TreeNodeId | null) {
	return String(left) === String(right);
}

// Key identity: `idsEqual` compares loosely (1 == '1') while `Set`/`Map`
// lookups compare strictly, so numeric item ids combined with string keys
// (e.g. `defaultExpandedKeys={['1']}` with `id={1}`) used to silently never
// match. Every key is therefore normalized to its string form at the context
// boundary — sets, buckets and comparisons all operate on normalized keys, and
// keys handed back to consumers (callbacks, `getSelectedKeys`, visible nodes)
// are the normalized string form.
function toKey(id: TreeNodeId): TreeNodeId {
	return typeof id === 'number' ? String(id) : id;
}

function toNullableKey(id: TreeNodeId | null): TreeNodeId | null {
	return id === null ? null : toKey(id);
}

function toKeySet(keys?: Iterable<TreeNodeId>): Set<TreeNodeId> {
	const set = new Set<TreeNodeId>();
	for (const key of keys ?? []) set.add(toKey(key));
	return set;
}

function setsEqual(left: Set<TreeNodeId>, right: Set<TreeNodeId>) {
	if (left.size !== right.size) return false;
	for (const key of left) {
		if (!right.has(key)) return false;
	}
	return true;
}

function recordsEqual(
	left: Record<string, unknown> | undefined,
	right: Record<string, unknown> | undefined
) {
	if (left === right) return true;
	if (!left || !right) return false;

	const leftKeys = Object.keys(left);
	const rightKeys = Object.keys(right);
	if (leftKeys.length !== rightKeys.length) return false;

	for (const key of leftKeys) {
		if (!Object.is(left[key], right[key])) return false;
	}

	return true;
}

function removeIdFromBucket(
	bucketMap: Map<TreeNodeId | null, TreeNodeId[]>,
	bucketId: TreeNodeId | null,
	id: TreeNodeId
) {
	const bucket = bucketMap.get(bucketId);
	if (!bucket) return;

	const nextBucket = bucket.filter((entry) => !idsEqual(entry, id));
	if (nextBucket.length === 0) {
		bucketMap.delete(bucketId);
		return;
	}

	bucketMap.set(bucketId, nextBucket);
}

// A node that can turn into a branch, or stop being one, without a structure change: read by
// its row so the chevron shows in the same update as the `Tree.Children` that announces it.
class BranchFlag {
	value = $state(false);
	constructor(value: boolean) {
		this.value = value;
	}
}

// Whether a closed branch mounts its children in the hidden pass, read by its item.
class ChildMountFlag {
	value = $state(false);
	constructor(value: boolean) {
		this.value = value;
	}
}

type IdleDeadlineLike = { timeRemaining: () => number };

/** Nodes loaded per flush by the background registration. */
const BACKGROUND_BATCH = 8;
/** Budget of one background step where `requestIdleCallback` is missing. */
const FALLBACK_IDLE_MS = 8;

function requestIdle(callback: (deadline: IdleDeadlineLike) => void) {
	if (typeof requestIdleCallback === 'function') {
		const handle = requestIdleCallback(callback);
		return () => cancelIdleCallback(handle);
	}
	const handle = setTimeout(() => {
		const end = performance.now() + FALLBACK_IDLE_MS;
		callback({ timeRemaining: () => Math.max(0, end - performance.now()) });
	}, 1);
	return () => clearTimeout(handle);
}

export type TreeContext = {
	/**
	 * Microtask-coalesced counter bumped on any structural change (node/section
	 * registration and unregistration, text-value updates). Structure is the one
	 * part of the tree that is NOT fine-grained reactive state: the flattened
	 * visible-nodes list is expensive to rebuild, so it lives in a plain cache
	 * and reactive consumers of that cache subscribe via `void context.structureEpoch`.
	 */
	structureEpoch: number;
	/** Per-instance uid prefixed onto every generated DOM id (may be empty). */
	instanceId: string;
	selectionMode: TreeSelectionMode;
	selectionBehavior: TreeSelectionBehavior;
	disabledBehavior: TreeDisabledBehavior;
	selectionPropagation: 'none' | 'descendants';
	disallowEmptySelection: boolean;
	disabledKeys: Set<TreeNodeId>;
	setConfig: (
		config: Partial<{
			selectionMode: TreeSelectionMode;
			selectionBehavior: TreeSelectionBehavior;
			disabledBehavior: TreeDisabledBehavior;
			selectionPropagation: 'none' | 'descendants';
			disallowEmptySelection: boolean;
			onAction: TreeActionHandler | undefined;
		}>
	) => void;
	registerNode: (node: Omit<TreeNodeRegistration, 'order'>) => void;
	unregisterNode: (id: TreeNodeId) => void;
	/**
	 * Called by an item that unmounts. Under a closed branch the node only went out of sight: it
	 * leaves the collection but keeps its selected and expanded keys. Anywhere else it is gone.
	 */
	releaseNode: (id: TreeNodeId) => void;
	/**
	 * Called once a branch opens and its children have mounted again: a child that closed with
	 * the branch and did not come back was removed meanwhile, so its keys go too.
	 */
	pruneHiddenChildren: (parentId: TreeNodeId) => void;
	/**
	 * Records a part that makes the node a branch (`Tree.Children`, or a nested item). The
	 * returned function lets go of it, and takes whether the part's row or pass still stands:
	 * a part removed from a standing row means the children are gone; one that leaves with its
	 * row says nothing.
	 */
	retainChildren: (id: TreeNodeId) => (ownerStillMounted: boolean) => void;
	/** Called when a row has mounted its content: with no part holding children, it has none. */
	confirmChildren: (id: TreeNodeId) => void;
	/**
	 * The root opens the first render. Items that mount during it run their markup in the hidden
	 * pass when `probe` is set (on the server and while hydrating), up to `limit` of them.
	 */
	beginInitialRender: (options: { probe: boolean; limit: number }) => void;
	endInitialRender: () => void;
	claimInitialProbe: () => boolean;
	/**
	 * Called by an item of the hidden pass as it mounts. The flag says whether its children
	 * mount while it is closed; with `probed`, the item's markup runs now, so its branch state
	 * is known.
	 */
	claimChildMountFlag: (
		id: TreeNodeId,
		parentId: TreeNodeId | null,
		probed: boolean
	) => { readonly value: boolean };
	/**
	 * With descendant propagation, registers the rest of the tree a few nodes at a time while
	 * the browser is idle, so closed branches learn whether they are partly selected.
	 */
	startBackgroundRegistration: () => void;
	stopBackgroundRegistration: () => void;
	/** Whether the background registration still has nodes to reach. */
	isBackgroundRegistrationPending: () => boolean;
	setPartiallySelectedKeys: (keys?: Iterable<TreeNodeId>) => void;
	beginTeardown: () => void;
	registerSection: (section: Omit<TreeSectionRegistration, 'order'>) => void;
	unregisterSection: (id: TreeNodeId | null) => void;
	getSections: () => TreeSectionRegistration[];
	setNodeElement: (id: TreeNodeId, element?: HTMLElement) => void;
	/**
	 * Lets a virtualized root bring an unrendered row into the window. `focusById` calls it when
	 * the target row has no element yet, and focuses the row once it mounts.
	 */
	setNodeScroller: (scroller: ((id: TreeNodeId) => void) | null) => void;
	setNodeTextValue: (id: TreeNodeId, textValue: string) => void;
	hasChildren: (id: TreeNodeId) => boolean;
	isExpanded: (id: TreeNodeId) => boolean;
	setExpandedKeys: (keys?: Iterable<TreeNodeId>) => void;
	expandNode: (id: TreeNodeId) => void;
	collapseNode: (id: TreeNodeId) => void;
	toggleNodeExpansion: (id: TreeNodeId) => void;
	getExpandedKeys: () => Set<TreeNodeId>;
	setSelectedKeys: (keys?: Iterable<TreeNodeId>) => void;
	getSelectedKeys: () => Set<TreeNodeId>;
	isSelected: (id: TreeNodeId) => boolean;
	setItemSelection: (id: TreeNodeId, selected: boolean) => void;
	getSelectionState: (id: TreeNodeId) => TreeSelectionState;
	pressSelection: (id: TreeNodeId, interaction?: TreeSelectionInteraction) => void;
	extendSelectionToNode: (id: TreeNodeId, anchorOverride?: TreeNodeId | null) => void;
	pressNode: (
		id: TreeNodeId,
		source: TreeNodePressSource,
		interaction?: TreeSelectionInteraction
	) => void;
	clearSelection: () => void;
	isDisabled: (id: TreeNodeId, localDisabled?: boolean) => boolean;
	isSelectionDisabled: (id: TreeNodeId, localDisabled?: boolean) => boolean;
	isActionDisabled: (id: TreeNodeId, localDisabled?: boolean) => boolean;
	getVisibleNodes: () => TreeVisibleNode[];
	getVisibleNodeById: (id: TreeNodeId) => TreeVisibleNode | undefined;
	getFirstVisibleId: () => TreeNodeId | null;
	getLastVisibleId: () => TreeNodeId | null;
	getNextVisibleId: (id: TreeNodeId | null) => TreeNodeId | null;
	getPreviousVisibleId: (id: TreeNodeId | null) => TreeNodeId | null;
	getFirstSelectedVisibleId: () => TreeNodeId | null;
	getFirstFocusableVisibleId: () => TreeNodeId | null;
	getLastFocusableVisibleId: () => TreeNodeId | null;
	getNextFocusableVisibleId: (id: TreeNodeId | null) => TreeNodeId | null;
	getPreviousFocusableVisibleId: (id: TreeNodeId | null) => TreeNodeId | null;
	getParentId: (id: TreeNodeId) => TreeNodeId | null;
	getFirstChildId: (id: TreeNodeId) => TreeNodeId | null;
	getFirstFocusableChildId: (id: TreeNodeId) => TreeNodeId | null;
	setFocusedId: (id: TreeNodeId | null) => void;
	getFocusedId: () => TreeNodeId | null;
	isFocused: (id: TreeNodeId) => boolean;
	setFocusedElement: (element: HTMLElement | null) => void;
	getFocusedElement: () => HTMLElement | null;
	setFocusVisible: (visible: boolean) => void;
	getFocusVisible: () => boolean;
	focusById: (id: TreeNodeId | null) => void;
	activateFocusedNode: () => void;
	getNodeTextValue: (id: TreeNodeId) => string | undefined;
	findTypeaheadMatch: (query: string, fromId?: TreeNodeId | null) => TreeNodeId | null;
	createGeneratedId: (prefix: string) => string;
	setDisabledKeys: (keys?: Iterable<TreeNodeId>) => void;
};

export function createTreeContext(options: CreateTreeContextOptions = {}): TreeContext {
	const {
		instanceId = '',
		selectionMode = 'none',
		selectionBehavior = 'toggle',
		disabledBehavior = 'all',
		disallowEmptySelection = false,
		selectionPropagation = 'none',
		initialSelectedKeys,
		initialExpandedKeys,
		disabledKeys,
		partiallySelectedKeys,
		lazyRegistration = false,
		onSelectionChange,
		onExpandedKeysChange,
		onAction
	} = options;

	// STRUCTURE — deliberately non-reactive. Node/section registries, ordering
	// buckets and the flattened visible-nodes list are plain data: recomputing the
	// visible list is expensive, so it stays a plain cache invalidated
	// synchronously and consumers are notified through the single
	// microtask-coalesced `structureEpoch` counter below (same batching semantics
	// as the previous `structureVersion` store).
	const nodes = new Map<TreeNodeId, TreeNodeRegistration>();
	const sections = new Map<TreeNodeId | null, TreeSectionRegistration>();
	const childIdsByParent = new Map<TreeNodeId | null, TreeNodeId[]>();
	const sectionRootIds = new Map<TreeNodeId | null, TreeNodeId[]>();
	let nodeOrder = 0;
	let sectionOrder = 0;
	let generatedIdCount = 0;
	let visibleNodesCache: TreeVisibleNode[] | null = null;
	let effectiveSelectedKeysCache: Set<TreeNodeId> | null = null;
	let structureNotificationQueued = false;
	let isTearingDown = false;
	let unregisterEmitsQueued = false;
	let pendingUnregisterSelectionEmit = false;
	let pendingUnregisterExpansionEmit = false;
	// Branch state that does not depend on the children being mounted: a closed branch mounts
	// nothing below it, so its `Tree.Children` is the only sign that it has children.
	const childSourceCounts = new Map<TreeNodeId, number>();
	const childBearingKeys = new Set<TreeNodeId>();
	// Nodes unmounted because a branch above them closed, by parent, until it opens again.
	const hiddenChildrenByParent = new Map<TreeNodeId, Set<TreeNodeId>>();
	const hiddenParentById = new Map<TreeNodeId, TreeNodeId>();
	let initialRender: { probe: boolean; limit: number; claimed: number } | null = null;
	// Lazy registration under descendant propagation. A closed branch mounts its children in the
	// hidden pass once a selection needs them or the background registration reaches it, and
	// keeps them: an item that unmounts there was removed, so it can drop its keys.
	const childMountFlags = new Map<TreeNodeId, ChildMountFlag>();
	const childMountKeys = new Set<TreeNodeId>();
	// Branches whose whole subtree was asked for: the items under them mount loaded too.
	const subtreeMountKeys = new Set<TreeNodeId>();
	// Nodes whose markup ran somewhere, so whether they have children is known.
	const probedKeys = new Set<TreeNodeId>();
	// Depth first, so the subtrees put on top finish before the rest.
	let backgroundStack: TreeNodeId[] = [];
	let cancelBackgroundStep: (() => void) | null = null;
	let backgroundStarted = false;
	let backgroundComplete = false;

	let structureEpoch = $state(0);
	const branchFlags = new Map<TreeNodeId, BranchFlag>();
	// The rows of the last visible list, and the registrations they were built from, by id, to
	// hand back unchanged ones.
	let previousVisibleById = new Map<TreeNodeId, TreeVisibleNode>();
	let previousRegistrationById = new Map<TreeNodeId, TreeNodeRegistration>();
	let nextRegistrationById = new Map<TreeNodeId, TreeNodeRegistration>();

	// Fine-grained reactive state: config, selection, expansion and focus.
	let currentSelectionMode = $state(selectionMode);
	let currentSelectionBehavior = $state(selectionBehavior);
	let currentDisabledBehavior = $state(disabledBehavior);
	let currentSelectionPropagation = $state(selectionPropagation);
	// Read by `releaseNode` from teardown code: see `settledExpandedKeys`.
	let settledSelectionPropagation = selectionPropagation;
	let currentDisallowEmptySelection = $state(disallowEmptySelection);
	// Callbacks are never rendered from; kept plain.
	let currentOnAction = onAction;
	// The key sets are always replaced wholesale, so `$state.raw` + reassignment
	// gives whole-set reactivity without proxying every entry.
	const initialSelection = toKeySet(initialSelectedKeys);
	let disabledKeySet = $state.raw(toKeySet(disabledKeys));
	let partialKeyHint = $state.raw(toKeySet(partiallySelectedKeys));
	let selectedKeys = $state.raw(initialSelection);
	let expandedKeys = $state.raw(toKeySet(initialExpandedKeys));
	// The same keys outside reactivity. Teardown code reads the state as it was before the
	// update that runs it, so an item unmounting because its branch closed would still find the
	// branch open: `releaseNode` reads this copy instead.
	let settledExpandedKeys = expandedKeys;
	let focusedId = $state<TreeNodeId | null>(null);
	let focusedElement = $state<HTMLElement | null>(null);
	let focusVisible = $state(false);
	let nodeScroller: ((id: TreeNodeId) => void) | null = null;
	let pendingFocusId: TreeNodeId | null = null;
	// Only read by range-selection commands, never rendered from — stays plain.
	// (The old store implementation bumped `selectionVersion` on anchor-only
	// changes; consumers re-derived to identical values, so nothing observable
	// is lost by not notifying here.)
	let selectionAnchorId: TreeNodeId | null = initialSelection.values().next().value ?? null;

	function invalidateStructureCaches() {
		visibleNodesCache = null;
		effectiveSelectedKeysCache = null;
	}

	function bumpStructure() {
		invalidateStructureCaches();
		if (structureNotificationQueued) return;

		structureNotificationQueued = true;
		// Coalesces a synchronous burst of (un)registrations into a single epoch
		// bump. This also keeps the `$state` write out of deriveds/template
		// expressions that invoke registration commands (no `state_unsafe_mutation`).
		queueMicrotask(() => {
			structureNotificationQueued = false;
			structureEpoch += 1;
		});
	}

	function invalidateSelectedKeysCache() {
		effectiveSelectedKeysCache = null;
	}

	function emitSelectionChange() {
		// The version-store implementation invalidated the row caches on every
		// selection notification (visible nodes embed `isSelected`); keep that.
		invalidateStructureCaches();
		// A no-op after a selection command, which completes it first; this covers the emit
		// that follows an unregister.
		registerSelectionScope();
		onSelectionChange?.(new Set(getEffectiveSelectedKeys()));
	}

	function emitExpansionChange() {
		invalidateStructureCaches();
		onExpandedKeysChange?.(new Set(expandedKeys));
	}

	// Unregister emits are deferred to a microtask so that a full-tree teardown
	// (every item unregistering synchronously while the root unmounts) can be
	// suppressed by `beginTeardown()` regardless of onDestroy ordering, without
	// firing spurious selection/expansion callbacks on unmount.
	function queueUnregisterEmits() {
		if (unregisterEmitsQueued) return;

		unregisterEmitsQueued = true;
		queueMicrotask(() => {
			unregisterEmitsQueued = false;
			const shouldEmitSelection = pendingUnregisterSelectionEmit;
			const shouldEmitExpansion = pendingUnregisterExpansionEmit;
			pendingUnregisterSelectionEmit = false;
			pendingUnregisterExpansionEmit = false;
			if (isTearingDown) return;
			if (shouldEmitSelection) emitSelectionChange();
			if (shouldEmitExpansion) emitExpansionChange();
		});
	}

	function beginTeardown() {
		isTearingDown = true;
	}

	function setDisabledKeys(keys?: Iterable<TreeNodeId>) {
		const nextDisabledKeys = toKeySet(keys);
		if (setsEqual(disabledKeySet, nextDisabledKeys)) return;
		disabledKeySet = nextDisabledKeys;
		invalidateSelectedKeysCache();
	}

	function setConfig(
		config: Partial<{
			selectionMode: TreeSelectionMode;
			selectionBehavior: TreeSelectionBehavior;
			disabledBehavior: TreeDisabledBehavior;
			selectionPropagation: 'none' | 'descendants';
			disallowEmptySelection: boolean;
			onAction: TreeActionHandler | undefined;
		}>
	) {
		let changed = false;

		if (config.selectionMode !== undefined && config.selectionMode !== currentSelectionMode) {
			currentSelectionMode = config.selectionMode;
			changed = true;
		}

		if (
			config.selectionBehavior !== undefined &&
			config.selectionBehavior !== currentSelectionBehavior
		) {
			currentSelectionBehavior = config.selectionBehavior;
			changed = true;
		}

		if (
			config.disabledBehavior !== undefined &&
			config.disabledBehavior !== currentDisabledBehavior
		) {
			currentDisabledBehavior = config.disabledBehavior;
			changed = true;
		}

		if (
			config.selectionPropagation !== undefined &&
			config.selectionPropagation !== currentSelectionPropagation
		) {
			currentSelectionPropagation = config.selectionPropagation;
			settledSelectionPropagation = config.selectionPropagation;
			changed = true;
		}

		if (
			config.disallowEmptySelection !== undefined &&
			config.disallowEmptySelection !== currentDisallowEmptySelection
		) {
			currentDisallowEmptySelection = config.disallowEmptySelection;
			changed = true;
		}

		if ('onAction' in config && config.onAction !== currentOnAction) {
			currentOnAction = config.onAction;
			changed = true;
		}

		if (changed) {
			invalidateSelectedKeysCache();
		}
	}

	function sortIds(ids: TreeNodeId[]) {
		ids.sort((left, right) => {
			const leftNode = nodes.get(left);
			const rightNode = nodes.get(right);
			return (leftNode?.order ?? 0) - (rightNode?.order ?? 0);
		});
	}

	// The buckets are kept in registration order (`sortIds` on insert), which is the markup order.
	// Rows are drawn in this order, so sorting them by their DOM position could only give it
	// back, at the price of a DOM walk per comparison on every rebuild.
	function getChildrenOf(parentId: TreeNodeId | null) {
		const childIds = childIdsByParent.get(parentId) ?? [];
		return childIds
			.map((id) => nodes.get(id))
			.filter((node): node is TreeNodeRegistration => !!node);
	}

	function getSectionRoots(sectionId: TreeNodeId | null) {
		const rootIds = sectionRootIds.get(sectionId) ?? [];
		return rootIds
			.map((id) => nodes.get(id))
			.filter((node): node is TreeNodeRegistration => !!node);
	}

	function getSections() {
		// Sections live in plain structure; subscribe via the structure epoch.
		void structureEpoch;
		return [...sections.values()].sort((left, right) => left.order - right.order);
	}

	function getEffectiveSelectedKeys() {
		// Read every reactive input BEFORE the cache check so reactive consumers
		// stay subscribed even when the value is served from the plain cache
		// (a cache hit would otherwise register no dependencies).
		void structureEpoch;
		const selection = selectedKeys;
		const propagation = currentSelectionPropagation;
		void disabledKeySet;

		if (effectiveSelectedKeysCache) {
			return effectiveSelectedKeysCache;
		}

		if (propagation !== 'descendants') {
			effectiveSelectedKeysCache = new Set(selection);
			return effectiveSelectedKeysCache;
		}

		const effectiveSelectedKeys = new Set(selection);
		const queue = [...selection];
		while (queue.length > 0) {
			const currentId = queue.shift();
			if (currentId === undefined) break;

			for (const childId of childIdsByParent.get(currentId) ?? []) {
				queue.push(childId);
				if (isSelectionDisabled(childId, nodes.get(childId)?.disabled)) continue;
				effectiveSelectedKeys.add(childId);
			}
		}

		addFullySelectedAncestors(effectiveSelectedKeys);
		effectiveSelectedKeysCache = effectiveSelectedKeys;
		return effectiveSelectedKeysCache;
	}

	// The other half of the propagation: a branch whose selectable descendants are all selected
	// is selected too, the same as when it was checked itself. Unchecking one of them drops it
	// again, so the keys always match the checkboxes. A disabled branch is never added, but it
	// passes the state up to its own parent.
	function addFullySelectedAncestors(effectiveSelectedKeys: Set<TreeNodeId>) {
		const candidates = new Set<TreeNodeId>();
		for (const id of effectiveSelectedKeys) {
			let parentId = nodes.get(id)?.parentId ?? null;
			while (parentId !== null && !candidates.has(parentId)) {
				candidates.add(parentId);
				parentId = nodes.get(parentId)?.parentId ?? null;
			}
		}
		if (candidates.size === 0) return;

		// Deepest first, so each child is settled before its parent is read.
		const ordered = [...candidates]
			.filter((id) => nodes.has(id) && !effectiveSelectedKeys.has(id))
			.sort((left, right) => (nodes.get(right)?.level ?? 0) - (nodes.get(left)?.level ?? 0));
		const fullDisabled = new Set<TreeNodeId>();
		for (const id of ordered) {
			const childIds = childIdsByParent.get(id) ?? [];
			if (childIds.length === 0) continue;
			const full = childIds.every(
				(childId) =>
					effectiveSelectedKeys.has(childId) ||
					fullDisabled.has(childId) ||
					(isSelectionDisabled(childId, nodes.get(childId)?.disabled) &&
						!hasSelectableDescendant(childId))
			);
			if (!full) continue;
			if (isSelectionDisabled(id, nodes.get(id)?.disabled)) fullDisabled.add(id);
			else effectiveSelectedKeys.add(id);
		}
	}

	function hasSelectableDescendant(id: TreeNodeId) {
		return getDescendantIds(id).some(
			(descendantId) => !isSelectionDisabled(descendantId, nodes.get(descendantId)?.disabled)
		);
	}

	function collectVisibleNodesFromChildren(
		siblings: TreeNodeRegistration[],
		bucket: TreeVisibleNode[],
		effectiveSelectedKeys: Set<TreeNodeId>
	) {
		const setSize = siblings.length;
		siblings.forEach((node, index) => {
			const hasChildren = nodeHasChildren(node.id);
			const isExpanded = expandedKeys.has(node.id);
			const isSelected = effectiveSelectedKeys.has(node.id);
			const isFocused = idsEqual(focusedId, node.id);
			const posInSet = index + 1;
			const previous = previousVisibleById.get(node.id);
			// Hand back the last row when nothing it carries changed: the row then skips its
			// update, so one branch opening does not touch every other row.
			const visibleNode =
				previous &&
				previousRegistrationById.get(node.id) === node &&
				previous.element === node.element &&
				previous.textValue === node.textValue &&
				previous.hasChildren === hasChildren &&
				previous.isExpanded === isExpanded &&
				previous.isSelected === isSelected &&
				previous.isFocused === isFocused &&
				previous.setSize === setSize &&
				previous.posInSet === posInSet
					? previous
					: {
							...node,
							hasChildren,
							isExpanded,
							isSelected,
							isFocused,
							setSize,
							posInSet
						};
			nextRegistrationById.set(node.id, node);
			bucket.push(visibleNode);
			if (visibleNode.isExpanded) {
				collectVisibleNodesFromChildren(getChildrenOf(node.id), bucket, effectiveSelectedKeys);
			}
		});
	}

	function getVisibleNodes() {
		// The cached rows embed expansion/selection/focus flags: read all of those
		// reactive inputs up front (plus the structure epoch, since the list itself
		// is plain-cached) so consumers stay subscribed across cache hits.
		void structureEpoch;
		void expandedKeys;
		void focusedId;
		const effectiveSelectedKeys = getEffectiveSelectedKeys();

		if (visibleNodesCache) return visibleNodesCache;

		const visibleNodes: TreeVisibleNode[] = [];
		const topLevelSections = getSections();
		if (topLevelSections.length === 0) {
			collectVisibleNodesFromChildren(getChildrenOf(null), visibleNodes, effectiveSelectedKeys);
			return rememberVisibleNodes(visibleNodes);
		}

		for (const section of topLevelSections) {
			collectVisibleNodesFromChildren(
				getSectionRoots(section.id),
				visibleNodes,
				effectiveSelectedKeys
			);
		}

		// Top-level items declared outside any section live in the `null` bucket;
		// walk it too so they are not dropped when sections exist.
		collectVisibleNodesFromChildren(getSectionRoots(null), visibleNodes, effectiveSelectedKeys);

		return rememberVisibleNodes(visibleNodes);
	}

	function rememberVisibleNodes(visibleNodes: TreeVisibleNode[]) {
		visibleNodesCache = visibleNodes;
		previousVisibleById = new Map(visibleNodes.map((node) => [node.id, node]));
		previousRegistrationById = nextRegistrationById;
		nextRegistrationById = new Map();
		return visibleNodes;
	}

	function getVisibleNodeById(id: TreeNodeId) {
		return getVisibleNodes().find((node) => String(node.id) === String(id));
	}

	function isNodeFocusable(node: TreeNodeRegistration) {
		return !isActionDisabled(node.id, node.disabled);
	}

	function getFocusableVisibleNodes() {
		return getVisibleNodes().filter(isNodeFocusable);
	}

	function registerNode(rawNode: Omit<TreeNodeRegistration, 'order'>) {
		const node: Omit<TreeNodeRegistration, 'order'> = {
			...rawNode,
			id: toKey(rawNode.id),
			parentId: toNullableKey(rawNode.parentId),
			sectionId: toNullableKey(rawNode.sectionId)
		};
		const existingNode = nodes.get(node.id);

		if (
			dev &&
			existingNode?.element &&
			node.element &&
			existingNode.element !== node.element &&
			existingNode.element.isConnected
		) {
			console.warn(
				`[Tree] Duplicate item id "${node.id}": a different mounted element is already registered under this id. Item ids must be unique within a tree — the previous registration will be overwritten.`
			);
		}

		if (
			existingNode &&
			idsEqual(existingNode.parentId, node.parentId) &&
			idsEqual(existingNode.sectionId, node.sectionId) &&
			existingNode.level === node.level &&
			existingNode.textValue === node.textValue &&
			existingNode.disabled === node.disabled &&
			existingNode.hasChildren === node.hasChildren &&
			existingNode.render === node.render &&
			existingNode.className === node.className &&
			recordsEqual(existingNode.domProps, node.domProps) &&
			// An item never passes its element (the row sets it): absent means unchanged.
			(!('element' in node) || existingNode.element === node.element)
		) {
			return;
		}

		if (!existingNode) {
			forgetHiddenRecord(node.id);
			queueLateNode(node.id);
		}
		if (!branchFlags.has(node.id)) {
			branchFlags.set(node.id, new BranchFlag(childBearingKeys.has(node.id)));
		}

		if (existingNode) {
			if (!idsEqual(existingNode.parentId, node.parentId)) {
				removeIdFromBucket(childIdsByParent, existingNode.parentId, node.id);
			}

			if (
				existingNode.parentId === null &&
				(node.parentId !== null || !idsEqual(existingNode.sectionId, node.sectionId))
			) {
				removeIdFromBucket(sectionRootIds, existingNode.sectionId ?? null, node.id);
			}
		}

		const normalizedNode = existingNode
			? { ...existingNode, ...node }
			: { ...node, order: (nodeOrder += 1) };
		nodes.set(node.id, normalizedNode);

		const parentBucket = childIdsByParent.get(node.parentId) ?? [];
		if (!parentBucket.some((entry) => idsEqual(entry, node.id))) {
			parentBucket.push(node.id);
			sortIds(parentBucket);
			childIdsByParent.set(node.parentId, parentBucket);
		}

		if (node.parentId === null) {
			const sectionBucket = sectionRootIds.get(node.sectionId ?? null) ?? [];
			if (!sectionBucket.some((entry) => idsEqual(entry, node.id))) {
				sectionBucket.push(node.id);
				sortIds(sectionBucket);
				sectionRootIds.set(node.sectionId ?? null, sectionBucket);
			}
		}

		bumpStructure();
	}

	function unregisterNode(rawId: TreeNodeId) {
		const id = toKey(rawId);
		const existingNode = nodes.get(id);
		nodes.delete(id);
		if (existingNode) {
			removeIdFromBucket(childIdsByParent, existingNode.parentId, id);
			if (existingNode.parentId === null) {
				removeIdFromBucket(sectionRootIds, existingNode.sectionId ?? null, id);
			}
		}
		forgetHiddenChildrenOf(id);
		childSourceCounts.delete(id);
		childBearingKeys.delete(id);
		branchFlags.delete(id);
		forgetChildMount(id);
		dropNodeKeys(id);
		bumpStructure();
	}

	function forgetChildMount(id: TreeNodeId) {
		childMountFlags.delete(id);
		childMountKeys.delete(id);
		subtreeMountKeys.delete(id);
		probedKeys.delete(id);
	}

	// What an unregister does to the key sets: the node's selected and expanded keys go, and the
	// callbacks hear of it once the current burst of unregisters ends.
	function dropNodeKeys(id: TreeNodeId) {
		const wasSelected = selectedKeys.has(id);
		if (wasSelected) {
			const nextSelectedKeys = new Set(selectedKeys);
			nextSelectedKeys.delete(id);
			selectedKeys = nextSelectedKeys;
		}
		invalidateSelectedKeysCache();
		const wasExpanded = expandedKeys.has(id);
		if (wasExpanded) {
			const nextExpandedKeys = new Set(expandedKeys);
			nextExpandedKeys.delete(id);
			expandedKeys = nextExpandedKeys;
			settledExpandedKeys = expandedKeys;
		}
		if (idsEqual(focusedId, id)) focusedId = null;
		if (wasSelected) {
			if (idsEqual(selectionAnchorId, id)) {
				selectionAnchorId = Array.from(selectedKeys)[0] ?? null;
			}
			pendingUnregisterSelectionEmit = true;
		}
		if (wasExpanded) {
			pendingUnregisterExpansionEmit = true;
		}
		if (wasSelected || wasExpanded) {
			queueUnregisterEmits();
		}
	}

	function isUnderClosedBranch(id: TreeNodeId) {
		let parentId = nodes.get(id)?.parentId ?? null;
		while (parentId !== null) {
			if (!settledExpandedKeys.has(parentId)) return true;
			parentId = nodes.get(parentId)?.parentId ?? null;
		}
		return false;
	}

	function releaseNode(rawId: TreeNodeId) {
		const id = toKey(rawId);
		const node = nodes.get(id);
		// With descendant propagation every branch stays mounted, closed or not, so an item that
		// unmounts there was removed.
		if (
			!node ||
			isTearingDown ||
			node.parentId === null ||
			settledSelectionPropagation === 'descendants' ||
			!isUnderClosedBranch(id)
		) {
			unregisterNode(id);
			return;
		}

		// Out of sight only: it leaves the collection, keeps its keys and its branch state, and
		// is remembered under its parent until the branch opens again.
		nodes.delete(id);
		removeIdFromBucket(childIdsByParent, node.parentId, id);
		let hidden = hiddenChildrenByParent.get(node.parentId);
		if (!hidden) {
			hidden = new Set();
			hiddenChildrenByParent.set(node.parentId, hidden);
		}
		hidden.add(id);
		hiddenParentById.set(id, node.parentId);
		// It was under a closed branch, so the visible rows are the same, and without descendant
		// propagation so is the effective selection: the caches stay valid.
	}

	function forgetHiddenRecord(id: TreeNodeId) {
		const parentId = hiddenParentById.get(id);
		if (parentId === undefined) return;
		hiddenParentById.delete(id);
		const siblings = hiddenChildrenByParent.get(parentId);
		siblings?.delete(id);
		if (siblings?.size === 0) hiddenChildrenByParent.delete(parentId);
	}

	// A hidden node that is gone for good, with whatever was hidden under it.
	function dropHiddenNode(id: TreeNodeId) {
		hiddenParentById.delete(id);
		forgetHiddenChildrenOf(id);
		childSourceCounts.delete(id);
		childBearingKeys.delete(id);
		branchFlags.delete(id);
		forgetChildMount(id);
		dropNodeKeys(id);
	}

	function forgetHiddenChildrenOf(parentId: TreeNodeId) {
		const hidden = hiddenChildrenByParent.get(parentId);
		if (!hidden) return;
		hiddenChildrenByParent.delete(parentId);
		for (const id of hidden) dropHiddenNode(id);
	}

	function pruneHiddenChildren(rawParentId: TreeNodeId) {
		const parentId = toKey(rawParentId);
		// Closed again, or gone, before this ran: the record still holds.
		if (!nodes.has(parentId) || !expandedKeys.has(parentId)) return;
		if (!hiddenChildrenByParent.has(parentId)) return;
		forgetHiddenChildrenOf(parentId);
		bumpStructure();
	}

	function nodeHasChildren(id: TreeNodeId) {
		return (
			(childIdsByParent.get(id)?.length ?? 0) > 0 ||
			nodes.get(id)?.hasChildren === true ||
			childBearingKeys.has(id)
		);
	}

	function retainChildren(rawId: TreeNodeId) {
		const id = toKey(rawId);
		childSourceCounts.set(id, (childSourceCounts.get(id) ?? 0) + 1);
		if (!childBearingKeys.has(id)) {
			childBearingKeys.add(id);
			branchChanged(id);
		}
		let released = false;
		return (ownerStillMounted: boolean) => {
			if (released) return;
			released = true;
			const count = (childSourceCounts.get(id) ?? 1) - 1;
			if (count > 0) {
				childSourceCounts.set(id, count);
				return;
			}
			childSourceCounts.delete(id);
			if (ownerStillMounted && childBearingKeys.delete(id)) branchChanged(id);
		};
	}

	function confirmChildren(rawId: TreeNodeId) {
		const id = toKey(rawId);
		probedKeys.add(id);
		if ((childSourceCounts.get(id) ?? 0) > 0) return;
		if (childBearingKeys.delete(id)) branchChanged(id);
	}

	function branchChanged(id: TreeNodeId) {
		const flag = branchFlags.get(id);
		if (flag) flag.value = childBearingKeys.has(id);
		bumpStructure();
	}

	function beginInitialRender(options: { probe: boolean; limit: number }) {
		initialRender = { ...options, claimed: 0 };
	}

	function endInitialRender() {
		initialRender = null;
	}

	function claimInitialProbe() {
		if (!initialRender?.probe) return false;
		initialRender.claimed += 1;
		return initialRender.claimed <= initialRender.limit;
	}

	function usesLazyDescendants() {
		return lazyRegistration && currentSelectionPropagation === 'descendants';
	}

	function claimChildMountFlag(rawId: TreeNodeId, rawParentId: TreeNodeId | null, probed: boolean) {
		const id = toKey(rawId);
		const parentId = toNullableKey(rawParentId);
		if (probed) probedKeys.add(id);
		if (parentId !== null && subtreeMountKeys.has(parentId) && usesLazyDescendants()) {
			subtreeMountKeys.add(id);
			childMountKeys.add(id);
		}
		let flag = childMountFlags.get(id);
		if (!flag) {
			flag = new ChildMountFlag(childMountKeys.has(id));
			childMountFlags.set(id, flag);
		} else {
			flag.value = childMountKeys.has(id);
		}
		return flag;
	}

	function mountChildrenOf(id: TreeNodeId) {
		if (childMountKeys.has(id)) return;
		childMountKeys.add(id);
		const flag = childMountFlags.get(id);
		if (flag) flag.value = true;
		// Selection states read how much of a subtree is registered.
		bumpStructure();
	}

	function mountSubtreeOf(id: TreeNodeId) {
		const queue = [id];
		for (let index = 0; index < queue.length; index += 1) {
			const current = queue[index];
			subtreeMountKeys.add(current);
			mountChildrenOf(current);
			for (const childId of childIdsByParent.get(current) ?? []) queue.push(childId);
		}
	}

	function childrenAreMounted(id: TreeNodeId) {
		return expandedKeys.has(id) || childMountKeys.has(id);
	}

	// Every node under `id` is registered: each one either mounted its children or is known to
	// have none.
	function isSubtreeRegistered(id: TreeNodeId) {
		const queue = [id];
		for (let index = 0; index < queue.length; index += 1) {
			const current = queue[index];
			if (childrenAreMounted(current)) {
				for (const childId of childIdsByParent.get(current) ?? []) queue.push(childId);
				continue;
			}
			if (!probedKeys.has(current) || nodeHasChildren(current)) return false;
		}
		return true;
	}

	function hasUnregisteredSelection() {
		if (backgroundComplete) return false;
		for (const id of selectedKeys) {
			if (!nodes.has(id)) return true;
		}
		return false;
	}

	/**
	 * Mounts, hidden, the subtrees that the selection and `targets` reach, so the effective keys
	 * are the ones a fully mounted tree would give. A selected key that is not registered yet
	 * is looked for under the hinted branches first, a level at a time; if it is not there, it
	 * could sit anywhere, and the whole tree is registered at once.
	 */
	function registerSelectionScope(targets: Iterable<TreeNodeId> = []) {
		if (!usesLazyDescendants()) return;
		const scope = [...targets];
		while (hasUnregisteredSelection() && openHintedBranches()) flushSync();
		const pending: TreeNodeId[] = [];
		for (const id of [...selectedKeys, ...scope]) {
			if (nodes.has(id) && !isSubtreeRegistered(id)) pending.push(id);
		}
		if (hasUnregisteredSelection()) {
			for (const id of childIdsByParent.get(null) ?? []) pending.push(id);
		}
		if (pending.length === 0) return;
		for (const id of pending) mountSubtreeOf(id);
		flushSync();
	}

	// Mounts the children of the registered hinted branches that do not have them yet.
	function openHintedBranches() {
		let opened = false;
		for (const id of partialKeyHint) {
			if (nodes.has(id) && !childrenAreMounted(id)) {
				mountChildrenOf(id);
				opened = true;
			}
		}
		return opened;
	}

	function startBackgroundRegistration() {
		if (!usesLazyDescendants() || cancelBackgroundStep) return;
		backgroundStarted = true;
		backgroundComplete = false;
		// The selection and the hinted branches first: they decide what rows show.
		const first = new Set<TreeNodeId>();
		for (const id of selectedKeys) if (nodes.has(id)) first.add(id);
		for (const id of partialKeyHint) if (nodes.has(id)) first.add(id);
		const rest = [...nodes.values()]
			.filter((node) => node.parentId === null && !first.has(node.id))
			.sort((left, right) => left.order - right.order)
			.map((node) => node.id);
		backgroundStack = [...first, ...rest].reverse();
		scheduleBackgroundStep();
	}

	function stopBackgroundRegistration() {
		cancelBackgroundStep?.();
		cancelBackgroundStep = null;
		backgroundStarted = false;
	}

	function scheduleBackgroundStep() {
		cancelBackgroundStep = requestIdle(runBackgroundStep);
	}

	function runBackgroundStep(deadline: IdleDeadlineLike) {
		cancelBackgroundStep = null;
		if (!usesLazyDescendants() || isTearingDown) return;
		while (backgroundStack.length > 0 && deadline.timeRemaining() > 1) {
			const batch: TreeNodeId[] = [];
			while (batch.length < BACKGROUND_BATCH && backgroundStack.length > 0) {
				const id = backgroundStack.pop() as TreeNodeId;
				if (!nodes.has(id)) continue;
				if (childrenAreMounted(id)) {
					batch.push(id);
					continue;
				}
				// A known leaf needs nothing; anything else runs its markup to find out.
				if (probedKeys.has(id) && !nodeHasChildren(id)) continue;
				mountChildrenOf(id);
				batch.push(id);
			}
			flushSync();
			for (let index = batch.length - 1; index >= 0; index -= 1) {
				const childIds = childIdsByParent.get(batch[index]) ?? [];
				for (let child = childIds.length - 1; child >= 0; child -= 1) {
					backgroundStack.push(childIds[child]);
				}
			}
		}
		if (backgroundStack.length > 0) {
			scheduleBackgroundStep();
			return;
		}
		backgroundComplete = true;
		bumpStructure();
	}

	// A node that mounts once the background registration is done, outside a loaded subtree.
	// While it runs, it reaches every new node through its parent.
	function queueLateNode(id: TreeNodeId) {
		if (!backgroundStarted || !backgroundComplete || childMountKeys.has(id)) return;
		if (!usesLazyDescendants()) return;
		backgroundComplete = false;
		backgroundStack.push(id);
		if (!cancelBackgroundStep) scheduleBackgroundStep();
	}

	function isBackgroundRegistrationPending() {
		return usesLazyDescendants() && !backgroundComplete;
	}

	function setPartiallySelectedKeys(keys?: Iterable<TreeNodeId>) {
		const next = toKeySet(keys);
		if (setsEqual(partialKeyHint, next)) return;
		partialKeyHint = next;
	}

	function registerSection(rawSection: Omit<TreeSectionRegistration, 'order'>) {
		const section: Omit<TreeSectionRegistration, 'order'> = {
			...rawSection,
			id: toNullableKey(rawSection.id)
		};
		const existingSection = sections.get(section.id);
		if (
			existingSection &&
			existingSection.labelId === section.labelId &&
			existingSection.ariaLabel === section.ariaLabel &&
			existingSection.header === section.header &&
			existingSection.headerClassName === section.headerClassName &&
			existingSection.className === section.className &&
			recordsEqual(existingSection.headerProps, section.headerProps) &&
			recordsEqual(existingSection.domProps, section.domProps)
		) {
			return;
		}

		sections.set(
			section.id,
			existingSection
				? { ...existingSection, ...section }
				: { ...section, order: (sectionOrder += 1) }
		);
		bumpStructure();
	}

	function unregisterSection(id: TreeNodeId | null) {
		sections.delete(toNullableKey(id));
		bumpStructure();
	}

	function setNodeElement(id: TreeNodeId, element?: HTMLElement) {
		const key = toKey(id);
		const node = nodes.get(key);
		if (!node) return;
		if (node.element === element) return;
		node.element = element;
		// A virtualized row that was scrolled into the window for a focus request takes the focus
		// as soon as it exists.
		if (element && pendingFocusId === key) {
			pendingFocusId = null;
			if (focusedId === key) {
				setFocusedElement(element);
				element.focus();
			}
		}
	}

	function setNodeScroller(scroller: ((id: TreeNodeId) => void) | null) {
		nodeScroller = scroller;
		if (!scroller) pendingFocusId = null;
	}

	function setNodeTextValue(id: TreeNodeId, textValue: string) {
		const node = nodes.get(toKey(id));
		if (!node) return;
		if (node.textValue === textValue) return;
		node.textValue = textValue;
		bumpStructure();
	}

	function hasChildren(rawId: TreeNodeId) {
		// Walks plain structure; subscribe via the structure epoch.
		void structureEpoch;
		const id = toKey(rawId);
		void branchFlags.get(id)?.value;
		return nodeHasChildren(id);
	}

	function isExpanded(id: TreeNodeId) {
		return expandedKeys.has(toKey(id));
	}

	// Under descendant propagation a branch that closes keeps its children registered: they
	// carry the selection, and an item that unmounts there counts as removed.
	function keepChildrenOfClosing(closing: Iterable<TreeNodeId>) {
		if (!usesLazyDescendants()) return;
		for (const id of closing) mountChildrenOf(id);
	}

	function setExpandedKeys(keys?: Iterable<TreeNodeId>) {
		const nextExpandedKeys = toKeySet(keys);
		if (setsEqual(expandedKeys, nextExpandedKeys)) return;
		keepChildrenOfClosing([...expandedKeys].filter((id) => !nextExpandedKeys.has(id)));
		expandedKeys = nextExpandedKeys;
		settledExpandedKeys = expandedKeys;
		emitExpansionChange();
	}

	function expandNode(rawId: TreeNodeId) {
		const id = toKey(rawId);
		if (!hasChildren(id) || expandedKeys.has(id)) return;
		expandedKeys = new Set(expandedKeys).add(id);
		settledExpandedKeys = expandedKeys;
		emitExpansionChange();
	}

	function collapseNode(rawId: TreeNodeId) {
		const id = toKey(rawId);
		if (!expandedKeys.has(id)) return;
		keepChildrenOfClosing([id]);
		const nextExpandedKeys = new Set(expandedKeys);
		nextExpandedKeys.delete(id);
		expandedKeys = nextExpandedKeys;
		settledExpandedKeys = expandedKeys;
		emitExpansionChange();
	}

	function toggleNodeExpansion(rawId: TreeNodeId) {
		const id = toKey(rawId);
		if (expandedKeys.has(id)) {
			collapseNode(id);
			return;
		}
		expandNode(id);
	}

	function getExpandedKeys() {
		return new Set(expandedKeys);
	}

	function setSelectedKeys(keys?: Iterable<TreeNodeId>) {
		const nextSelectedKeys = toKeySet(keys);
		if (setsEqual(selectedKeys, nextSelectedKeys)) return;
		registerSelectionScope(nextSelectedKeys);
		const previousSelection = new Set(getEffectiveSelectedKeys());
		selectedKeys = nextSelectedKeys;
		invalidateSelectedKeysCache();
		selectionAnchorId = Array.from(selectedKeys)[0] ?? null;
		if (!setsEqual(previousSelection, getEffectiveSelectedKeys())) {
			emitSelectionChange();
		}
	}

	function getSelectedKeys() {
		return new Set(getEffectiveSelectedKeys());
	}

	function isSelected(id: TreeNodeId) {
		return getEffectiveSelectedKeys().has(toKey(id));
	}

	function setItemSelection(rawId: TreeNodeId, selected: boolean) {
		const id = toKey(rawId);
		if (currentSelectionMode === 'none' || isSelectionDisabled(id, nodes.get(id)?.disabled)) {
			return;
		}

		registerSelectionScope([id]);
		const previousSelection = new Set(getEffectiveSelectedKeys());
		const nextSelection = new Set(selectedKeys);

		if (currentSelectionMode === 'single') {
			if (selected) {
				nextSelection.clear();
				nextSelection.add(id);
			} else if (!(
				currentDisallowEmptySelection &&
				nextSelection.has(id) &&
				nextSelection.size === 1
			)) {
				nextSelection.delete(id);
			}
		} else if (selected) {
			nextSelection.add(id);
		} else if (!(
			currentDisallowEmptySelection &&
			nextSelection.has(id) &&
			nextSelection.size === 1
		)) {
			if (currentSelectionPropagation === 'descendants') {
				applyDescendantDeselection(nextSelection, id);
			} else {
				nextSelection.delete(id);
			}
		}

		selectedKeys = nextSelection;
		invalidateSelectedKeysCache();
		selectionAnchorId = selected ? id : selectedKeys.size > 0 ? Array.from(selectedKeys)[0] : null;

		if (!setsEqual(previousSelection, getEffectiveSelectedKeys())) {
			emitSelectionChange();
		}
	}

	function getSelectionState(rawId: TreeNodeId): TreeSelectionState {
		const id = toKey(rawId);
		if (currentSelectionMode === 'none') {
			return 'none';
		}

		const descendantIds = getDescendantIds(id).filter(
			(descendantId) => !isSelectionDisabled(descendantId, nodes.get(descendantId)?.disabled)
		);
		const effectiveSelectedKeys = getEffectiveSelectedKeys();
		const selfSelected = effectiveSelectedKeys.has(id);
		const descendantSelectedCount = descendantIds.filter((descendantId) =>
			effectiveSelectedKeys.has(descendantId)
		).length;

		if (currentSelectionPropagation === 'descendants') {
			const selectableCount =
				(isSelectionDisabled(id, nodes.get(id)?.disabled) ? 0 : 1) + descendantIds.length;
			const selectedCount = (selfSelected ? 1 : 0) + descendantSelectedCount;
			if (selectedCount === 0 && isHintedAsPartial(id)) return 'some';
			if (selectedCount === 0 || selectableCount === 0) return 'none';
			if (selectedCount === selectableCount) return 'all';
			return 'some';
		}

		if (selfSelected) return 'all';
		return 'none';
	}

	// The hint stands in for descendants that are not registered yet, while some selected key
	// is not either: it cannot be checked against them.
	function isHintedAsPartial(id: TreeNodeId) {
		void partialKeyHint;
		if (!lazyRegistration || !partialKeyHint.has(id)) return false;
		return hasUnregisteredSelection() && !isSubtreeRegistered(id);
	}

	function getDescendantIds(id: TreeNodeId) {
		const descendantIds: TreeNodeId[] = [];
		const queue = [id];
		while (queue.length > 0) {
			const current = queue.shift();
			if (current === undefined) break;
			for (const childId of childIdsByParent.get(current) ?? []) {
				descendantIds.push(childId);
				queue.push(childId);
			}
		}
		return descendantIds;
	}

	function isDescendantOrSelf(id: TreeNodeId, ancestorId: TreeNodeId) {
		let current: TreeNodeId | null = id;
		while (current !== null) {
			if (idsEqual(current, ancestorId)) return true;
			current = nodes.get(current)?.parentId ?? null;
		}
		return false;
	}

	function removeSubtreeSelection(keys: Set<TreeNodeId>, rootId: TreeNodeId) {
		keys.delete(rootId);
		for (const descendantId of getDescendantIds(rootId)) {
			keys.delete(descendantId);
		}
	}

	// Reads the effective keys: a branch can be selected only because all its children are.
	function getTopmostSelectedAncestorId(id: TreeNodeId) {
		const effectiveSelectedKeys = getEffectiveSelectedKeys();
		let current: TreeNodeId | null = id;
		let topmostSelectedAncestorId: TreeNodeId | null = null;
		while (current !== null) {
			if (effectiveSelectedKeys.has(current)) {
				topmostSelectedAncestorId = current;
			}
			current = nodes.get(current)?.parentId ?? null;
		}
		return topmostSelectedAncestorId;
	}

	function collectSelectionExcludingSubtree(
		rootId: TreeNodeId,
		excludedId: TreeNodeId,
		bucket: Set<TreeNodeId>
	) {
		if (idsEqual(rootId, excludedId)) return;

		if (!isDescendantOrSelf(excludedId, rootId)) {
			if (!isSelectionDisabled(rootId, nodes.get(rootId)?.disabled)) {
				bucket.add(rootId);
			}
			return;
		}

		for (const child of getChildrenOf(rootId)) {
			if (isDescendantOrSelf(excludedId, child.id)) {
				collectSelectionExcludingSubtree(child.id, excludedId, bucket);
				continue;
			}

			if (!isSelectionDisabled(child.id, child.disabled)) {
				bucket.add(child.id);
			}
		}
	}

	function applyDescendantDeselection(nextSelection: Set<TreeNodeId>, id: TreeNodeId) {
		const coveringAncestorId = getTopmostSelectedAncestorId(id);
		if (coveringAncestorId === null) {
			nextSelection.delete(id);
			return;
		}

		if (idsEqual(coveringAncestorId, id)) {
			removeSubtreeSelection(nextSelection, id);
			return;
		}

		removeSubtreeSelection(nextSelection, coveringAncestorId);

		const replacementSelection = new Set<TreeNodeId>();
		collectSelectionExcludingSubtree(coveringAncestorId, id, replacementSelection);
		for (const key of replacementSelection) {
			nextSelection.add(key);
		}
	}

	function getVisibleIndex(id: TreeNodeId | null) {
		if (id === null) return -1;
		return getVisibleNodes().findIndex((node) => String(node.id) === String(id));
	}

	function applyRangeSelection(targetId: TreeNodeId, anchorOverride?: TreeNodeId | null) {
		const visibleNodes = getVisibleNodes().filter(
			(node) => !isSelectionDisabled(node.id, node.disabled)
		);
		if (visibleNodes.length === 0) return;
		const anchorId = selectionAnchorId ?? anchorOverride ?? targetId;
		const anchorIndex = visibleNodes.findIndex((node) => idsEqual(node.id, anchorId));
		const targetIndex = visibleNodes.findIndex((node) => idsEqual(node.id, targetId));
		if (anchorIndex === -1 || targetIndex === -1) return;
		const start = Math.min(anchorIndex, targetIndex);
		const end = Math.max(anchorIndex, targetIndex);
		const rangeIds = visibleNodes.slice(start, end + 1).map((node) => node.id);
		registerSelectionScope(rangeIds);
		selectedKeys = new Set(rangeIds);
		invalidateSelectedKeysCache();
		selectionAnchorId = anchorId;
	}

	function extendSelectionToNode(rawId: TreeNodeId, anchorOverride?: TreeNodeId | null) {
		const id = toKey(rawId);
		anchorOverride = anchorOverride === undefined ? undefined : toNullableKey(anchorOverride);
		if (currentSelectionMode === 'none' || isSelectionDisabled(id, nodes.get(id)?.disabled)) {
			return;
		}

		if (currentSelectionMode !== 'multiple') {
			setItemSelection(id, true);
			return;
		}

		registerSelectionScope();
		const previousSelection = new Set(getEffectiveSelectedKeys());
		applyRangeSelection(id, anchorOverride);

		if (!setsEqual(previousSelection, getEffectiveSelectedKeys())) {
			emitSelectionChange();
		}
		// Anchor-only changes need no notification: the anchor is not rendered
		// from, and `applyRangeSelection` already reassigned `selectedKeys`.
	}

	function pressSelection(rawId: TreeNodeId, interaction: TreeSelectionInteraction = {}) {
		const id = toKey(rawId);
		if (currentSelectionMode === 'none' || isSelectionDisabled(id, nodes.get(id)?.disabled)) {
			return;
		}

		registerSelectionScope([id]);
		const previousSelection = new Set(getEffectiveSelectedKeys());
		const wasSelected = getEffectiveSelectedKeys().has(id);
		const nextSelection = new Set(selectedKeys);
		const isAdditive = Boolean(interaction.ctrlKey || interaction.metaKey);

		if (currentSelectionMode === 'single') {
			if (currentSelectionBehavior === 'toggle' && wasSelected && !currentDisallowEmptySelection) {
				nextSelection.clear();
			} else {
				nextSelection.clear();
				nextSelection.add(id);
			}
		} else if (interaction.shiftKey) {
			applyRangeSelection(id);
			if (!setsEqual(previousSelection, getEffectiveSelectedKeys())) {
				emitSelectionChange();
			}
			return;
		} else if (currentSelectionBehavior === 'replace' && !isAdditive) {
			nextSelection.clear();
			nextSelection.add(id);
		} else if (wasSelected) {
			if (!(currentDisallowEmptySelection && nextSelection.size === 1)) {
				if (currentSelectionPropagation === 'descendants') {
					applyDescendantDeselection(nextSelection, id);
				} else {
					nextSelection.delete(id);
				}
			}
		} else {
			nextSelection.add(id);
		}

		selectedKeys = nextSelection;
		invalidateSelectedKeysCache();
		selectionAnchorId = id;

		if (!setsEqual(previousSelection, getEffectiveSelectedKeys())) {
			emitSelectionChange();
		}
	}

	function clearSelection() {
		if (currentDisallowEmptySelection || selectedKeys.size === 0) return;
		selectedKeys = new Set();
		invalidateSelectedKeysCache();
		selectionAnchorId = null;
		emitSelectionChange();
	}

	function isDisabled(id: TreeNodeId, localDisabled = false) {
		return currentDisabledBehavior === 'all' && (localDisabled || disabledKeySet.has(toKey(id)));
	}

	function isSelectionDisabled(id: TreeNodeId, localDisabled = false) {
		return localDisabled || disabledKeySet.has(toKey(id));
	}

	function isActionDisabled(id: TreeNodeId, localDisabled = false) {
		return currentDisabledBehavior === 'all' && isDisabled(id, localDisabled);
	}

	function getFirstVisibleId() {
		return getVisibleNodes()[0]?.id ?? null;
	}

	function getLastVisibleId() {
		const visibleNodes = getVisibleNodes();
		return visibleNodes[visibleNodes.length - 1]?.id ?? null;
	}

	function getNextVisibleId(id: TreeNodeId | null) {
		const visibleNodes = getVisibleNodes();
		if (visibleNodes.length === 0) return null;
		if (id === null) return visibleNodes[0]?.id ?? null;
		const index = getVisibleIndex(id);
		return visibleNodes[Math.min(index + 1, visibleNodes.length - 1)]?.id ?? null;
	}

	function getPreviousVisibleId(id: TreeNodeId | null) {
		const visibleNodes = getVisibleNodes();
		if (visibleNodes.length === 0) return null;
		if (id === null) return visibleNodes[visibleNodes.length - 1]?.id ?? null;
		const index = getVisibleIndex(id);
		return visibleNodes[Math.max(index - 1, 0)]?.id ?? null;
	}

	function getFirstSelectedVisibleId() {
		return getVisibleNodes().find((node) => node.isSelected && isNodeFocusable(node))?.id ?? null;
	}

	function getFirstFocusableVisibleId() {
		return getFocusableVisibleNodes()[0]?.id ?? null;
	}

	function getLastFocusableVisibleId() {
		const focusableNodes = getFocusableVisibleNodes();
		return focusableNodes[focusableNodes.length - 1]?.id ?? null;
	}

	function getNextFocusableVisibleId(id: TreeNodeId | null) {
		const focusableNodes = getFocusableVisibleNodes();
		if (focusableNodes.length === 0) return null;
		if (id === null) return focusableNodes[0]?.id ?? null;
		const index = focusableNodes.findIndex((node) => idsEqual(node.id, id));
		if (index === -1) {
			const visibleIndex = getVisibleIndex(id);
			const nextNode = focusableNodes.find((node) => getVisibleIndex(node.id) > visibleIndex);
			return nextNode?.id ?? focusableNodes[focusableNodes.length - 1]?.id ?? null;
		}
		return focusableNodes[Math.min(index + 1, focusableNodes.length - 1)]?.id ?? null;
	}

	function getPreviousFocusableVisibleId(id: TreeNodeId | null) {
		const focusableNodes = getFocusableVisibleNodes();
		if (focusableNodes.length === 0) return null;
		if (id === null) return focusableNodes[focusableNodes.length - 1]?.id ?? null;
		const index = focusableNodes.findIndex((node) => idsEqual(node.id, id));
		if (index === -1) {
			const visibleIndex = getVisibleIndex(id);
			const previousNodes = focusableNodes.filter(
				(node) => getVisibleIndex(node.id) < visibleIndex
			);
			return previousNodes[previousNodes.length - 1]?.id ?? focusableNodes[0]?.id ?? null;
		}
		return focusableNodes[Math.max(index - 1, 0)]?.id ?? null;
	}

	function getParentId(id: TreeNodeId) {
		return nodes.get(toKey(id))?.parentId ?? null;
	}

	function getFirstChildId(id: TreeNodeId) {
		return getChildrenOf(toKey(id))[0]?.id ?? null;
	}

	function getFirstFocusableChildId(id: TreeNodeId) {
		return getChildrenOf(toKey(id)).find(isNodeFocusable)?.id ?? null;
	}

	function setFocusedId(rawId: TreeNodeId | null) {
		const id = toNullableKey(rawId);
		if (idsEqual(focusedId, id)) return;
		focusedId = id;
		if (id === null) {
			focusedElement = null;
		}
		// Cached visible rows embed `isFocused`; drop them like the old focus bump did.
		invalidateStructureCaches();
	}

	function getFocusedId() {
		return focusedId;
	}

	function isFocused(id: TreeNodeId) {
		return idsEqual(focusedId, id);
	}

	function setFocusedElement(element: HTMLElement | null) {
		if (focusedElement === element) return;
		focusedElement = element;
		invalidateStructureCaches();
	}

	function getFocusedElement() {
		return focusedElement;
	}

	function setFocusVisible(visible: boolean) {
		if (focusVisible === visible) return;
		focusVisible = visible;
		invalidateStructureCaches();
	}

	function getFocusVisible() {
		return focusVisible;
	}

	function focusById(rawId: TreeNodeId | null) {
		pendingFocusId = null;
		if (rawId === null) {
			setFocusedId(null);
			return;
		}
		const id = toKey(rawId);
		const node = nodes.get(id);
		if (!node || isActionDisabled(id, node.disabled)) return;
		setFocusedId(id);
		setFocusedElement(node.element ?? null);
		if (!node.element && nodeScroller) {
			// Outside a virtualized window: scroll it in and let `setNodeElement` finish the job.
			pendingFocusId = id;
			nodeScroller(id);
			return;
		}
		node.element?.focus();
		node.element?.scrollIntoView({ block: 'nearest' });
	}

	function activateFocusedNode() {
		if (focusedId === null) return;
		const node = nodes.get(focusedId);
		if (!node || isActionDisabled(focusedId, node.disabled)) return;
		currentOnAction?.(focusedId);
	}

	function hasActiveSelection() {
		return getEffectiveSelectedKeys().size > 0;
	}

	function pressNode(
		rawId: TreeNodeId,
		source: TreeNodePressSource,
		interaction: TreeSelectionInteraction = {}
	) {
		const id = toKey(rawId);
		const node = nodes.get(id);
		if (!node || isActionDisabled(id, node.disabled)) return;

		if (source === 'keyboard-space') {
			if (currentSelectionMode !== 'none') {
				if (interaction.shiftKey) {
					extendSelectionToNode(id);
					return;
				}
				setItemSelection(id, !isSelected(id));
			}
			return;
		}

		if (currentOnAction) {
			if (
				source === 'pointer' &&
				currentSelectionMode !== 'none' &&
				(currentSelectionBehavior === 'replace' ||
					interaction.shiftKey ||
					interaction.ctrlKey ||
					interaction.metaKey ||
					hasActiveSelection())
			) {
				pressSelection(id, interaction);
				return;
			}
			currentOnAction(id);
			return;
		}

		if (currentSelectionMode !== 'none') {
			pressSelection(id, interaction);
			return;
		}

		if (hasChildren(id)) {
			toggleNodeExpansion(id);
		}
	}

	function getNodeTextValue(id: TreeNodeId) {
		return nodes.get(toKey(id))?.textValue;
	}

	function findTypeaheadMatch(query: string, fromId: TreeNodeId | null = focusedId) {
		const normalizedQuery = query.trim().toLowerCase();
		if (!normalizedQuery) return null;
		const visibleNodes = getVisibleNodes().filter((node) => !isDisabled(node.id, node.disabled));
		if (visibleNodes.length === 0) return null;
		const startIndex =
			fromId === null ? -1 : visibleNodes.findIndex((node) => String(node.id) === String(fromId));
		for (let offset = 1; offset <= visibleNodes.length; offset += 1) {
			const candidate =
				visibleNodes[(startIndex + offset + visibleNodes.length) % visibleNodes.length];
			if (candidate.textValue.toLowerCase().startsWith(normalizedQuery)) {
				return candidate.id;
			}
		}
		return null;
	}

	function createGeneratedId(prefix: string) {
		generatedIdCount += 1;
		// The per-instance uid keeps generated ids from colliding across trees.
		return `${instanceId ? `${instanceId}-` : ''}${prefix}-${generatedIdCount}`;
	}

	return {
		get structureEpoch() {
			return structureEpoch;
		},
		get instanceId() {
			return instanceId;
		},
		get selectionMode() {
			return currentSelectionMode;
		},
		get selectionBehavior() {
			return currentSelectionBehavior;
		},
		get disabledBehavior() {
			return currentDisabledBehavior;
		},
		get selectionPropagation() {
			return currentSelectionPropagation;
		},
		get disallowEmptySelection() {
			return currentDisallowEmptySelection;
		},
		get disabledKeys() {
			return disabledKeySet;
		},
		setConfig: asCommand(setConfig),
		registerNode: asCommand(registerNode),
		unregisterNode: asCommand(unregisterNode),
		releaseNode: asCommand(releaseNode),
		pruneHiddenChildren: asCommand(pruneHiddenChildren),
		retainChildren: asCommand(retainChildren),
		confirmChildren: asCommand(confirmChildren),
		beginInitialRender: asCommand(beginInitialRender),
		endInitialRender: asCommand(endInitialRender),
		claimInitialProbe: asCommand(claimInitialProbe),
		claimChildMountFlag: asCommand(claimChildMountFlag),
		startBackgroundRegistration: asCommand(startBackgroundRegistration),
		stopBackgroundRegistration: asCommand(stopBackgroundRegistration),
		isBackgroundRegistrationPending,
		setPartiallySelectedKeys: asCommand(setPartiallySelectedKeys),
		beginTeardown: asCommand(beginTeardown),
		registerSection: asCommand(registerSection),
		unregisterSection: asCommand(unregisterSection),
		getSections,
		setNodeElement: asCommand(setNodeElement),
		setNodeScroller: asCommand(setNodeScroller),
		setNodeTextValue: asCommand(setNodeTextValue),
		hasChildren,
		isExpanded,
		setExpandedKeys: asCommand(setExpandedKeys),
		expandNode: asCommand(expandNode),
		collapseNode: asCommand(collapseNode),
		toggleNodeExpansion: asCommand(toggleNodeExpansion),
		getExpandedKeys,
		setSelectedKeys: asCommand(setSelectedKeys),
		getSelectedKeys,
		isSelected,
		setItemSelection: asCommand(setItemSelection),
		getSelectionState,
		pressSelection: asCommand(pressSelection),
		extendSelectionToNode: asCommand(extendSelectionToNode),
		pressNode: asCommand(pressNode),
		clearSelection: asCommand(clearSelection),
		isDisabled,
		isSelectionDisabled,
		isActionDisabled,
		getVisibleNodes,
		getVisibleNodeById,
		getFirstVisibleId,
		getLastVisibleId,
		getNextVisibleId,
		getPreviousVisibleId,
		getFirstSelectedVisibleId,
		getFirstFocusableVisibleId,
		getLastFocusableVisibleId,
		getNextFocusableVisibleId,
		getPreviousFocusableVisibleId,
		getParentId,
		getFirstChildId,
		getFirstFocusableChildId,
		setFocusedId: asCommand(setFocusedId),
		getFocusedId,
		isFocused,
		setFocusedElement: asCommand(setFocusedElement),
		getFocusedElement,
		setFocusVisible: asCommand(setFocusVisible),
		getFocusVisible,
		focusById: asCommand(focusById),
		activateFocusedNode: asCommand(activateFocusedNode),
		getNodeTextValue,
		findTypeaheadMatch,
		createGeneratedId,
		setDisabledKeys: asCommand(setDisabledKeys)
	};
}

export function setTreeContext(context: TreeContext) {
	setContext(TREE_KEY, context);
	return context;
}

export function getTreeContext() {
	return getContext<TreeContext | undefined>(TREE_KEY);
}

export function useTreeContext() {
	const context = getTreeContext();
	if (!context) {
		throw new Error('Tree components must be used within Tree.Root');
	}
	return context;
}

export function setTreeLevelContext(context: TreeLevelContext) {
	setContext(TREE_LEVEL_KEY, context);
	return context;
}

export function getTreeLevelContext() {
	return getContext<TreeLevelContext | undefined>(TREE_LEVEL_KEY);
}

export function useTreeLevelContext() {
	return getTreeLevelContext() ?? { parentId: null, sectionId: null, level: 1 };
}

export function setTreeSectionContext(context: TreeSectionContext) {
	setContext(TREE_SECTION_KEY, context);
	return context;
}

export function getTreeSectionContext() {
	return getContext<TreeSectionContext | undefined>(TREE_SECTION_KEY);
}

export function useTreeSectionContext() {
	return getTreeSectionContext();
}
