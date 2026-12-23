<script lang="ts">
	import DatePicker from '../index.js';

	type Props = { content: 'img' | 'svg' | 'inner' | 'text' | 'icon' | 'later'; shown?: boolean };
	let { content, shown = false }: Props = $props();
</script>

<DatePicker.Root>
	<DatePicker.Trigger data-testid="trigger">
		{#if content === 'img'}
			<img alt="Calendar" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" />
		{:else if content === 'svg'}
			<svg role="img" aria-label="Calendar"></svg>
		{:else if content === 'inner'}
			<span aria-label="Calendar"></span>
		{:else if content === 'text'}
			Pick a date
		{:else if content === 'later'}
			<svg aria-hidden="true"></svg>
			{#if shown}12/05/2026{/if}
		{:else}
			<svg aria-hidden="true"></svg>
		{/if}
	</DatePicker.Trigger>
</DatePicker.Root>
