<script lang="ts">
	import { Menubar, type MenubarChangeDetails, type MenubarValue } from '../index.js';

	type Props = { onChange?: (value: MenubarValue | null, details: MenubarChangeDetails) => void };

	let { onChange }: Props = $props();
	let names = $state(['File', 'Edit', 'View']);
	let version = $state(0);

	export function setNames(next: string[]) {
		names = next;
	}
	/** Makes the parts again, with the same values. */
	export function refresh() {
		version++;
	}
</script>

<Menubar.Root aria-label="Application" {onChange}>
	{#key version}
		{#each names as name (name)}
			<Menubar.Menu value={name}>
				<Menubar.Trigger>{name}</Menubar.Trigger>
				<Menubar.Content><Menubar.Item>{name} item</Menubar.Item></Menubar.Content>
			</Menubar.Menu>
		{/each}
	{/key}
</Menubar.Root>
