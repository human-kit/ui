<script lang="ts">
	import { Accordion } from '../index.js';
	import type { AccordionSelectionMode, AccordionValue } from './context.svelte.js';

	type Props = {
		/** Uses `bind:value` in place of `value`. */
		bound?: boolean;
		selectionMode?: AccordionSelectionMode;
		initial?: AccordionValue[];
	};

	let { bound = false, selectionMode = 'single', initial = ['overview'] }: Props = $props();

	// svelte-ignore state_referenced_locally
	let value = $state([...initial]);
</script>

{#snippet items()}
	{#each ['overview', 'billing', 'security'] as name (name)}
		<Accordion.Item value={name}>
			<Accordion.Header>
				<Accordion.Trigger data-testid="trigger-{name}">{name}</Accordion.Trigger>
			</Accordion.Header>
			<Accordion.Panel data-testid="panel-{name}">{name} panel</Accordion.Panel>
		</Accordion.Item>
	{/each}
{/snippet}

{#if bound}
	<Accordion.Root bind:value {selectionMode}>{@render items()}</Accordion.Root>
{:else}
	<Accordion.Root {value} {selectionMode}>{@render items()}</Accordion.Root>
{/if}

<output data-testid="open-values">{JSON.stringify(value)}</output>
