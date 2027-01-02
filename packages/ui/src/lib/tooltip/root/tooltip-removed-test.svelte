<script lang="ts">
	import { Tooltip } from '../index.js';
	import type { TooltipRootProps } from '../types.js';

	type Props = Omit<TooltipRootProps, 'children' | 'triggerRef'> & {
		/** Which trigger is in the page. */
		trigger?: 'first' | 'second' | 'none';
		/** The trigger is an element of the page, given with `triggerRef`. */
		external?: boolean;
		mounted?: boolean;
	};

	let { trigger = 'first', external = false, mounted = true, ...rootProps }: Props = $props();

	let element = $state<HTMLElement | null>(null);
</script>

<button>Before</button>
{#if external && trigger === 'first'}
	<button bind:this={element}>Bold</button>
{:else if external && trigger === 'second'}
	<button bind:this={element}>Italic</button>
{/if}
{#if mounted}
	<Tooltip.Root delay={0} closeDelay={0} {...rootProps} triggerRef={external ? element : undefined}>
		{#if !external && trigger === 'first'}
			<Tooltip.Trigger>Bold</Tooltip.Trigger>
		{:else if !external && trigger === 'second'}
			<Tooltip.Trigger>Italic</Tooltip.Trigger>
		{/if}
		<Tooltip.Content data-testid="removed-content">Bold text</Tooltip.Content>
	</Tooltip.Root>
{/if}
