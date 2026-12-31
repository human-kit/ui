<script lang="ts">
	import { COMMAND_BACK } from '../../internal/localized-strings.js';
	import { ButtonRoot } from '../../button/index.js';
	import { useCommand } from '../root/context.js';
	import type { CommandBackProps } from '../types.js';

	/**
	 * Command.Back — goes to the page before this one. It renders only on a page that an item opened.
	 * Backspace in an empty search field does the same.
	 */
	let {
		children,
		class: className,
		element = $bindable(),
		onclick,
		onmousedown,
		...props
	}: CommandBackProps = $props();

	const command = useCommand('Back');
	const page = $derived(command.state.page);
</script>

{#if page}
	<ButtonRoot
		aria-label={command.text(COMMAND_BACK)}
		{...props}
		bind:element
		type="button"
		class={className}
		data-command-back="true"
		onmousedown={(event: MouseEvent) => {
			onmousedown?.(event as never);
			// The search field keeps the focus, and a phone keeps its keyboard.
			event.preventDefault();
		}}
		onclick={(event: MouseEvent) => {
			onclick?.(event as never);
			if (!event.defaultPrevented) command.state.back();
		}}
	>
		{@render children?.(page)}
	</ButtonRoot>
{/if}
