<script lang="ts" module>
	import { untrack } from 'svelte';
	import { serverSpan } from '../../primitives/server-element.svelte';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import type { ShimmerContext } from './context.js';
	import { PART_PROPS, ShimmerPart } from './part.js';

	const OWN_PROPS = new Set<string | symbol>([
		...PART_PROPS,
		'active',
		'duration',
		'style',
		'role',
		'aria-live',
		'aria-atomic',
		'data-shimmer-root'
	]);

	const DEFAULT_DURATION = 2000;

	// A CSS animation of the sweep, not a transition or an animation of the Web Animations API.
	function isRunningSweep(animation: Animation) {
		return (
			animation.playState === 'running' &&
			typeof CSSAnimation !== 'undefined' &&
			animation instanceof CSSAnimation
		);
	}

	class ShimmerState extends ShimmerPart implements ShimmerContext {
		reducedMotion = $state.raw(false);
		startedAt = $state.raw(0);
		endedAt = $state.raw<number | null>(null);
		#settled = $state.raw(false);
		// The value of `active` that the run follows; it changes in `follow`.
		#running: boolean;
		#stopSettle: (() => void) | null = null;

		constructor(
			props: Record<string | symbol, unknown>,
			bind: (element: HTMLElement | null) => void
		) {
			super(
				props,
				null,
				OWN_PROPS,
				{
					role: 'status',
					'aria-live': 'polite',
					'aria-atomic': 'true',
					'data-shimmer-root': 'true'
				},
				bind
			);
			const now = Date.now();
			this.#running = untrack(() => this.active);
			this.startedAt = now;
			this.endedAt = this.#running ? null : now;
			this.#settled = !this.#running;
		}

		get active() {
			return (this.props.active as boolean | undefined) ?? true;
		}
		get settled() {
			return this.#settled;
		}
		get duration() {
			const duration = this.props.duration as number | undefined;
			return duration !== undefined && duration >= 0 ? duration : DEFAULT_DURATION;
		}

		override get attributes() {
			const attributes = super.attributes;
			// The variable first: a `style` of your own still wins for the properties it sets.
			const style = this.props.style as string | undefined;
			attributes.style = `--shimmer-duration: ${this.duration}ms` + (style ? `; ${style}` : '');
			return attributes;
		}

		/** Starts a run when `active` comes on, and settles the sweep when it goes off. */
		follow(active: boolean) {
			if (active === this.#running) return;
			this.#running = active;
			this.cancelSettle();
			const now = Date.now();
			if (active) {
				this.startedAt = now;
				this.endedAt = null;
				this.#settled = false;
			} else {
				this.endedAt = now;
				this.#settle();
			}
		}

		/**
		 * Settles the sweep at the end of its pass: a sweep that stops in the middle of the text
		 * looks like a fault. It waits for the next `animationiteration` of a CSS animation in the
		 * root, and one `duration` at the most. Without a running animation, it settles at once.
		 */
		#settle() {
			const element = this.element;
			const moving =
				!this.reducedMotion &&
				element &&
				typeof element.getAnimations === 'function' &&
				element.getAnimations({ subtree: true }).some(isRunningSweep);
			if (!moving) {
				this.#settled = true;
				return;
			}
			const done = () => {
				this.cancelSettle();
				this.#settled = true;
			};
			const timer = setTimeout(done, this.duration);
			element.addEventListener('animationiteration', done);
			element.addEventListener('animationend', done);
			this.#stopSettle = () => {
				clearTimeout(timer);
				element.removeEventListener('animationiteration', done);
				element.removeEventListener('animationend', done);
			};
		}

		cancelSettle() {
			this.#stopSettle?.();
			this.#stopSettle = null;
		}
	}
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import type { ShimmerRootProps } from '../types.js';
	import { setShimmerContext } from './context.js';

	/**
	 * Shimmer.Root — the status of work in progress, such as "Thinking" or "Searching".
	 *
	 * It is a `role="status"` live region: a screen reader reads a change of its text once, and
	 * the user keeps the focus. It holds the state of the run for the parts, and it shows the
	 * state in data attributes on each part. It has no styles: your CSS draws the sweep, and
	 * `--shimmer-duration` gives it the time of one pass.
	 *
	 * The sweep is CSS only, thus it changes nothing in the page, and it never makes an
	 * announcement.
	 */
	// `element` is named only to declare it bindable: `writeBindable` writes the binding, and
	// Svelte makes no prop signal for it.
	let { element = $bindable(), ...props }: ShimmerRootProps = $props();

	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as Record<string | symbol, unknown>;
	const shimmer = new ShimmerState(own, (node) => writeBindable(own, 'element', node));
	setShimmerContext(shimmer);

	if (browser) {
		// The media query of the user, followed until the root goes away.
		const query =
			typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
		if (query) {
			shimmer.reducedMotion = query.matches;
			$effect(() => {
				const update = () => (shimmer.reducedMotion = query.matches);
				query.addEventListener('change', update);
				return () => query.removeEventListener('change', update);
			});
		}
		$effect(() => {
			const active = shimmer.active;
			untrack(() => shimmer.follow(active));
		});
		$effect(() => () => shimmer.cancelSettle());
	}

	// The client renders the element without a spread; the server renders the same attributes
	// with one. A client build drops the server copy.
	const render = browser ? clientRoot : serverSpan;
</script>

{#snippet clientRoot(state: ShimmerState)}
	<span role="status" aria-live="polite" aria-atomic="true" data-shimmer-root="true">
		{@render syncedContent(state)}
	</span>
{/snippet}

{@render render(shimmer)}
