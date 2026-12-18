<script lang="ts">
	import { Composer } from '../index.js';
	import type { ComposerContext } from '../root/context.svelte.js';

	type Props = {
		onContext?: (context: ComposerContext) => void;
		onPress?: (composer: ComposerContext) => void;
		onclick?: (event: MouseEvent) => void;
		disabled?: boolean;
	};

	let { onContext, onPress, onclick, disabled = false }: Props = $props();
	let context = $state<ComposerContext>();
	$effect(() => {
		if (context) onContext?.(context);
	});
</script>

<Composer.Root
	bind:context
	defaultValue={{
		type: 'doc',
		content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] }]
	}}
>
	<!-- A button outside a toolbar: a plain button in the tab order. -->
	<Composer.Button data-testid="custom" {onPress} {onclick} {disabled}>Custom</Composer.Button>
	<Composer.Content aria-label="Message" data-testid="content" />
</Composer.Root>
