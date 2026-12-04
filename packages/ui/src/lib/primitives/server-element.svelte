<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ElementPart } from './element-part.js';

	export { serverDiv, serverSpan, serverImg };
</script>

<!-- The element of an `ElementPart` on the server, with its attributes spread. One snippet per
     tag, with the content as the only child, as on the client: hydration finds the same nodes. -->
{#snippet serverDiv(part: ElementPart)}
	<div {...part.serverAttributes}>
		{@render (part.content as Snippet<[ElementPart]> | undefined)?.(part)}
	</div>
{/snippet}

{#snippet serverSpan(part: ElementPart)}
	<span {...part.serverAttributes}>
		{@render (part.content as Snippet<[ElementPart]> | undefined)?.(part)}
	</span>
{/snippet}

{#snippet serverImg(part: ElementPart)}
	<img {...part.serverAttributes} />
{/snippet}
