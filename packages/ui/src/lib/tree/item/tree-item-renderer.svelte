<script lang="ts">
	import { onDestroy, onMount, untrack } from 'svelte';
	import {
		focusWithModality,
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { followPress } from '../../primitives/press.js';
	import { enterHoverRow, leaveHoverRow } from '../../primitives/pointer-hover.js';
	import { setTreeItemContext } from './context.js';
	import { setTreeItemBuildContext } from './build-context.js';
	import { setTreeRenderMode } from '../root/render-mode.js';
	import { useTreeContext, type TreeVisibleNode } from '../root/context.svelte.js';
	import type { TreeItemTransition } from '../types.js';
	import type { TransitionConfig } from 'svelte/transition';

	let {
		node,
		itemTransition,
		treeMounted = false
	}: {
		node: TreeVisibleNode;
		itemTransition?: TreeItemTransition;
		treeMounted?: boolean;
	} = $props();

	const tree = useTreeContext();

	setTreeRenderMode('display');

	let rowDestroyed = false;
	// The row is where the item's markup runs for good: its `Tree.Children` is what says the node
	// is a branch, even when the hidden pass never ran that markup.
	setTreeItemBuildContext({
		retainChildren: () => {
			const release = tree.retainChildren(nodeId);
			return () => queueMicrotask(() => release(!rowDestroyed));
		}
	});

	let elementRef = $state<HTMLElement>();
	let labelElementRef = $state<HTMLElement>();
	let isHovered = $state(false);
	let isPressed = $state(false);
	let pressedKey: 'Enter' | 'Space' | null = $state(null);
	// The pointer went down on this row and is still down. Not state: only the handlers read it.
	let holdsPointer = false;
	let suppressNextFocusVisible = $state(false);
	const nodeId = untrack(() => node.id);
	// Not the id: two trees can have the same one.
	const rowKey = {};
	// Rows are keyed by `node.id`, so this component instance is reused across
	// re-registrations of the same node: `level`/`disabled` must stay reactive.
	const nodeLevel = $derived(node.level);
	const nodeDisabled = $derived(node.disabled);
	const labelId = untrack(() => tree.createGeneratedId('tree-item-label'));

	// The tree context is fine-grained reactive: these calls read `$state`
	// internally, so the deriveds subscribe to exactly what they use.
	const isExpanded = $derived(tree.isExpanded(nodeId));
	const hasChildren = $derived(tree.hasChildren(nodeId));
	const isSelected = $derived(tree.isSelected(nodeId));
	const isFocused = $derived(tree.getFocusedId() === nodeId);
	const isDisabled = $derived(tree.isDisabled(nodeId, nodeDisabled));
	const selectionState = $derived(tree.getSelectionState(nodeId));
	const selectionMode = $derived(tree.selectionMode);
	const focusVisible = $derived(tree.getFocusVisible() && tree.getFocusedId() === nodeId);
	const ariaChecked = $derived.by<'mixed' | 'true' | 'false' | undefined>(() => {
		if (selectionMode !== 'multiple') return undefined;
		if (selectionState === 'some') return 'mixed';
		return isSelected ? 'true' : 'false';
	});
	const isPressedComputed = $derived(isPressed && !isDisabled);

	function clearPressedState() {
		isPressed = false;
		pressedKey = null;
	}

	function applyPointerFocusState() {
		suppressNextFocusVisible = true;
		tree.setFocusVisible(false);
		tree.setFocusedId(nodeId);
		tree.setFocusedElement(elementRef ?? null);
		if (elementRef) {
			focusWithModality(elementRef, 'pointer');
		}
	}

	function syncLabelTextFromDom() {
		const nextLabel = labelElementRef?.textContent?.trim();
		if (!nextLabel) return;
		tree.setNodeTextValue(nodeId, nextLabel);
	}

	function getResolvedLabel() {
		return labelElementRef?.textContent?.trim() || tree.getNodeTextValue(nodeId) || node.textValue;
	}

	$effect(() => {
		tree.setNodeElement(nodeId, elementRef);
	});

	$effect(() => {
		if (!isDisabled) return;
		clearPressedState();
		isHovered = false;
	});

	$effect(() => {
		if (!focusVisible) return;
		isHovered = false;
	});

	setTreeItemContext({
		id: nodeId,
		level: untrack(() => node.level),
		getLabel: () => getResolvedLabel(),
		getLabelId: () => labelId,
		getLabelElement: () => labelElementRef,
		setLabelElement: (element) => {
			if (labelElementRef === element) {
				if (labelElementRef && !labelElementRef.id) {
					labelElementRef.id = labelId;
				}
				syncLabelTextFromDom();
				return;
			}
			labelElementRef = element;
			if (labelElementRef && !labelElementRef.id) {
				labelElementRef.id = labelId;
			}
			syncLabelTextFromDom();
		},
		syncLabelText: () => {
			syncLabelTextFromDom();
		},
		getTextValue: () => getResolvedLabel(),
		hasChildren: () => hasChildren,
		isExpanded: () => tree.isExpanded(nodeId),
		toggleExpansion: () => {
			if (hasChildren) {
				tree.toggleNodeExpansion(nodeId);
			}
		},
		getSelectionState: () => tree.getSelectionState(nodeId),
		isSelected: () => tree.isSelected(nodeId),
		isDisabled: () => tree.isDisabled(nodeId, nodeDisabled),
		isSelectionDisabled: () => tree.isSelectionDisabled(nodeId, nodeDisabled),
		isActionDisabled: () => tree.isActionDisabled(nodeId, nodeDisabled),
		setSelected: (selected) => {
			tree.setItemSelection(nodeId, selected);
		},
		pressSelection: (interaction = {}) => {
			tree.pressSelection(nodeId, interaction);
		},
		focusWithPointer: () => {
			tree.setFocusVisible(false);
			tree.setFocusedId(nodeId);
			tree.setFocusedElement(elementRef ?? null);
			if (elementRef) {
				focusWithModality(elementRef, 'pointer');
			}
		},
		focusItem: () => {
			tree.focusById(nodeId);
		},
		getItemElement: () => elementRef,
		setItemElement: (element) => {
			elementRef = element;
		}
	});

	function handleFocus() {
		tree.setFocusedId(nodeId);
		tree.setFocusedElement(elementRef ?? null);
		tree.setFocusVisible(
			suppressNextFocusVisible ? false : shouldShowFocusVisible(elementRef ?? null)
		);
		suppressNextFocusVisible = false;
	}

	function handleBlur() {
		clearPressedState();
		isHovered = false;
		if (tree.getFocusedElement() === elementRef) {
			tree.setFocusedElement(null);
			tree.setFocusVisible(false);
		}
	}

	function handleClick(event: MouseEvent) {
		if (event.defaultPrevented || isDisabled) return;
		trackInteractionModality(event, elementRef);
		applyPointerFocusState();
		tree.pressNode(nodeId, 'pointer', {
			shiftKey: event.shiftKey,
			ctrlKey: event.ctrlKey,
			metaKey: event.metaKey,
			altKey: event.altKey
		});
	}

	function handlePointerDown(event: PointerEvent) {
		trackInteractionModality(event, elementRef);
		tree.setFocusVisible(false);

		if (isDisabled) {
			event.preventDefault();
			clearPressedState();
			return;
		}

		if (event.button !== 0) return;
		// They act alone: a press on one of them does not activate the row.
		if ((event.target as Element).closest('[data-tree-trigger], [data-tree-checkbox]')) return;
		isPressed = holdsPointer = true;
		pressedKey = null;
		followPress(event, () => {
			holdsPointer = false;
			if (pressedKey === null) isPressed = false;
		});
	}

	/** Starts the hover, but not for a pointer that is still after a key press. */
	function startHover(event: MouseEvent) {
		const starts = enterHoverRow(event, {
			key: rowKey,
			start: startHover,
			stop: () => {
				isHovered = false;
			}
		});
		if (!starts || isDisabled) return;
		trackInteractionModality(event, elementRef);
		tree.setFocusVisible(false);
		isHovered = true;
	}

	function handlePointerEnter(event: PointerEvent) {
		startHover(event);
		if (isHovered && holdsPointer && (event.buttons & 1) === 1 && pressedKey === null) {
			isPressed = true;
		}
	}

	function handlePointerLeave() {
		leaveHoverRow(rowKey);
		isHovered = false;
		if (pressedKey === null) {
			isPressed = false;
		}
	}

	function handleKeyDown(event: KeyboardEvent) {
		trackInteractionModality(event, elementRef);
		if (isFocused) {
			isHovered = false;
			tree.setFocusVisible(true);
		}

		const key =
			event.key === 'Enter'
				? 'Enter'
				: event.key === ' ' || event.key === 'Spacebar'
					? 'Space'
					: null;

		if (!key) return;

		if (isDisabled) {
			event.preventDefault();
			clearPressedState();
			return;
		}

		if (!(event.repeat && isPressed && pressedKey === key)) {
			isPressed = true;
			pressedKey = key;
		}
	}

	function handleKeyUp(event: KeyboardEvent) {
		const key =
			event.key === 'Enter'
				? 'Enter'
				: event.key === ' ' || event.key === 'Spacebar'
					? 'Space'
					: null;

		if (!key) return;

		if (isDisabled) {
			event.preventDefault();
			clearPressedState();
			return;
		}

		if (pressedKey === key) {
			clearPressedState();
		}
	}

	onMount(() => {
		// The enter of the row, if it has one, started before this (see `rowTransition`).
		entered = true;
		tree.confirmChildren(nodeId);
	});

	onDestroy(() => {
		rowDestroyed = true;
		leaveHoverRow(rowKey);
		tree.setNodeElement(nodeId, undefined);
		if (tree.getFocusedElement() === elementRef) {
			tree.setFocusedElement(null);
		}
	});

	// All row attributes/handlers live in one object so the markup below can be rendered with or
	// without a consumer-provided enter/exit `transition:` directive without duplicating them. The
	// library stays animation-agnostic: no transition is attached unless `itemTransition` is passed.
	const rowAttributes = $derived({
		role: 'treeitem',
		// The per-instance uid keeps row ids unique when several trees coexist.
		id: `${tree.instanceId ? `${tree.instanceId}-` : ''}tree-item-${nodeId}`,
		'data-tree-item': 'true',
		class: node.className,
		'aria-expanded': hasChildren ? isExpanded : undefined,
		// In multiple mode the container declares aria-multiselectable, so rows
		// must expose aria-selected too; aria-checked stays alongside as the
		// tri-state (mixed) signal.
		'aria-selected': selectionMode !== 'none' ? isSelected : undefined,
		'aria-checked': ariaChecked,
		'aria-disabled': isDisabled || undefined,
		'aria-level': nodeLevel,
		'aria-setsize': node.setSize,
		'aria-posinset': node.posInSet,
		tabindex: isFocused ? 0 : -1,
		'data-level': String(nodeLevel),
		'data-expanded': hasChildren && isExpanded ? true : undefined,
		'data-selected': isSelected || undefined,
		'data-focused': isFocused || undefined,
		'data-focus-visible': focusVisible || undefined,
		'data-hovered': isHovered || undefined,
		'data-pressed': isPressedComputed || undefined,
		'data-disabled': isDisabled || undefined,
		'data-has-child-items': hasChildren || undefined,
		'data-selection-mode': selectionMode !== 'none' ? selectionMode : undefined,
		'data-selection-state': selectionMode !== 'none' ? selectionState : undefined,
		style: `padding-inline-start: calc((${nodeLevel} - 1) * var(--tree-indent-size, 1rem));`,
		onpointerdown: handlePointerDown,
		onpointerenter: handlePointerEnter,
		onpointerleave: handlePointerLeave,
		onmouseenter: startHover,
		onmouseleave: handlePointerLeave,
		onfocus: handleFocus,
		onblur: handleBlur,
		onclick: handleClick,
		onkeydown: handleKeyDown,
		onkeyup: handleKeyUp
	});

	// Bridges the consumer's `itemTransition` to the row. It is `|global` (applied below): the row
	// element lives in this component while its add/remove happens in the parent's `{#each}`, and
	// a local transition never fires across that boundary.
	//
	// One `transition:`, not an `in:` and an `out:`. Svelte reverses only a transition that goes
	// both ways: a branch that closes in the middle of its expand goes back from where it is, in
	// the time that is left. Two directives each started from their own end. The row jumped to
	// 0 or to its full size, and `slide` measured the row in the middle of its motion as its
	// full size.
	//
	// Svelte reports `direction: 'both'`, so the row finds the direction itself:
	// - The first call of a row made after the tree mounted is its enter. Rows present on the
	//   initial mount do not animate in.
	// - A row that the tree takes away (a closed branch, a removed item) is gone from the
	//   visible nodes: that call is its exit.
	// - Any other call comes from something around the tree that removes it (a page that
	//   changes, an `{#if}`). `|global` plays that exit too, and it would hold the old markup on
	//   screen until it ends, so it does not animate.
	// svelte-ignore state_referenced_locally
	let entered = !treeMounted;

	function rowTransition(element: Element): TransitionConfig {
		if (!itemTransition) return {};
		const id = String(nodeId);
		if (!tree.getVisibleNodes().some((visible) => String(visible.id) === id)) {
			return itemTransition(element, undefined, { direction: 'out' });
		}
		if (entered) return {};
		entered = true;
		return itemTransition(element, undefined, { direction: 'in' });
	}
</script>

{#snippet rowBody()}
	{#if node.render}
		{@render node.render()}
	{:else}
		<span bind:this={labelElementRef} id={labelId} data-tree-label="true">{node.textValue}</span>
	{/if}
{/snippet}

{#if itemTransition}
	<div
		bind:this={elementRef}
		{...rowAttributes}
		{...node.domProps ?? {}}
		transition:rowTransition|global
	>
		{@render rowBody()}
	</div>
{:else}
	<div bind:this={elementRef} {...rowAttributes} {...node.domProps ?? {}}>
		{@render rowBody()}
	</div>
{/if}
