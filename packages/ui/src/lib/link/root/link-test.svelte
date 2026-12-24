<script lang="ts">
	import { Link } from '../index.js';
	import type { LinkRootProps } from '../index.js';

	type Props = Omit<LinkRootProps, 'children'> & { state?: boolean; mounted?: boolean };

	let {
		state: showState = false,
		mounted = true,
		href = '#target',
		element = $bindable(),
		...rest
	}: Props = $props();
</script>

<button type="button" data-testid="before">Before</button>
{#if mounted}
	{#if showState}
		<Link.Root {href} {...rest} bind:element data-testid="link">
			{#snippet children(state)}
				{Object.entries({
					hovered: state.hovered,
					pressed: state.pressed,
					focused: state.focused,
					focusVisible: state.focusVisible,
					current: state.current,
					disabled: state.disabled,
					external: state.external
				})
					.filter(([, on]) => on)
					.map(([name]) => name)
					.join(' ') || 'idle'}
			{/snippet}
		</Link.Root>
	{:else}
		<Link.Root {href} {...rest} bind:element data-testid="link">Orders</Link.Root>
	{/if}
{/if}
<output data-testid="element">{element?.tagName ?? 'none'}</output>
