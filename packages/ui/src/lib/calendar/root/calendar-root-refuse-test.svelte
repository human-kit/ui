<script lang="ts">
	import { Calendar, type CalendarRangeValue } from '../index.js';

	// A parent with a binding that refuses each change.
	let { selectionMode }: { selectionMode: 'single' | 'range' } = $props();
	const first: CalendarRangeValue = { start: '2026-02-10', end: '2026-02-12' };
	let date = $state<string | null | undefined>('2026-02-10');
	let range = $state<CalendarRangeValue | null | undefined>(first);
</script>

{#snippet grid()}
	<Calendar.Grid>
		<Calendar.GridBody>
			{#snippet children(day)}<Calendar.BodyCell date={day} />{/snippet}
		</Calendar.GridBody>
	</Calendar.Grid>
{/snippet}

{#if selectionMode === 'single'}
	<Calendar.Root bind:value={() => date, () => {}} children={grid} />
{:else}
	<Calendar.Root selectionMode="range" bind:value={() => range, () => {}} children={grid} />
{/if}
