<script lang="ts" module>
	import { ElementPart } from '../../primitives/element-part.js';

	// The attributes that the part renders itself: a prop of the same name does not replace them.
	// The names of Svelte too: the header reads the props object itself (see `Button.Root`).
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'$$slots',
		'$$events',
		'$$legacy',
		'level',
		'children',
		'element',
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
			open: () => boolean,
			disabled: () => boolean
		) {
			super(props, OWN_PROPS, undefined, bind);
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
	import { untrack, type Snippet } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { serverRest } from '../../primitives/rest-props.svelte.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import type { AccordionHeaderProps } from '../types.js';
	import { useAccordionContext } from '../root/context.svelte.js';
	import { useAccordionItemContext } from '../item/context.js';

	// `element` is named only to declare it bindable: `writeBindable` writes the binding, and
	// Svelte makes no prop signal for it. `class` reaches the element with the other props (see
	// `syncRest`).
	let { element = $bindable(), ...props }: AccordionHeaderProps = $props();

	// The props object itself, not the rest proxy (see `Button.Root`).
	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as AccordionHeaderProps & Record<string | symbol, unknown>;

	const accordion = useAccordionContext();
	const item = useAccordionItemContext();

	const open = () => accordion.isOpen(item.value);
	const disabled = () => accordion.isItemDisabled(item.value);

	// The client renders the element without a spread, a binding or a block (see `ElementPart`);
	// the server renders a spread. `browser` is a constant of the build, read here so that a
	// bundler drops the server copy.
	const host = new HeaderPart(own, (node) => writeBindable(own, 'element', node), open, disabled);
	// The element follows `level`: a new level renders the other copy, and its content in it.
	// The server makes the same choice, so that hydration finds the same nodes.
	// A derived: the props of a spread change together, and only a new level renders again.
	const copy = $derived(
		browser
			? ([h3, h1, h2, h3, h4, h5, h6][own.level ?? 3] ?? h3)
			: ([s3, s1, s2, s3, s4, s5, s6][own.level ?? 3] ?? s3)
	);

	/**
	 * The client heading: the copy for `level`, rendered from an effect that follows the level. A
	 * new level renders the other copy in place of the element, and its content in it: a block
	 * that swaps snippets cost more code than the whole part.
	 */
	function clientHeading(anchor: Node) {
		let current: Element | null = null;
		$effect.pre(() => {
			const snippet = copy as unknown as (anchor: Node) => void;
			untrack(() => {
				// The effects of the old copy are gone with the run before; its element goes here.
				// The new one takes its place.
				const mark = current?.ownerDocument.createTextNode('');
				if (mark) current!.replaceWith(mark);
				snippet(mark ?? anchor);
				mark?.remove();
				current = host.element;
			});
		});
		// The element goes with the part, wherever the last level put it.
		$effect.pre(() => () => current?.remove());
	}

	function serverHeading(renderer: unknown) {
		(copy as unknown as (renderer: unknown) => void)(renderer);
	}

	// A build drops the copy of the other side.
	const render = (browser ? clientHeading : serverHeading) as unknown as Snippet;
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
		{...serverRest(own, OWN_PROPS)}
		data-accordion-header="true"
		data-open={open() || undefined}
		data-disabled={disabled() || undefined}
	>
		{@render own.children?.()}
	</h1>
{/snippet}

{#snippet s2()}
	<h2
		{...serverRest(own, OWN_PROPS)}
		data-accordion-header="true"
		data-open={open() || undefined}
		data-disabled={disabled() || undefined}
	>
		{@render own.children?.()}
	</h2>
{/snippet}

{#snippet s3()}
	<h3
		{...serverRest(own, OWN_PROPS)}
		data-accordion-header="true"
		data-open={open() || undefined}
		data-disabled={disabled() || undefined}
	>
		{@render own.children?.()}
	</h3>
{/snippet}

{#snippet s4()}
	<h4
		{...serverRest(own, OWN_PROPS)}
		data-accordion-header="true"
		data-open={open() || undefined}
		data-disabled={disabled() || undefined}
	>
		{@render own.children?.()}
	</h4>
{/snippet}

{#snippet s5()}
	<h5
		{...serverRest(own, OWN_PROPS)}
		data-accordion-header="true"
		data-open={open() || undefined}
		data-disabled={disabled() || undefined}
	>
		{@render own.children?.()}
	</h5>
{/snippet}

{#snippet s6()}
	<h6
		{...serverRest(own, OWN_PROPS)}
		data-accordion-header="true"
		data-open={open() || undefined}
		data-disabled={disabled() || undefined}
	>
		{@render own.children?.()}
	</h6>
{/snippet}

{@render render()}
