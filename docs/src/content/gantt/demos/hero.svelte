<script lang="ts">
	import { Gantt, LocaleProvider, type GanttScale } from '@human-kit/ui';
	import ZoomIn from '@lucide/svelte/icons/zoom-in';
	import ZoomOut from '@lucide/svelte/icons/zoom-out';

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
	let scale = $state<GanttScale>('day');

	const line = 'border-neutral-200 dark:border-neutral-800';
	const surface = 'bg-white dark:bg-neutral-950';
	// The dates of the drop, above the copy that moves. They stay between the names and the end of the
	// chart, and they take two lines when the dates of a small screen do not have room for one.
	const chip =
		'sticky start-(--gantt-label-width) end-0 block h-fit w-max max-w-[min(8rem,calc(100cqw-var(--gantt-label-width)-0.5rem))] shrink-0 rounded bg-neutral-900 px-1.5 text-xs leading-5 font-medium text-white dark:bg-neutral-100 dark:text-neutral-900';
	const control =
		'inline-flex h-8 pointer-coarse:h-10 min-w-8 pointer-coarse:min-w-10 items-center justify-center px-2 text-sm text-neutral-700 outline-none transition-colors duration-100 data-pressed:duration-0 data-hovered:bg-neutral-100 data-pressed:bg-neutral-200 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-blue-600 data-disabled:opacity-40 dark:text-neutral-200 dark:data-hovered:bg-neutral-800 dark:data-pressed:bg-neutral-700';
	// A grip on the edge of the bar that a finger or a mouse selects. The handle itself is only the
	// place that takes the press: it has no color, and it reaches 0.5rem outside of the bar.
	const grip =
		"after:pointer-events-none after:absolute after:top-1/2 after:hidden after:size-3.5 after:-translate-y-1/2 after:rounded-full after:border-2 after:border-blue-600 after:bg-white after:content-[''] group-data-handles-active:after:block data-[gantt-resize=start]:after:start-px data-[gantt-resize=end]:after:end-px dark:after:bg-neutral-950";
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
			resizeHandle: grip,
			header: `border-b text-xs text-neutral-500 ${surface} ${line}`,
			labelHeader: `flex items-end border-e px-3 pb-1.5 ${surface} ${line}`,
			columnGroup: `border-s px-2 pt-1.5 font-medium ${line}`,
			columnHeader: `border-s pt-1 text-center data-today:font-semibold data-today:text-blue-600 ${line}`,
			row: 'border-t border-neutral-100 data-[index="0"]:border-t-0 dark:border-neutral-900',
			label: `border-e px-1.5 pe-4 text-xs outline-none @xl:pe-6 @xl:text-sm after:absolute after:end-1 after:top-1/2 after:-translate-y-1/2 after:text-neutral-400 data-[offscreen=before]:after:content-['←'] data-[offscreen=after]:after:content-['→'] rtl:after:-scale-x-100  data-focus-visible:ring-2 data-focus-visible:ring-blue-600 data-focus-visible:ring-inset ${surface} ${line}`,
			column:
				'border-s border-neutral-100 data-weekend:bg-neutral-50 dark:border-neutral-900 dark:data-weekend:bg-neutral-900/50',
			link: 'text-neutral-400 data-broken:text-red-600 dark:text-neutral-500',
			now: 'w-px bg-red-600'
		}}
		class="@container [--gantt-row-height:2.25rem] [--gantt-summary-height:0.375rem] pointer-coarse:[--gantt-row-height:2.75rem] w-full border text-sm text-neutral-900 dark:text-neutral-100 {surface} {line}"
	>
		<div class="flex items-center gap-1 border-b p-2 {line}">
			<Gantt.TriggerZoomOut class={control}><ZoomOut class="size-4" /></Gantt.TriggerZoomOut>
			<Gantt.TriggerZoomIn class={control}><ZoomIn class="size-4" /></Gantt.TriggerZoomIn>
			<span class="ms-auto px-2 text-neutral-500 capitalize">{scale}</span>
		</div>

		<!-- The names take a part of the box, and the bars scroll to the side beside them. -->
		<Gantt.Chart
			class="h-[min(24rem,70svh)] [--gantt-indent:0.5rem] [--gantt-label-width:clamp(7rem,42cqw,11rem)] @xl:[--gantt-indent:1rem]"
		>
			{#snippet bar(item)}
				<Gantt.Bar
					{item}
					class="group flex items-center outline-none select-none data-dragging:opacity-40 data-editable:cursor-grab data-focus-visible:ring-2 data-focus-visible:ring-blue-600 data-focus-visible:ring-offset-1 data-pending:animate-pulse data-preview:shadow-lg dark:data-focus-visible:ring-offset-neutral-950 {item.milestone
						? 'before:absolute before:inset-0 before:scale-75 before:rotate-45 before:bg-amber-500 data-pressed:before:bg-amber-700 dark:data-pressed:before:bg-amber-300 data-invalid:before:bg-red-600'
						: item.summary
							? 'bg-neutral-800 data-pressed:bg-neutral-500 dark:bg-neutral-300 dark:data-pressed:bg-neutral-500'
							: 'bg-blue-200 text-xs text-blue-950 data-pressed:bg-blue-300 data-invalid:bg-red-200 dark:bg-blue-900 dark:text-blue-50 dark:data-pressed:bg-blue-800'}"
				>
					{#if !item.summary && !item.milestone}
						<span
							class="absolute inset-y-0 start-0 w-(--gantt-progress) bg-blue-400 group-data-pressed:bg-blue-500 dark:bg-blue-700 dark:group-data-pressed:bg-blue-600"
						></span>
						<span class="sticky start-(--gantt-label-width) truncate px-2">{item.task.title}</span>
					{/if}
					{#if item.preview}
						<!-- The space before the dates lets them go to the left of a copy near the end. -->
						<span class="absolute -start-32 end-0 bottom-full mb-0.5 flex">
							<span class="w-32 shrink-0"></span>
							<span class={chip}>{item.timeText}</span>
						</span>
					{/if}
				</Gantt.Bar>
			{/snippet}
		</Gantt.Chart>
	</Gantt.Root>
</LocaleProvider>
