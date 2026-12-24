<!-- A layer over a dialog or a drawer, and an action in the upper one that closes the two. -->
<script lang="ts" module>
	export const LOWER = ['Dialog', 'Drawer'] as const;
	export const UPPER = [
		'Dialog',
		'AlertDialog',
		'Drawer',
		'Popover',
		'NonModalPopover',
		'Menu'
	] as const;
	export const CLOSES = ['upper-first', 'lower-first', 'lower', 'lower-then-upper'] as const;
</script>

<script lang="ts">
	import { Dialog } from '../dialog/index.js';
	import { Drawer } from '../drawer/index.js';
	import { Menu } from '../menu/index.js';
	import { AlertDialog } from '../alert-dialog/index.js';
	import { Popover } from '../popover/index.js';

	type Props = {
		lower?: (typeof LOWER)[number];
		upper?: (typeof UPPER)[number];
		closes?: (typeof CLOSES)[number];
	};
	let { lower = 'Dialog', upper = 'Dialog', closes = 'upper-first' }: Props = $props();

	let lowerOpen = $state(false);
	let upperOpen = $state(false);

	const Lower = $derived(lower === 'Drawer' ? Drawer : Dialog);
	const Upper = $derived(
		upper === 'Drawer' ? Drawer : upper === 'AlertDialog' ? AlertDialog : Dialog
	);

	function close() {
		if (closes === 'upper-first') upperOpen = false;
		lowerOpen = false;
		if (closes === 'lower-first') upperOpen = false;
		if (closes === 'lower-then-upper') setTimeout(() => (upperOpen = false), 50);
	}
</script>

<Lower.Root bind:open={lowerOpen}>
	<Lower.Trigger>Edit</Lower.Trigger>
	<Lower.Portal>
		<Lower.Content aria-label="Lower" class="layer">
			{#if upper === 'Menu'}
				<Menu.Root bind:open={upperOpen}>
					<Menu.Trigger>Delete</Menu.Trigger>
					<Menu.Content aria-label="Upper" class="layer">
						<Menu.Item onAction={close}>Confirm</Menu.Item>
					</Menu.Content>
				</Menu.Root>
			{:else if upper === 'Popover' || upper === 'NonModalPopover'}
				<Popover.Root bind:open={upperOpen}>
					<Popover.Trigger>Delete</Popover.Trigger>
					<Popover.Content aria-label="Upper" class="layer" nonModal={upper === 'NonModalPopover'}>
						<button type="button" onclick={close}>Confirm</button>
					</Popover.Content>
				</Popover.Root>
			{:else}
				<Upper.Root bind:open={upperOpen}>
					<Upper.Trigger>Delete</Upper.Trigger>
					<Upper.Portal>
						<Upper.Content aria-label="Upper" class="layer">
							<button type="button" onclick={close}>Confirm</button>
						</Upper.Content>
					</Upper.Portal>
				</Upper.Root>
			{/if}
		</Lower.Content>
	</Lower.Portal>
</Lower.Root>

<style>
	:global(.slow .layer[data-exiting]) {
		opacity: 0;
		transition: opacity 100ms;
	}
</style>
