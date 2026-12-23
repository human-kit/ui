<script lang="ts">
	import { Command } from '@human-kit/ui';
	import type { CommandItemData } from '@human-kit/ui/command';

	const CITIES =
		'Accra Amsterdam Athens Bangkok Berlin Bogota Cairo Dublin Lagos Lima Lisbon London Madrid Nairobi Oslo Paris Quito Rome Seoul Tokyo Vienna Warsaw'.split(
			' '
		);

	// The search for "x" fails, to show the error.
	async function search(query: string, { signal }: { signal: AbortSignal }) {
		await new Promise((resolve) => setTimeout(resolve, 700));
		signal.throwIfAborted();
		if (query === 'x') throw new Error('offline');
		return CITIES.filter((city) => city.toLowerCase().includes(query.toLowerCase()))
			.slice(0, 5)
			.map((label): CommandItemData => ({ id: label, label }));
	}
</script>

<Command.Root load={search}>
	{#snippet children({ count })}
		<div
			class="w-full max-w-100 border border-neutral-200 text-neutral-900 dark:border-neutral-800 dark:text-white"
		>
			<Command.Input
				aria-label="Search cities"
				placeholder="Search cities"
				class="h-12 w-full border-b border-neutral-200 bg-transparent px-4 text-base outline-none placeholder:text-neutral-500 dark:placeholder:text-neutral-400 dark:border-neutral-800"
			/>
			<div class="relative h-60">
				<Command.List
					class="h-full overflow-y-auto p-1 transition-opacity data-loading:opacity-50 motion-reduce:transition-none"
				>
					{#snippet children(item)}
						<Command.Item
							{item}
							class="flex h-10 cursor-default items-center px-3 text-sm select-none data-focused:bg-neutral-100 dark:data-focused:bg-neutral-800"
						/>
					{/snippet}
				</Command.List>
				<Command.Loading
					class="absolute inset-x-0 text-center text-sm text-neutral-500 dark:text-neutral-400 {count
						? 'bottom-2'
						: 'top-4'}"
				/>
				<Command.Empty
					class="absolute inset-x-0 top-4 text-center text-sm text-neutral-500 dark:text-neutral-400"
				>
					{#snippet children(query)}No city has "{query}" in its name.{/snippet}
				</Command.Empty>
				<Command.Error
					class="absolute inset-x-0 top-4 flex flex-col items-center gap-2 text-sm text-red-600 dark:text-red-400"
				>
					{#snippet children({ retry })}
						The search failed.
						<button
							type="button"
							onclick={retry}
							class="h-8 border border-neutral-300 pointer-coarse:h-10 px-4 text-neutral-900 dark:border-neutral-700 dark:text-white"
						>
							Try again
						</button>
					{/snippet}
				</Command.Error>
			</div>
		</div>
	{/snippet}
</Command.Root>
