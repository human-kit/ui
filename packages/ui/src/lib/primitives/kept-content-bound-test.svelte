<!-- A parent with a binding that puts the first content back after each change of the user. -->
<script lang="ts">
	import { tick } from 'svelte';
	import { Accordion } from '../accordion/index.js';
	import { Calendar, type CalendarRangeValue } from '../calendar/index.js';
	import { ListBox } from '../listbox/index.js';
	import KeptContentTest from './kept-content-test.svelte';

	/* eslint-disable @typescript-eslint/no-explicit-any */
	type Props = {
		part: 'Accordion' | 'Calendar' | 'DataGrid' | 'ListBox' | 'Table';
		prop: string;
		onContext: (context: any) => void;
		onRefuse: () => void;
	};
	let { part, prop, onContext, onRefuse }: Props = $props();

	const names = ['one', 'two'];
	const first: Record<string, () => any> = {
		value: () => ['one'],
		selectedKeys: () => ['one'],
		sortDescriptor: () => ({ column: 'name', direction: 'ascending' }),
		hiddenColumns: () => ['role'],
		columnWidths: () => new Map([['name', 120]])
	};
	const range = (): CalendarRangeValue => ({ start: '2026-02-10', end: '2026-02-12' });
	const EVENTS: Record<string, string> = {
		selectedKeys: 'onSelectionChange',
		sortDescriptor: 'onSortChange',
		hiddenColumns: 'onHiddenColumnsChange',
		columnWidths: 'onColumnWidthsChange'
	};

	// svelte-ignore state_referenced_locally
	let value = $state.raw<any>(first[prop]());
	let dates = $state.raw<CalendarRangeValue | null | undefined>(range());
	function refuse() {
		onRefuse();
		value = first[prop]();
	}
	// The calendar writes the binding after `onChange`, thus the old value must come after that.
	async function refuseLater() {
		onRefuse();
		await tick();
		dates = range();
	}
	// A getter and a setter: Svelte makes the same from `bind:`.
	const bound = $derived(
		Object.defineProperty({ [EVENTS[prop]]: refuse } as Record<string, unknown>, prop, {
			enumerable: true,
			get: () => value,
			set(next) {
				value = next;
			}
		})
	);
</script>

{#if part === 'Accordion'}
	<Accordion.Root bind:value onChange={refuse}>
		{#each names as name (name)}
			<Accordion.Item value={name}>
				<Accordion.Header><Accordion.Trigger>{name}</Accordion.Trigger></Accordion.Header>
				<Accordion.Panel>Panel {name}</Accordion.Panel>
			</Accordion.Item>
		{/each}
	</Accordion.Root>
{:else if part === 'Calendar'}
	<Calendar.Root selectionMode="range" bind:value={dates} onChange={refuseLater}>
		<Calendar.Grid>
			<Calendar.GridBody>
				{#snippet children(date)}<Calendar.BodyCell {date} />{/snippet}
			</Calendar.GridBody>
		</Calendar.Grid>
	</Calendar.Root>
{:else if part === 'ListBox'}
	<ListBox.Root aria-label="Names" bind:value onChange={refuse}>
		{#each names as name (name)}<ListBox.Item id={name}>{name}</ListBox.Item>{/each}
	</ListBox.Root>
{:else}
	<KeptContentTest table={part} more={bound} {onContext} />
{/if}
