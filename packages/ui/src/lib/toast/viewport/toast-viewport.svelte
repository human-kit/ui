<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { hostContent, type ContentHost } from '../../primitives/content-host.svelte.js';
	import { serverDiv } from '../../primitives/server-element.svelte';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import { SVELTE_PROPS, ToastPart } from '../root/toast-part.js';
	import type { ToastItem } from '../provider/toast-manager.svelte.js';

	// The attributes of the template, kept out of the props that go to the element.
	const FIXED = {
		role: 'region',
		tabindex: '-1',
		'data-toast-viewport': 'true',
		'data-hk-hide-outside-exempt': ''
	};
	const OWN_PROPS = new Set<string | symbol>([
		...SVELTE_PROPS,
		...Object.keys(FIXED),
		'portal',
		'style',
		'aria-label',
		'data-expanded',
		'onpointerenter',
		'onpointerleave',
		'onpointerdown',
		'onpointerup',
		'onpointercancel',
		'onmousedown',
		'onfocusin',
		'onfocusout',
		'onkeydown'
	]);

	/**
	 * A toast on the client: its item, the nodes around what it renders, and the effect root that
	 * renders it.
	 */
	class MountedToast {
		readonly start: Comment;
		readonly end: Comment;
		destroy: () => void = () => {};
		readonly #list: () => readonly ToastItem[];
		#item: ToastItem;

		constructor(item: ToastItem, list: () => readonly ToastItem[], document: Document) {
			this.#item = item;
			this.#list = list;
			this.start = document.createComment('');
			this.end = document.createComment('');
		}

		/**
		 * The item, read from the list of the manager: the toast then sees a change of its item in
		 * the same update as the change of the list, as the rest of the stack does. The last one
		 * stays while the toast goes.
		 */
		get item(): ToastItem {
			const id = this.#item.id;
			return (this.#item = this.#list().find((item) => item.id === id) ?? this.#item);
		}

		/** Moves the nodes of the toast before `next`. */
		moveBefore(next: Node) {
			const parent = next.parentNode as Node;
			let node: Node | null = this.start;
			while (node) {
				const following: Node | null = node === this.end ? null : node.nextSibling;
				parent.insertBefore(node, next);
				node = following;
			}
		}

		remove() {
			this.destroy();
			let node: Node | null = this.start;
			while (node) {
				const following: Node | null = node === this.end ? null : node.nextSibling;
				node.parentNode?.removeChild(node);
				node = following;
			}
		}
	}

	/** The region element, with the list of toasts that the server renders in it. */
	class RegionPart extends ToastPart {
		readonly toasts: () => readonly ToastItem[];

		constructor(
			props: Record<string | symbol, unknown>,
			attributes: () => Record<string, unknown>,
			bind: (element: HTMLElement | null) => void,
			content: () => unknown,
			toasts: () => readonly ToastItem[]
		) {
			super(props, OWN_PROPS, FIXED, attributes, bind, content);
			this.toasts = toasts;
		}
	}

	/** A live region: its element, for the announcements that go in it by hand. */
	class LiveRegion implements ContentHost {
		element: Element | null = null;
		readonly content = undefined;
		connect(element: Element | null) {
			this.element = element;
		}
	}
</script>

<script lang="ts">
	import { onDestroy, untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import {
		TOAST_MULTIPLE_NOTIFICATIONS,
		TOAST_NOTIFICATIONS,
		TOAST_ONE_NOTIFICATION,
		localize
	} from '../../internal/localized-strings.js';
	import { useLocaleContextOptional } from '../../locale-provider/context.js';
	import { Portal } from '../../portal/index.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import { getFocusableElements } from '../../primitives/focus-trap.js';
	import { followFloatingLayerZIndex, getLayerCount } from '../../primitives/layer-stack.js';
	import { shouldShowFocusVisible } from '../../primitives/input-modality.js';
	import { SWIPE_IGNORE_ATTRIBUTE } from '../../primitives/swipe-gesture.js';
	import { useToastProviderContext } from '../provider/context.js';
	import type { ToastViewportProps } from '../types.js';

	/**
	 * Toast.Viewport — the region where the toasts land.
	 *
	 * It is a `role="region"` landmark, thus a screen reader user finds it in the list of
	 * landmarks, and `F6` moves the focus into it from anywhere on the page. The announcement of a
	 * toast does not come from the region: two live regions beside it, one polite and one
	 * assertive, say the title and the description of each new toast. Thus the screen reader does
	 * not read the buttons of the toast as part of the message.
	 *
	 * A touch has no hover: a tap on a toast spreads the stack out, and a touch outside the
	 * region folds it back. A tap is a touch that lifts where it landed: a swipe is not one, and
	 * a press on a button is not one. The timers stop while the pointer rests on the region, while the
	 * focus is in it, while a tap holds it open, and while the tab is hidden. A toast that closes
	 * while the user reads it is a toast the user did not read.
	 */
	// `element` is named only to declare it bindable: `writeBindable` writes the binding.
	let { element = $bindable(), ...props }: ToastViewportProps = $props();
	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as ToastViewportProps & Record<string | symbol, unknown>;

	const ctx = useToastProviderContext('Toast.Viewport');
	const manager = ctx.manager;

	// Subscribed by hand rather than with `$store`: the store runtime is weight that a page without
	// a `LocaleProvider` never needs. A store gives its value at once, on the server too.
	let locale = $state<string | undefined>();
	const stopLocale = useLocaleContextOptional()?.locale.subscribe((value) => (locale = value));
	if (stopLocale) onDestroy(stopLocale);

	let regionRef: HTMLDivElement | null = $state(null);
	// Where the focus was before `F6` or a click moved it into the region, thus a close can send
	// it back there.
	let previousFocus: HTMLElement | null = null;
	// The visibility of the tab, not the focus of the window: a window without the focus can
	// still be in view, and a frame beside others loses the focus all the time.
	let documentVisible = typeof document === 'undefined' || document.visibilityState !== 'hidden';

	// A toast on its way out is not one the user can act on: the name does not count it.
	const count = $derived(manager.visibleToasts.filter((toast) => toast.status !== 'ending').length);
	const ariaLabel = $derived.by(() => {
		if (own['aria-label']) return own['aria-label'];
		if (count === 1) return localize(locale, TOAST_ONE_NOTIFICATION);
		if (count > 1) {
			return localize(locale, TOAST_MULTIPLE_NOTIFICATIONS, { count });
		}
		return localize(locale, TOAST_NOTIFICATIONS);
	});

	// --- Announcements ------------------------------------------------------------------------

	// Each new toast, and each update, is one message with a key of its own. Two toasts in the
	// same tick are two nodes, thus the live region reads both, and the same text twice when two
	// toasts say the same. A message leaves the region after a while, or the next one would be a
	// change of a text the screen reader already read.
	const ANNOUNCEMENT_MS = 2000;
	const polite = new LiveRegion();
	const assertive = new LiveRegion();
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a record of what was said, not state: nothing renders from it.
	const announced = new Map<string, number>();

	function messageOf(toast: ToastItem) {
		return [toast.title, toast.description].filter(Boolean).join('. ');
	}

	// A message is a node of its own, added by hand: nothing renders from it, and a list block
	// for two live regions would be the heaviest code of the toast.
	function announce(text: string, priority: 'low' | 'high') {
		const region = (priority === 'high' ? assertive : polite).element;
		if (!region) return;
		const node = region.appendChild(region.ownerDocument.createElement('div'));
		node.textContent = text;
		setTimeout(() => node.remove(), ANNOUNCEMENT_MS);
	}

	$effect(() => {
		const toasts = manager.toasts;
		untrack(() => {
			// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a scratch set for one pass.
			const ids = new Set<string>();
			// The list is the newest first; the screen reader hears the oldest first.
			for (const toast of [...toasts].reverse()) {
				ids.add(toast.id);
				if (toast.status === 'ending' || announced.get(toast.id) === toast.updateKey) continue;
				announced.set(toast.id, toast.updateKey);
				const message = messageOf(toast);
				if (!message) continue;
				announce(message, toast.priority);
			}
			for (const id of announced.keys()) {
				if (!ids.has(id)) announced.delete(id);
			}
		});
	});

	// --- Timers -------------------------------------------------------------------------------

	function syncTimers() {
		if (ctx.hovering || ctx.focused || ctx.tapped || !documentVisible) manager.pauseTimers();
		else manager.resumeTimers();
	}

	// A tap lifts within this distance of where it landed. Past it, the touch is a swipe.
	const TAP_SLOP_PX = 10;
	let tapStart: { id: number; x: number; y: number } | null = null;

	function handlePointerDown(
		event: PointerEvent & { currentTarget: EventTarget & HTMLDivElement }
	) {
		own.onpointerdown?.(event);
		tapStart = null;
		if (event.pointerType === 'mouse') return;
		// A press on a button is a press: it must not spread the stack under the finger.
		if (event.target instanceof Element && event.target.closest(`[${SWIPE_IGNORE_ATTRIBUTE}]`)) {
			return;
		}
		tapStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
	}

	function handlePointerUp(event: PointerEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		own.onpointerup?.(event);
		const start = tapStart;
		tapStart = null;
		if (!start || start.id !== event.pointerId) return;
		if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_SLOP_PX) return;
		if (ctx.tapped) return;
		ctx.setTapped(true);
		syncTimers();
	}

	function handlePointerCancel(
		event: PointerEvent & { currentTarget: EventTarget & HTMLDivElement }
	) {
		own.onpointercancel?.(event);
		tapStart = null;
	}

	// A press on a button of a toast, or on a toast over an open layer, leaves the focus where it
	// is: a list closes when its input loses the focus, and the soft keyboard of a phone goes away.
	// A field takes the focus, and a part that keeps the mouse for a selection of text starts one.
	const TAKES_PRESS = `input,textarea,select,[contenteditable],[${SWIPE_IGNORE_ATTRIBUTE}="mouse"]`;

	function handleMouseDown(event: MouseEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		own.onmousedown?.(event);
		const target = event.target as Element;
		if (target.closest(TAKES_PRESS)) return;
		if (
			getLayerCount() ||
			// A list of suggestions is not in the stack of layers: its field says that it is open.
			document.activeElement?.matches('[aria-expanded="true"]') ||
			target.closest('button')
		) {
			event.preventDefault();
		}
	}

	// A touch anywhere else folds the stack back. The listener is on the document, thus a touch
	// on a page that stops its own events folds it too.
	function handleDocumentPointerDown(event: PointerEvent) {
		if (!ctx.tapped || event.pointerType === 'mouse') return;
		if (event.target instanceof Node && regionRef?.contains(event.target)) return;
		ctx.setTapped(false);
		syncTimers();
	}

	function handlePointerEnter(
		event: PointerEvent & { currentTarget: EventTarget & HTMLDivElement }
	) {
		own.onpointerenter?.(event);
		if (event.pointerType === 'touch') return;
		ctx.setHovering(true);
		syncTimers();
	}

	function handlePointerLeave(
		event: PointerEvent & { currentTarget: EventTarget & HTMLDivElement }
	) {
		own.onpointerleave?.(event);
		if (event.pointerType === 'touch') return;
		ctx.setHovering(false);
		syncTimers();
	}

	function handleFocusIn(event: FocusEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		own.onfocusin?.(event);
		const target = event.target instanceof HTMLElement ? event.target : null;
		const related = event.relatedTarget instanceof HTMLElement ? event.relatedTarget : null;
		const visit = shouldShowFocusVisible(target);
		// After a press the page keeps no focus, as after any press, but a panel gets its focus back.
		if (related && !regionRef?.contains(related) && (visit || getLayerCount())) {
			previousFocus = related;
		}
		// A press on a toast is a press, not a visit: the timers keep going.
		if (!visit) return;
		ctx.setFocused(true);
		syncTimers();
	}

	function handleFocusOut(event: FocusEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		own.onfocusout?.(event);
		const related = event.relatedTarget;
		if (related instanceof Node && regionRef?.contains(related)) return;
		ctx.setFocused(false);
		syncTimers();
	}

	function handleVisibilityChange() {
		documentVisible = document.visibilityState !== 'hidden';
		syncTimers();
	}

	// --- Focus --------------------------------------------------------------------------------

	function toastElements(): HTMLElement[] {
		if (!regionRef) return [];
		return Array.from(
			regionRef.querySelectorAll<HTMLElement>('[data-toast-root]:not([inert]):not([data-ending])')
		);
	}

	function focusFirstToast() {
		const [first] = toastElements();
		if (!first) return false;
		const active = document.activeElement;
		if (active instanceof HTMLElement && !regionRef?.contains(active)) previousFocus = active;
		first.focus();
		return true;
	}

	function restorePreviousFocus() {
		const target = previousFocus;
		previousFocus = null;
		target?.focus();
		// The page body takes no focus, and a target that is gone takes none: the focus then stays
		// in the toast. It leaves, so a Tab goes on from the page and not from the last button.
		const active = document.activeElement;
		if (active instanceof HTMLElement && regionRef?.contains(active)) active.blur();
	}

	// `F6` is the key that moves between the panes of an app. From anywhere on the page, it
	// lands on the first toast; from the region, it goes back.
	function handleWindowKeyDown(event: KeyboardEvent) {
		if (event.key !== 'F6' || event.defaultPrevented) return;
		const active = document.activeElement;
		if (active instanceof HTMLElement && regionRef?.contains(active)) {
			event.preventDefault();
			restorePreviousFocus();
			return;
		}
		if (focusFirstToast()) event.preventDefault();
	}

	function focusAfterClose(id: string) {
		const active = document.activeElement;
		const closing = regionRef?.querySelector<HTMLElement>(
			`[data-toast-root][data-toast-id="${id}"]`
		);
		if (!closing || !(active instanceof Node) || !closing.contains(active)) return;
		// The closing toast may already be on its way out: the list keeps it, thus the next one is
		// the one after it in the order, and the one before it when it was last.
		const all = Array.from(
			regionRef?.querySelectorAll<HTMLElement>('[data-toast-root]:not([inert])') ?? []
		);
		const open = (candidate: HTMLElement | undefined) =>
			candidate && candidate !== closing && !candidate.hasAttribute('data-ending')
				? candidate
				: null;
		const index = all.indexOf(closing);
		const next =
			all
				.slice(index + 1)
				.map(open)
				.find(Boolean) ?? all.slice(0, Math.max(0, index)).reverse().map(open).find(Boolean);
		if (next) {
			next.focus();
			return;
		}
		restorePreviousFocus();
	}

	$effect(() => {
		ctx.setFocusAfterClose(focusAfterClose);
		return () => ctx.setFocusAfterClose(null);
	});

	// A `Tab` past the last button of the last toast, or a `Shift+Tab` before the first one, goes
	// back to where the focus was. The region is at the end of the body, and the page after it is
	// nothing.
	function handleKeyDown(event: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		own.onkeydown?.(event);
		if (event.defaultPrevented || event.key !== 'Tab' || !regionRef) return;
		const tabbables = getFocusableElements(regionRef);
		if (tabbables.length === 0) return;
		const active = document.activeElement;
		const first = tabbables[0];
		const last = tabbables[tabbables.length - 1];
		if ((event.shiftKey && active === first) || (!event.shiftKey && active === last)) {
			event.preventDefault();
			restorePreviousFocus();
		}
	}

	// The region leaves with the last toast, and a tap does not outlive it.
	$effect(() => {
		if (manager.toasts.length > 0 || !ctx.tapped) return;
		untrack(() => {
			ctx.setTapped(false);
			syncTimers();
		});
	});

	$effect(() => {
		window.addEventListener('keydown', handleWindowKeyDown);
		document.addEventListener('visibilitychange', handleVisibilityChange);
		document.addEventListener('pointerdown', handleDocumentPointerDown, true);
		untrack(syncTimers);
		return () => {
			document.removeEventListener('pointerdown', handleDocumentPointerDown, true);
			document.removeEventListener('visibilitychange', handleVisibilityChange);
			window.removeEventListener('keydown', handleWindowKeyDown);
		};
	});

	const frontmostHeight = $derived.by(() => {
		const front = manager.stackedToasts[0];
		return front ? (ctx.heights.get(front.id) ?? null) : null;
	});

	// Above the scrim of every modal, also of one that opens after the toast. A z-index of the
	// consumer wins, from a class too: an inline one would beat it, thus it goes on only when the
	// styles give none. A viewport without a portal has its place in the page.
	// eslint-disable-next-line svelte/prefer-writable-derived -- a derived reads the element before it is in the page, where it has no styles.
	let ownsZIndex = $state(false);
	$effect(() => {
		ownsZIndex =
			(own.portal ?? true) && !!regionRef && getComputedStyle(regionRef).zIndex === 'auto';
	});

	const region = new RegionPart(
		own,
		() => ({
			'aria-label': ariaLabel,
			class: own.class,
			style: `--toast-frontmost-height: ${frontmostHeight === null ? '' : `${frontmostHeight}px`};${ownsZIndex ? ` z-index: ${followFloatingLayerZIndex()};` : ''}${own.style ? ` ${own.style}` : ''}`,
			'data-expanded': ctx.expanded || undefined
		}),
		(node) => {
			regionRef = node as HTMLDivElement | null;
			writeBindable(own, 'element', node);
			ctx.setViewportElement(node);
		},
		() => (browser ? clientToasts : serverToasts),
		() => manager.toasts
	);

	// The toasts, each one rendered in an effect root of its own between two comments, which move
	// it when the order changes: a list block, which a viewport is the only part to need, would
	// be the heaviest code of the toast.
	function clientToasts(anchor: Node) {
		const region = anchor.parentNode as Element;
		const document = region.ownerDocument;
		// After a server render, the region holds the toasts of the server: the client renders its
		// own in their place.
		region.textContent = '';
		const end = region.appendChild(document.createComment(''));
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- bookkeeping: nothing renders from it.
		const mounted = new Map<string, MountedToast>();
		let snippet: Snippet<[ToastItem]> | undefined;

		$effect(() => {
			const list = manager.toasts;
			const children = own.children;
			untrack(() => {
				// A different snippet renders every toast anew.
				if (children !== snippet) {
					for (const toast of mounted.values()) toast.remove();
					mounted.clear();
					snippet = children;
				}
				// The toasts that left go first: the order below then moves no toast that stays, and a
				// node that moves loses the motion it plays.
				const ids = new Set(list.map((item) => item.id));
				for (const [id, toast] of mounted) {
					if (ids.has(id)) continue;
					toast.remove();
					mounted.delete(id);
				}
				const added: MountedToast[] = [];
				// From the last to the first, each one before the one after it.
				let next: Node = end;
				for (let index = list.length - 1; index >= 0; index--) {
					const item = list[index];
					let toast = mounted.get(item.id);
					if (!toast) {
						toast = new MountedToast(item, () => manager.toasts, document);
						region.insertBefore(toast.start, next);
						region.insertBefore(toast.end, next);
						mounted.set(item.id, toast);
						added.push(toast);
					} else if (toast.end.nextSibling !== next) {
						toast.moveBefore(next);
					}
					next = toast.start;
				}
				if (added.length > 0) renderToasts(added, children);
			});
		});

		$effect(() => () => {
			for (const toast of mounted.values()) toast.remove();
			mounted.clear();
		});
	}

	// The roots of the new toasts go in one root of their own. A root made in an effect leaves
	// the effect when it runs again, and two such roots side by side would still point at each
	// other; this one root per run is the only child of the effect. The toasts in it never leave:
	// each one is destroyed on its own.
	function renderToasts(added: MountedToast[], snippet: Snippet<[ToastItem]>) {
		let count = added.length;
		const destroyGroup = $effect.root(() => {
			for (const toast of added) {
				const destroy = $effect.root(() => {
					(snippet as unknown as (anchor: Comment, item: () => ToastItem) => void)(
						toast.end,
						() => toast.item
					);
				});
				toast.destroy = () => {
					destroy();
					if (--count === 0) destroyGroup();
				};
			}
		});
	}

	const renderRegion = browser ? clientRegion : serverDiv;
</script>

<!-- Out of the component, thus a client build drops it with the list block it needs. -->
{#snippet serverToasts(region: RegionPart)}
	{#each region.toasts() as toast (toast.id)}
		{@render (region.props.children as Snippet<[ToastItem]>)(toast)}
	{/each}
{/snippet}

{#snippet clientRegion(part: RegionPart)}
	<!-- The handlers watch the toasts in the region: hover, focus and taps pause their timers. -->
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		role="region"
		tabindex="-1"
		data-toast-viewport="true"
		data-hk-hide-outside-exempt=""
		onpointerenter={handlePointerEnter}
		onpointerleave={handlePointerLeave}
		onpointerdown={handlePointerDown}
		onpointerup={handlePointerUp}
		onpointercancel={handlePointerCancel}
		onmousedown={handleMouseDown}
		onfocusin={handleFocusIn}
		onfocusout={handleFocusOut}
		onkeydown={handleKeyDown}
	>
		{@render syncedContent(part)}
	</div>
{/snippet}

<!-- The style of the live regions is `visuallyHiddenStyle`, written out: a literal is part of the
     template, and Svelte sets nothing for it at mount. -->
{#snippet viewport()}
	<div
		role="status"
		aria-live="polite"
		aria-relevant="additions"
		style="position:fixed;top:0;left:0;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;"
	>
		{@render hostContent(polite)}
	</div>
	<div
		role="alert"
		aria-live="assertive"
		aria-relevant="additions"
		style="position:fixed;top:0;left:0;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;"
	>
		{@render hostContent(assertive)}
	</div>
	{#if manager.toasts.length > 0}
		{@render renderRegion(region)}
	{/if}
{/snippet}

{#if own.portal ?? true}
	<Portal>{@render viewport()}</Portal>
{:else}
	{@render viewport()}
{/if}
