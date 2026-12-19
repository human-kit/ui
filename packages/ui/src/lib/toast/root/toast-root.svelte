<script lang="ts" module>
	import { serverDiv } from '../../primitives/server-element.svelte';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import type { SwipeSide } from '../../primitives/swipe-gesture.js';
	import { SVELTE_PROPS, ToastPart } from './toast-part.js';

	const SWIPE_THRESHOLD_PX = 40;
	const FLICK_VELOCITY_PX_MS = 0.5;
	// A pull the wrong way gives a little, and no more: the toast behind must not come into view.
	const INWARD_PULL_MAX_PX = 8;
	const DEFAULT_SWIPE_DIRECTION: SwipeSide[] = ['bottom', 'right'];

	// The attributes of the template, kept out of the props that go to the element.
	const FIXED = { 'aria-modal': 'false', tabindex: '0', 'data-toast-root': 'true' };
	const OWN_PROPS = new Set<string | symbol>([
		...SVELTE_PROPS,
		...Object.keys(FIXED),
		'toast',
		'swipeDirection',
		'onkeydown',
		'style',
		'role',
		'aria-labelledby',
		'aria-describedby',
		'inert',
		'data-toast-id',
		'data-type',
		'data-priority',
		'data-front',
		'data-anchored',
		'data-limited',
		'data-expanded',
		'data-ending',
		'data-entering',
		'data-exiting',
		'data-swiping',
		'data-swipe-direction',
		'data-swipe-dismissed'
	]);
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import { createPresence } from '../../primitives/presence.svelte.js';
	import {
		getSwipeAxis,
		swipeGesture,
		type SwipeGestureOptions
	} from '../../primitives/swipe-gesture.js';
	import { useToastProviderContext } from '../provider/context.js';
	import type { ToastRootProps } from '../types.js';
	import { setToastContext, type ToastContext } from './context.js';

	/**
	 * Toast.Root — one toast.
	 *
	 * It is a `role="dialog"` that is not modal, or an `alertdialog` for a high priority: a
	 * screen reader user who moves into the region hears its name and its description, and can
	 * press its buttons. It is a tab stop, thus the keyboard reaches it after `F6`. `Escape`
	 * closes it, and so does a swipe in one of `swipeDirection`, which follows the finger and
	 * comes back when the swipe is short. It leaves the DOM after its exit animation.
	 */
	// `element` is named only to declare it bindable: `writeBindable` writes the binding.
	let { element = $bindable(), ...props }: ToastRootProps = $props();
	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as ToastRootProps & Record<string | symbol, unknown>;
	const toast = $derived(own.toast);

	const ctx = useToastProviderContext('Toast.Root');
	const manager = ctx.manager;

	let rootRef: HTMLDivElement | null = $state(null);
	let titleIds = $state<string[]>([]);
	let descriptionIds = $state<string[]>([]);

	const isEnding = $derived(toast.status === 'ending');
	// The order in the corner: the toasts on the screen, and behind them the ones that wait past
	// the limit. A toast that waits takes the place after the stack, thus it comes forward one
	// step when a place frees. A place of 0 would put it in front, and it would walk from there.
	const stackOrder = $derived([
		...manager.stackedToasts,
		...manager.toasts.filter((candidate) => candidate.limited && !candidate.anchor)
	]);
	// A toast against an anchor is out of the stack: `index` is -1, and the vars read 0.
	const liveIndex = $derived(stackOrder.findIndex((candidate) => candidate.id === toast.id));
	const height = $derived(ctx.heights.get(toast.id) ?? null);
	// The height of the toasts in front, for a stack that shifts the ones behind.
	const liveOffsetY = $derived.by(() => {
		if (liveIndex <= 0) return 0;
		let total = 0;
		for (const candidate of stackOrder.slice(0, liveIndex)) {
			total += ctx.heights.get(candidate.id) ?? 0;
		}
		return total;
	});
	// A toast on its way out is out of the stack, thus the ones behind it move up at once. It
	// keeps the place it had for its exit motion: a place of 0 would put it under the front one.
	let lastIndex = -1;
	let lastOffsetY = 0;
	const index = $derived.by(() => {
		if (isEnding) return lastIndex;
		lastIndex = liveIndex;
		return liveIndex;
	});
	const offsetY = $derived.by(() => {
		if (isEnding) return lastOffsetY;
		lastOffsetY = liveOffsetY;
		return liveOffsetY;
	});

	function close() {
		manager.close(toast.id);
	}

	// A close from anywhere, also from the page through the manager, moves the focus on when it
	// was in this toast. Otherwise the focus would fall to the body with the element.
	$effect(() => {
		if (!isEnding) return;
		const node = rootRef;
		const active = document.activeElement;
		if (node && active instanceof Node && node.contains(active)) {
			untrack(() => ctx.focusAfterClose(toast.id));
		}
	});

	function register(list: 'title' | 'description', id: string) {
		untrack(() => {
			if (list === 'title') titleIds = [...titleIds, id];
			else descriptionIds = [...descriptionIds, id];
		});
		return () =>
			untrack(() => {
				if (list === 'title') titleIds = titleIds.filter((candidate) => candidate !== id);
				else descriptionIds = descriptionIds.filter((candidate) => candidate !== id);
			});
	}

	const context: ToastContext = {
		get toast() {
			return toast;
		},
		get labelledBy() {
			return titleIds.length > 0 ? titleIds.join(' ') : undefined;
		},
		get describedBy() {
			return descriptionIds.length > 0 ? descriptionIds.join(' ') : undefined;
		},
		registerTitle: (id) => register('title', id),
		registerDescription: (id) => register('description', id),
		close
	};

	setToastContext(context);

	// The size feeds the stack: the viewport clamps the toasts behind to the one in front, and
	// each toast shifts by the heights of the ones in front of it.
	$effect(() => {
		const node = rootRef;
		if (!node || typeof ResizeObserver === 'undefined') return;
		const id = toast.id;
		// Read from the observer only. It reports the first size after the layout of the frame,
		// still before the paint, so a read here at mount would force one more layout for nothing.
		const observer = new ResizeObserver(() => ctx.setHeight(id, node.offsetHeight));
		observer.observe(node);
		return () => {
			observer.disconnect();
			ctx.setHeight(id, null);
		};
	});

	// Mounted through the exit animation, timed from the CSS motion of the element.
	const presence = createPresence(
		() => !isEnding,
		() => rootRef
	);

	$effect(() => {
		if (isEnding && !presence.isMounted) {
			untrack(() => manager.remove(toast.id));
		}
	});

	function handleKeyDown(event: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		own.onkeydown?.(event);
		if (event.defaultPrevented || event.key !== 'Escape') return;
		event.preventDefault();
		close();
	}

	// --- Swipe --------------------------------------------------------------------------------

	let swipeX = $state(0);
	let swipeY = $state(0);
	let swiping = $state(false);
	let swipeSide = $state<SwipeSide | null>(null);
	let dismissedBySwipe = $state(false);

	function sidesByAxis(): { x: SwipeSide | null; y: SwipeSide | null } {
		let x: SwipeSide | null = null;
		let y: SwipeSide | null = null;
		for (const side of own.swipeDirection ?? DEFAULT_SWIPE_DIRECTION) {
			if (getSwipeAxis(side) === 'x') x ??= side;
			else y ??= side;
		}
		return { x, y };
	}

	function gestureOptions(side: SwipeSide): SwipeGestureOptions {
		const axis = getSwipeAxis(side);
		const sign = side === 'right' || side === 'bottom' ? 1 : -1;
		return {
			side,
			onStart: () => {
				swiping = true;
				swipeSide = side;
				manager.pauseTimers();
			},
			onMove: ({ displacement }) => {
				// The toast follows the finger outward. A pull the other way is a rubber band that
				// stops short of the toast behind.
				const pull = -displacement;
				const outward =
					displacement >= 0
						? displacement
						: -(INWARD_PULL_MAX_PX * pull) / (pull + INWARD_PULL_MAX_PX);
				if (axis === 'x') swipeX = outward * sign;
				else swipeY = outward * sign;
			},
			onEnd: ({ displacement, velocity }) => {
				swiping = false;
				const dismiss = displacement > SWIPE_THRESHOLD_PX || velocity > FLICK_VELOCITY_PX_MS;
				if (dismiss) {
					dismissedBySwipe = true;
					close();
					return;
				}
				swipeX = 0;
				swipeY = 0;
				swipeSide = null;
				if (!ctx.expanded) manager.resumeTimers();
			},
			onCancel: () => {
				swiping = false;
				swipeX = 0;
				swipeY = 0;
				swipeSide = null;
				if (!ctx.expanded) manager.resumeTimers();
			}
		};
	}

	$effect(() => {
		const node = rootRef;
		if (!node) return;
		const { x, y } = sidesByAxis();
		const gestures = [x, y]
			.filter((side): side is SwipeSide => side !== null)
			.map((side) => swipeGesture(node, gestureOptions(side)));
		return () => {
			for (const gesture of gestures) gesture.destroy();
		};
	});

	// The browser must not turn the drag into a scroll before the gesture claims it: the axis a
	// swipe takes is closed to the native pan, and the other one stays open. A toast holds no
	// scrolling content of its own, thus nothing in it loses a scroll.
	const touchAction = $derived.by(() => {
		const { x, y } = sidesByAxis();
		if (x && y) return 'none';
		if (x) return 'pan-y';
		if (y) return 'pan-x';
		return null;
	});

	const role = $derived(toast.priority === 'high' ? 'alertdialog' : 'dialog');
	const inlineStyle = $derived(
		[
			`--toast-index: ${index < 0 ? 0 : index};`,
			`--toast-offset-y: ${offsetY}px;`,
			height === null ? '' : `--toast-height: ${height}px;`,
			`--toast-swipe-movement-x: ${swipeX}px;`,
			`--toast-swipe-movement-y: ${swipeY}px;`,
			touchAction === null ? '' : `touch-action: ${touchAction};`,
			own.style ?? ''
		]
			.filter(Boolean)
			.join(' ')
	);

	const part = new ToastPart(
		own,
		OWN_PROPS,
		FIXED,
		() => ({
			role,
			'aria-labelledby': context.labelledBy ?? context.describedBy,
			'aria-describedby': context.labelledBy ? context.describedBy : undefined,
			inert: toast.limited || undefined,
			class: own.class,
			style: inlineStyle,
			'data-toast-id': toast.id,
			'data-type': toast.type,
			'data-priority': toast.priority,
			'data-front': (index === 0 && !isEnding && !toast.limited) || undefined,
			'data-anchored': Boolean(toast.anchor) || undefined,
			'data-limited': toast.limited || undefined,
			'data-expanded': ctx.expanded || undefined,
			'data-ending': isEnding || undefined,
			'data-entering': presence.isEntering || undefined,
			'data-exiting': presence.isExiting || undefined,
			'data-swiping': swiping || undefined,
			'data-swipe-direction': swipeSide ?? undefined,
			'data-swipe-dismissed': dismissedBySwipe || undefined
		}),
		(node) => {
			rootRef = node as HTMLDivElement | null;
			writeBindable(own, 'element', node);
		}
	);
	const render = browser ? clientRoot : serverDiv;
</script>

<!-- A dialog is a tab stop here on purpose: `F6` lands on it, and the keyboard reads it whole
before it reaches the buttons in it. -->
{#snippet clientRoot(part: ToastPart)}
	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_static_element_interactions -->
	<div aria-modal="false" tabindex="0" data-toast-root="true" onkeydown={handleKeyDown}>
		{@render syncedContent(part)}
	</div>
{/snippet}

{@render render(part)}
