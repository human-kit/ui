<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { MentionToken } from '../../mention/core/markup.js';

	// The content of one chip, mounted by the node view in the chip element.
	let { chip, token }: { chip: Snippet<[MentionToken]>; token: MentionToken } = $props();
</script>

{@render chip(token)}
