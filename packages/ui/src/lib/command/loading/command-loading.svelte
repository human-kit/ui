<script lang="ts">
	import { COMMAND_LOADING } from '../../internal/localized-strings.js';
	import { useCommand } from '../root/context.js';
	import type { CommandLoadingProps } from '../types.js';

	/** Command.Loading — shows while results are on their way. The rows of the last answer stay. */
	let {
		children,
		class: className,
		element = $bindable(),
		...props
	}: CommandLoadingProps = $props();

	const command = useCommand('Loading');
</script>

{#if command.state.isLoading}
	<div {...props} bind:this={element} class={className} data-command-loading="true">
		{#if children}{@render children()}{:else}{command.text(COMMAND_LOADING)}{/if}
	</div>
{/if}
