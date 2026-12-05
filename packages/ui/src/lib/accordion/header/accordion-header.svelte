<script lang="ts" module>
	import { ElementPart } from '../../primitives/element-part.js';

	// The attributes that the part renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'data-accordion-header',
		'data-open',
		'data-disabled'
	]);

	// The heading, which sets its state attributes itself: the six copies of the element below
	// then hold only what tells them apart, their tag.
	class HeaderPart extends ElementPart {
		readonly #open: () => boolean;
		readonly #disabled: () => boolean;

		constructor(
			props: Record<string | symbol, unknown>,
			bind: (element: HTMLElement | null) => void,
			content: () => unknown,
			open: () => boolean,
			disabled: () => boolean
		) {
			super(props, OWN_PROPS, undefined, bind, content);
			this.#open = open;
			this.#disabled = disabled;
		}

		override get attributes() {
			return {
				'data-open': this.#open() || undefined,
				'data-disabled': this.#disabled() || undefined
			};
		}
	}
</script>

<script lang="ts">
	import { BROWSER } from 'esm-env';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import type { AccordionHeaderProps } from '../types.js';
	import { useAccordionContext } from '../root/context.svelte.js';
	import { useAccordionItemContext } from '../item/context.js';

	let {
		level = 3,
		children,
		// `class` reaches the element with the other props (see `syncRest`).
		element = $bindable<HTMLHeadingElement | null>(null),
		...restProps
	}: AccordionHeaderProps = $props();

	const accordion = useAccordionContext();
	const item = useAccordionItemContext();

	const open = () => accordion.isOpen(item.value);
	const disabled = () => accordion.isItemDisabled(item.value);

	// The client renders the element without a spread, a binding or a block (see `ElementPart`);
	// the server renders a spread. `BROWSER` is a constant of the build, read here so that a
	// bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host = new HeaderPart(
		restProps,
		(node) => (element = node as typeof element),
		() => children,
		open,
		disabled
	);
	// The element follows `level`: a new level renders the other copy, and its content in it.
	// The server makes the same choice, so that hydration finds the same nodes.
	const render = $derived(
		BROWSER
			? ([h3, h1, h2, h3, h4, h5, h6][level] ?? h3)
			: ([s3, s1, s2, s3, s4, s5, s6][level] ?? s3)
	);
</script>

<!-- `data-sync` reads a getter: a call there would be a derived per element. It also sets the
     state attributes. One element per level rather than `<svelte:element>`, which sets its
     attributes through a spread. -->
{#snippet h1()}
	<h1 data-sync={host.sync} data-accordion-header="true">{@render hostContent(host)}</h1>
{/snippet}

{#snippet h2()}
	<h2 data-sync={host.sync} data-accordion-header="true">{@render hostContent(host)}</h2>
{/snippet}

{#snippet h3()}
	<h3 data-sync={host.sync} data-accordion-header="true">{@render hostContent(host)}</h3>
{/snippet}

{#snippet h4()}
	<h4 data-sync={host.sync} data-accordion-header="true">{@render hostContent(host)}</h4>
{/snippet}

{#snippet h5()}
	<h5 data-sync={host.sync} data-accordion-header="true">{@render hostContent(host)}</h5>
{/snippet}

{#snippet h6()}
	<h6 data-sync={host.sync} data-accordion-header="true">{@render hostContent(host)}</h6>
{/snippet}

{#snippet s1()}
	<h1
		{...restProps}
		data-accordion-header="true"
		data-open={open() || undefined}
		data-disabled={disabled() || undefined}
	>
		{@render children?.()}
	</h1>
{/snippet}

{#snippet s2()}
	<h2
		{...restProps}
		data-accordion-header="true"
		data-open={open() || undefined}
		data-disabled={disabled() || undefined}
	>
		{@render children?.()}
	</h2>
{/snippet}

{#snippet s3()}
	<h3
		{...restProps}
		data-accordion-header="true"
		data-open={open() || undefined}
		data-disabled={disabled() || undefined}
	>
		{@render children?.()}
	</h3>
{/snippet}

{#snippet s4()}
	<h4
		{...restProps}
		data-accordion-header="true"
		data-open={open() || undefined}
		data-disabled={disabled() || undefined}
	>
		{@render children?.()}
	</h4>
{/snippet}

{#snippet s5()}
	<h5
		{...restProps}
		data-accordion-header="true"
		data-open={open() || undefined}
		data-disabled={disabled() || undefined}
	>
		{@render children?.()}
	</h5>
{/snippet}

{#snippet s6()}
	<h6
		{...restProps}
		data-accordion-header="true"
		data-open={open() || undefined}
		data-disabled={disabled() || undefined}
	>
		{@render children?.()}
	</h6>
{/snippet}

{@render render()}
