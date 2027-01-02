<script lang="ts">
	import { ComboBox } from '../combobox/index.js';
	import { Dialog } from '../dialog/index.js';
	import { Drawer } from '../drawer/index.js';
	import { Menu } from '../menu/index.js';
	import { Popover } from '../popover/index.js';
	import { Select } from '../select/index.js';

	type Props = {
		panel: 'menu' | 'popover' | 'select' | 'combobox';
		layer?: 'drawer' | 'dialog';
		/** The layer has an exit of its own. */
		motion?: boolean;
		/** One open state for the layer and the panel, as a sheet has. */
		shared?: boolean;
		panelClass?: string;
	};
	let { panel, layer = 'drawer', motion = true, shared = true, panelClass = '' }: Props = $props();

	let panelOpen = $state(false);
	let separateLayerOpen = $state(false);
	let trigger = $state<HTMLButtonElement | null>(null);

	const layerOpen = () => (shared ? panelOpen : separateLayerOpen);
	function setLayer(open: boolean) {
		if (shared) panelOpen = open;
		else separateLayerOpen = open;
	}

	export function set(next: { layer?: boolean; panel?: boolean }) {
		if (next.panel !== undefined) panelOpen = next.panel;
		if (next.layer !== undefined) setLayer(next.layer);
	}
</script>

<button
	bind:this={trigger}
	type="button"
	onclick={() => {
		panelOpen = true;
		setLayer(true);
	}}
>
	Open
</button>

{#snippet content()}
	{#if panel === 'menu'}
		<Menu.Root bind:open={panelOpen}>
			<Menu.Content positioning={false} class="panel {panelClass}">
				<Menu.Item value="share">Share</Menu.Item>
				<Menu.Item value="copy">Copy link</Menu.Item>
				<Menu.Item value="delete">Delete</Menu.Item>
			</Menu.Content>
		</Menu.Root>
	{:else if panel === 'popover'}
		<Popover.Root bind:open={panelOpen}>
			<Popover.Content positioning={false} class="panel {panelClass}">
				<button type="button">First</button>
				<p style="height: 120px">Text of the panel</p>
			</Popover.Content>
		</Popover.Root>
	{:else if panel === 'select'}
		<Select.Root bind:open={panelOpen} aria-label="Fruit">
			<Select.Popover positioning={false} class="panel {panelClass}">
				<Select.List>
					<Select.Item id="apple" textValue="Apple">Apple</Select.Item>
					<Select.Item id="pear" textValue="Pear">Pear</Select.Item>
				</Select.List>
			</Select.Popover>
		</Select.Root>
	{:else}
		<ComboBox.Root bind:open={panelOpen} aria-label="Fruit">
			<ComboBox.Popover positioning={false} class="panel {panelClass}">
				<ComboBox.List>
					<ComboBox.Item id="apple" textValue="Apple">Apple</ComboBox.Item>
					<ComboBox.Item id="pear" textValue="Pear">Pear</ComboBox.Item>
				</ComboBox.List>
			</ComboBox.Popover>
		</ComboBox.Root>
	{/if}
{/snippet}

{#if layer === 'drawer'}
	<Drawer.Root bind:open={layerOpen, setLayer} triggerRef={trigger}>
		<Drawer.Portal>
			<Drawer.Content class={motion ? 'moving-layer' : ''}>
				<Drawer.Title>Sheet</Drawer.Title>
				{@render content()}
			</Drawer.Content>
		</Drawer.Portal>
	</Drawer.Root>
{:else}
	<Dialog.Root bind:open={layerOpen, setLayer}>
		<Dialog.Portal>
			<Dialog.Content class={motion ? 'moving-layer' : ''}>
				<Dialog.Title>Sheet</Dialog.Title>
				{@render content()}
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>
{/if}

<style>
	:global(.moving-layer) {
		transition: opacity 500ms linear;
	}
	:global(.moving-layer[data-state='closed']),
	:global(.moving-layer[data-starting-style]) {
		opacity: 0;
	}

	/* The exits that a consumer can give the panel, all shorter than the one of the layer. */
	:global(.fades-by-transition) {
		transition: opacity 100ms linear;
	}
	:global(.fades-by-transition[data-exiting]) {
		opacity: 0;
	}
	:global(.fades-by-keyframes[data-exiting]) {
		animation: panel-out 100ms linear;
	}
	@keyframes -global-panel-out {
		to {
			opacity: 0;
		}
	}
	/*
	 * What a consumer needed before: an exit of the panel that moves nothing, as long as the one of
	 * the layer. Also shorter and longer than it.
	 */
	:global(.stays-by-visibility) {
		transition: visibility 500ms;
	}
	:global(.stays-by-visibility.shorter) {
		transition-duration: 100ms;
	}
	:global(.stays-by-visibility.longer) {
		transition-duration: 900ms;
	}
	:global(.stays-by-visibility[data-exiting]) {
		visibility: hidden;
	}
	:global(.stays-by-animation[data-exiting]) {
		animation: panel-still 500ms;
	}
	:global(.stays-by-animation.shorter[data-exiting]) {
		animation-duration: 100ms;
	}
	:global(.stays-by-animation.longer[data-exiting]) {
		animation-duration: 900ms;
	}
	@keyframes -global-panel-still {
		to {
			transform: translateX(0.01px);
		}
	}
</style>
