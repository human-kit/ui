<script lang="ts">
	import Calendar from '../index.js';

	type Props = { selectionMode?: 'single' | 'range' };

	let { selectionMode = 'single' }: Props = $props();

	// The days arrive later, as from a server. The function stays the same one.
	let booked = $state<string[]>([]);
	const isDateUnavailable = (date: string) => booked.includes(date);
</script>

<button type="button" onclick={() => (booked = ['2026-02-12'])}>Load</button>
<Calendar.Root
	{selectionMode}
	defaultValue={(selectionMode === 'range'
		? { start: '2026-02-01', end: '2026-02-02' }
		: '2026-02-01') as never}
	{isDateUnavailable}
>
	<Calendar.Grid>
		<Calendar.GridBody />
	</Calendar.Grid>
</Calendar.Root>
