<script lang="ts" module>
	// The attributes that the part renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'data-accordion-header',
		'data-open',
		'data-disabled'
	]);
</script>

<script lang="ts">
	import { BROWSER } from 'esm-env';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementHost } from '../../primitives/element-host.svelte.js';
	import type { AccordionHeaderProps } from '../types.js';
	import { useAccordionContext } from '../root/context.svelte.js';
	import { useAccordionItemContext } from '../item/context.js';

	let {
		level = 3,
		children,
		class: className = '',
		element = $bindable<HTMLHeadingElement | null>(null),
		...restProps
	}: AccordionHeaderProps = $props();

	const accordion = useAccordionContext();
	const item = useAccordionItemContext();

	const tag = () => `h${level}`;

	const open = () => accordion.isOpen(item.value);
	const disabled = () => accordion.isItemDisabled(item.value);

	// The client renders the element without a spread, a binding or a block for the children
	// (see `ElementHost`); the server renders a spread. `BROWSER` is a constant of the build,
	// read here so that a bundler drops the server copy.
	const host = new ElementHost(
		() => children,
		() => restProps,
		(node) => (element = node as typeof element),
		OWN_PROPS
	);
	const render = BROWSER ? partClient : partServer;
</script>

{#snippet partClient()}
	<!-- One element per level rather than `<svelte:element>`, which sets its attributes through a
		spread. -->
	{#if level === 3}
		<h3
			class={host.sync(className)}
			data-accordion-header="true"
			data-open={open() || undefined}
			data-disabled={disabled() || undefined}
		>
			{@render hostContent(host)}
		</h3>
	{:else if level === 1}
		<h1
			class={host.sync(className)}
			data-accordion-header="true"
			data-open={open() || undefined}
			data-disabled={disabled() || undefined}
		>
			{@render hostContent(host)}
		</h1>
	{:else if level === 2}
		<h2
			class={host.sync(className)}
			data-accordion-header="true"
			data-open={open() || undefined}
			data-disabled={disabled() || undefined}
		>
			{@render hostContent(host)}
		</h2>
	{:else if level === 4}
		<h4
			class={host.sync(className)}
			data-accordion-header="true"
			data-open={open() || undefined}
			data-disabled={disabled() || undefined}
		>
			{@render hostContent(host)}
		</h4>
	{:else if level === 5}
		<h5
			class={host.sync(className)}
			data-accordion-header="true"
			data-open={open() || undefined}
			data-disabled={disabled() || undefined}
		>
			{@render hostContent(host)}
		</h5>
	{:else if level === 6}
		<h6
			class={host.sync(className)}
			data-accordion-header="true"
			data-open={open() || undefined}
			data-disabled={disabled() || undefined}
		>
			{@render hostContent(host)}
		</h6>
	{/if}
{/snippet}

{#snippet partServer()}
	<svelte:element
		this={tag()}
		{...restProps}
		class={className}
		data-accordion-header="true"
		data-open={open() || undefined}
		data-disabled={disabled() || undefined}
	>
		{@render children?.()}
	</svelte:element>
{/snippet}

{@render render()}
