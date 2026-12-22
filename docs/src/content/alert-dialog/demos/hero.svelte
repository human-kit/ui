<script lang="ts">
	import { AlertDialog } from '@human-kit/ui';

	let fail = $state(true);

	// The first request fails, to show the error.
	async function remove() {
		await new Promise((resolve) => setTimeout(resolve, 1200));
		if (fail) {
			fail = false;
			throw new Error('The server does not answer. Try again.');
		}
	}

	const buttonClass =
		'inline-flex h-10 items-center justify-center px-4 text-sm font-medium outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 aria-disabled:opacity-50 dark:focus-visible:outline-white';
</script>

<AlertDialog.Root>
	{#snippet children({ pending, error })}
		<AlertDialog.Trigger
			class="{buttonClass} bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
		>
			Delete project
		</AlertDialog.Trigger>
		<AlertDialog.Portal>
			<AlertDialog.Overlay class="bg-black/50" />
			<AlertDialog.Content
				class="w-full max-w-full self-end border border-neutral-200 bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] outline-none sm:w-100 sm:self-center dark:border-neutral-800 dark:bg-neutral-900"
			>
				<AlertDialog.Title class="text-lg font-semibold text-neutral-900 dark:text-white">
					Delete the project?
				</AlertDialog.Title>
				<AlertDialog.Description class="mt-2 text-sm text-neutral-600 dark:text-neutral-300">
					This removes the project and all of its files. You cannot undo it.
				</AlertDialog.Description>
				<p role="alert" class="mt-2 text-sm text-red-600 dark:text-red-400">
					{error instanceof Error ? error.message : ''}
				</p>
				<div class="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
					<AlertDialog.Cancel
						class="{buttonClass} border border-neutral-300 text-neutral-900 dark:border-neutral-700 dark:text-white"
					>
						Cancel
					</AlertDialog.Cancel>
					<AlertDialog.Action onAction={remove} class="{buttonClass} bg-red-600 text-white">
						{pending ? 'Deleting…' : 'Delete'}
					</AlertDialog.Action>
				</div>
			</AlertDialog.Content>
		</AlertDialog.Portal>
	{/snippet}
</AlertDialog.Root>
