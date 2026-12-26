<script lang="ts">
	import { AlertDialog } from '@human-kit/ui';

	let fail = $state(true);
	let deleted = $state(0);

	// The first request fails, to show the error.
	async function remove() {
		await new Promise((resolve) => setTimeout(resolve, 1200));
		if (fail) {
			fail = false;
			throw new Error('The server does not answer. Try again.');
		}
		deleted++;
	}

	const buttonClass =
		'inline-flex h-8 pointer-coarse:h-10 items-center justify-center px-4 text-sm font-medium outline-none transition-colors duration-100 data-pressed:duration-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white';
</script>

<div class="flex flex-col items-center gap-3">
	<AlertDialog.Root>
		{#snippet children({ pending, error })}
			<AlertDialog.Trigger
				class="{buttonClass} bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:bg-neutral-700 data-pressed:bg-neutral-600 dark:hover:bg-neutral-200 dark:data-pressed:bg-neutral-300"
			>
				Delete project
			</AlertDialog.Trigger>
			<AlertDialog.Portal>
				<AlertDialog.Overlay class="project-overlay bg-black/50" />
				<AlertDialog.Content
					class="project-dialog w-full max-w-full self-end border border-neutral-200 bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] outline-none sm:w-100 sm:self-center dark:border-neutral-800 dark:bg-neutral-900"
				>
					<AlertDialog.Title class="text-lg font-semibold text-neutral-900 dark:text-white">
						Delete the project?
					</AlertDialog.Title>
					<AlertDialog.Description class="mt-2 text-sm text-neutral-600 dark:text-neutral-300">
						This removes the project and all of its files. You cannot undo it.
					</AlertDialog.Description>
					<!-- The row stays when it is empty, thus the buttons do not move. -->
					<p role="alert" class="mt-2 min-h-5 text-sm text-red-600 dark:text-red-400">
						{error instanceof Error ? error.message : ''}
					</p>
					<div class="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
						<AlertDialog.Cancel
							class="{buttonClass} border border-neutral-300 text-neutral-900 aria-disabled:opacity-50 dark:border-neutral-700 dark:text-white hover:bg-neutral-50 data-pressed:bg-neutral-100 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700"
						>
							Cancel
						</AlertDialog.Cancel>
						<AlertDialog.Action
							onAction={remove}
							class="{buttonClass} min-w-24 bg-red-600 text-white hover:bg-red-700 data-pressed:bg-red-800"
						>
							{pending ? 'Deleting…' : 'Delete'}
						</AlertDialog.Action>
					</div>
				</AlertDialog.Content>
			</AlertDialog.Portal>
		{/snippet}
	</AlertDialog.Root>
	<output class="text-sm text-neutral-600 dark:text-neutral-300">
		Deleted projects: {deleted}
	</output>
</div>

<style>
	/* A sheet on a phone. The transitions turn back from where they are, and the exit is shorter. */
	:global(.project-dialog),
	:global(.project-overlay) {
		transition: 300ms cubic-bezier(0.32, 0.72, 0, 1);
		transition-property: opacity, translate, scale;
	}

	:global(.project-dialog[data-ending-style]),
	:global(.project-overlay[data-ending-style]) {
		transition-duration: 200ms;
	}

	:global(.project-overlay:is([data-starting-style], [data-ending-style])) {
		opacity: 0;
	}

	:global(.project-dialog:is([data-starting-style], [data-ending-style])) {
		translate: 0 100%;
	}

	/* A panel in the middle of a wide screen, and each screen with reduced motion. */
	@media (min-width: 40rem), (prefers-reduced-motion: reduce) {
		:global(.project-dialog),
		:global(.project-overlay) {
			transition-duration: 200ms;
			transition-timing-function: cubic-bezier(0.23, 1, 0.32, 1);
		}

		:global(.project-dialog[data-ending-style]),
		:global(.project-overlay[data-ending-style]) {
			transition-duration: 120ms;
		}

		:global(.project-dialog:is([data-starting-style], [data-ending-style])) {
			opacity: 0;
			translate: none;
		}
	}

	@media (min-width: 40rem) and (prefers-reduced-motion: no-preference) {
		:global(.project-dialog:is([data-starting-style], [data-ending-style])) {
			scale: 0.97;
		}
	}
</style>
