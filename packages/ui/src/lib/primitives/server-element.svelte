<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ElementPart } from './element-part.js';
	import { serverRest } from './rest-props.svelte.js';

	export { serverDiv, serverSpan, serverImg };

	// The attributes of the part, the extra props first: what `sync` sets on the client.
	function serverAttributes(part: ElementPart): Record<string, unknown> {
		return {
			...serverRest(part.props as Record<string, unknown>, part.own),
			...part.attributes,
			...part.fixed
		};
	}
</script>

<!-- The element of an `ElementPart` on the server, with its attributes spread. One snippet per
     tag, with the content as the only child, as on the client: hydration finds the same nodes. -->
{#snippet serverDiv(part: ElementPart)}
	<div {...serverAttributes(part)}>
		{@render (part.content as Snippet<[ElementPart]> | undefined)?.(part)}
	</div>
{/snippet}

{#snippet serverSpan(part: ElementPart)}
	<span {...serverAttributes(part)}>
		{@render (part.content as Snippet<[ElementPart]> | undefined)?.(part)}
	</span>
{/snippet}

{#snippet serverImg(part: ElementPart)}
	<img {...serverAttributes(part)} />
{/snippet}
