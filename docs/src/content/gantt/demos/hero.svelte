<script lang="ts">
	import { onMount } from 'svelte';
	import { Gantt, LocaleProvider, type GanttScale } from '@human-kit/ui';

	let tasks = $state.raw([
		{ id: 'design', title: 'Design' },
		{
			id: 1,
			parentId: 'design',
			title: 'Research',
			start: '2026-03-02',
			end: '2026-03-06',
			progress: 100
		},
		{
			id: 2,
			parentId: 'design',
			title: 'Wireframes',
			start: '2026-03-09',
			end: '2026-03-12',
			progress: 60
		},
		{ id: 3, parentId: 'design', title: 'Approval', start: '2026-03-13', milestone: true },
		{ id: 'build', title: 'Build' },
		{
			id: 4,
			parentId: 'build',
			title: 'Interface',
			start: '2026-03-16',
			end: '2026-03-24',
			progress: 20
		},
		{
			id: 5,
			parentId: 'build',
			title: 'Server',
			start: '2026-03-16',
			end: '2026-03-20',
			progress: 45
		},
		{
			id: 6,
			parentId: 'build',
			title: 'Tests',
			start: '2026-03-25',
			end: '2026-03-27',
			progress: 0
		},
		{ id: 7, title: 'Launch', start: '2026-03-30', milestone: true }
	]);
	const dependencies = [
		{ from: 1, to: 2 },
		{ from: 2, to: 3 },
		{ from: 3, to: 4 },
		{ from: 3, to: 5 },
		{ from: 4, to: 6 },
		{ from: 5, to: 6 },
		{ from: 6, to: 7 }
	];
	// A phone has room for a week, not for a month of days: the demo starts with the week there.
	let scale = $state<GanttScale>('day');
	onMount(() => {
		if (window.matchMedia('(max-width: 39.99rem)').matches) scale = 'week';
	});

	const line = 'border-neutral-200 dark:border-neutral-800';
	const surface = 'bg-white dark:bg-neutral-950';
	const button =
		'h-8 px-2.5 pointer-coarse:h-10 pointer-coarse:px-3 text-sm outline-none hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-blue-600 aria-disabled:opacity-40 dark:hover:bg-neutral-900';
</script>

<!-- One language for the dates of the demo, not the language of the browser. -->
<LocaleProvider locale="en-US">
	<Gantt.Root
		bind:tasks
		bind:scale
		unitWidth={scale === 'day' ? 28 : undefined}
		{dependencies}
		timeZone="UTC"
		classes={{
			resizeHandle: 'group-data-handles-active:bg-blue-600/40',
			header: `border-b text-xs text-neutral-500 ${surface} ${line}`,
			labelHeader: `flex items-end border-e px-3 pb-1.5 ${surface} ${line}`,
			columnGroup: `border-s px-2 pt-1.5 font-medium ${line}`,
			columnHeader: `border-s pt-1 text-center data-today:font-semibold data-today:text-blue-600 ${line}`,
			row: 'border-t border-neutral-100 data-[index="0"]:border-t-0 dark:border-neutral-900',
			label: `border-e px-1.5 pe-6 outline-none after:absolute after:end-1.5 after:top-1/2 after:-translate-y-1/2 after:text-neutral-400 data-[offscreen=before]:after:content-['←'] data-[offscreen=after]:after:content-['→']  data-focus-visible:ring-2 data-focus-visible:ring-blue-600 data-focus-visible:ring-inset ${surface} ${line}`,
			column:
				'border-s border-neutral-100 data-weekend:bg-neutral-50 dark:border-neutral-900 dark:data-weekend:bg-neutral-900/50',
			link: 'text-neutral-400 data-broken:text-red-600 dark:text-neutral-500',
			now: 'w-px bg-red-600'
		}}
		class="[--gantt-row-height:2.25rem] [--gantt-bar-height:1.375rem] [--gantt-summary-height:0.375rem] w-full border text-sm text-neutral-900 dark:text-neutral-100 {surface} {line}"
	>
		<div class="flex items-center gap-1 border-b p-2 {line}">
			<Gantt.TriggerZoomOut class={button} />
			<Gantt.TriggerZoomIn class={button} />
			<span class="ms-auto px-2 text-neutral-500 capitalize">{scale}</span>
		</div>

		<Gantt.Chart class="h-96 [--gantt-label-width:8rem] sm:[--gantt-label-width:11rem]">
			{#snippet bar(item)}
				<Gantt.Bar
					{item}
					class="group flex items-center outline-none select-none data-dragging:opacity-40 data-editable:cursor-grab data-focus-visible:ring-2 data-focus-visible:ring-blue-600 data-focus-visible:ring-offset-1 data-pending:animate-pulse data-preview:shadow-lg dark:data-focus-visible:ring-offset-neutral-950 {item.milestone
						? 'before:absolute before:inset-0 before:scale-75 before:rotate-45 before:bg-amber-500 data-invalid:before:bg-red-600'
						: item.summary
							? 'bg-neutral-800 dark:bg-neutral-300'
							: 'bg-blue-200 text-xs text-blue-950 data-invalid:bg-red-200 dark:bg-blue-900 dark:text-blue-50'}"
				>
					{#if !item.summary && !item.milestone}
						<span
							class="absolute inset-y-0 start-0 w-(--gantt-progress) bg-blue-400 dark:bg-blue-700"
						></span>
						<span class="sticky start-(--gantt-label-width) truncate px-2">{item.task.title}</span>
					{/if}
				</Gantt.Bar>
			{/snippet}
		</Gantt.Chart>
	</Gantt.Root>
</LocaleProvider>
