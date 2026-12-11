<script lang="ts">
	import LocaleProvider from '../../locale-provider/locale-provider.svelte';
	import { Sortable } from '../index.js';

	type Props = { locale?: string; withOverlay?: boolean };

	let { locale = 'en', withOverlay = false }: Props = $props();

	let items = $state([
		{ id: 'a', label: 'Uno' },
		{ id: 'b', label: 'Dos' }
	]);
</script>

<LocaleProvider {locale}>
	<Sortable.Root>
		<Sortable.List id="numbers" label="Números" bind:items style="position: relative;">
			{#each items as entry (entry.id)}
				<Sortable.Item
					id={entry.id}
					label={entry.label}
					data-testid={`item-${entry.id}`}
					style="height: 40px;"
				>
					{#snippet children({ dragging, placeholder, focused, focusVisible, disabled })}
						<span data-testid={`state-${entry.id}`}
							>{JSON.stringify({ dragging, placeholder, focused, focusVisible, disabled })}</span
						>
						{entry.label}
					{/snippet}
				</Sortable.Item>
			{/each}
		</Sortable.List>
		{#if withOverlay}
			<Sortable.Overlay />
		{/if}
	</Sortable.Root>
</LocaleProvider>
