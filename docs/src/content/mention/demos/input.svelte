<script lang="ts">
	import { Mention } from '@human-kit/ui';
	import { listRow, popupList } from '../../demo-classes.js';

	let value = $state('');
	const people = [
		{ id: 'user:42', label: 'Ana Gómez', role: 'Design' },
		{ id: 'user:7', label: 'Bruno Díaz', role: 'Engineering' },
		{ id: 'user:13', label: 'Carla Ruiz', role: 'Product' },
		{ id: 'user:21', label: 'Diego Paz', role: 'Engineering' },
		{ id: 'user:34', label: 'Elena Sol', role: 'Support' }
	];
</script>

<div class="w-full max-w-sm">
	<Mention.Root triggers={[{ char: '@', items: people }]}>
		<Mention.Input
			aria-label="Assign to"
			placeholder="Type @ to mention a person"
			bind:value
			class="h-8 pointer-coarse:h-10 w-full border border-neutral-300 bg-white px-2 text-sm text-neutral-900 outline-none placeholder:text-neutral-500 dark:placeholder:text-neutral-400 focus:border-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white dark:focus:border-white pointer-coarse:text-[16px]"
		/>
		<Mention.Popup
			class="min-w-56 overflow-auto border border-neutral-200 bg-white p-1 text-sm shadow-md dark:border-neutral-800 dark:bg-neutral-900"
		>
			<Mention.Empty class="px-2 py-1 text-neutral-500 pointer-coarse:py-2.5 dark:text-neutral-400">
				No people found
			</Mention.Empty>
			<Mention.List aria-label="People" class={popupList.mention}>
				{#snippet children(person)}
					<Mention.Item
						item={person}
						class="flex cursor-default items-center justify-between gap-3 px-2 py-1 {listRow.touch} text-neutral-900 outline-none data-[focused=true]:bg-neutral-100 {listRow.press} dark:text-white dark:data-[focused=true]:bg-neutral-800 {listRow.forced}"
					>
						{person.label}
						<span class="text-xs text-neutral-500 dark:text-neutral-400">{person.role}</span>
					</Mention.Item>
				{/snippet}
			</Mention.List>
		</Mention.Popup>
	</Mention.Root>
	<p class="mt-3 break-all font-mono text-xs text-neutral-500 dark:text-neutral-400">
		Value: {value || '—'}
	</p>
</div>
