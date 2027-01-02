<script lang="ts" module>
	function toTime(value: unknown): number | undefined {
		if (value instanceof Date) return value.getTime();
		return typeof value === 'number' ? value : undefined;
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import CollapsibleRoot from '../../collapsible/root/collapsible-root.svelte';
	import { setShimmerContext } from '../../shimmer/root/context.js';
	import {
		getReasoningContext,
		setReasoningStepBlockContext,
		setReasoningStepContext,
		type ReasoningRunningStep
	} from '../root/context.js';
	import { OpenState } from '../root/open-state.svelte.js';
	import type { ReasoningStepProps, ReasoningStepState } from '../types.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';

	/**
	 * Reasoning.Step — one thing that the agent did, such as a search or a tool call.
	 *
	 * It is a `listitem` of `Reasoning.Steps`, and a `Collapsible.Root` for its detail:
	 * `Reasoning.StepTrigger` opens `Reasoning.StepContent`. It shows its `kind` and its `status`
	 * in `data-kind` and `data-status`. While it runs, `Reasoning.StepLabel` shimmers, and the
	 * trigger of the root shows its label.
	 */
	let {
		kind,
		status = 'done',
		label = '',
		duration,
		startedAt,
		endedAt,
		onRetry,
		open: openProp = $bindable(),
		defaultOpen = false,
		controlledOpen = false,
		onOpenChange,
		children,
		element = $bindable(),
		...restProps
	}: ReasoningStepProps = $props();

	const keptOpen = keptProp(
		() => [restProps.valueOf(), restProps],
		'open',
		() => openProp,
		(next) => (openProp = next)
	);

	const reasoning = getReasoningContext();
	const openState = new OpenState(
		untrack(() => defaultOpen),
		() => keptOpen.value,
		() => controlledOpen,
		(next) => (keptOpen.value = next),
		() => onOpenChange
	);

	// The run of the step, for when the props do not give its times.
	const running = $derived(status === 'running');
	let ranAt = $state.raw(Date.now());
	let stoppedAt = $state.raw<number>();
	let wasRunning = untrack(() => running);
	$effect.pre(() => {
		if (running === wasRunning) return;
		wasRunning = running;
		if (running) ranAt = Date.now();
		else stoppedAt = Date.now();
	});

	const start = () => toTime(startedAt) ?? ranAt;

	const step: ReasoningStepState = {
		get kind() {
			return kind;
		},
		get status() {
			return status;
		},
		get label() {
			return label;
		},
		get duration() {
			if (duration !== undefined) return duration;
			const from = toTime(startedAt);
			const to = toTime(endedAt);
			return from !== undefined && to !== undefined ? Math.max(0, to - from) : undefined;
		},
		get open() {
			return openState.current;
		}
	};

	setReasoningStepContext({
		get status() {
			return status;
		},
		get kind() {
			return kind;
		},
		get label() {
			return label;
		},
		retry() {
			onRetry?.();
		}
	});
	// A block of a step around this one does not reach into it.
	setReasoningStepBlockContext(undefined);

	// A shimmer for `Reasoning.StepLabel` and `Shimmer.Elapsed` in the step. It is not a live
	// region: the status line of the root tells the running step.
	setShimmerContext({
		get active() {
			return running;
		},
		get settled() {
			return !running;
		},
		get reducedMotion() {
			return reasoning?.reducedMotion ?? false;
		},
		duration: 2000,
		get startedAt() {
			return start();
		},
		get endedAt() {
			if (running) return null;
			const end = toTime(endedAt);
			if (end !== undefined) return end;
			return duration !== undefined ? start() + duration : (stoppedAt ?? start());
		}
	});

	if (browser && reasoning) {
		const entry: ReasoningRunningStep = {
			get label() {
				return label;
			}
		};
		$effect(() => {
			if (!running) return;
			return untrack(() => reasoning.addRunningStep(entry));
		});
	}
</script>

<CollapsibleRoot
	{...restProps}
	bind:element
	open={openState.current}
	controlledOpen
	onOpenChange={(next: boolean) => openState.set(next)}
	role="listitem"
	data-reasoning-step="true"
	data-kind={kind}
	data-status={status}
>
	{@render children?.(step)}
</CollapsibleRoot>
