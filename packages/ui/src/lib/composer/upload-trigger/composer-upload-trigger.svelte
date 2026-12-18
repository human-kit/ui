<script lang="ts">
	import ComposerControl from '../internal/composer-control.svelte';
	import { getComposerContext } from '../root/context.svelte.js';
	import type { ComposerUploadTriggerProps } from '../types.js';

	let { element = $bindable(null), ...rest }: ComposerUploadTriggerProps = $props();

	const composer = getComposerContext();
</script>

<ComposerControl
	{...rest}
	bind:element
	active={false}
	enabled={composer.canUpload}
	onPress={() => composer.openFilePicker()}
/>
