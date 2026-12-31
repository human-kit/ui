<script lang="ts">
	import { Button, Command } from '@human-kit/ui';
	import type { CommandItemData } from '@human-kit/ui/command';
	import { listRow } from '../../demo-classes.js';

	const CITIES =
		'Accra Amsterdam Athens Bangkok Berlin Bogota Cairo Dublin Lagos Lima Lisbon London Madrid Nairobi Oslo Paris Quito Rome Seoul Tokyo Vienna Warsaw'.split(
			' '
		);

	let chosen = $state('');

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

<div class="flex w-full max-w-100 flex-col gap-3">
	<Command.Root load={search} onAction={(item) => (chosen = item.label)}>
		{#snippet children({ count })}
			<div
				class="border border-neutral-200 text-neutral-900 transition-colors duration-100 focus-within:border-neutral-900 dark:border-neutral-800 dark:text-white dark:focus-within:border-white"
			>
				<Command.Input
					aria-label="Search cities"
					placeholder="Search cities"
					class="h-12 w-full border-b border-neutral-200 bg-transparent px-4 text-base pointer-coarse:text-[16px] outline-none placeholder:text-neutral-500 dark:placeholder:text-neutral-400 dark:border-neutral-800"
				/>
				<div class="relative h-60">
					<Command.List
						class="h-full overflow-y-auto p-1 transition-opacity data-loading:opacity-50 motion-reduce:transition-none"
					>
						{#snippet children(item)}
							<Command.Item
								{item}
								class="flex h-10 cursor-default items-center px-3 {listRow.touch} text-sm data-focused:bg-neutral-100 dark:data-focused:bg-neutral-800 {listRow.press} {listRow.forced}"
							/>
						{/snippet}
					</Command.List>
					<Command.Loading
						class="absolute inset-x-0 text-center text-sm text-neutral-500 dark:text-neutral-400 {count
							? 'bottom-2'
							: 'top-4'}"
					/>
					<Command.Empty
						class="absolute inset-x-0 top-4 px-4 text-center text-sm wrap-anywhere text-neutral-500 dark:text-neutral-400"
					>
						{#snippet children(query)}No city has "{query}" in its name.{/snippet}
					</Command.Empty>
					<Command.Error
						class="absolute inset-x-0 top-4 flex flex-col items-center gap-2 text-sm text-red-600 dark:text-red-400"
					>
						{#snippet children({ retry })}
							The search failed.
							<Button.Root
								onclick={retry}
								class="h-8 border border-neutral-300 pointer-coarse:h-10 px-4 text-neutral-900 outline-none transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:border-neutral-700 dark:text-white dark:focus-visible:outline-white"
							>
								Try again
							</Button.Root>
						{/snippet}
					</Command.Error>
				</div>
			</div>
		{/snippet}
	</Command.Root>
	<output class="text-sm text-neutral-600 dark:text-neutral-300">
		City: {chosen || 'none'}
	</output>
</div>
