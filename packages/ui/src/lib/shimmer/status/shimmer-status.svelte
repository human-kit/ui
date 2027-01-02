<script lang="ts" module>
	import { serverSpan } from '../../primitives/server-element.svelte';
	import { serverRest } from '../../primitives/rest-props.svelte.js';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import type { ShimmerContext } from '../root/context.js';
	import { PART_PROPS, ShimmerPart } from '../root/part.js';
	import type { ShimmerStatusState } from '../types.js';

	const OWN_PROPS = new Set<string | symbol>([
		...PART_PROPS,
		'labels',
		'interval',
		'loop',
		'data-shimmer-status',
		'data-text',
		'data-index'
	]);

	const DEFAULT_INTERVAL = 3000;

	/**
	 * The part, and the state that its children get.
	 *
	 * Without children, the client writes the label itself from `sync`: one text change per
	 * label, thus the live region of the root reads each label once.
	 */
	class StatusPart extends ShimmerPart implements ShimmerStatusState {
		position = $state.raw(0);

		constructor(
			props: Record<string | symbol, unknown>,
			shimmer: ShimmerContext,
			bind: (element: HTMLElement | null) => void
		) {
			super(props, shimmer, OWN_PROPS, { 'data-shimmer-status': 'true' }, bind);
		}

		get labels() {
			return (this.props.labels as string[] | undefined) ?? [];
		}
		get interval() {
			const interval = this.props.interval as number | undefined;
			return interval !== undefined && interval > 0 ? interval : DEFAULT_INTERVAL;
		}
		get loop() {
			return (this.props.loop as boolean | undefined) ?? true;
		}
		/** The position, held in the list: a shorter list than before shows its last label. */
		get index() {
			return Math.min(this.position, Math.max(0, this.labels.length - 1));
		}
		get label() {
			return this.labels[this.index] ?? '';
		}
		/** The cycle runs: the work runs, the user permits motion, and a next label is there. */
		get cycling() {
			const shimmer = this.shimmer;
			const count = this.labels.length;
			return (
				shimmer.active &&
				!shimmer.reducedMotion &&
				count > 1 &&
				(this.loop || this.index < count - 1)
			);
		}

		override get attributes() {
			const attributes = super.attributes;
			attributes['data-text'] = this.label;
			attributes['data-index'] = this.index;
			return attributes;
		}

		override get sync(): undefined {
			void super.sync;
			const element = this.element;
			// Children replace the text; `hostContent` empties the element when they come.
			if (element && !this.props.children) {
				const text = this.label;
				if (element.textContent !== text) element.textContent = text;
			}
			return undefined;
		}

		/** Moves to the next label, or back to the first one after the last. */
		next() {
			const count = this.labels.length;
			this.position = this.index + 1 < count ? this.index + 1 : 0;
		}
	}

	/** The attributes that the server spreads, as `serverSpan` does. */
	function serverAttributes(part: StatusPart): Record<string, unknown> {
		return {
			...serverRest(part.props as Record<string, unknown>, part.own),
			...part.attributes,
			...part.fixed
		};
	}
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import type { ShimmerStatusProps } from '../types.js';
	import { useShimmerContext } from '../root/context.js';

	/**
	 * Shimmer.Status — labels that come one after the other, such as "Searching" and "Reading".
	 *
	 * Each label stays for `interval` milliseconds. The label changes once per interval, thus
	 * the live region of the root reads each label once. The cycle stops while the work does
	 * not run, and when the user asks for less motion: the current label then stays. A new run
	 * starts again from the first label.
	 */
	// `element` is named only to declare it bindable: `writeBindable` writes the binding.
	let { element = $bindable(), ...props }: ShimmerStatusProps = $props();

	const shimmer = useShimmerContext('Shimmer.Status');
	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as Record<string | symbol, unknown>;
	const part = new StatusPart(own, shimmer, (node) => writeBindable(own, 'element', node));

	if (browser) {
		// A new run starts from the first label.
		let running = untrack(() => shimmer.active);
		$effect(() => {
			const active = shimmer.active;
			if (active && !running) untrack(() => (part.position = 0));
			running = active;
		});
		// One timer per label. A change of the label, the interval or the state starts it again, and a
		// new array with the same labels does not: a parent can give one at each word of an answer.
		let timer: ReturnType<typeof setTimeout>;
		let turn: string | false = false;
		$effect(() => {
			const next = part.cycling && `${part.interval} ${part.index} ${part.label}`;
			if (next === turn) return;
			turn = next;
			clearTimeout(timer);
			if (next) timer = setTimeout(() => part.next(), part.interval);
		});
		$effect(() => () => clearTimeout(timer));
	}

	// svelte-ignore state_referenced_locally
	const render = browser ? clientStatus : props.children ? serverSpan : serverText;
</script>

<!-- The text alone in the element: on the client, `hostContent` takes it as its anchor. -->
{#snippet serverText(part: StatusPart)}
	<span {...serverAttributes(part)}>{part.label}</span>
{/snippet}

{#snippet clientStatus(part: StatusPart)}
	<span data-shimmer-status="true">{@render syncedContent(part)}</span>
{/snippet}

{@render render(part)}
