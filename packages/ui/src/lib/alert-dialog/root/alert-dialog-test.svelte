<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { AlertDialog } from '../index.js';

	let {
		onAction,
		onSecond,
		content = {},
		named = true,
		focusInput = false,
		trigger = true,
		open = $bindable(),
		triggerRef = $bindable(),
		...props
	}: ComponentProps<typeof AlertDialog.Root> & {
		onAction?: () => unknown;
		onSecond?: () => unknown;
		content?: Omit<ComponentProps<typeof AlertDialog.Content>, 'children'>;
		named?: boolean;
		focusInput?: boolean;
		trigger?: boolean;
	} = $props();

	let input = $state<HTMLInputElement | null>(null);
</script>

<button data-testid="before">Before</button>
<AlertDialog.Root {...props} bind:open bind:triggerRef>
	{#snippet children({ pending, error, close })}
		{#if trigger}<AlertDialog.Trigger>Delete</AlertDialog.Trigger>{/if}
		<AlertDialog.Portal>
			<AlertDialog.Overlay data-testid="overlay" />
			<AlertDialog.Content
				{...content}
				initialFocus={focusInput ? input : undefined}
				data-testid="content"
				style="width: 300px; background: white; color: black"
			>
				{#if named}
					<AlertDialog.Title>Delete the project?</AlertDialog.Title>
					<AlertDialog.Description>You cannot undo this.</AlertDialog.Description>
				{/if}
				{#if focusInput}<input aria-label="Name" bind:this={input} />{/if}
				<div role="alert" data-testid="error">{error ? (error as Error).message : ''}</div>
				{#if onSecond}
					<AlertDialog.Action onAction={onSecond}>Archive</AlertDialog.Action>
				{/if}
				<AlertDialog.Action {onAction}>{pending ? 'Deleting' : 'Confirm'}</AlertDialog.Action>
				<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
				{#if pending}<button onclick={close}>Stop</button>{/if}
			</AlertDialog.Content>
		</AlertDialog.Portal>
	{/snippet}
</AlertDialog.Root>

<style>
	:global(.slow) {
		transition: opacity 300ms;
	}

	/* Long enough for a key to come in the middle of it, on a busy machine too. */
	:global(.slow.slower) {
		transition-duration: 4s;
	}

	:global(.slow[data-exiting]) {
		opacity: 0;
	}

	@starting-style {
		:global(.slow) {
			opacity: 0;
		}
	}
</style>
