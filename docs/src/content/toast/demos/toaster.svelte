<script lang="ts">
	import XIcon from '@lucide/svelte/icons/x';
	import type { Snippet } from 'svelte';
	import { Toast } from '@human-kit/ui';
	import type { ToastItem } from '@human-kit/ui';

	let { children }: { children: Snippet } = $props();

	// The data that a toast of this app can have. A toast with an action has a button for it.
	type AppToast = ToastItem<{ action?: { label: string; onclick: () => void } }>;
</script>

<!-- One provider and one viewport for the app: put it around the content of the layout. Two
     viewports at one corner draw their toasts on top of each other. The toasts stack in the
     corner, and they spread out while the pointer rests on them, while the focus is in them, or
     after a tap on them. A toast with an anchor is out of the stack. -->
<Toast.Provider>
	{@render children()}
	<Toast.Viewport class="toast-viewport">
		{#snippet children(toast)}
			{@const action = (toast as AppToast).data?.action}
			{#if toast.anchor}
				<Toast.Positioner {toast}>
					<Toast.Root {toast} swipeDirection={[]} class="anchored-toast">
						<Toast.Content>
							<Toast.Title class="text-sm text-neutral-900 dark:text-white" />
						</Toast.Content>
					</Toast.Root>
				</Toast.Positioner>
			{:else}
				<Toast.Root {toast} class="toast">
					<Toast.Content class="toast-content flex-1">
						<Toast.Title class="text-sm font-medium text-neutral-900 dark:text-white" />
						<Toast.Description class="text-sm text-neutral-600 dark:text-neutral-400" />
					</Toast.Content>
					{#if action}
						<!-- The action closes the toast on the press: the offer is taken. -->
						<Toast.Action
							onclick={action.onclick}
							class="text-sm font-medium text-neutral-900 underline outline-none transition-[color,opacity] duration-100 data-pressed:opacity-60 data-pressed:duration-0 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-neutral-900 dark:text-white dark:data-[focus-visible=true]:outline-white"
						>
							{action.label}
						</Toast.Action>
					{/if}
					<Toast.Close
						aria-label="Close"
						class="-my-0.5 -me-2 inline-flex size-6 shrink-0 items-center justify-center text-neutral-500 outline-none transition-[color,opacity] duration-100 data-pressed:opacity-60 data-pressed:duration-0 hover:text-neutral-900 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-neutral-900 dark:hover:text-white dark:data-[focus-visible=true]:outline-white"
					>
						<XIcon class="size-4" />
					</Toast.Close>
				</Toast.Root>
			{/if}
		{/snippet}
	</Toast.Viewport>
</Toast.Provider>

<style>
	:global(.toast-viewport) {
		position: fixed;
		inset-block-end: 1rem;
		inset-inline-end: 1rem;
		z-index: 100;
		width: 20rem;
		max-width: calc(100vw - 2rem);
		height: var(--toast-frontmost-height, 0px);
		outline: none;
	}

	/* The place in the stack is one variable, thus the exit and the swipe keep it. */
	:global(.toast) {
		--toast-y: calc(var(--toast-swipe-movement-y) - var(--toast-index) * 12px);
		--toast-scale: calc(1 - var(--toast-index) * 0.05);
		position: absolute;
		inset-block-end: 0;
		inset-inline-end: 0;
		width: 100%;
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
		padding: 0.75rem 1rem;
		border: 1px solid var(--color-neutral-200);
		background: white;
		box-shadow: 0 8px 24px rgb(0 0 0 / 0.12);
		outline: none;
		transform: translateX(var(--toast-swipe-movement-x)) translateY(var(--toast-y))
			scale(var(--toast-scale));
		transform-origin: bottom center;
		translate: 0 0;
		transition:
			transform 0.2s cubic-bezier(0.23, 1, 0.32, 1),
			opacity 0.15s;
		z-index: calc(1000 - var(--toast-index));
	}

	/* A bridge over the gap under each toast: the pointer crosses from one toast to the next
	   without a leave of the viewport, which would close the stack. */
	:global(.toast::after) {
		content: '';
		position: absolute;
		inset-inline: 0;
		inset-block-start: 100%;
		height: 8px;
	}

	:global(.dark .toast) {
		border-color: var(--color-neutral-800);
		background: var(--color-neutral-900);
	}

	/* The toasts behind the front one take its height while the stack is collapsed. A toast on
	   its way out is none of them: it shows what it said until it is gone. */
	:global(.toast:not([data-front]):not([data-expanded]):not([data-ending])) {
		height: var(--toast-frontmost-height);
		overflow: hidden;
	}

	:global(.toast-content) {
		transition: opacity 0.15s;
	}

	:global(.toast:not([data-front]):not([data-expanded]):not([data-ending]) .toast-content) {
		opacity: 0;
	}

	/* While a swipe moves the front toast aside, the ones behind show their text: the next one
	   is in view, and an empty card there reads as a fault. */
	:global(.toast-viewport:has(.toast[data-front][data-swiping]) .toast .toast-content) {
		opacity: 1;
	}

	:global(.toast[data-expanded]) {
		--toast-y: calc(
			var(--toast-swipe-movement-y) - var(--toast-offset-y) - var(--toast-index) * 8px
		);
		--toast-scale: 1;
	}

	:global(.toast[data-swiping]) {
		transition: none;
	}

	/* The enter is an animation, because `data-entering` stays on for the whole motion: a
	   transition would sit still in the start state. It moves `translate`, not `transform`, thus
	   the place in the stack stays with the transition. A toast that comes in while the next one
	   arrives is pushed back, and it slides back while it rises. The exit is a transition:
	   `data-exiting` is the end state, and the motion runs from where the toast is. The toast
	   keeps its place in the stack through the exit, and it sinks from there. */
	:global(.toast[data-entering]) {
		animation: toast-in 0.2s cubic-bezier(0.23, 1, 0.32, 1);
	}

	:global(.toast[data-exiting]) {
		transition-duration: 0.15s;
		opacity: 0;
		transform: translateX(var(--toast-swipe-movement-x)) translateY(calc(var(--toast-y) + 1rem))
			scale(var(--toast-scale));
	}

	@keyframes toast-in {
		from {
			opacity: 0;
			translate: 0 1rem;
		}
	}

	:global(.toast[data-swipe-dismissed][data-swipe-direction='right']) {
		transform: translateX(calc(var(--toast-swipe-movement-x) + 100%)) translateY(var(--toast-y))
			scale(var(--toast-scale));
	}

	:global(.toast[data-swipe-dismissed][data-swipe-direction='bottom']) {
		transform: translateX(var(--toast-swipe-movement-x)) translateY(calc(var(--toast-y) + 100%))
			scale(var(--toast-scale));
	}

	:global(.toast:focus-visible),
	:global(.anchored-toast:focus-visible) {
		outline: 2px solid var(--color-neutral-900);
		outline-offset: 2px;
	}

	:global(.dark .toast:focus-visible),
	:global(.dark .anchored-toast:focus-visible) {
		outline-color: white;
	}

	:global(.toast[data-limited]) {
		visibility: hidden;
	}

	:global(.anchored-toast) {
		padding: 0.375rem 0.75rem;
		border: 1px solid var(--color-neutral-200);
		background: white;
		box-shadow: 0 8px 24px rgb(0 0 0 / 0.12);
		outline: none;
		transition:
			opacity 0.15s,
			transform 0.15s cubic-bezier(0.23, 1, 0.32, 1);
	}

	:global(.dark .anchored-toast) {
		border-color: var(--color-neutral-800);
		background: var(--color-neutral-900);
	}

	:global(.anchored-toast[data-entering]) {
		animation: anchored-toast-in 0.2s cubic-bezier(0.23, 1, 0.32, 1);
	}

	:global(.anchored-toast[data-exiting]) {
		opacity: 0;
		transform: translateY(4px);
	}

	@keyframes anchored-toast-in {
		from {
			opacity: 0;
			translate: 0 4px;
		}
	}

	/* The enter rule is more specific than `.toast`: the reduced motion names it too. */
	@media (prefers-reduced-motion: reduce) {
		:global(.toast),
		:global(.toast[data-entering]),
		:global(.anchored-toast),
		:global(.anchored-toast[data-entering]) {
			transition-duration: 0.01s;
			animation-duration: 0.01s;
		}
	}
</style>
