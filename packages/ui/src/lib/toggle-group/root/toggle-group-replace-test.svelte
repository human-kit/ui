<script lang="ts">
	import { fade } from 'svelte/transition';
	import { ToggleGroup } from '../index.js';

	type Props = {
		kind: 'branch' | 'keys' | 'no keys' | 'transition';
		/** The toggles of `keys` are new ones for each change of `version`. */
		items?: string[];
		version?: number;
		onChange?: (value: (string | number)[]) => void;
	};
	let { kind, items = ['a', 'b', 'c'], version = 0, onChange }: Props = $props();

	let value = $state<(string | number)[]>(['a']);
</script>

<ToggleGroup.Root selectionMode="multiple" bind:value {onChange} aria-label="Items">
	{#if kind === 'branch'}
		{#if version}
			<ToggleGroup.Item value="a" data-testid="a">New A</ToggleGroup.Item>
		{:else}
			<ToggleGroup.Item value="a" data-testid="a">A</ToggleGroup.Item>
		{/if}
		<ToggleGroup.Item value="b" data-testid="b">B</ToggleGroup.Item>
	{:else if kind === 'transition'}
		{#key version}
			<div transition:fade={{ duration: 50 }}>
				<ToggleGroup.Item value="a" data-testid="a">{version}</ToggleGroup.Item>
			</div>
		{/key}
		<ToggleGroup.Item value="b" data-testid="b">B</ToggleGroup.Item>
	{:else if kind === 'keys'}
		{#each items as item (`${item}-${version}`)}
			<ToggleGroup.Item value={item} data-testid={item}>{item}</ToggleGroup.Item>
		{/each}
	{:else}
		<!-- eslint-disable-next-line svelte/require-each-key -- what the test is about -->
		{#each items as item}
			<ToggleGroup.Item value={item} data-testid={item}>{item}</ToggleGroup.Item>
		{/each}
	{/if}
</ToggleGroup.Root>
