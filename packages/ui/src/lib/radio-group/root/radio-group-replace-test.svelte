<script lang="ts">
	import { fade } from 'svelte/transition';
	import { RadioGroup } from '../index.js';

	type Props = {
		kind: 'branch' | 'keys' | 'no keys' | 'transition';
		/** The radios of `keys` are new ones for each change of `version`. */
		items?: string[];
		version?: number;
	};
	let { kind, items = ['a', 'b', 'c'], version = 0 }: Props = $props();

	let value = $state('a');
</script>

<RadioGroup.Root bind:value aria-label="Items" data-testid="group" data-value={value}>
	{#if kind === 'branch'}
		{#if version}
			<RadioGroup.Item value="a" data-testid="a">New A</RadioGroup.Item>
		{:else}
			<RadioGroup.Item value="a" data-testid="a">A</RadioGroup.Item>
		{/if}
		<RadioGroup.Item value="b" data-testid="b">B</RadioGroup.Item>
	{:else if kind === 'transition'}
		{#key version}
			<div transition:fade={{ duration: 50 }}>
				<RadioGroup.Item value="a" data-testid="a">{version}</RadioGroup.Item>
			</div>
		{/key}
		<RadioGroup.Item value="b" data-testid="b">B</RadioGroup.Item>
	{:else if kind === 'keys'}
		{#each items as item (`${item}-${version}`)}
			<RadioGroup.Item value={item} data-testid={item}>{item}</RadioGroup.Item>
		{/each}
	{:else}
		<!-- eslint-disable-next-line svelte/require-each-key -- what the test is about -->
		{#each items as item}
			<RadioGroup.Item value={item} data-testid={item}>{item}</RadioGroup.Item>
		{/each}
	{/if}
</RadioGroup.Root>
