<script lang="ts">
	import { Dialog, Drawer, Menu, Popover, Tooltip } from '../index.js';

	// The layers that do not use the `floating` action, and a tooltip that the test controls.
	type Props = {
		part: string;
		style?: string;
		open?: boolean;
		followPointer?: 'x' | 'y' | 'both';
	};

	let { part, style, open = $bindable(true), followPointer }: Props = $props();

	let moves = $state(0);
	const layer = $derived({ style, 'data-testid': 'layer' });
</script>

{#if part === 'Popover.Overlay'}
	<Popover.Root defaultOpen>
		<Popover.Trigger>Open</Popover.Trigger>
		<Popover.Overlay {...layer} />
		<Popover.Content>Content</Popover.Content>
	</Popover.Root>
{:else if part === 'Menu.Overlay'}
	<Menu.Root defaultOpen>
		<Menu.Trigger>Open</Menu.Trigger>
		<Menu.Overlay {...layer} />
		<Menu.Content><Menu.Item>Copy</Menu.Item></Menu.Content>
	</Menu.Root>
{:else if part === 'Dialog.Overlay'}
	<Dialog.Root defaultOpen>
		<Dialog.Portal>
			<Dialog.Overlay {...layer} />
			<Dialog.Content><Dialog.Title>Title</Dialog.Title></Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
{:else if part.startsWith('Drawer')}
	<Drawer.Root defaultOpen={part !== 'Drawer.SwipeArea'}>
		<Drawer.SwipeArea {...part === 'Drawer.SwipeArea' ? layer : {}} />
		<Drawer.Portal>
			<Drawer.Overlay {...part === 'Drawer.Overlay' ? layer : {}} />
			{#if part === 'Drawer.Viewport'}
				<Drawer.Viewport {...layer}>
					<Drawer.Content><Drawer.Title>Title</Drawer.Title></Drawer.Content>
				</Drawer.Viewport>
			{:else}
				<Drawer.Content {...part === 'Drawer.Content' ? layer : {}}>
					<Drawer.Title>Title</Drawer.Title>
				</Drawer.Content>
			{/if}
		</Drawer.Portal>
	</Drawer.Root>
{:else if part === 'Tooltip'}
	<div style="padding: 150px">
		<Tooltip.Root bind:open>
			<Tooltip.Trigger
				style="width: 200px; height: 40px"
				data-testid="trigger"
				onpointermove={() => moves++}
			>
				Bold
			</Tooltip.Trigger>
			<Tooltip.Content
				class="slow-tooltip"
				data-testid="layer"
				{followPointer}
				style={followPointer ? `--moves: ${moves}` : style}
			>
				Bold text
			</Tooltip.Content>
		</Tooltip.Root>
	</div>
{/if}

<style>
	:global(.slow-tooltip[data-exiting]) {
		animation: slow-tooltip 600ms;
	}
	@keyframes -global-slow-tooltip {
		to {
			opacity: 0;
		}
	}
</style>
