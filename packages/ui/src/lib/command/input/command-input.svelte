<script lang="ts">
	import { untrack } from 'svelte';
	import { COMMAND_LABEL } from '../../internal/localized-strings.js';
	import { TypedBeforeHydration } from '../../primitives/typed-before-hydration.svelte.js';
	import { useCommand } from '../root/context.js';
	import type { CommandInputProps } from '../types.js';

	/**
	 * Command.Input — the search field. It keeps the focus while the keys move the active row.
	 */
	let {
		class: className,
		element = $bindable(),
		oninput,
		onkeydown,
		...props
	}: CommandInputProps = $props();

	const command = useCommand('Input');
	const menu = command.state;

	let own = $state.raw<HTMLInputElement | null>(null);
	const typed = new TypedBeforeHydration(() => own);

	$effect(() => {
		const input = own;
		if (input) return untrack(() => menu.connectInput(input));
	});

	// A microtask, and not the frame of the focus trap: a phone shows its keyboard only for a focus
	// in the same event as the press. It also comes after the portal moved the panel to the body,
	// which would drop a focus that came first.
	$effect(() => {
		if (!menu.isOpen) return;
		queueMicrotask(() => own?.focus({ preventScroll: true }));
	});
</script>

<input
	type="text"
	role="combobox"
	aria-label={props['aria-labelledby']
		? undefined
		: (menu.page?.label ?? command.text(COMMAND_LABEL))}
	aria-autocomplete="list"
	autocomplete="off"
	autocapitalize="off"
	autocorrect="off"
	spellcheck="false"
	enterkeyhint="go"
	{...props}
	bind:this={() => own, (node) => (own = element = node)}
	bind:value={() => typed.read(menu.query), typed.adopt}
	class={className}
	aria-expanded={menu.count > 0}
	aria-controls={menu.hasList ? menu.listId : undefined}
	aria-activedescendant={menu.active ? menu.optionId(menu.active) : undefined}
	aria-busy={menu.isLoading || undefined}
	data-command-input="true"
	data-loading={menu.isLoading || undefined}
	oninput={(event) => {
		menu.setQuery(event.currentTarget.value);
		oninput?.(event);
	}}
	onkeydown={(event) => {
		onkeydown?.(event);
		if (!event.defaultPrevented) menu.onKeydown(event);
	}}
/>
