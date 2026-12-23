<script lang="ts">
	import { COMMAND_ERROR } from '../../internal/localized-strings.js';
	import { useCommand } from '../root/context.js';
	import type { CommandErrorProps } from '../types.js';

	/** Command.Error — shows when `load` failed. Its snippet gets the error and `retry`. */
	let { children, class: className, element = $bindable(), ...props }: CommandErrorProps = $props();

	const command = useCommand('Error');
	const menu = command.state;
</script>

{#if menu.error && !menu.isLoading}
	<div {...props} bind:this={element} class={className} data-command-error="true">
		{#if children}
			{@render children({ error: menu.error, retry: menu.retry })}
		{:else}
			{command.text(COMMAND_ERROR)}
		{/if}
	</div>
{/if}
