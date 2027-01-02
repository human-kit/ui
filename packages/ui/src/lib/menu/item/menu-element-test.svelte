<script lang="ts">
	import { Menu } from '../index.js';

	type Props = { onElements?: (elements: Record<string, HTMLElement | null | undefined>) => void };

	let { onElements }: Props = $props();

	let show = $state(true);
	let trigger = $state<HTMLButtonElement | null>();
	const elements = $state<Record<string, HTMLElement | null | undefined>>({});
	$effect(() => onElements?.({ trigger, ...elements }));

	export function remove() {
		show = false;
	}
</script>

<Menu.Root defaultOpen closeOnSelect={false}>
	{#if show}<Menu.Trigger bind:element={trigger}>Open</Menu.Trigger>{/if}
	<Menu.Content>
		{#if show}
			<Menu.Item bind:element={elements.item}>Item</Menu.Item>
			<Menu.CheckboxItem bind:element={elements.checkbox}>Checkbox</Menu.CheckboxItem>
			<Menu.RadioGroup value="a">
				<Menu.RadioItem value="a" bind:element={elements.radio}>Radio</Menu.RadioItem>
			</Menu.RadioGroup>
			<Menu.SubmenuRoot>
				<Menu.SubmenuTrigger bind:element={elements.submenu}>Submenu</Menu.SubmenuTrigger>
			</Menu.SubmenuRoot>
		{/if}
	</Menu.Content>
</Menu.Root>

<Menu.Root>
	{#if show}<Menu.ContextTrigger bind:element={elements.context}>Context</Menu.ContextTrigger>{/if}
</Menu.Root>
