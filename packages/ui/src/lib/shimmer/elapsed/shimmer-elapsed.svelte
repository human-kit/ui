<script lang="ts" module>
	import { serverSpan } from '../../primitives/server-element.svelte';
	import { serverRest } from '../../primitives/rest-props.svelte.js';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import type { ShimmerContext } from '../root/context.js';
	import { PART_PROPS, ShimmerPart } from '../root/part.js';
	import type { ShimmerElapsedState } from '../types.js';
	import { formatElapsed } from './format.js';

	const OWN_PROPS = new Set<string | symbol>([
		...PART_PROPS,
		'startedAt',
		'endedAt',
		'format',
		'aria-hidden',
		'data-shimmer-elapsed'
	]);

	function toTime(value: unknown): number | undefined {
		if (value instanceof Date) return value.getTime();
		return typeof value === 'number' ? value : undefined;
	}

	/**
	 * The part, and the state that its children get.
	 *
	 * Without children, the client writes the text itself from `sync`, as `Shimmer.Status`
	 * does. The text is `aria-hidden` while it counts: a live region that reads a new value
	 * each second would hide every other message.
	 */
	class ElapsedPart extends ShimmerPart implements ShimmerElapsedState {
		now = $state.raw(Date.now());

		constructor(
			props: Record<string | symbol, unknown>,
			shimmer: ShimmerContext,
			bind: (element: HTMLElement | null) => void
		) {
			super(props, shimmer, OWN_PROPS, { 'data-shimmer-elapsed': 'true' }, bind);
		}

		/** The start of the count: the `startedAt` prop, or the start of the run. */
		get start() {
			return toTime(this.props.startedAt) ?? this.shimmer.startedAt;
		}
		/** The count goes up: the run continues, and no `endedAt` holds it. */
		get active() {
			return this.shimmer.active && toTime(this.props.endedAt) === undefined;
		}
		get seconds() {
			const end = toTime(this.props.endedAt) ?? (this.active ? this.now : this.shimmer.endedAt);
			return Math.max(0, Math.floor(((end ?? this.now) - this.start) / 1000));
		}
		get text() {
			const format = this.props.format as ((seconds: number) => string) | undefined;
			return (format ?? formatElapsed)(this.seconds);
		}

		override get attributes() {
			const attributes = super.attributes;
			attributes['aria-hidden'] = this.active ? 'true' : undefined;
			return attributes;
		}

		override get sync(): undefined {
			void super.sync;
			const element = this.element;
			// Children replace the text; `hostContent` empties the element when they come.
			if (element && !this.props.children) {
				const text = this.text;
				if (element.textContent !== text) element.textContent = text;
			}
			return undefined;
		}
	}

	/** The attributes that the server spreads, as `serverSpan` does. */
	function serverAttributes(part: ElapsedPart): Record<string, unknown> {
		return {
			...serverRest(part.props as Record<string, unknown>, part.own),
			...part.attributes,
			...part.fixed
		};
	}
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import type { ShimmerElapsedProps } from '../types.js';
	import { useShimmerContext } from '../root/context.js';

	/**
	 * Shimmer.Elapsed — the time of the run, such as `12s` in "Thought for 12s".
	 *
	 * It counts up each second while the work runs, and it keeps its last value when `active`
	 * goes off. While it counts, it is `aria-hidden`: a screen reader does not hear a new value
	 * each second. When the count stops, the part comes back to the screen reader, and the live
	 * region of the root reads the last value once.
	 */
	// `element` is named only to declare it bindable: `writeBindable` writes the binding.
	let { element = $bindable(), ...props }: ShimmerElapsedProps = $props();

	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as Record<string | symbol, unknown>;
	const part = new ElapsedPart(own, useShimmerContext('Shimmer.Elapsed'), (node) =>
		writeBindable(own, 'element', node)
	);

	if (browser) {
		// One timer at a time, set to the next whole second of the count.
		$effect(() => {
			if (!part.active) return;
			const start = part.start;
			let timer: ReturnType<typeof setTimeout>;
			const tick = () => {
				const now = Date.now();
				part.now = now;
				timer = setTimeout(tick, 1000 - ((((now - start) % 1000) + 1000) % 1000));
			};
			tick();
			return () => clearTimeout(timer);
		});
	}

	// svelte-ignore state_referenced_locally
	const render = browser ? clientElapsed : props.children ? serverSpan : serverText;
</script>

<!-- The text alone in the element: on the client, `hostContent` takes it as its anchor. -->
{#snippet serverText(part: ElapsedPart)}
	<span {...serverAttributes(part)}>{part.text}</span>
{/snippet}

{#snippet clientElapsed(part: ElapsedPart)}
	<span data-shimmer-elapsed="true">{@render syncedContent(part)}</span>
{/snippet}

{@render render(part)}
