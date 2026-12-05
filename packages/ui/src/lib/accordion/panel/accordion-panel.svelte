<script lang="ts" module>
	// The attributes that the panel renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'id',
		'role',
		'aria-labelledby',
		'hidden',
		'inert',
		'data-accordion-panel',
		'data-accordion-value',
		'data-accordion-value-type',
		'data-open',
		'data-closed',
		'data-starting-style',
		'data-ending-style',
		'data-orientation'
	]);
</script>

<script lang="ts">
	import { BROWSER } from 'esm-env';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import type { AccordionPanelProps } from '../types.js';
	import { createCollapseTransition } from '../../primitives/collapse-transition.svelte.js';
	import { useAccordionContext } from '../root/context.svelte.js';
	import { useAccordionItemContext } from '../item/context.js';

	let {
		forceMount = false,
		region = true,
		children,
		class: className = '',
		// Named, so that the style directives below merge with it.
		style,
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: AccordionPanelProps = $props();

	const accordion = useAccordionContext();
	const item = useAccordionItemContext();

	const panelId = () => accordion.getPanelId(item.value);
	const triggerId = () => accordion.getTriggerId(item.value);

	// Natural-height wrapper around the content: the panel carries the animated, pinned
	// `height` + `overflow: hidden`, so it's this inner element that must be observed for the
	// measured size to track content that grows or shrinks while the panel stays open.
	// Plain fields, not state: nothing renders from them.
	const refs: { panel: HTMLDivElement | null; content: HTMLDivElement | null } = {
		panel: null,
		content: null
	};

	const open = () => accordion.isOpen(item.value);
	const orientation = () => accordion.orientation;

	const collapse = createCollapseTransition(
		() => open(),
		() => forceMount
	);

	// The panel hands over its element through `host`, and the content element through a
	// function binding: no effect per panel.
	function bindPanel(node: HTMLDivElement | null) {
		refs.panel = node;
		element = node;
		collapse.setPanel(refs.panel, refs.content);
	}

	function bindContent(node: HTMLDivElement | null) {
		refs.content = node;
		collapse.setPanel(refs.panel, refs.content);
	}

	// The client renders the panel without a spread, a binding or a block for its content (see
	// `ElementPart`); the server renders a spread. `BROWSER` is a constant of the build, read here
	// so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host = new ElementPart(
		restProps,
		OWN_PROPS,
		undefined,
		(node) => bindPanel(node as HTMLDivElement | null),
		() => content
	);
	const render = BROWSER ? panelClient : panelServer;
</script>

<!--
	Base UI-style collapse: the panel is `hidden` only at rest (closed and not animating), so
	`[hidden] { display: none }` never fights an in-flight animation. `data-starting-style` /
	`data-ending-style` drive the enter/exit transition, and `--accordion-panel-height` / `-width`
	carry the measured content size to animate a real `height`/`width`. `inert` keeps the collapsed
	panel out of focus order and the accessibility tree.
-->
{#snippet content()}
	{#if collapse.mounted}
		<div bind:this={() => refs.content, bindContent} data-accordion-panel-content="true">
			{@render children?.()}
		</div>
	{/if}
{/snippet}

{#snippet panelClient()}
	<div
		id={host.synced(panelId())}
		role={region ? 'region' : undefined}
		aria-labelledby={triggerId()}
		hidden={(!open() && collapse.status !== 'ending') || undefined}
		inert={!open()}
		class={className}
		{style}
		data-accordion-panel="true"
		data-accordion-value={String(item.value)}
		data-accordion-value-type={typeof item.value}
		data-open={open() || undefined}
		data-closed={!open() || undefined}
		data-starting-style={collapse.status === 'starting' || undefined}
		data-ending-style={collapse.status === 'ending' || undefined}
		data-orientation={orientation()}
		style:--accordion-panel-height={collapse.height !== undefined
			? `${collapse.height}px`
			: undefined}
		style:--accordion-panel-width={collapse.width !== undefined ? `${collapse.width}px` : undefined}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

{#snippet panelServer()}
	<div
		{...restProps}
		id={panelId()}
		role={region ? 'region' : undefined}
		aria-labelledby={triggerId()}
		hidden={(!open() && collapse.status !== 'ending') || undefined}
		inert={!open()}
		class={className}
		{style}
		data-accordion-panel="true"
		data-accordion-value={String(item.value)}
		data-accordion-value-type={typeof item.value}
		data-open={open() || undefined}
		data-closed={!open() || undefined}
		data-starting-style={collapse.status === 'starting' || undefined}
		data-ending-style={collapse.status === 'ending' || undefined}
		data-orientation={orientation()}
		style:--accordion-panel-height={collapse.height !== undefined
			? `${collapse.height}px`
			: undefined}
		style:--accordion-panel-width={collapse.width !== undefined ? `${collapse.width}px` : undefined}
	>
		{@render content()}
	</div>
{/snippet}

{@render render()}
