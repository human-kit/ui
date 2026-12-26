<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import CollapsiblePanel from '../../collapsible/panel/collapsible-panel.svelte';
	import { useCollapsibleContext } from '../../collapsible/root/context.js';
	import { useReasoningContext } from '../root/context.js';
	import type { ReasoningContentProps } from '../types.js';

	/**
	 * Reasoning.Content — the text of the reasoning, and the steps.
	 *
	 * It is a `Collapsible.Panel`, and the element that scrolls. While the run streams, it keeps
	 * its end in view as the text grows. When the user scrolls up, it stops; when the user comes
	 * back down to the end, it starts again.
	 *
	 * It is not a live region: a screen reader does not read each new word. The status line of
	 * `Reasoning.Trigger` tells the progress.
	 */
	let {
		threshold = 8,
		onAtBottomChange,
		forceMount = true,
		children,
		element: elementProp = $bindable(),
		...restProps
	}: ReasoningContentProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLDivElement | null>(null);

	const reasoning = useReasoningContext('Reasoning.Content');
	const collapsible = useCollapsibleContext();

	function setAtBottom(next: boolean) {
		if (reasoning.atBottom === next) return;
		reasoning.setAtBottom(next);
		onAtBottomChange?.(next);
	}

	function distanceToBottom(node: HTMLElement) {
		return node.scrollHeight - node.scrollTop - node.clientHeight;
	}

	// The follow of the connected element: an open content shows the end of the text again.
	let refollow: (() => void) | null = null;
	let startRun: (() => void) | null = null;

	if (browser) {
		$effect(() => {
			const node = element;
			if (!node) return;
			return untrack(() => connect(node));
		});
		// A content that opens, or a new run, shows the end of the text again.
		let wasOpen = false;
		let wasStreaming = false;
		$effect(() => {
			const open = reasoning.open;
			const streaming = reasoning.streaming;
			untrack(() => {
				if (streaming && !wasStreaming) startRun?.();
				if (open && (!wasOpen || (streaming && !wasStreaming))) refollow?.();
				wasOpen = open;
				wasStreaming = streaming;
			});
		});
	}

	/**
	 * Follows the size of the text and the scroll of the user, until the element goes.
	 *
	 * The observers only ask for a frame: many new words in one frame give one scroll. A
	 * `MutationObserver` sees new text, and a `ResizeObserver` on the content sees a change of
	 * layout, such as an image that loads.
	 */
	function connect(node: HTMLElement) {
		let frame = 0;
		let lastTop = node.scrollTop;
		let lastMax = maxTop();
		// The user moved up: the position alone does not start the follow again.
		let released = false;
		let observed: Element | null = null;
		// The user pressed a control, or moved up: see `reading`.
		let pressed = false;

		// After a change of size, the layout can have moved the position: a clamp, or the scroll
		// anchoring of the browser. The scroll events of the user came before the layout.
		const resize = new ResizeObserver(() => {
			readPosition();
			schedule();
		});
		const mutation = new MutationObserver(schedule);
		mutation.observe(node, { childList: true, subtree: true, characterData: true });

		function maxTop() {
			return node.scrollHeight - node.clientHeight;
		}

		function readPosition() {
			lastTop = node.scrollTop;
			lastMax = maxTop();
		}

		function pin() {
			node.scrollTop = node.scrollHeight;
			readPosition();
		}

		function follow() {
			released = false;
			setAtBottom(true);
		}

		function onClick(event: Event) {
			if ((event.target as Element).closest('button, a[href], summary, [aria-expanded]')) {
				pressed = true;
			}
		}

		function update() {
			frame = 0;
			// The content element of the panel comes and goes with the open state.
			const content = node.firstElementChild;
			if (content !== observed) {
				if (observed) resize.unobserve(observed);
				if (content) resize.observe(content);
				observed = content;
			}
			if (reasoning.streaming && reasoning.atBottom) return pin();
			const distance = distanceToBottom(node);
			// With nothing below, there is nothing to read up there.
			if (released && distance > 1) return;
			released = false;
			setAtBottom(distance <= threshold);
		}

		function schedule() {
			if (!frame) frame = requestAnimationFrame(update);
		}

		// Only a move up of the user stops the follow. A smooth scroll to the end goes down in
		// steps, and each step is not at the end yet.
		function onScroll() {
			// A shorter text, or a taller element, moves the position up by itself.
			const clamped = maxTop() < lastMax;
			const top = node.scrollTop;
			const distance = distanceToBottom(node);
			// While the text streams, a step inside the threshold counts too. A move up that leaves
			// nothing below is the bounce of a touch screen, and 1 px is the rounding of a zoom.
			const margin = reasoning.streaming ? 1 : Math.max(threshold, 1);
			if (!clamped && top < lastTop && distance > margin) {
				released = true;
				setAtBottom(false);
			} else if (distance <= 1 || (distance <= threshold && (!released || top > lastTop))) {
				follow();
			}
			readPosition();
		}
		node.addEventListener('scroll', onScroll, { passive: true });
		node.addEventListener('click', onClick, { capture: true });

		const disconnect = reasoning.connectScroller({
			get element() {
				return node;
			},
			jumpToLatest() {
				pin();
				follow();
			},
			get reading() {
				const selection = node.ownerDocument.getSelection();
				const selected =
					!!selection &&
					!selection.isCollapsed &&
					(node.contains(selection.anchorNode) || node.contains(selection.focusNode));
				return released || pressed || selected;
			}
		});

		refollow = () => {
			follow();
			schedule();
		};
		startRun = () => (pressed = false);
		refollow();

		return () => {
			refollow = startRun = null;
			if (frame) cancelAnimationFrame(frame);
			resize.disconnect();
			mutation.disconnect();
			node.removeEventListener('scroll', onScroll);
			node.removeEventListener('click', onClick, { capture: true });
			disconnect();
			setAtBottom(true);
		};
	}
</script>

<CollapsiblePanel
	{...restProps}
	bind:element={() => element, (node) => (elementProp = element = node ?? null)}
	{forceMount}
	{children}
	role="region"
	aria-labelledby={collapsible.triggerId}
	tabindex={0}
	data-reasoning-content="true"
	data-streaming={reasoning.streaming || undefined}
	data-at-bottom={reasoning.atBottom || undefined}
/>
