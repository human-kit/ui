<script lang="ts">
	import { Dialog } from '../dialog/index.js';
	import { Drawer } from '../drawer/index.js';
	import { Popover } from '../popover/index.js';

	type Props = {
		/** `false`: the layers open and close with no transition. */
		motion?: boolean;
		/** The height of the page, to have a scroll to keep. */
		height?: number;
		/** The edge of the drawer, which then slides, as after a swipe. */
		side?: 'bottom' | 'right';
	};

	let { motion = true, height = 0, side }: Props = $props();

	let dialogOpen = $state(false);
	let drawerOpen = $state(false);
	let popoverOpen = $state(false);
	let searchOpen = $state(false);
	let presses = $state(0);

	export function closeAll() {
		dialogOpen = drawerOpen = popoverOpen = searchOpen = false;
	}

	export function openSearch() {
		searchOpen = true;
	}

	export function openDialog() {
		dialogOpen = true;
	}
</script>

<main class={{ motion }} style:min-height="{height}px">
	<p>Text of the page</p>
	<input aria-label="Field of the page" />
	<button type="button" onclick={() => (presses += 1)}>Button of the page</button>
	<output>{presses}</output>

	<Dialog.Root bind:open={dialogOpen}>
		<Dialog.Trigger>Open dialog</Dialog.Trigger>
		<Dialog.Portal>
			<Dialog.Overlay class={motion ? 'release-fade' : ''} />
			<Dialog.Content class={motion ? 'release-fade' : ''} aria-label="The dialog">
				<input aria-label="Field of the dialog" />
				<Dialog.Close>Close dialog</Dialog.Close>
				<button
					type="button"
					onclick={() => {
						dialogOpen = false;
						searchOpen = true;
					}}
				>
					Go to the search
				</button>
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>

	<Drawer.Root bind:open={drawerOpen} side={side ?? 'right'}>
		<Drawer.Trigger>Open drawer</Drawer.Trigger>
		<Drawer.Portal>
			<Drawer.Overlay class={motion ? 'release-fade' : ''} />
			<Drawer.Content
				class={side ? 'release-slide' : motion ? 'release-fade' : ''}
				aria-label="The drawer"
			>
				<input aria-label="Field of the drawer" />
				<Drawer.Close>Close drawer</Drawer.Close>
				<Dialog.Root>
					<Dialog.Trigger>Open inner dialog</Dialog.Trigger>
					<Dialog.Portal>
						<Dialog.Overlay class={motion ? 'release-fade' : ''} />
						<Dialog.Content class={motion ? 'release-fade' : ''} aria-label="The inner dialog">
							<Dialog.Close>Close inner dialog</Dialog.Close>
						</Dialog.Content>
					</Dialog.Portal>
				</Dialog.Root>
			</Drawer.Content>
		</Drawer.Portal>
	</Drawer.Root>

	<!-- With no trigger, as a command menu: only its focus trap knows where the focus was. -->
	<Dialog.Root bind:open={searchOpen}>
		<Dialog.Portal>
			<Dialog.Content class={motion ? 'release-fade' : ''} aria-label="The search">
				<input aria-label="Field of the search" />
			</Dialog.Content>
		</Dialog.Portal>
	</Dialog.Root>

	<Popover.Root bind:open={popoverOpen}>
		<Popover.Trigger>Open popover</Popover.Trigger>
		<Popover.Content class={motion ? 'release-fade' : ''} aria-label="The popover">
			<input aria-label="Field of the popover" />
			<button type="button" onclick={() => (popoverOpen = false)}>Close popover</button>
			<button
				type="button"
				onclick={() => {
					popoverOpen = false;
					dialogOpen = true;
				}}
			>
				Go to the dialog
			</button>
		</Popover.Content>
	</Popover.Root>
</main>

<style>
	:global(.release-fade) {
		opacity: 1;
		transition: opacity 0.6s linear;
	}

	:global(.release-slide) {
		width: 250px;
		height: 250px;
		background: silver;
		translate: var(--drawer-swipe-movement-x) var(--drawer-swipe-movement-y);
		transition: translate 0.4s linear;
	}

	/* The layers that leave let a press through to the page. */
	:global(.release-fade[data-exiting]),
	:global(.release-slide[data-exiting]) {
		pointer-events: none !important;
	}

	:global(.release-slide[data-side='right'][data-exiting]) {
		translate: 100% 0;
	}

	:global(.release-slide[data-side='bottom'][data-exiting]) {
		translate: 0 100%;
	}

	:global(.release-slide[data-swiping]) {
		transition: none;
	}

	:global(.release-fade[data-starting-style]),
	:global(.release-fade[data-exiting]) {
		opacity: 0;
	}
</style>
