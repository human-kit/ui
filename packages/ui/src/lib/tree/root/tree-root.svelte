<script lang="ts" generics="T extends object = object">
	import type { Snippet } from 'svelte';
	import { browser, dev } from '../../internal/environment.js';
	import { isRtl } from '../../internal/rtl.js';
	import { onDestroy, onMount, untrack } from 'svelte';
	import { trackInteractionModality } from '../../primitives/input-modality.js';
	import { computeListWindow, scrollTopForIndex } from '../../primitives/list-virtualizer.js';
	import TreeItemRenderer from '../item/tree-item-renderer.svelte';
	import {
		createTreeContext,
		setTreeContext,
		setTreeLevelContext,
		type TreeNodeId
	} from './context.svelte.js';
	import { setTreeRenderMode } from './render-mode.js';
	import type { TreeEmptyStateRenderProps, TreeRootProps } from '../types.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import { sameContent } from '../../primitives/same-content.js';
	import { consumerPrevents } from '../../utils/compose-event-handlers.js';
	import { isComposingKey } from '../../internal/composition.js';
	import { createTypeaheadBuffer } from '../../internal/typeahead.js';

	// Per-instance uid threaded into the context so generated DOM ids
	// (`tree-item-*`, labels, headers) never collide across tree instances.
	const uid = $props.id();

	let {
		expandedKeys: expandedKeysProp = $bindable(),
		defaultExpandedKeys,
		controlledExpandedKeys = false,
		selectedKeys: selectedKeysProp = $bindable(),
		defaultSelectedKeys,
		controlledSelectedKeys = false,
		disabledKeys,
		partiallySelectedKeys,
		selectionMode = 'none',
		selectionBehavior = 'toggle',
		disabledBehavior = 'all',
		selectionPropagation = 'none',
		disallowEmptySelection = false,
		items,
		children,
		renderEmptyState,
		onExpandedKeysChange,
		onSelectionChange,
		onAction,
		itemTransition,
		virtualizer,
		class: className = '',
		context = $bindable(),
		element = $bindable(),
		...restProps
	}: TreeRootProps<T> = $props();

	const keptExpandedKeys = keptProp(
		() => [restProps.valueOf(), restProps],
		'expandedKeys',
		() => expandedKeysProp,
		(next) => (expandedKeysProp = next),
		sameContent
	);
	const keptSelectedKeys = keptProp(
		() => [restProps.valueOf(), restProps],
		'selectedKeys',
		() => selectedKeysProp,
		(next) => (selectedKeysProp = next),
		sameContent
	);

	let treeElement = $state<HTMLElement>();
	let hasMounted = $state(false);
	let focusWithin = $state(false);
	let suppressNextExpandedChange = false;
	let suppressNextSelectionChange = false;
	const typeahead = createTypeaheadBuffer();
	const initialSelectionMode = untrack(() => selectionMode);
	const initialSelectionBehavior = untrack(() => selectionBehavior);
	const initialDisabledBehavior = untrack(() => disabledBehavior);
	const initialSelectionPropagation = untrack(() => selectionPropagation);
	const initialDisallowEmptySelection = untrack(() => disallowEmptySelection);
	const initialSelectedKeys = untrack(() => keptSelectedKeys.value ?? defaultSelectedKeys);
	const initialExpandedKeys = untrack(() => keptExpandedKeys.value ?? defaultExpandedKeys);
	const initialDisabledKeys = untrack(() => disabledKeys);
	const initialPartiallySelectedKeys = untrack(() => partiallySelectedKeys);
	const initialOnAction = untrack(() => onAction);

	const isExpandedControlled = $derived(keptExpandedKeys.value !== undefined);
	const isSelectionControlled = $derived(keptSelectedKeys.value !== undefined);
	// These gate the write-back, and are opt-in rather than inferred. The old heuristic —
	// prop supplied AND a change callback supplied — could not tell `bind:selectedKeys`
	// plus a listener apart from genuine parent-owned state, so the binding silently
	// stopped receiving updates. (`is*Controlled` above is a different question: it only
	// decides whether to adopt an incoming prop, which applies in either mode.)
	const usesExpandedCallbackControl = $derived(controlledExpandedKeys);
	const usesSelectionCallbackControl = $derived(controlledSelectedKeys);

	function setsEqual(left: Set<TreeNodeId>, right: Set<TreeNodeId>) {
		if (left.size !== right.size) return false;
		for (const key of left) {
			if (!right.has(key)) return false;
		}
		return true;
	}

	function getSetFromKeys(keys: Iterable<TreeNodeId> | undefined) {
		// Mirror the context's key normalization (numbers -> strings) so prop/state
		// set comparisons agree with the keys the context stores and emits.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- transient local set built and returned by this helper, not reactive state
		const set = new Set<TreeNodeId>();
		for (const key of keys ?? []) set.add(typeof key === 'number' ? String(key) : key);
		return set;
	}

	function syncExpandedStateFromControlledProp(expectedKeys: Set<TreeNodeId>) {
		queueMicrotask(() => {
			if (!usesExpandedCallbackControl || keptExpandedKeys.value === undefined) return;
			const propExpandedKeys = getSetFromKeys(keptExpandedKeys.value);
			if (setsEqual(propExpandedKeys, expectedKeys)) return;
			suppressNextExpandedChange = true;
			ctx.setExpandedKeys(propExpandedKeys);
		});
	}

	function syncSelectionStateFromControlledProp(expectedKeys: Set<TreeNodeId>) {
		queueMicrotask(() => {
			if (!usesSelectionCallbackControl || keptSelectedKeys.value === undefined) return;
			const propSelectedKeys = getSetFromKeys(keptSelectedKeys.value);
			if (setsEqual(propSelectedKeys, expectedKeys)) return;
			suppressNextSelectionChange = true;
			ctx.setSelectedKeys(propSelectedKeys);
		});
	}

	const ctx = createTreeContext({
		instanceId: uid,
		selectionMode: initialSelectionMode,
		selectionBehavior: initialSelectionBehavior,
		disabledBehavior: initialDisabledBehavior,
		disallowEmptySelection: initialDisallowEmptySelection,
		selectionPropagation: initialSelectionPropagation,
		initialSelectedKeys,
		initialExpandedKeys,
		disabledKeys: initialDisabledKeys,
		partiallySelectedKeys: initialPartiallySelectedKeys,
		lazyRegistration: true,
		onSelectionChange: (keys) => {
			if (suppressNextSelectionChange) {
				suppressNextSelectionChange = false;
				return;
			}
			const nextSelectedKeys = new Set(keys);
			if (!usesSelectionCallbackControl) {
				keptSelectedKeys.value = nextSelectedKeys;
			}
			onSelectionChange?.(new Set(nextSelectedKeys));
			if (usesSelectionCallbackControl) {
				syncSelectionStateFromControlledProp(nextSelectedKeys);
			}
		},
		onExpandedKeysChange: (keys) => {
			if (suppressNextExpandedChange) {
				suppressNextExpandedChange = false;
				return;
			}
			const nextExpandedKeys = new Set(keys);
			if (!usesExpandedCallbackControl) {
				keptExpandedKeys.value = nextExpandedKeys;
			}
			onExpandedKeysChange?.(new Set(nextExpandedKeys));
			if (usesExpandedCallbackControl) {
				syncExpandedStateFromControlledProp(nextExpandedKeys);
			}
		},
		onAction: initialOnAction
	});

	setTreeContext(ctx);
	setTreeLevelContext({ parentId: null, sectionId: null, level: 1 });
	setTreeRenderMode('collect');
	context = ctx;

	/** Rows rendered before the viewport is known: on the server and on the first client pass. */
	const BOOTSTRAP_ROWS = 20;
	const registrationId = `${uid}-tree-registration`;
	// The server has to run each item's markup in the hidden pass to know which rows are
	// branches before it writes them; hydration must then run the same. A client render only
	// needs it for open branches: rows find out the rest as they mount, before the first paint.
	const hydrating = browser && document.getElementById(registrationId) !== null;
	ctx.beginInitialRender({
		probe: !browser || hydrating,
		limit: untrack(() => (virtualizer && virtualizer.rowHeight > 0 ? BOOTSTRAP_ROWS : Infinity))
	});

	const itemsArray = $derived(items ? Array.from(items) : []);
	const treeFocusVisible = $derived(ctx.getFocusVisible());

	function getCollectionKey(item: T, index: number): TreeNodeId {
		if ('id' in item) {
			const id = item.id;
			if (typeof id === 'string' || typeof id === 'number') {
				return id;
			}
		}
		return index;
	}

	$effect(() => {
		element = treeElement;
	});

	$effect(() => {
		ctx.setConfig({
			selectionMode,
			selectionBehavior,
			disabledBehavior,
			selectionPropagation,
			disallowEmptySelection,
			onAction
		});
	});

	$effect(() => {
		ctx.setDisabledKeys(disabledKeys);
	});

	$effect(() => {
		ctx.setPartiallySelectedKeys(partiallySelectedKeys);
	});

	// Effects never run on the server, so neither does this.
	$effect(() => {
		if (selectionPropagation !== 'descendants') return;
		ctx.startBackgroundRegistration();
		return () => ctx.stopBackgroundRegistration();
	});

	// These prop-sync effects must react to prop changes only: the context state
	// they compare against is read untracked so user-driven state changes don't
	// re-run them and clobber fresh state with a stale prop value.
	$effect(() => {
		if (isExpandedControlled && keptExpandedKeys.value !== undefined) {
			const nextExpandedKeys = getSetFromKeys(keptExpandedKeys.value);
			if (
				!setsEqual(
					untrack(() => ctx.getExpandedKeys()),
					nextExpandedKeys
				)
			) {
				ctx.setExpandedKeys(nextExpandedKeys);
			}
		}
	});

	$effect(() => {
		if (isSelectionControlled && keptSelectedKeys.value !== undefined) {
			const nextSelectedKeys = getSetFromKeys(keptSelectedKeys.value);
			if (
				!setsEqual(
					untrack(() => ctx.getSelectedKeys()),
					nextSelectedKeys
				)
			) {
				ctx.setSelectedKeys(nextSelectedKeys);
			}
		}
	});

	onMount(() => {
		ctx.endInitialRender();
		hasMounted = true;
	});

	onDestroy(() => {
		ctx.beginTeardown();
		typeahead.clear();
	});

	$effect(() => {
		// Re-run on structure changes (the visible-nodes cache is plain, so the
		// epoch is its reactive stand-in) and on the disabled config that decides
		// focusability. Focus/expansion/selection reads stay untracked to match the
		// old version-store triggers: this effect never re-ran on those.
		void ctx.structureEpoch;
		void ctx.disabledBehavior;
		void ctx.disabledKeys;
		const focusedId = untrack(() => ctx.getFocusedId());
		if (focusedId === null) return;
		const focusedNode = untrack(() => ctx.getVisibleNodeById(focusedId));
		if (focusedNode && untrack(() => !ctx.isActionDisabled(focusedNode.id, focusedNode.disabled)))
			return;

		queueMicrotask(() => {
			const nextId =
				ctx.getNextFocusableVisibleId(focusedId) ??
				ctx.getPreviousFocusableVisibleId(focusedId) ??
				ctx.getFirstFocusableVisibleId();
			// Only move DOM focus when it already lives inside the tree; otherwise just
			// relocate the roving target so config/structure changes never steal focus
			// from unrelated elements on the page (e.g. an input the user is typing in).
			if (treeElement && document.activeElement && treeElement.contains(document.activeElement)) {
				ctx.focusById(nextId);
			} else {
				ctx.setFocusedId(nextId);
			}
		});
	});

	function syncFocusWithin() {
		focusWithin =
			!!treeElement && !!document.activeElement && treeElement.contains(document.activeElement);
	}

	function handleFocusIn(event: FocusEvent) {
		if (consumerPrevents(restProps.onfocusin, event)) return;
		focusWithin = true;
	}

	function handleFocusOut(event: FocusEvent) {
		if (consumerPrevents(restProps.onfocusout, event)) return;
		queueMicrotask(syncFocusWithin);
	}

	function handleMouseDown(event: MouseEvent) {
		if (consumerPrevents(restProps.onmousedown, event)) return;
		trackInteractionModality(event, event.target as HTMLElement | null);
		ctx.setFocusVisible(false);
	}

	function handleFocus(event: FocusEvent) {
		if (consumerPrevents(restProps.onfocus, event)) return;
		focusFirstVisibleIfNeeded();
	}

	function focusFirstVisibleIfNeeded() {
		queueMicrotask(() => {
			if (!treeElement || document.activeElement !== treeElement) return;
			const focusedId = ctx.getFocusedId();
			if (focusedId !== null) {
				// Re-entering the tree: hand focus to the roving row instead of
				// parking it on the container (the tree is a single tab stop).
				ctx.focusById(focusedId);
				return;
			}
			const initialId = ctx.getFirstSelectedVisibleId() ?? ctx.getFirstFocusableVisibleId();
			if (initialId !== null) {
				ctx.focusById(initialId);
			}
		});
	}

	function handleTypeahead(event: KeyboardEvent) {
		if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
		const matchId = ctx.findTypeaheadMatch(typeahead.add(event.key));
		if (matchId !== null) {
			ctx.setFocusVisible(true);
			ctx.focusById(matchId);
		}
	}

	function handleHorizontalNavigation(direction: 'forward' | 'backward') {
		const currentId = ctx.getFocusedId();
		if (currentId === null) return;

		const hasChildren = ctx.hasChildren(currentId);
		const isExpanded = ctx.isExpanded(currentId);

		if (direction === 'forward') {
			if (hasChildren && !isExpanded) {
				ctx.expandNode(currentId);
				return;
			}

			if (hasChildren && isExpanded) {
				ctx.focusById(ctx.getFirstFocusableChildId(currentId));
			}
			return;
		}

		if (hasChildren && isExpanded) {
			ctx.collapseNode(currentId);
			return;
		}

		const parentId = ctx.getParentId(currentId);
		if (parentId !== null) {
			ctx.focusById(parentId);
		}
	}

	function syncSelectionAfterVerticalFocus(
		targetId: TreeNodeId | null,
		previousFocusedId: TreeNodeId | null,
		interaction: {
			shiftKey?: boolean;
			ctrlKey?: boolean;
			metaKey?: boolean;
			altKey?: boolean;
		}
	) {
		if (targetId === null) return;
		if (selectionMode === 'none') return;
		if (interaction.ctrlKey || interaction.metaKey || interaction.altKey) return;

		if (interaction.shiftKey) {
			ctx.extendSelectionToNode(targetId, previousFocusedId);
			return;
		}

		if (ctx.selectionBehavior !== 'replace') return;
		ctx.pressSelection(targetId);
	}

	function handleVerticalNavigation(direction: 'next' | 'previous', event: KeyboardEvent) {
		const previousFocusedId = ctx.getFocusedId();
		const targetId =
			direction === 'next'
				? ctx.getNextFocusableVisibleId(previousFocusedId)
				: ctx.getPreviousFocusableVisibleId(previousFocusedId);

		ctx.focusById(targetId);
		syncSelectionAfterVerticalFocus(targetId, previousFocusedId, {
			shiftKey: event.shiftKey,
			ctrlKey: event.ctrlKey,
			metaKey: event.metaKey,
			altKey: event.altKey
		});
	}

	function handleKeyDown(event: KeyboardEvent) {
		if (consumerPrevents(restProps.onkeydown, event)) return;
		if (event.defaultPrevented || isComposingKey(event)) return;

		trackInteractionModality(event, event.target as HTMLElement | null);
		ctx.setFocusVisible(true);
		const focusedId = ctx.getFocusedId();

		if (event.key === 'Tab') return;
		if (focusedId === null) {
			focusFirstVisibleIfNeeded();
		}

		switch (event.key) {
			case 'ArrowDown': {
				event.preventDefault();
				handleVerticalNavigation('next', event);
				return;
			}
			case 'ArrowUp': {
				event.preventDefault();
				handleVerticalNavigation('previous', event);
				return;
			}
			case 'ArrowRight':
			case 'ArrowLeft': {
				event.preventDefault();
				// The children are at the side where the text goes: the left, right to left.
				const forwardKey = isRtl(event.target as Element) ? 'ArrowLeft' : 'ArrowRight';
				handleHorizontalNavigation(event.key === forwardKey ? 'forward' : 'backward');
				return;
			}
			case 'Home': {
				event.preventDefault();
				ctx.focusById(ctx.getFirstFocusableVisibleId());
				return;
			}
			case 'End': {
				event.preventDefault();
				ctx.focusById(ctx.getLastFocusableVisibleId());
				return;
			}
			case ' ': {
				event.preventDefault();
				const currentId = ctx.getFocusedId();
				if (currentId !== null) {
					ctx.pressNode(currentId, 'keyboard-space', {
						shiftKey: event.shiftKey,
						ctrlKey: event.ctrlKey,
						metaKey: event.metaKey,
						altKey: event.altKey
					});
				}
				return;
			}
			case 'Enter': {
				event.preventDefault();
				const currentId = ctx.getFocusedId();
				if (currentId !== null) {
					ctx.pressNode(currentId, 'keyboard-enter', {
						shiftKey: event.shiftKey,
						ctrlKey: event.ctrlKey,
						metaKey: event.metaKey,
						altKey: event.altKey
					});
				}
				return;
			}
			case 'a':
			case 'A': {
				if ((event.ctrlKey || event.metaKey) && selectionMode === 'multiple') {
					event.preventDefault();
					ctx.setSelectedKeys(
						ctx
							.getVisibleNodes()
							.filter((node) => !ctx.isSelectionDisabled(node.id, node.disabled))
							.map((node) => node.id)
					);
					return;
				}
				break;
			}
		}

		handleTypeahead(event);
	}

	function getRenderedVisibleNodes() {
		// Consumes the plain visible-nodes cache: subscribe to structure via the
		// epoch. Selection/expansion/focus flags embedded in the rows are tracked
		// fine-grained inside `getVisibleNodes` itself.
		void ctx.structureEpoch;
		return ctx.getVisibleNodes();
	}

	function getRenderedSections() {
		void ctx.structureEpoch;
		return ctx.getSections();
	}

	function isTreeEmpty() {
		return getRenderedVisibleNodes().length === 0 && itemsArray.length === 0;
	}

	// --- Virtualization -----------------------------------------------------
	// The visible nodes are already a flat list (expanded branches spliced in under their
	// parent), so a virtualized tree is that list cut to the rows near the viewport: a spacer
	// holds the scrollbar at the height of every visible node and the window sits at the offset
	// its first row would have had. Navigation, typeahead and selection walk the collection, not
	// the DOM, so they reach rows that are not rendered.
	const isVirtual = $derived(Boolean(virtualizer && virtualizer.rowHeight > 0));

	let scrollTop = $state(0);
	let viewportHeight = $state(0);
	let scrollPadding = $state(0);
	let rowGap = $state(0);

	let flatNodes = $derived(isVirtual ? getRenderedVisibleNodes() : []);

	function measureWindow() {
		if (!isVirtual || !virtualizer) return undefined;
		const count = flatNodes.length;
		if (viewportHeight <= 0) {
			const contentHeight = Math.max(0, count * (virtualizer.rowHeight + rowGap) - rowGap);
			return { from: 0, to: Math.min(count, BOOTSTRAP_ROWS) - 1, offset: 0, contentHeight };
		}
		return computeListWindow({
			count,
			itemHeight: virtualizer.rowHeight,
			gap: rowGap,
			// Never taller than the screen: an unconstrained tree would otherwise ask for every row.
			viewportHeight: Math.min(viewportHeight, window.innerHeight),
			scrollTop,
			overscan: virtualizer.overscan ?? 8,
			padding: scrollPadding
		});
	}

	let treeWindow = $derived.by(measureWindow);
	let windowNodes = $derived(treeWindow ? flatNodes.slice(treeWindow.from, treeWindow.to + 1) : []);

	// A server of Svelte before 5.52 computes a `$derived` where it is declared, thus before the
	// items register. On a server the markup reads this, after the items: it makes the three values
	// again. A browser build drops it.
	const server = browser
		? undefined
		: {
				get windowMade() {
					flatNodes = getRenderedVisibleNodes();
					treeWindow = measureWindow();
					windowNodes = treeWindow ? flatNodes.slice(treeWindow.from, treeWindow.to + 1) : [];
					return true;
				}
			};

	function scrollNodeIntoView(id: TreeNodeId) {
		const element = treeElement;
		if (!element || !virtualizer) return;
		const index = flatNodes.findIndex((node) => String(node.id) === String(id));
		const next = scrollTopForIndex({
			index,
			count: flatNodes.length,
			itemHeight: virtualizer.rowHeight,
			gap: rowGap,
			viewportHeight: element.clientHeight,
			scrollTop: element.scrollTop,
			padding: scrollPadding
		});
		if (next !== null) element.scrollTop = next;
		// Read back rather than wait for the scroll event, so the row mounts on this update.
		scrollTop = element.scrollTop;
	}

	$effect(() => {
		if (!isVirtual) return;
		ctx.setNodeScroller((id) => untrack(() => scrollNodeIntoView(id)));
		return () => ctx.setNodeScroller(null);
	});

	$effect(() => {
		const element = treeElement;
		if (!isVirtual || !element) return;
		const measure = () => {
			const style = getComputedStyle(element);
			const padding = Number.parseFloat(style.paddingTop);
			const gap = Number.parseFloat(style.rowGap);
			untrack(() => {
				viewportHeight = element.clientHeight;
				scrollPadding = Number.isFinite(padding) ? padding : 0;
				rowGap = Number.isFinite(gap) ? gap : 0;
				scrollTop = element.scrollTop;
			});
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	});

	$effect(() => {
		if (!isVirtual) return;
		// A focused row scrolled out of the window is removed with the focus inside it, and not
		// every browser reports that as a focusout: re-check so the tree is a tab stop again.
		void treeWindow?.from;
		queueMicrotask(syncFocusWithin);
	});

	if (dev) {
		$effect(() => {
			if (isVirtual && getRenderedSections().length > 0) {
				console.warn(
					'[Tree] `virtualizer` renders one flat list: sections and their headers are not rendered.'
				);
			}
		});
	}

	function handleScroll(event: Event) {
		if (consumerPrevents(restProps.onscroll, event)) return;
		if (isVirtual && treeElement) scrollTop = treeElement.scrollTop;
	}

	function getVisibleNodesForSection(sectionId: TreeNodeId | null) {
		return getRenderedVisibleNodes().filter((node) => String(node.sectionId) === String(sectionId));
	}
</script>

<div
	bind:this={treeElement}
	role="tree"
	aria-multiselectable={selectionMode === 'multiple' ? 'true' : undefined}
	class={className}
	data-focus-within={focusWithin || undefined}
	data-focus-visible={treeFocusVisible || undefined}
	data-focused={focusWithin || undefined}
	data-empty={hasMounted && isTreeEmpty() ? '' : undefined}
	data-selection-mode={selectionMode !== 'none' ? selectionMode : undefined}
	tabindex={focusWithin ? -1 : 0}
	{...restProps}
	onfocus={handleFocus}
	onfocusin={handleFocusIn}
	onfocusout={handleFocusOut}
	onmousedown={handleMouseDown}
	onkeydown={handleKeyDown}
	onscroll={handleScroll}
>
	<div id={registrationId} hidden aria-hidden="true" data-tree-registration="true">
		{#if items && children}
			{#each itemsArray as item, index (getCollectionKey(item, index))}
				{@render (children as Snippet<[T]>)(item)}
			{/each}
		{:else if children}
			{@render (children as Snippet)()}
		{/if}
	</div>

	{#if isVirtual && (browser || server!.windowMade) && treeWindow}
		<!-- `flex: 0 0 auto` keeps a flex-column tree from shrinking the spacer to the viewport. -->
		<div
			data-tree-spacer
			style="position: relative; flex: 0 0 auto; height: {treeWindow.contentHeight}px; gap: inherit"
		>
			<!-- The gap is inherited from the root, so the server's rows already sit where the
			     measured ones will. -->
			<div
				data-tree-window
				style="position: absolute; top: {treeWindow.offset}px; left: 0; right: 0; display: flex; flex-direction: column; gap: inherit"
			>
				{#each windowNodes as node (node.id)}
					<TreeItemRenderer {node} treeMounted={hasMounted} />
				{/each}
			</div>
		</div>
	{:else if getRenderedSections().length > 0}
		{#each getRenderedSections() as section (section.id)}
			<div
				role="group"
				class={section.className}
				aria-labelledby={section.labelId}
				aria-label={section.labelId ? undefined : section.ariaLabel}
				{...section.domProps ?? {}}
			>
				{#if section.header && section.labelId}
					<div id={section.labelId} class={section.headerClassName} {...section.headerProps ?? {}}>
						{@render section.header()}
					</div>
				{/if}

				{#each getVisibleNodesForSection(section.id) as node (node.id)}
					<TreeItemRenderer {node} {itemTransition} treeMounted={hasMounted} />
				{/each}
			</div>
		{/each}

		{#each getVisibleNodesForSection(null) as node (node.id)}
			<TreeItemRenderer {node} {itemTransition} treeMounted={hasMounted} />
		{/each}
	{:else}
		{#each getRenderedVisibleNodes() as node (node.id)}
			<TreeItemRenderer {node} {itemTransition} treeMounted={hasMounted} />
		{/each}
	{/if}

	{#if hasMounted && isTreeEmpty() && renderEmptyState}
		{@render renderEmptyState({ empty: true } satisfies TreeEmptyStateRenderProps)}
	{/if}
</div>
