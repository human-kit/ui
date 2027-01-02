<script lang="ts">
	import { Menu } from '../index.js';

	type Props = { onAction?: (value: string) => void };

	let { onAction }: Props = $props();

	let keyed = $state(['copy', 'paste', 'delete']);
	// With no key, the parts stay and only their values move.
	let unkeyed = $state(['red', 'green', 'blue']);
	let allDisabled = $state(false);

	export function setKeyed(next: string[]) {
		keyed = next;
	}
	export function setUnkeyed(next: string[]) {
		unkeyed = next;
	}
	export function setAllDisabled(next: boolean) {
		allDisabled = next;
	}
</script>

<Menu.Root closeOnSelect={false}>
	<Menu.Trigger>Open</Menu.Trigger>
	<Menu.Content>
		{#each keyed as value (value)}
			<Menu.Item {value} disabled={allDisabled} onAction={() => onAction?.(value)}>
				{value}
			</Menu.Item>
		{/each}
		<!-- eslint-disable-next-line svelte/require-each-key -- the values move between the parts -->
		{#each unkeyed as value}
			<Menu.Item {value} onAction={() => onAction?.(value)}>{value}</Menu.Item>
		{/each}
	</Menu.Content>
</Menu.Root>
