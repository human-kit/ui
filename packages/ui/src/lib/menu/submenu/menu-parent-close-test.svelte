<script lang="ts">
	import { Menu } from '../index.js';
	import type { MenuOpenChangeDetails } from '../root/context.js';

	type Props = { onSubmenuOpenChange?: (open: boolean, details: MenuOpenChangeDetails) => void };

	let { onSubmenuOpenChange }: Props = $props();
	let open = $state(false);

	export function setOpen(next: boolean) {
		open = next;
	}
</script>

<Menu.Root bind:open>
	<Menu.Trigger>File</Menu.Trigger>
	<Menu.Content class="parent-close-fade">
		<Menu.Item>New</Menu.Item>
		<Menu.SubmenuRoot onOpenChange={onSubmenuOpenChange}>
			<Menu.SubmenuTrigger>Share</Menu.SubmenuTrigger>
			<Menu.Content class="parent-close-fade">
				<!-- The page closes the menu itself, after its own work. -->
				<Menu.Item closeOnSelect={false} onAction={() => (open = false)}>Copy link</Menu.Item>
			</Menu.Content>
		</Menu.SubmenuRoot>
	</Menu.Content>
</Menu.Root>

<style>
	:global(.parent-close-fade) {
		transition: opacity 0.3s linear;
	}
	:global(.parent-close-fade[data-exiting]) {
		opacity: 0;
	}
</style>
