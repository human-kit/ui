<!-- A composer whose props are all in one object, with no binding of the value. -->
<script lang="ts">
	import { Composer } from '../index.js';
	import type { ComposerRootProps } from '../types.js';
	import type { ComposerContext } from './context.svelte.js';

	type Props = {
		more?: Partial<ComposerRootProps>;
		/** Also change a prop of the object in each `onValueChange`. */
		counts?: boolean;
		onContext?: (context: ComposerContext) => void;
	};

	let { more = {}, counts = false, onContext }: Props = $props();
	let count = $state(0);
	const all = $derived(
		counts
			? { ...more, placeholder: `${count} changes`, 'data-n': count, onValueChange: () => count++ }
			: more
	);

	let context = $state<ComposerContext>();
	$effect(() => {
		if (context) onContext?.(context);
	});
</script>

<Composer.Root {...all} bind:context data-testid="root">
	<Composer.Content aria-label="Message" data-testid="content" />
</Composer.Root>
