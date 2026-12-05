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
	import { hostContent, type ContentHost } from '../../primitives/content-host.svelte.js';
	import type { AccordionPanelProps } from '../types.js';
	import {
		CollapsePanelPart,
		createCollapseTransition
	} from '../../primitives/collapse-transition.svelte.js';
	import { useAccordionContext } from '../root/context.svelte.js';
	import { useAccordionItemContext } from '../item/context.js';

	let {
		forceMount = false,
		region = true,
		children,
		// `class` reaches the element with the other props (see `syncRest`). `style` is named, so
		// that the size of the content joins it.
		style,
		element = $bindable<HTMLDivElement | null>(null),
		...restProps
	}: AccordionPanelProps = $props();

	const accordion = useAccordionContext();
	const item = useAccordionItemContext();

	// Natural-height wrapper around the content: the panel carries the animated, pinned
	// `height` + `overflow: hidden`, so it's this inner element that must be observed for the
	// measured size to track content that grows or shrinks while the panel stays open.
	// Plain fields, not state: nothing renders from them.
	const refs: { panel: HTMLDivElement | null; content: HTMLDivElement | null } = {
		panel: null,
		content: null
	};

	// Getters, not functions: Svelte memoizes each template expression that calls a function in a
	// derived of its own, and an item renders many of them.
	const state = {
		get open() {
			return accordion.isOpen(item.value);
		}
	};

	const collapse = createCollapseTransition(
		() => state.open,
		() => forceMount
	);

	// The panel hands over its element through `host`, and the content element through
	// `contentHost`: no effect, binding or block per panel.
	function bindPanel(node: HTMLDivElement | null) {
		refs.panel = node;
		element = node;
		collapse.setPanel(refs.panel, refs.content);
	}

	const contentHost: ContentHost = {
		get content() {
			return children as ContentHost['content'];
		},
		connect(node) {
			refs.content = node as HTMLDivElement | null;
			collapse.setPanel(refs.panel, refs.content);
		}
	};

	// The client renders the panel without a spread, a binding or a block for its content (see
	// `ElementPart`); the server renders a spread. `BROWSER` is a constant of the build, read here
	// so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host = new CollapsePanelPart(
		restProps,
		OWN_PROPS,
		collapse,
		() => style,
		'accordion',
		(node) => bindPanel(node as HTMLDivElement | null),
		// No block for the content: `hostContent` renders it once it is mounted, and takes it
		// away after the exit. A page of closed panels mounts none of it.
		() => (collapse.mounted ? content : undefined)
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
	<div data-accordion-panel-content="true">{@render hostContent(contentHost)}</div>
{/snippet}

{#snippet panelClient()}
	<div
		id={item.panelId}
		data-sync={host.sync}
		role={region ? 'region' : undefined}
		aria-labelledby={item.triggerId}
		hidden={!state.open && collapse.status !== 'ending' ? '' : undefined}
		inert={!state.open}
		data-accordion-panel="true"
		data-accordion-value={`${item.value}`}
		data-accordion-value-type={typeof item.value}
		data-open={state.open || undefined}
		data-closed={!state.open || undefined}
		data-starting-style={collapse.status === 'starting' || undefined}
		data-ending-style={collapse.status === 'ending' || undefined}
		data-orientation={accordion.orientation}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

{#snippet panelServer()}
	<div
		{...restProps}
		id={item.panelId}
		role={region ? 'region' : undefined}
		aria-labelledby={item.triggerId}
		hidden={(!state.open && collapse.status !== 'ending') || undefined}
		inert={!state.open}
		style={collapse.style(style, 'accordion')}
		data-accordion-panel="true"
		data-accordion-value={`${item.value}`}
		data-accordion-value-type={typeof item.value}
		data-open={state.open || undefined}
		data-closed={!state.open || undefined}
		data-starting-style={collapse.status === 'starting' || undefined}
		data-ending-style={collapse.status === 'ending' || undefined}
		data-orientation={accordion.orientation}
	>
		{@render (collapse.mounted ? content : undefined)?.()}
	</div>
{/snippet}

{@render render()}
