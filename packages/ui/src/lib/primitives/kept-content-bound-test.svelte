<!-- A parent with a binding that puts the first content back after each change of the user. -->
<script lang="ts">
	import { Accordion } from '../accordion/index.js';
	import { CheckboxGroup } from '../checkbox-group/index.js';
	import { ListBox } from '../listbox/index.js';
	import { ToggleGroup } from '../toggle-group/index.js';

	type Props = { part: 'Accordion' | 'CheckboxGroup' | 'ListBox' | 'ToggleGroup' };
	let { part }: Props = $props();
	let value = $state<string[]>(['one']);
	const names = ['one', 'two'];
	const refuse = () => (value = ['one']);
</script>

{#if part === 'Accordion'}
	<Accordion.Root bind:value onChange={refuse}>
		{#each names as name (name)}
			<Accordion.Item value={name}>
				<Accordion.Header><Accordion.Trigger>{name}</Accordion.Trigger></Accordion.Header>
				<Accordion.Panel>Panel {name}</Accordion.Panel>
			</Accordion.Item>
		{/each}
	</Accordion.Root>
{:else if part === 'CheckboxGroup'}
	<CheckboxGroup.Root aria-label="Names" bind:value onChange={refuse}>
		{#each names as name (name)}
			<CheckboxGroup.Item
				value={name}
				aria-label={name}
				style="width:20px;height:20px;display:inline-block"
			/>
		{/each}
	</CheckboxGroup.Root>
{:else if part === 'ListBox'}
	<ListBox.Root aria-label="Names" bind:value onChange={refuse}>
		{#each names as name (name)}<ListBox.Item id={name}>{name}</ListBox.Item>{/each}
	</ListBox.Root>
{:else}
	<ToggleGroup.Root aria-label="Names" bind:value onChange={refuse}>
		{#each names as name (name)}<ToggleGroup.Item value={name}>{name}</ToggleGroup.Item>{/each}
	</ToggleGroup.Root>
{/if}
