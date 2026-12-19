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
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: ReasoningRootProps = $props();

	const openState = new OpenState(
		untrack(() => defaultOpen),
		() => openProp,
		() => controlledOpen,
		(next) => (openProp = next),
		() => onOpenChange
	);

	// The run that the auto behavior follows, and the toggle of the user in it.
	let running = untrack(() => streaming);
	let manual = false;
	let collapseTimer: ReturnType<typeof setTimeout> | undefined;

	let reducedMotion = $state(false);
	let atBottom = $state(true);
	// The running steps in a plain array, and a new object on each change for the readers. The
	// teardown of one step and the effect of the next step can run in one batch, where a read of
	// a state can give the value from before the batch.
	const runningSteps: ReasoningRunningStep[] = [];
	let runningChange = $state.raw({});
	let scroller: ReasoningScroller | null = null;

	function cancelCollapse() {
		if (collapseTimer === undefined) return;
		clearTimeout(collapseTimer);
		collapseTimer = undefined;
	}

	/** A change from the trigger: during the run, or before the auto close, it wins. */
	function userSetOpen(next: boolean) {
		if (running || collapseTimer !== undefined) {
			manual = true;
			cancelCollapse();
		}
		openState.set(next);
	}

	function follow(next: boolean) {
		if (next === running) return;
		running = next;
		cancelCollapse();
		if (next) {
			manual = false;
			if (autoOpen) openState.set(true);
		} else if (autoCollapse && !manual) {
			collapseTimer = setTimeout(
				() => {
					collapseTimer = undefined;
					if (!manual && !running) openState.set(false);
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
	bind:element
	open={openState.current}
	controlledOpen
	onOpenChange={userSetOpen}
	{disabled}
	{children}
	data-reasoning-root="true"
	data-streaming={streaming || undefined}
/>
