<script lang="ts" module>
	// The attributes that the label renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'for',
		'data-select-label',
		'data-disabled'
	]);
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { hostContent, type ContentHost } from '../../primitives/content-host.svelte.js';
	import { stopRest, syncRest, type RestOwner } from '../../primitives/rest-props.svelte.js';
	import { registerAtSetup } from '../../primitives/register-at-setup.svelte.js';
	import { useSelectContext } from '../root/context.js';
	import type { SelectLabelProps } from '../types.js';

	/**
	 * Select.Label — the accessible name of the field.
	 *
	 * It is a native `<label>` for the trigger: a button is a labelable element, thus a click
	 * on the text moves the focus to the trigger. It also registers its id with the root, and
	 * the trigger reads it into `aria-labelledby`, because the combobox role takes its name
	 * from that attribute and not from the content of the button.
	 */
	let {
		children,
		class: className = '',
		id: idProp,
		onclick: onClickExternal,
		...restProps
	}: SelectLabelProps = $props();

	const ctx = useSelectContext('Select.Label');
	const id = $derived(idProp ?? `select-label-${ctx.instanceId}`);

	registerAtSetup(
		(key) => ctx.registerLabel(key),
		() => id
	);

	// A click on a native label activates its button, and that would open the list. A click on
	// the label of a native select only moves the focus, and this does the same.
	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLLabelElement }) {
		onClickExternal?.(event);
		if (event.defaultPrevented) return;
		event.preventDefault();
		if (!ctx.isDisabled) ctx.triggerRef?.focus();
	}

	// Renders the children and hands over the element before the template effect runs, where
	// `sync` applies the props of the consumer by hand instead of with a spread (see `syncRest`).
	let node: Element | null = null;
	const host: ContentHost & RestOwner & { readonly sync: undefined } = {
		rest: null,
		get content() {
			return children as ContentHost['content'];
		},
		connect(element) {
			node = element;
			// Gone for good, unless the same effect renders a new snippet right away.
			if (!node && host.rest) queueMicrotask(() => node || stopRest(host));
		},
		get sync() {
			if (node) syncRest(host, node, restProps, OWN_PROPS);
			return undefined;
		}
	};

	// `browser` is a constant of the build, read here so that a bundler drops the server copy.
	const render = browser ? labelClient : labelServer;
</script>

{#snippet labelClient()}
	<!-- The click moves the focus to the trigger, which takes the keys itself. -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
	<label
		id={host.sync ?? id}
		for={ctx.triggerId}
		class={className}
		onclick={handleClick}
		data-select-label="true"
		data-disabled={ctx.isDisabled || undefined}
	>
		{@render hostContent(host)}
	</label>
{/snippet}

{#snippet labelServer()}
	<label
		{...restProps}
		{id}
		for={ctx.triggerId}
		class={className}
		data-select-label="true"
		data-disabled={ctx.isDisabled || undefined}
	>
		{@render hostContent(host)}
	</label>
{/snippet}

{@render render()}
