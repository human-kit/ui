<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import CollapsibleRoot from '../../collapsible/root/collapsible-root.svelte';
	import type { ReasoningRootProps } from '../types.js';
	import {
		setReasoningContext,
		type ReasoningContext,
		type ReasoningRunningStep,
		type ReasoningScroller
	} from './context.js';
	import { OpenState } from './open-state.svelte.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';

	/**
	 * Reasoning.Root — the reasoning and the activity of an agent, behind its status line.
	 *
	 * It is a `Collapsible.Root`: `Reasoning.Trigger` opens and closes `Reasoning.Content`. It
	 * holds the state of the run (`streaming`), and it can open the content when the run starts
	 * and close it when the run ends. A toggle of the user during the run wins over the two.
	 */
	let {
		open: openProp = $bindable(),
		defaultOpen = false,
		controlledOpen = false,
		onOpenChange,
		streaming = false,
		autoOpen = false,
		autoCollapse = false,
		collapseDelay = 1000,
		disabled = false,
		children,
		element: elementProp = $bindable(),
		...restProps
	}: ReasoningRootProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLDivElement | null>(null);

	const keptOpen = keptProp(
		() => [restProps.valueOf(), restProps],
		'open',
		() => openProp,
		(next) => (openProp = next)
	);

	const openState = new OpenState(
		untrack(() => defaultOpen),
		() => keptOpen.value,
		() => controlledOpen,
		(next) => (keptOpen.value = next),
		() => onOpenChange
	);

	// The run that the auto behavior follows, and the toggle of the user in it.
	let running = untrack(() => streaming);
	let manual = false;
	// The user opened the content outside a run, and it stayed open since then.
	let openedByHand = false;
	let collapseTimer: ReturnType<typeof setTimeout> | undefined;
	// Set while the auto close waits for the focus to leave the content.
	let stopWaitingForFocus: (() => void) | undefined;

	let reducedMotion = $state.raw(false);
	let atBottom = $state.raw(true);
	// The running steps in a plain array, and a new object on each change for the readers. The
	// teardown of one step and the effect of the next step can run in one batch, where a read of
	// a state can give the value from before the batch.
	const runningSteps: ReasoningRunningStep[] = [];
	let runningChange = $state.raw({});
	let scroller: ReasoningScroller | null = null;

	function cancelCollapse() {
		stopWaitingForFocus?.();
		if (collapseTimer === undefined) return;
		clearTimeout(collapseTimer);
		collapseTimer = undefined;
	}

	/**
	 * The auto close, once the delay is over. Content that the user reads does not close. Content
	 * that holds the focus (the retry of a step, a step trigger) does not close either: the focus
	 * would fall to the body. It closes when the focus leaves, and a toggle of the user, or a new
	 * run, cancels it.
	 */
	function collapse() {
		if (openedByHand || scroller?.reading) return;
		const node = element;
		// The trigger stays in the page when the content goes: only the content holds the focus.
		const focusInContent = () =>
			Boolean(node?.querySelector('[data-reasoning-content]')?.contains(document.activeElement));
		if (!node || !focusInContent()) {
			openState.set(false);
			return;
		}
		const onFocusOut = () => {
			// The window can lose the focus with the element still active: the check waits a task.
			setTimeout(() => {
				if (!stopWaitingForFocus || focusInContent()) return;
				stopWaitingForFocus();
				if (!manual && !running && !scroller?.reading) openState.set(false);
			}, 0);
		};
		node.addEventListener('focusout', onFocusOut);
		stopWaitingForFocus = () => {
			node.removeEventListener('focusout', onFocusOut);
			stopWaitingForFocus = undefined;
		};
	}

	/** A change from the trigger: during the run, or before the auto close, it wins. */
	function userSetOpen(next: boolean) {
		if (running || collapseTimer !== undefined || stopWaitingForFocus) {
			manual = true;
			openedByHand &&= next;
			cancelCollapse();
		} else {
			openedByHand = next;
		}
		openState.set(next);
	}

	function follow(next: boolean) {
		if (next === running) return;
		running = next;
		cancelCollapse();
		if (next) {
			manual = false;
			openedByHand &&= openState.current;
			if (autoOpen) openState.set(true);
		} else if (autoCollapse && !manual) {
			collapseTimer = setTimeout(
				() => {
					collapseTimer = undefined;
					if (!manual && !running) collapse();
				},
				Math.max(0, collapseDelay)
			);
		}
	}

	// A run in progress at the start opens the content at once, on the server too.
	if (untrack(() => autoOpen && streaming)) openState.set(true);

	const context: ReasoningContext = {
		get streaming() {
			return streaming;
		},
		get open() {
			return openState.current;
		},
		get reducedMotion() {
			return reducedMotion;
		},
		get label() {
			void runningChange;
			return runningSteps.length ? runningSteps[runningSteps.length - 1].label : undefined;
		},
		get atBottom() {
			return atBottom;
		},
		setOpen: userSetOpen,
		jumpToLatest() {
			scroller?.jumpToLatest();
		},
		addRunningStep(step) {
			runningSteps.push(step);
			runningChange = {};
			return () => {
				const index = runningSteps.indexOf(step);
				if (index === -1) return;
				runningSteps.splice(index, 1);
				runningChange = {};
			};
		},
		connectScroller(next) {
			scroller = next;
			return () => {
				if (scroller === next) scroller = null;
			};
		},
		setAtBottom(next) {
			atBottom = next;
		}
	};
	setReasoningContext(context);

	if (browser) {
		const query =
			typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
		if (query) {
			reducedMotion = query.matches;
			$effect(() => {
				const update = () => (reducedMotion = query.matches);
				query.addEventListener('change', update);
				return () => query.removeEventListener('change', update);
			});
		}
		$effect(() => {
			const next = streaming;
			untrack(() => follow(next));
		});
		$effect(() => cancelCollapse);
	}
</script>

<CollapsibleRoot
	{...restProps}
	bind:element={() => element, (node) => (elementProp = element = node ?? null)}
	open={openState.current}
	controlledOpen
	onOpenChange={userSetOpen}
	{disabled}
	{children}
	data-reasoning-root="true"
	data-streaming={streaming || undefined}
/>
