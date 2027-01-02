<script lang="ts">
	import { COMBOBOX_NO_RESULTS } from '../../internal/localized-strings.js';
	import { useCommand } from '../root/context.js';
	import type { CommandEmptyProps } from '../types.js';

	/** Command.Empty — the text for no results. It waits for `load`, and an error replaces it. */
	let { children, class: className, element = $bindable(), ...props }: CommandEmptyProps = $props();

	const command = useCommand('Empty');
	const menu = command.state;
</script>

{#if menu.count === 0 && !menu.isLoading && !menu.error}
	<div {...props} bind:this={element} class={className} data-command-empty="true">
		{#if children}{@render children(menu.query)}{:else}{command.text(COMBOBOX_NO_RESULTS)}{/if}
	</div>
{/if}
