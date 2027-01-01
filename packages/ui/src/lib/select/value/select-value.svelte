<script lang="ts" module>
	// The attributes that the value renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'data-select-value',
		'data-placeholder'
	]);
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { hostContent, type ContentHost } from '../../primitives/content-host.svelte.js';
	import { stopRest, syncRest, type RestOwner } from '../../primitives/rest-props.svelte.js';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import { useSelectContext } from '../root/context.js';
	import type { SelectValueProps, SelectValueRenderState } from '../types.js';

	/**
	 * Select.Value — the text of the selection, inside the trigger.
	 *
	 * It registers its id with the root, and the trigger puts that id in its `aria-labelledby`
	 * after the label. Thus the value is part of the name of the field.
	 */
	let {
		children,
		placeholder,
		class: className = '',
		id: idProp,
		...restProps
	}: SelectValueProps = $props();

	const ctx = useSelectContext('Select.Value');
	const localeStore = getLocaleContext()?.locale;
	const id = $derived(idProp ?? `select-value-${ctx.instanceId}`);

	$effect(() => ctx.registerValue(id));

	const selectedKeys = $derived(Array.from(ctx.selectedKeys));
	const hasSelection = $derived(selectedKeys.length > 0);
	const resolvedPlaceholder = $derived(placeholder ?? ctx.placeholder);
	// The texts of a multiple selection are joined by the locale, not by a comma written here: a
	// list separator is not the same in every language.
	const listFormat = $derived(
		typeof Intl.ListFormat === 'function'
			? new Intl.ListFormat($localeStore, { type: 'unit', style: 'short' })
			: null
	);
	const label = $derived.by(() => {
		if (!hasSelection) return resolvedPlaceholder;
		const texts = selectedKeys.map((key) => ctx.getLabel(key));
		return listFormat ? listFormat.format(texts) : texts.join(', ');
	});

	// Renders the content and hands over the element before the template effect runs, where
	// `sync` applies the props of the consumer by hand instead of with a spread (see `syncRest`).
	// It is also the render state that the children get, read through getters.
	let node: Element | null = null;
	const host: ContentHost & RestOwner & SelectValueRenderState & { readonly sync: undefined } = {
		rest: null,
		get content() {
			return (children ?? labelText) as ContentHost['content'];
		},
		connect(element) {
			node = element;
			// Gone for good, unless the same effect renders a new snippet right away.
			if (!node && host.rest) queueMicrotask(() => node || stopRest(host));
		},
		get sync() {
			if (node) syncRest(host, node, restProps, OWN_PROPS);
			return undefined;
		},
		get value() {
			return ctx.selectionMode === 'single' ? (selectedKeys[0] ?? null) : selectedKeys;
		},
		get label() {
			return label;
		},
		get placeholder() {
			return !hasSelection;
		}
	};

	// `browser` is a constant of the build, read here so that a bundler drops the server copy.
	const render = browser ? valueClient : valueServer;
</script>

<!-- The text of the selection, when the value has no children. -->
{#snippet labelText()}{label}{/snippet}

{#snippet valueClient()}
	<span
		id={host.sync ?? id}
		class={className}
		data-select-value="true"
		data-placeholder={hasSelection ? undefined : 'true'}
	>
		{@render hostContent(host)}
	</span>
{/snippet}

{#snippet valueServer()}
	<span
		{...restProps}
		{id}
		class={className}
		data-select-value="true"
		data-placeholder={hasSelection ? undefined : 'true'}
	>
		{@render hostContent(host)}
	</span>
{/snippet}

{@render render()}
