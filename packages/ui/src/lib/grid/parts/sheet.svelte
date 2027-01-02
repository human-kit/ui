<!--
	A panel of a module. On a large screen it is a Popover at its anchor. On a phone it is a Drawer: a sheet at the
	bottom, which a swipe closes, as the other sheets of the library.
-->
<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import * as Button from '../../button/index.parts.js';
	import * as Drawer from '../../drawer/index.parts.js';
	import * as Popover from '../../popover/index.parts.js';
	import Icon from '../icon.svelte';
	import { phone } from './phone.js';

	let {
		open,
		anchor,
		title,
		close,
		done = close,
		type = false,
		onclose,
		children,
		...rest
	}: {
		open: boolean;
		anchor: HTMLElement;
		title: string;
		/** The name of the button that closes the panel. */
		close: string;
		/** The text of that button in a sheet, where it has one. */
		done?: string;
		/** The user types here first: a phone then shows its keyboard with the sheet. */
		type?: boolean;
		onclose: () => void;
		children: Snippet;
		[attribute: `data-${string}`]: unknown;
	} = $props();

	const small = phone();
	/** The content gets the focus, and not the button that closes the panel, which is before it. */
	const FIRST = '[data-panel-body] :is(input,textarea,button,[tabindex="0"])';
	const first = untrack(() => (small && !type ? undefined : FIRST));
	const change = (next: boolean) => {
		if (!next) onclose();
	};
</script>

{#if small}
	<Drawer.VirtualKeyboardProvider>
		<Drawer.Root {open} controlledOpen onOpenChange={change} triggerRef={anchor}>
			<Drawer.Portal>
				<Drawer.Overlay class="hkg-sheet-back" />
				<Drawer.Content {...rest} class="hkg-sheet" initialFocus={first}>
					<div class="hkg-sheet-bar"></div>
					<div class="hkg-sheet-head">
						<Drawer.Title class="hkg-title">{title}</Drawer.Title>
						<Drawer.Close class="hkg-btn" data-plain>{done}</Drawer.Close>
					</div>
					<Drawer.Body class="hkg-sheet-body" data-panel-body>{@render children()}</Drawer.Body>
				</Drawer.Content>
			</Drawer.Portal>
		</Drawer.Root>
	</Drawer.VirtualKeyboardProvider>
{:else}
	<!-- An own Root: the grid can be in a popover of the application, and this panel must not join it. -->
	<Popover.Root {open} controlledOpen triggerRef={anchor} onOpenChange={change}>
		<Popover.Content
			{...rest}
			placement="bottom-start"
			class="hkg-panel"
			aria-label={title}
			initialFocus={first}
		>
			<div class="hkg-modal-head">
				<h2 class="hkg-title">{title}</h2>
				<Button.Root class="hkg-btn hkg-icon" data-plain aria-label={close} onclick={onclose}>
					<Icon name="close" />
				</Button.Root>
			</div>
			<div class="hkg-panel-body" data-panel-body>{@render children()}</div>
		</Popover.Content>
	</Popover.Root>
{/if}
