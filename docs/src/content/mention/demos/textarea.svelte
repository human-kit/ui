<script lang="ts">
	import { Mention, type MentionRange } from '@human-kit/ui';
	import { listRow, popupList } from '../../demo-classes.js';

	let value = $state('Ask @[Ana Gómez](user:42) about #[release](topic:release) ');
	let ranges = $state<MentionRange[]>([]);

	const fieldClass =
		'block min-h-28 w-full resize-none border border-neutral-300 px-2 py-1.5 text-sm pointer-coarse:text-[16px] leading-6 outline-none focus:border-neutral-900 dark:border-neutral-700 dark:focus:border-white';
	const people = [
		{ id: 'user:42', label: 'Ana Gómez', role: 'Design' },
		{ id: 'user:7', label: 'Bruno Díaz', role: 'Engineering' },
		{ id: 'user:13', label: 'Carla Ruiz', role: 'Product' },
		{ id: 'user:21', label: 'Diego Paz', role: 'Engineering' },
		{ id: 'user:34', label: 'Elena Sol', role: 'Support' }
	];
	const topics = [
		{ id: 'topic:design', label: 'design' },
		{ id: 'topic:release', label: 'release' },
		{ id: 'topic:research', label: 'research' }
	];
</script>

<div class="w-full max-w-md">
	<Mention.Root
		triggers={[
			{ char: '@', items: people },
			{ char: '#', items: topics }
		]}
	>
		<!-- An isolated wrapper: the layer goes behind the transparent field, above the background. -->
		<div class="relative isolate bg-white dark:bg-neutral-900">
			<Mention.Textarea
				aria-label="Comment"
				bind:value
				atomicDelete
				onValueChange={(_, details) => (ranges = details.ranges)}
				class="{fieldClass} bg-transparent text-neutral-900 dark:text-white"
			/>
			<!-- The text of the layer is transparent: only the backgrounds of the tokens show. It has
			     the classes of the field, thus the server HTML can show the tokens in their place. -->
			<Mention.Highlight
				matchesField
				class="{fieldClass} pointer-events-none absolute inset-0 -z-10 text-transparent [&_[data-mention-token]]:rounded-sm [&_[data-trigger='#']]:bg-emerald-100 [&_[data-trigger='@']]:bg-sky-100 dark:[&_[data-trigger='#']]:bg-emerald-950 dark:[&_[data-trigger='@']]:bg-sky-950"
			/>
		</div>
		<Mention.Popup
			class="min-w-56 overflow-auto border border-neutral-200 bg-white p-1 text-sm shadow-md dark:border-neutral-800 dark:bg-neutral-900"
		>
			<Mention.Empty class="px-2 py-1 text-neutral-500 pointer-coarse:py-2.5 dark:text-neutral-400">
				No match
			</Mention.Empty>
			<Mention.List aria-label="Suggestions" class={popupList.mention}>
				{#snippet children(item)}
					<Mention.Item
						{item}
						class="flex cursor-default items-center justify-between gap-3 px-2 py-1 {listRow.touch} text-neutral-900 outline-none data-[focused=true]:bg-neutral-100 {listRow.press} dark:text-white dark:data-[focused=true]:bg-neutral-800 {listRow.forced}"
					>
						{item.label}
					</Mention.Item>
				{/snippet}
			</Mention.List>
		</Mention.Popup>
	</Mention.Root>
	<p class="mt-3 break-all font-mono text-xs text-neutral-500 dark:text-neutral-400">
		Value: {value}
	</p>
	{#if ranges.length > 0}
		<p class="mt-1 font-mono text-xs text-neutral-500 dark:text-neutral-400">
			Ranges: {ranges.map((range) => `${range.start}–${range.end}`).join(', ')}
		</p>
	{/if}
</div>
