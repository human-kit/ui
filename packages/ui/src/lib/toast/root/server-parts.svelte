<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { ElementPart } from '../../primitives/element-part.js';
	import { serverRest } from '../../primitives/rest-props.svelte.js';

	export { serverButton, serverParagraph };

	// The attributes of the part, the extra props first: what `sync` sets on the client.
	function serverAttributes(part: ElementPart): Record<string, unknown> {
		return {
			...serverRest(part.props as Record<string, unknown>, part.own),
			...part.attributes,
			...part.fixed
		};
	}
</script>

<!-- The elements of the toast parts that `server-element.svelte` has no snippet for. -->
{#snippet serverButton(part: ElementPart)}
	<button {...serverAttributes(part)}
		>{@render (part.content as Snippet<[ElementPart]> | undefined)?.(part)}</button
	>
{/snippet}

{#snippet serverParagraph(part: ElementPart)}
	<p {...serverAttributes(part)}>
		{@render (part.content as Snippet<[ElementPart]> | undefined)?.(part)}
	</p>
{/snippet}
