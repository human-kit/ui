<script lang="ts">
	import { Mention } from '@human-kit/ui';
	import { listRow, popupList } from '../../demo-classes.js';

	const people = [
		{ id: 'user:42', label: 'Ana Gómez', role: 'Design' },
		{ id: 'user:7', label: 'Bruno Díaz', role: 'Engineering' },
		{ id: 'user:13', label: 'Carla Ruiz', role: 'Product' },
		{ id: 'user:21', label: 'Diego Paz', role: 'Engineering' },
		{ id: 'user:34', label: 'Elena Sol', role: 'Support' }
	];

	// The search ignores the letter case and the accents: `gomez` finds `Gómez`.
	const fold = (text: string) =>
		text
			.normalize('NFD')
			.replace(/\p{Diacritic}/gu, '')
			.toLowerCase();

	// A fake server: it answers after a delay, and the delay changes with each query. A late answer
	// to an old query comes after the answer to a new one, and the component ignores it.
	function search(query: string, { signal }: { signal: AbortSignal }) {
		return new Promise<typeof people>((resolve, reject) => {
			const timer = setTimeout(
				() => {
					const needle = fold(query);
					resolve(people.filter((person) => fold(person.label).includes(needle)));
				},
				300 + Math.random() * 500
			);
			signal.addEventListener('abort', () => {
				clearTimeout(timer);
				reject(new DOMException('Aborted', 'AbortError'));
			});
		});
	}
</script>

<div class="w-full max-w-sm">
	<Mention.Root triggers={[{ char: '@', items: search }]} debounce={200}>
		<Mention.Textarea
			aria-label="Reply"
			placeholder="Type @ and a name"
			rows={3}
			class="block w-full resize-none border border-neutral-300 bg-white px-2 py-1.5 text-sm text-neutral-900 outline-none placeholder:text-neutral-500 dark:placeholder:text-neutral-400 focus:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:focus:border-white pointer-coarse:text-[16px]"
		/>
		<Mention.Popup
			class="min-w-56 overflow-auto border border-neutral-200 bg-white p-1 text-sm shadow-md dark:border-neutral-800 dark:bg-neutral-900 data-[loading]:opacity-80"
		>
			<Mention.Loading
				class="px-2 py-1 text-neutral-500 pointer-coarse:py-2.5 dark:text-neutral-400"
			>
				Searching…
			</Mention.Loading>
			<Mention.Empty class="px-2 py-1 text-neutral-500 pointer-coarse:py-2.5 dark:text-neutral-400">
				{#snippet children(query)}
					{query ? `No one matches “${query}”` : 'Type a name'}
				{/snippet}
			</Mention.Empty>
			<Mention.List aria-label="People" class={popupList.mention}>
				{#snippet children(person)}
					<Mention.Item
						item={person}
						class="flex cursor-default items-center justify-between gap-3 px-2 py-1 {listRow.touch} text-neutral-900 outline-none data-[focused=true]:bg-neutral-100 {listRow.press} dark:text-white dark:data-[focused=true]:bg-neutral-800 {listRow.forced}"
					>
						{person.label}
					</Mention.Item>
				{/snippet}
			</Mention.List>
		</Mention.Popup>
	</Mention.Root>
</div>
