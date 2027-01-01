<script lang="ts">
	import { followPress, pressable } from '../../primitives/press.js';
	import { useReasoningContext } from '../root/context.js';
	import type { ReasoningJumpToLatestProps } from '../types.js';

	/**
	 * Reasoning.JumpToLatest — a button that scrolls the content to the end of the text.
	 *
	 * It is in the page only while the content is open and the user scrolled away from the end.
	 * When it goes and it has the focus, the focus goes to the content: it is never lost.
	 */
	let {
		children,
		onclick,
		element = $bindable<HTMLButtonElement | null>(null),
		...restProps
	}: ReasoningJumpToLatestProps = $props();

	const reasoning = useReasoningContext('Reasoning.JumpToLatest');

	const visible = $derived(reasoning.open && !reasoning.atBottom);

	// Before the button goes from the page: a focus in a removed element goes to the body.
	$effect.pre(() => {
		if (visible || !element || element.ownerDocument.activeElement !== element) return;
		const content = element
			.closest('[data-reasoning-root]')
			?.querySelector<HTMLElement>('[data-reasoning-content]');
		content?.focus({ preventScroll: true });
	});

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		onclick?.(event);
		if (!event.defaultPrevented) reasoning.jumpToLatest();
	}
</script>

{#if visible}
	<button
		{...restProps}
		bind:this={() => element, (node) => (element = pressable(node, followPress))}
		type="button"
		onclick={handleClick}
		data-reasoning-jump-to-latest="true"
	>
		{@render children?.()}
	</button>
{/if}
