<script lang="ts">
	import ComposerControl from '../internal/composer-control.svelte';
	import { getComposerContext } from '../root/context.svelte.js';
	import type { ComposerButtonProps } from '../types.js';

	// The commands that turn a format on and off: their button tells its state with `aria-pressed`.
	const TOGGLES = new Set([
		'bold',
		'italic',
		'strike',
		'code',
		'bulletList',
		'orderedList',
		'blockquote',
		'codeBlock'
	]);

	let {
		command,
		onPress,
		disabled = false,
		element = $bindable(null),
		...rest
	}: ComposerButtonProps = $props();

	const composer = getComposerContext();
	const active = $derived(command ? composer.isActive(command) : false);
	const enabled = $derived(!disabled && (command ? composer.can(command) : composer.editable));
</script>

<ComposerControl
	{...rest}
	bind:element
	pressed={command && TOGGLES.has(command) ? active : undefined}
	{active}
	{enabled}
	onPress={() => {
		if (command) composer.run(command, { announce: true });
		onPress?.(composer);
	}}
/>
