<script lang="ts">
	import ComposerMentionTest from '../mention/composer-mention-test.svelte';
	import ComposerTest from './composer-test.svelte';

	let { mention = false, gone = false }: { mention?: boolean; gone?: boolean } = $props();
</script>

{#if !gone}
	{#if mention}
		<ComposerMentionTest />
	{:else}
		<ComposerTest />
	{/if}
{/if}
