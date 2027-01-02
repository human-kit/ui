<script lang="ts">
	import { Menu } from '../index.js';

	type Props = {
		/** The place of the root trigger. */
		triggerStyle?: string;
		first?: 'item' | 'label' | 'separator';
		placement?: 'right-start' | 'right-end' | 'left-start';
		offset?: number;
		items?: number;
		/** Opens the root menu from a surface, with a right click. */
		surface?: boolean;
		/** The direction of the element around the root trigger. */
		dir?: 'ltr' | 'rtl';
		/** A submenu in the submenu. */
		nested?: boolean;
		class?: string;
		/** The inline styles of the submenu. */
		style?: string;
		onOpenChange?: (open: boolean) => void;
	};

	let {
		triggerStyle = 'left: 100px; top: 100px',
		first = 'item',
		placement,
		offset,
		items = 3,
		surface = false,
		dir,
		nested = false,
		class: className = '',
		style,
		onOpenChange
	}: Props = $props();
</script>

<Menu.Root>
	<div {dir}>
		{#if surface}
			<Menu.ContextTrigger data-testid="surface" style="position: fixed; {triggerStyle}">
				Right click
			</Menu.ContextTrigger>
		{:else}
			<Menu.Trigger style="position: fixed; {triggerStyle}">Open</Menu.Trigger>
		{/if}
	</div>
	<Menu.Content class="position-panel" data-testid="parent">
		<Menu.Item class="position-row">Cut</Menu.Item>
		<Menu.SubmenuRoot {onOpenChange}>
			<Menu.SubmenuTrigger class="position-row" data-testid="row">Share</Menu.SubmenuTrigger>
			<Menu.Content
				class="position-panel position-child {className}"
				data-testid="child"
				{placement}
				{offset}
				{style}
			>
				{#if first === 'separator'}<Menu.Separator class="position-line" />{/if}
				<Menu.Group>
					{#if first === 'label'}<Menu.GroupLabel class="position-row">
							Send to
						</Menu.GroupLabel>{/if}
					{#each { length: items }, index (index)}
						<Menu.Item class="position-row">Person {index}</Menu.Item>
					{/each}
				</Menu.Group>
				{#if nested}
					<Menu.SubmenuRoot>
						<Menu.SubmenuTrigger class="position-row" data-testid="row-2">More</Menu.SubmenuTrigger>
						<Menu.Content class="position-panel" data-testid="child-2">
							<Menu.Item class="position-row">Team</Menu.Item>
							<Menu.Item class="position-row">Group</Menu.Item>
						</Menu.Content>
					</Menu.SubmenuRoot>
					<Menu.Item class="position-row">Settings</Menu.Item>
				{/if}
			</Menu.Content>
		</Menu.SubmenuRoot>
		<Menu.Item class="position-row">Copy</Menu.Item>
		<Menu.Item class="position-row">Rename</Menu.Item>
		<Menu.Separator class="position-line" />
		<Menu.Item class="position-row">Archive</Menu.Item>
		<Menu.Item class="position-row">Delete</Menu.Item>
	</Menu.Content>
</Menu.Root>

<style>
	:global(.position-panel) {
		box-sizing: border-box;
		width: 180px;
		padding: 6px 4px 9px;
		border: 2px solid gray;
		background: white;
	}
	:global(.position-row) {
		height: 30px;
	}
	:global(.position-line) {
		height: 1px;
		background: gray;
	}
	:global(.position-narrow) {
		width: 110px;
	}
	:global(.position-content-box) {
		box-sizing: content-box;
	}
	/* The end of the panel falls in the middle of a row of the parent. */
	:global(.position-short) {
		padding-bottom: 20px;
	}
</style>
