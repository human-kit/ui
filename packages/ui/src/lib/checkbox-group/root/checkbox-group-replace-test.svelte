<script lang="ts">
	import { fade } from 'svelte/transition';
	import { CheckboxGroup } from '../index.js';

	type Props = {
		kind: 'branch' | 'keys' | 'no keys' | 'transition';
		/** The boxes of `keys` are new ones for each change of `version`. */
		items?: string[];
		version?: number;
		onChange?: (value: string[]) => void;
	};
	let { kind, items = ['a', 'b', 'c'], version = 0, onChange }: Props = $props();

	let value = $state(['a']);
</script>

<CheckboxGroup.Root bind:value {onChange} aria-label="Items">
	{#if kind === 'branch'}
		{#if version}
			<CheckboxGroup.Item value="a" data-testid="a">New A</CheckboxGroup.Item>
		{:else}
			<CheckboxGroup.Item value="a" data-testid="a">A</CheckboxGroup.Item>
		{/if}
		<CheckboxGroup.Item value="b" data-testid="b">B</CheckboxGroup.Item>
	{:else if kind === 'transition'}
		{#key version}
			<div transition:fade={{ duration: 50 }}>
				<CheckboxGroup.Item value="a" data-testid="a">{version}</CheckboxGroup.Item>
			</div>
		{/key}
		<CheckboxGroup.Item value="b" data-testid="b">B</CheckboxGroup.Item>
	{:else if kind === 'keys'}
		{#each items as item (`${item}-${version}`)}
			<CheckboxGroup.Item value={item} data-testid={item}>{item}</CheckboxGroup.Item>
		{/each}
	{:else}
		<!-- eslint-disable-next-line svelte/require-each-key -- what the test is about -->
		{#each items as item}
			<CheckboxGroup.Item value={item} data-testid={item}>{item}</CheckboxGroup.Item>
		{/each}
	{/if}
</CheckboxGroup.Root>
