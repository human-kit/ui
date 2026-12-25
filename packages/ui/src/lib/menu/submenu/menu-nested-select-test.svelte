<script lang="ts" module>
	import { getContext, setContext } from 'svelte';
	import type { MenuOpenChangeDetails } from '../root/context.js';

	export type NestedSelectOptions = {
		/** How many submenus there are under the root menu. */
		depth: number;
		kind?: 'menu' | 'context' | 'menubar' | 'sheet';
		item?: 'item' | 'checkbox' | 'radio' | 'listbox';
		closeOnSelect?: boolean;
		/** The levels whose `open` comes from the page. The root is the level 0. */
		controlled?: number[];
		/** The levels that refuse to close. */
		refuses?: number[];
		/** Closes the parent of each submenu from its own `onOpenChange`, as an app can do. */
		cascade?: 'context' | 'state';
		/** The page writes `open` of the root in `onAction`. */
		closesRootOnAction?: boolean;
		motion?: boolean;
		onOpenChange?: (
			level: number,
			open: boolean,
			details: Pick<MenuOpenChangeDetails, 'reason'>
		) => void;
		onAction?: () => void;
	};

	type Level = { readonly open: boolean; close: (reason: 'item-select') => void };
	const LEVEL = Symbol('level');
	const CLOSE_ROOT = Symbol('close-root');
</script>

<script lang="ts">
	import { Menu, getMenuContext } from '../index.js';
	import { Menubar } from '../../menubar/index.js';
	import { Drawer } from '../../drawer/index.js';
	import { ListBox } from '../../listbox/index.js';
	import Self from './menu-nested-select-test.svelte';

	type Props = { options: NestedSelectOptions; level?: number };
	let { options, level = 0 }: Props = $props();

	const kind = $derived(options.kind ?? 'menu');
	const panel = $derived(options.motion ? 'nested-select-motion' : undefined);

	let open = $state(false);
	let trigger = $state<HTMLButtonElement | null>(null);

	const parentMenu = getMenuContext();
	const parentLevel = getContext<Level | undefined>(LEVEL);
	setContext<Level>(LEVEL, {
		get open() {
			return open;
		},
		// A page that writes `open` calls its own callback: the menu reports only its own changes.
		close(reason) {
			open = false;
			options.onOpenChange?.(level, false, { reason });
			closeParent(reason);
		}
	});

	// The root gives this function to its submenus, thus an item of any level can close the root.
	const closeRoot = getContext<(() => void) | undefined>(CLOSE_ROOT) ?? (() => (open = false));
	setContext(CLOSE_ROOT, closeRoot);

	function act() {
		options.onAction?.();
		if (options.closesRootOnAction) closeRoot();
	}

	function closeParent(reason: MenuOpenChangeDetails['reason'], event?: Event) {
		if (reason !== 'item-select' || level === 0) return;
		if (options.cascade === 'context' && parentMenu?.isOpen) parentMenu.close(reason, event);
		if (options.cascade === 'state' && parentLevel?.open) parentLevel.close(reason);
	}

	function handleOpenChange(next: boolean, details: MenuOpenChangeDetails) {
		options.onOpenChange?.(level, next, details);
		if (!next && options.refuses?.includes(level)) {
			details.cancel();
			return;
		}
		if (options.controlled?.includes(level)) open = next;
		if (!next) closeParent(details.reason, details.event);
	}
</script>

{#snippet rows()}
	{#if level < options.depth}
		<Self {options} level={level + 1} />
	{:else if options.item === 'checkbox'}
		<Menu.CheckboxItem closeOnSelect={options.closeOnSelect} onCheckedChange={act}>
			Choice
		</Menu.CheckboxItem>
	{:else if options.item === 'radio'}
		<Menu.RadioGroup onValueChange={act}>
			<Menu.RadioItem value="choice" closeOnSelect={options.closeOnSelect}>Choice</Menu.RadioItem>
		</Menu.RadioGroup>
	{:else if options.item === 'listbox'}
		<ListBox.Root aria-label="List" selectionMode="single" onChange={act}>
			<ListBox.Item id="choice" textValue="Choice">Choice</ListBox.Item>
		</ListBox.Root>
	{:else}
		<Menu.Item closeOnSelect={options.closeOnSelect} onAction={act}>Choice</Menu.Item>
	{/if}
	{#if level === options.depth && options.item !== 'listbox'}
		<Menu.Item>Other</Menu.Item>
	{/if}
{/snippet}

{#snippet root()}
	{#if kind === 'context'}
		<Menu.ContextTrigger data-testid="root-trigger" style="width: 120px"
			>Surface</Menu.ContextTrigger
		>
	{:else}
		<Menu.Trigger data-testid="root-trigger" bind:element={trigger}>Open</Menu.Trigger>
	{/if}
	{#if kind === 'sheet'}
		<Drawer.Root bind:open triggerRef={trigger}>
			<Drawer.Portal>
				<Drawer.Content class={panel} aria-label="Actions" style="background: white">
					<Menu.Content positioning={false}>{@render rows()}</Menu.Content>
				</Drawer.Content>
			</Drawer.Portal>
		</Drawer.Root>
	{:else}
		<Menu.Content class={panel}>{@render rows()}</Menu.Content>
	{/if}
{/snippet}

{#snippet submenu()}
	<Menu.SubmenuTrigger>Level {level}</Menu.SubmenuTrigger>
	<Menu.Content class={panel} positioning={kind !== 'sheet'}>{@render rows()}</Menu.Content>
{/snippet}

{#if level === 0}
	<div
		data-testid="pointer-rest"
		style="position: fixed; top: 0; right: 0; width: 8px; height: 8px"
	></div>
{/if}

{#if level > 0}
	{#if options.controlled?.includes(level)}
		<Menu.SubmenuRoot {open} onOpenChange={handleOpenChange}>{@render submenu()}</Menu.SubmenuRoot>
	{:else}
		<Menu.SubmenuRoot bind:open onOpenChange={handleOpenChange}
			>{@render submenu()}</Menu.SubmenuRoot
		>
	{/if}
{:else if kind === 'menubar'}
	<Menubar.Root aria-label="Application">
		<Menubar.Menu value="file" onOpenChange={handleOpenChange}>
			<Menubar.Trigger data-testid="root-trigger">Open</Menubar.Trigger>
			<Menubar.Content class={panel}>{@render rows()}</Menubar.Content>
		</Menubar.Menu>
	</Menubar.Root>
{:else if options.controlled?.includes(0)}
	<Menu.Root {open} onOpenChange={handleOpenChange}>{@render root()}</Menu.Root>
{:else}
	<Menu.Root bind:open onOpenChange={handleOpenChange}>{@render root()}</Menu.Root>
{/if}

<style>
	:global(.nested-select-motion) {
		transition: opacity 100ms linear;
	}
	:global(.nested-select-motion[data-ending-style]) {
		opacity: 0;
	}
</style>
