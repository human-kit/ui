<script lang="ts">
	import { Gantt, LocaleProvider, type GanttTaskChange } from '@human-kit/ui';

	const rows = [
		{ id: 'floor-1', title: 'First floor' },
		{ id: 'r1', parentId: 'floor-1', title: 'Room 101' },
		{ id: 'r2', parentId: 'floor-1', title: 'Room 102' },
		{ id: 'r3', title: 'Terrace' }
	];
	let tasks = $state.raw([
		{
			id: 1,
			rowId: 'r1',
			title: 'Interviews',
			start: '2026-03-09T08:00:00Z',
			end: '2026-03-09T10:30:00Z'
		},
		{
			id: 2,
			rowId: 'r1',
			title: 'Board',
			start: '2026-03-09T10:00:00Z',
			end: '2026-03-09T12:00:00Z'
		},
		{
			id: 3,
			rowId: 'r2',
			title: 'Training',
			start: '2026-03-09T09:00:00Z',
			end: '2026-03-09T13:00:00Z'
		},
		{
			id: 4,
			rowId: 'r3',
			title: 'Lunch',
			start: '2026-03-09T12:00:00Z',
			end: '2026-03-09T14:00:00Z'
		}
	]);

	// A booking needs a room, and not a floor.
	const canChange = ({ rowId }: GanttTaskChange) => rowId !== 'floor-1';

	const line = 'border-neutral-200 dark:border-neutral-800';
	// A grip on the edge of the bar that a finger or a mouse selects. The handle itself is only the
	// place that takes the press: it has no color, and it reaches 0.5rem outside of the bar.
	const grip =
		"after:pointer-events-none after:absolute after:top-1/2 after:hidden after:size-3.5 after:-translate-y-1/2 after:rounded-full after:border-2 after:border-emerald-600 after:bg-white after:content-[''] group-data-handles-active:after:block data-[gantt-resize=start]:after:start-px data-[gantt-resize=end]:after:end-px dark:after:bg-neutral-950";
	const surface = 'bg-white dark:bg-neutral-950';
	// The times of the drop, above the copy that moves. They stay between the names and the end of the
	// chart, and they take more lines when a small screen does not have room for one.
	const chip =
		'sticky start-(--gantt-label-width) end-0 block h-fit w-max max-w-[min(8rem,calc(100cqw-var(--gantt-label-width)-0.5rem))] shrink-0 rounded bg-neutral-900 px-1.5 font-medium text-white @xl:max-w-none dark:bg-neutral-100 dark:text-neutral-900';
</script>

<!-- One language for the dates of the demo, not the language of the browser. -->
<LocaleProvider locale="en-US">
	<Gantt.Root
		bind:tasks
		{rows}
		{canChange}
		scale="hour"
		unitWidth={64}
		timeZone="UTC"
		classes={{
			resizeHandle: grip,
			header: `border-b text-xs text-neutral-500 ${surface} ${line}`,
			labelHeader: `flex items-end border-e px-3 pb-1.5 ${surface} ${line}`,
			columnGroup: `border-s px-2 pt-1.5 font-medium ${line}`,
			columnHeader: `border-s px-1.5 pt-1 ${line}`,
			row: `border-t data-[index="0"]:border-t-0 ${line}`,
			label: `border-e px-1.5 pe-4 text-xs outline-none @xl:pe-6 @xl:text-sm after:absolute after:end-1 after:top-1/2 after:-translate-y-1/2 after:text-neutral-400 data-[offscreen=before]:after:content-['←'] data-[offscreen=after]:after:content-['→'] rtl:after:-scale-x-100  data-focus-visible:ring-2 data-focus-visible:ring-blue-600 data-focus-visible:ring-inset ${surface} ${line}`,
			column: 'border-s border-neutral-100 dark:border-neutral-900',
			now: 'w-px bg-red-600'
		}}
		class="@container [--gantt-row-height:2.125rem] [--gantt-bar-height:1.75rem] pointer-coarse:[--gantt-row-height:2.75rem] w-full border text-sm text-neutral-900 dark:text-neutral-100 {surface} {line}"
	>
		<!-- On a phone the names take less indent and a smaller text, thus a room keeps its whole name. -->
		<Gantt.Chart
			class="[--gantt-indent:0.5rem] [--gantt-label-width:clamp(7rem,40cqw,10rem)] @xl:[--gantt-indent:1rem]"
		>
			{#snippet labelHeader()}Room{/snippet}
			{#snippet bar(item)}
				<Gantt.Bar
					{item}
					class="group border-s-2 border-emerald-600 bg-emerald-100 text-xs leading-7 text-emerald-950 outline-none select-none data-dragging:opacity-40 data-pressed:bg-emerald-200 data-editable:cursor-grab data-focus-visible:ring-2 data-focus-visible:ring-blue-600 data-invalid:border-red-600 data-invalid:bg-red-100 data-invalid:text-red-950 data-preview:shadow-lg dark:bg-emerald-950 dark:text-emerald-100 dark:data-pressed:bg-emerald-900 dark:data-invalid:bg-red-950 dark:data-invalid:text-red-100"
				>
					<div class="sticky start-(--gantt-label-width) w-fit max-w-full truncate px-2">
						{item.task.title}
					</div>
					{#if item.preview}
						<!-- The space before the times lets them go to the left of a copy near the end. -->
						<div class="absolute -start-48 end-0 bottom-full mb-0.5 flex leading-5">
							<div class="w-48 shrink-0"></div>
							<div class={chip}>{item.timeText}</div>
						</div>
					{/if}
				</Gantt.Bar>
			{/snippet}
		</Gantt.Chart>
	</Gantt.Root>
</LocaleProvider>
