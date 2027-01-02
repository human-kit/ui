<script lang="ts">
	import Mention from '../index.js';
	import type { MentionSegment, MentionToken } from '../core/markup.js';

	type Props = {
		initial?: string;
		/** The value that the button sets. */
		next?: string;
		serialize?: (segments: MentionSegment[]) => string;
		parse?: (value: string) => MentionSegment[];
		getTokenText?: (token: MentionToken) => string;
		oninput?: (event: Event) => void;
	};

	let {
		initial = '',
		next = '#reset @[Bruno](u2)',
		serialize,
		parse,
		getTokenText,
		oninput
	}: Props = $props();
	// svelte-ignore state_referenced_locally
	let value = $state(initial);
	const people = [
		{ id: 'u1', label: 'Ana' },
		{ id: 'u2', label: 'Bruno' }
	];
</script>

<Mention.Root id="area" triggers={[{ char: '@', items: people }]}>
	<Mention.Textarea
		aria-label="Note"
		bind:value
		{serialize}
		{parse}
		{getTokenText}
		{oninput}
		rows={4}
	/>
	<Mention.Popup>
		<Mention.List>
			{#snippet children(item)}
				<Mention.Item {item}>{item.label}</Mention.Item>
			{/snippet}
		</Mention.List>
	</Mention.Popup>
</Mention.Root>
<button type="button" onclick={() => (value = next)}>Set value</button>
<output data-testid="value">{value}</output>
