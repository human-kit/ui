<script lang="ts">
	import { PreviewCard } from '@human-kit/ui';

	const linkClass =
		'font-medium text-neutral-900 underline decoration-neutral-300 underline-offset-4 outline-none ' +
		'hover:decoration-neutral-900 active:opacity-60 focus-visible:outline-solid focus-visible:outline-2 ' +
		'focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:text-white ' +
		'dark:decoration-neutral-600 dark:hover:decoration-white dark:focus-visible:outline-white';
</script>

<p class="mt-0 max-w-sm text-sm text-neutral-600 dark:text-neutral-300">
	Each overlay of the library goes back to its trigger when it closes. The
	<PreviewCard.Root>
		<PreviewCard.Trigger href="/docs/accessibility" class={linkClass}>
			accessibility guide
		</PreviewCard.Trigger>
		<PreviewCard.Content
			class="preview-card w-72 border border-neutral-200 bg-white p-4 text-sm shadow-lg dark:border-neutral-800 dark:bg-neutral-900"
		>
			<PreviewCard.Arrow
				class="size-2 rotate-45 border-neutral-200 bg-white data-[placement=bottom]:-top-[5px] data-[placement=bottom]:border-t data-[placement=bottom]:border-l data-[placement=top]:-bottom-[5px] data-[placement=top]:border-r data-[placement=top]:border-b dark:border-neutral-800 dark:bg-neutral-900"
			/>
			<p class="mt-0 font-medium text-neutral-900 dark:text-white">Accessibility</p>
			<p class="mt-1 text-neutral-500 dark:text-neutral-400">
				The keys, the focus and the names that each component gives you, and what stays for your
				page to do.
			</p>
		</PreviewCard.Content>
	</PreviewCard.Root>
	tells you how.
</p>

<style>
	:global(.preview-card) {
		transform-origin: var(--transform-origin);
	}
	:global(.preview-card[data-entering]) {
		animation: preview-card-in 0.15s cubic-bezier(0.23, 1, 0.32, 1);
	}
	:global(.preview-card[data-exiting]) {
		animation: preview-card-out 0.1s ease-out forwards;
	}

	@keyframes -global-preview-card-in {
		from {
			opacity: 0;
			transform: scale(0.97);
		}
	}

	@keyframes -global-preview-card-out {
		to {
			opacity: 0;
			transform: scale(0.98);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		:global(.preview-card) {
			animation: none !important;
		}
	}
</style>
