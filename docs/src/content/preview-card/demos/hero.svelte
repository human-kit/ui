<script lang="ts">
	import { PreviewCard } from '@human-kit/ui';

	const linkClass =
		'font-medium text-neutral-900 underline decoration-neutral-300 underline-offset-4 outline-none ' +
		'hover:decoration-neutral-900 data-pressed:opacity-60 focus-visible:outline-solid focus-visible:outline-2 ' +
		'focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:text-white ' +
		'dark:decoration-neutral-600 dark:hover:decoration-white dark:focus-visible:outline-white';
	const cardClass =
		'w-72 origin-(--transform-origin) border border-neutral-200 bg-white p-4 text-sm shadow-lg ' +
		'dark:border-neutral-800 dark:bg-neutral-900 ' +
		'transition-opacity duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-safe:transition-[opacity,scale] ' +
		'data-starting-style:opacity-0 motion-safe:data-starting-style:scale-97 ' +
		'data-ending-style:opacity-0 data-ending-style:duration-100 motion-safe:data-ending-style:scale-97 ' +
		'data-instant:transition-none';
</script>

<div class="max-w-sm">
	<p class="text-sm text-neutral-600 dark:text-neutral-300">
		Each overlay of the library goes back to its trigger when it closes. The
		<PreviewCard.Root>
			<PreviewCard.Trigger href="/docs/accessibility" class={linkClass}>
				accessibility guide
			</PreviewCard.Trigger>
			<PreviewCard.Content class={cardClass}>
				<PreviewCard.Arrow
					class="size-2 rotate-45 border-neutral-200 bg-white data-[placement=bottom]:-top-[5px] data-[placement=bottom]:border-t data-[placement=bottom]:border-l data-[placement=top]:-bottom-[5px] data-[placement=top]:border-r data-[placement=top]:border-b dark:border-neutral-800 dark:bg-neutral-900"
				/>
				<p class="font-medium text-neutral-900 dark:text-white">Accessibility</p>
				<p class="mt-1 text-neutral-500 dark:text-neutral-400">
					The keys, the focus and the names that each component gives you, and what stays for your
					page to do.
				</p>
			</PreviewCard.Content>
		</PreviewCard.Root>
		tells you how.
	</p>
	<!-- Only where the finger is the pointer: there, the card does not open. -->
	<p class="hidden mt-3 text-xs text-neutral-500 pointer-coarse:block dark:text-neutral-400">
		On a touch screen, the link opens the page.
	</p>
</div>
