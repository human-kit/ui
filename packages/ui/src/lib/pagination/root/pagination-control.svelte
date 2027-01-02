<!-- A link or a button that goes to one page. `Item` and the steps share it. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { ButtonRoot } from '../../button/index.js';
	import { pressable, trackPress } from '../../primitives/press.js';
	import { usePagination } from './context.js';

	type Props = Omit<HTMLAttributes<HTMLAnchorElement | HTMLButtonElement>, 'class' | 'children'> & {
		to: number;
		disabled?: boolean;
		rel?: string;
		class?: string;
		element?: HTMLElement | null;
		children?: Snippet;
	};

	let {
		to,
		disabled = false,
		rel,
		class: className,
		element = $bindable(),
		onclick,
		children,
		...props
	}: Props = $props();

	const pagination = usePagination('Item');
	const off = $derived(disabled || pagination.disabled);
	// Not the native `disabled`, and not an address that goes away with nothing in its place: the
	// button that brought the user to the last page would lose the focus under it.
	const tabindex = $derived(off ? -1 : undefined);

	function press(event: MouseEvent) {
		onclick?.(event as never);
		if (!event.defaultPrevented && !off) pagination.setPage(to);
	}
</script>

{#if pagination.href}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- the consumer gives the address -->
	<a
		{tabindex}
		{...props}
		bind:this={() => element, (node) => (element = pressable(node, trackPress))}
		href={off ? undefined : pagination.href(to)}
		role={off ? 'link' : undefined}
		rel={off ? undefined : rel}
		class={className}
		aria-disabled={off ? 'true' : undefined}
		data-disabled={off || undefined}
		{onclick}
	>
		{@render children?.()}
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{:else}
	<ButtonRoot
		{tabindex}
		{...props}
		bind:element={() => element as HTMLButtonElement, (node) => (element = node)}
		class={className}
		disabled={off}
		focusableWhenDisabled
		onclick={press}
	>
		{@render children?.()}
	</ButtonRoot>
{/if}
