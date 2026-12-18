<script lang="ts">
	import { createKeyboardNavigation } from '../../primitives/keyboard-navigation.js';
	import { getComposerContext } from '../root/context.svelte.js';
	import type { ComposerToolbarProps } from '../types.js';
	import { ComposerToolbarContext, setComposerToolbarContext } from './context.svelte.js';

	let {
		orientation = 'horizontal',
		loop = true,
		class: className,
		element = $bindable(null),
		children,
		...rest
	}: ComposerToolbarProps = $props();

	const composer = getComposerContext();
	const toolbar = setComposerToolbarContext(new ComposerToolbarContext());

	const navigation = createKeyboardNavigation({
		orientation: () => orientation,
		loop: () => loop,
		itemSelector: '[data-composer-toolbar-item]',
		// The arrow keys move between controls; Enter and Space press the focused control.
		onSelect: (_id, control) => control.click(),
		onFocusChange: (id) => {
			if (id !== null) toolbar.tabStop = String(id);
		}
	});
</script>

<div
	{...rest}
	bind:this={element}
	use:navigation.action
	class={className}
	role="toolbar"
	aria-orientation={orientation}
	data-composer-toolbar=""
	data-orientation={orientation}
	data-disabled={!composer.editable || undefined}
>
	{@render children?.()}
</div>
