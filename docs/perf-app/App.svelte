<script>
	import { Scheduler, LocaleProvider } from '@human-kit/ui';
	const n = Number(new URLSearchParams(location.search).get('n') ?? 40);
	const titles = ['Standup', 'Planning', 'Design review', 'Lunch', 'Interview', 'Retro', 'Sync', 'Demo'];
	// Events over four weeks around 2026-03-11, with starts that overlap.
	let events = $state.raw(Array.from({ length: n }, (_, id) => {
		const day = 2 + (id * 7) % 28;
		const h = 8 + (id * 3) % 9;
		const d = String(day).padStart(2, '0');
		return { id, title: titles[id % titles.length] + ' ' + id, start: `2026-03-${d}T${String(h).padStart(2, '0')}:00:00Z`, end: `2026-03-${d}T${String(h + 1).padStart(2, '0')}:30:00Z` };
	}));
	let view = $state('week');
</script>
<LocaleProvider locale="en-US">
	<div style="width:1100px">
		{#each ['day', 'week', 'month', 'agenda'] as v}
			<button id="go-{v}" onclick={() => (view = v)}>{v}</button>
		{/each}
		<Scheduler.Root bind:events bind:view date="2026-03-11" timeZone="UTC" firstDayOfWeek="mon">
			<Scheduler.Heading />
			<Scheduler.TimeGrid style="height:600px" />
			<Scheduler.MonthGrid style="height:600px" />
			<Scheduler.Agenda />
		</Scheduler.Root>
	</div>
</LocaleProvider>
