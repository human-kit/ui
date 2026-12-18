<script lang="ts">
	import { tick } from 'svelte';
	import GripVertical from '@lucide/svelte/icons/grip-vertical';
	import CheckIcon from '@lucide/svelte/icons/check';
	import { Checkbox, Sortable } from '@human-kit/ui';

	const uid = $props.id();

	let root: HTMLDivElement | null = $state(null);

	let fields = $state([
		{ id: 'name', label: 'Name', visible: true },
		{ id: 'email', label: 'Email', visible: true },
		{ id: 'phone', label: 'Phone', visible: false },
		{ id: 'company', label: 'Company', visible: true }
	]);

	// The other items make room with `--sortable-shift`. In a keyboard drag the item goes to its
	// target with `--sortable-drag-x` and `--sortable-drag-y`. The transition is on only during
	// a drag: at the drop the shifts go away at once, and `slide` animates the change. With the
	// overlay, the item of a pointer drag is a placeholder: it stays at its place, hidden.
	const motion =
		'translate-y-(--sortable-shift) data-[dragging=true]:translate-x-(--sortable-drag-x) ' +
		'data-[dragging=true]:translate-y-(--sortable-drag-y) in-data-[dragging=true]:transition-[translate] ' +
		'in-data-[dragging=true]:duration-150 motion-reduce:transition-none data-[dragging=true]:z-10 ' +
		'data-[dragging=true]:shadow-md data-[placeholder=true]:opacity-0 ' +
		'data-[placeholder=true]:translate-none!';

	// The library moves nothing. During a drag the items move by `--sortable-shift`, with a
	// transition only while the root shows `data-dragging`. At the drop the order changes and
	// the shifts go away in the same frame, thus a shifted item is already at its new place.
	// `onDragEnd` comes before that change: it reads where each item is on the screen, and after
	// `tick()` it slides each item from there. A cancel slides the items back the same way.
	async function slide({
		itemId,
		dropRect
	}: {
		itemId: string | number;
		dropRect: DOMRect | null;
	}) {
		if (!root || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const container = root;
		const items = () => [...container.querySelectorAll<HTMLElement>('[data-flip]')];
		const before: Record<string, DOMRect> = {};
		for (const node of items()) before[node.dataset.flip ?? ''] = node.getBoundingClientRect();
		// The overlay, or the item, where the drag ended.
		if (dropRect) before[String(itemId)] = dropRect;
		await tick();
		for (const node of items()) {
			const from = before[node.dataset.flip ?? ''];
			if (!from) continue;
			const to = node.getBoundingClientRect();
			const dx = from.left - to.left;
			const dy = from.top - to.top;
			if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
			node.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
				duration: 200,
				easing: 'cubic-bezier(0.2, 0, 0, 1)'
			});
		}
	}
</script>

<Sortable.Root bind:element={root} onDragEnd={slide} class="w-full max-w-xs">
	<Sortable.List id="fields" label="Form fields" bind:items={fields} class="flex flex-col gap-2">
		{#each fields as field (field.id)}
			<Sortable.Item
				id={field.id}
				label={field.label}
				data-flip={field.id}
				class="flex h-11 items-center gap-2 rounded-md border border-neutral-200 bg-white pr-3 text-sm text-neutral-800 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 {motion}"
			>
				<Sortable.Handle
					class="flex h-full w-8 cursor-grab items-center justify-center rounded-l-md text-neutral-400 outline-none hover:text-neutral-700 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-neutral-900 dark:hover:text-neutral-200 dark:data-[focus-visible=true]:outline-white"
				>
					<GripVertical class="size-4" aria-hidden="true" />
				</Sortable.Handle>
				<div class="flex flex-1 items-center justify-between gap-2">
					<label for="{uid}-{field.id}" class="flex-1 cursor-pointer select-none"
						>{field.label}</label
					>
					<Checkbox.Root
						id={`${uid}-${field.id}`}
						checked={field.visible}
						onCheckedChange={(next) => (field.visible = next)}
						class="touch-target inline-flex size-4 shrink-0 items-center justify-center border border-neutral-300 bg-white text-white outline-none transition-colors data-[checked=true]:border-neutral-900 data-[checked=true]:bg-neutral-900 data-[focus-visible=true]:outline-solid data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-offset-2 data-[focus-visible=true]:outline-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-900 dark:data-[checked=true]:border-white dark:data-[checked=true]:bg-white dark:data-[focus-visible=true]:outline-white"
					>
						<Checkbox.Indicator class="contents">
							<CheckIcon class="size-3" />
						</Checkbox.Indicator>
					</Checkbox.Root>
				</div>
			</Sortable.Item>
		{/each}
	</Sortable.List>
	<Sortable.Overlay
		class="flex cursor-grabbing items-center gap-2 rounded-md border border-neutral-300 bg-white pr-3 text-sm text-neutral-800 shadow-lg dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
	>
		{#snippet children({ itemId })}
			{@const field = fields.find((entry) => entry.id === itemId)}
			<span
				class="flex h-full w-8 items-center justify-center text-neutral-700 dark:text-neutral-200"
			>
				<GripVertical class="size-4" aria-hidden="true" />
			</span>
			<span class="flex flex-1 items-center justify-between gap-2">
				{field?.label}
				<span
					aria-hidden="true"
					data-checked={field?.visible ? 'true' : undefined}
					class="inline-flex size-4 shrink-0 items-center justify-center border border-neutral-300 bg-white text-white data-[checked=true]:border-neutral-900 data-[checked=true]:bg-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-900 dark:data-[checked=true]:border-white dark:data-[checked=true]:bg-white"
				>
					{#if field?.visible}<CheckIcon class="size-3" />{/if}
				</span>
			</span>
		{/snippet}
	</Sortable.Overlay>
</Sortable.Root>
