<!-- A menu of the grid on a phone: the Menu of the library in a Drawer, as its action sheet. -->
<script lang="ts">
	import * as Button from '../../button/index.parts.js';
	import * as Drawer from '../../drawer/index.parts.js';
	import { Menu } from '../../menu/index.js';
	import Icon from '../icon.svelte';
	import Anchor from './anchor.svelte';
	import Items from './items.svelte';
	import type { GridMenuItem } from './index.js';

	let {
		open,
		anchor,
		label,
		items,
		words,
		run,
		onclose
	}: {
		open: boolean;
		anchor: HTMLElement;
		label: string;
		items: readonly GridMenuItem[];
		words: { back: string; close: string };
		run: (item: GridMenuItem) => void;
		onclose: () => void;
	} = $props();

	/** The items that the user went into. The last one has the items in view. */
	let path = $state.raw<readonly GridMenuItem[]>([]);
	const here = $derived(path.at(-1));
	const title = $derived(here?.label ?? label);
	const change = (next: boolean) => {
		if (!next) onclose();
	};
</script>

<Menu.Root {open} triggerRef={anchor} onOpenChange={change}>
	<Anchor point={{ x: 0, y: 0 }} />
	<Drawer.Root {open} controlledOpen triggerRef={anchor} onOpenChange={change}>
		<Drawer.Portal>
			<Drawer.Overlay class="hkg-sheet-back" />
			<Drawer.Content class="hkg-sheet" data-grid-menu>
				<div class="hkg-sheet-bar"></div>
				<div class="hkg-sheet-head">
					{#if here}
						<Button.Root
							class="hkg-btn hkg-icon"
							data-plain
							aria-label={words.back}
							onclick={() => (path = path.slice(0, -1))}
						>
							<Icon name="previous" />
						</Button.Root>
					{/if}
					<Drawer.Title class="hkg-title hkg-grow">{title}</Drawer.Title>
					<Drawer.Close class="hkg-btn hkg-icon" data-plain aria-label={words.close}>
						<Icon name="close" />
					</Drawer.Close>
				</div>
				<Drawer.Body class="hkg-sheet-body">
					<!-- No position of its own: the menu is the content of the sheet. -->
					<Menu.Content positioning={false} class="hkg-menu" aria-label={title}>
						{#key here}
							<Items
								items={here?.items ?? items}
								{run}
								enter={(item) => (path = [...path, item])}
							/>
						{/key}
					</Menu.Content>
				</Drawer.Body>
			</Drawer.Content>
		</Drawer.Portal>
	</Drawer.Root>
</Menu.Root>
