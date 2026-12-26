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
	 * back to the end, it starts again.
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
		let observed: Element | null = null;

		const resize = new ResizeObserver(schedule);
		const mutation = new MutationObserver(schedule);
		mutation.observe(node, { childList: true, subtree: true, characterData: true });

		function pin() {
			node.scrollTop = node.scrollHeight;
			lastTop = node.scrollTop;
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
			if (reasoning.streaming && reasoning.atBottom) pin();
			else setAtBottom(distanceToBottom(node) <= threshold);
		}

		function schedule() {
			if (!frame) frame = requestAnimationFrame(update);
		}

		// Only a scroll up of the user stops the follow. A smooth scroll to the end goes down in
		// steps, and each step is not at the end yet.
		function onScroll() {
			const top = node.scrollTop;
			if (distanceToBottom(node) <= threshold) setAtBottom(true);
			else if (top < lastTop) setAtBottom(false);
			lastTop = top;
		}
		node.addEventListener('scroll', onScroll, { passive: true });

		const disconnect = reasoning.connectScroller({
			get element() {
				return node;
			},
			jumpToLatest() {
				pin();
				setAtBottom(true);
			}
		});

		refollow = () => {
			setAtBottom(true);
			schedule();
		};
		refollow();

		return () => {
			refollow = null;
			if (frame) cancelAnimationFrame(frame);
			resize.disconnect();
			mutation.disconnect();
			node.removeEventListener('scroll', onScroll);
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
