<!--
	The filter of one column: conditions with And or Or, a list of values, or the snippet of the application.
	Conditions and a list of values can apply together: a row must pass both.
-->
<script lang="ts">
	import Icon from '../icon.svelte';
	import { onDestroy, untrack } from 'svelte';
	import * as Button from '../../button/index.parts.js';
	import Choice from './choice.svelte';
	import Operand from './operand.svelte';
	import ValueList from './value-list.svelte';
	import type { FilterKit } from './index.js';
	import {
		columnPart,
		complete,
		OPERATORS,
		withColumn,
		type FilterNode,
		type FilterType
	} from './model.js';

	let {
		kit,
		id,
		embedded = false
	}: {
		kit: FilterKit;
		id: string;
		/** `true` in a panel that stays open, which has no "Close". */
		embedded?: boolean;
	} = $props();

	// The panel is new for each grid, so `kit` does not change.
	const col = untrack(() => kit.column(id));
	// svelte-ignore state_referenced_locally
	const words = kit.words();
	// svelte-ignore state_referenced_locally
	const options = kit.options();
	const buttons = options.filterApply === 'button';
	const type: FilterType = col.type;
	const typed = type !== 'set' && type !== 'boolean' && type !== 'custom';
	const operators: readonly string[] = typed
		? ((col.operators as readonly string[] | undefined) ?? OPERATORS[type])
		: [];

	const applied = () => columnPart(kit.model(), col.field);
	/** The filter in the panel. With the buttons, the grid gets it on "Apply". */
	let draft = $state.raw<FilterNode | undefined>(untrack(applied));
	const isList = (p: FilterNode | undefined) => p?.op === 'in' || p?.op === 'notIn';
	const listOf = (p: FilterNode | undefined) => (isList(p) ? p : p?.and?.find(isList));
	/** The part of the conditions, without the list of values. */
	function conditionsOf(p: FilterNode | undefined): FilterNode | undefined {
		if (!p || isList(p)) return undefined;
		if (!p.and?.some(isList)) return p;
		const rest = p.and.filter((c) => !isList(c));
		return rest.length > 1 ? { and: rest } : rest[0];
	}
	function both(conditions: FilterNode | undefined, list: FilterNode | undefined) {
		return conditions && list ? { and: [conditions, list] } : (conditions ?? list);
	}
	let mode = $state<'conditions' | 'values'>(
		untrack(() =>
			type === 'set' || (listOf(draft) && !conditionsOf(draft)) ? 'values' : 'conditions'
		)
	);

	type Row = { key: number; op: string; value: unknown; to: unknown };
	let next = 0;
	const blankRow = (): Row => ({ key: next++, op: operators[0], value: undefined, to: undefined });
	function rowsOf(part: FilterNode | undefined): Row[] {
		const conditions = conditionsOf(part);
		const list = conditions ? (conditions.and ?? conditions.or ?? [conditions]) : [];
		const out = list.map((c): Row => {
			const between = c.op === 'between' ? (c.value as unknown[]) : undefined;
			return {
				key: next++,
				op: c.op!,
				value: between ? between[0] : c.value,
				to: between?.[1]
			};
		});
		return out.length ? out : [blankRow()];
	}
	let rows = $state<Row[]>(untrack(() => rowsOf(draft)));
	let join = $state<'and' | 'or'>(untrack(() => (conditionsOf(draft)?.or ? 'or' : 'and')));
	/** It makes the list again after "Reset". */
	let version = $state(0);

	const noValue = (op: string) => op === 'blank' || op === 'notBlank';
	function fromRows(): FilterNode | undefined {
		const list = rows
			.map((r): FilterNode => ({
				field: col.field,
				op: r.op,
				...(noValue(r.op) ? {} : { value: r.op === 'between' ? [r.value, r.to] : r.value })
			}))
			.filter(complete);
		return both(list.length > 1 ? { [join]: list } : list[0], listOf(draft));
	}

	let wait: ReturnType<typeof setTimeout> | undefined;
	const commit = () => {
		clearTimeout(wait);
		wait = undefined;
		kit.set(withColumn(kit.model(), col.field, draft));
	};
	/** A choice applies at once. Typed text waits until the user stops. */
	function change(part: FilterNode | undefined, typing = false) {
		draft = part;
		if (buttons) return;
		clearTimeout(wait);
		if (typing) wait = setTimeout(commit, options.filterDebounce ?? 200);
		else commit();
	}
	// A text that waits goes to the grid when the panel closes.
	onDestroy(() => {
		if (wait !== undefined) commit();
	});
	function reload() {
		rows = rowsOf(draft);
		join = conditionsOf(draft)?.or ? 'or' : 'and';
		version++;
	}
	function clear() {
		draft = undefined;
		reload();
		commit();
	}
	function reset() {
		draft = applied();
		reload();
	}
	const custom = (element: HTMLElement) => {
		const ctx = () => ({
			id: col.id,
			column: col.definition,
			value: draft,
			set: (node: FilterNode | undefined) => {
				// The column is known, so a condition needs no field.
				const full = (n: FilterNode): FilterNode =>
					n.and
						? { and: n.and.map(full) }
						: n.or
							? { or: n.or.map(full) }
							: { field: col.field, ...n };
				change(node && full(node), true);
			},
			close: () => kit.close()
		});
		const made = untrack(() => col.custom!(element, ctx() as never));
		$effect(() => {
			made.update(ctx() as never);
		});
		return () => made.destroy?.();
	};
	const names = $derived(operators.map((op) => [op, dateName(op)] as const));
	function dateName(op: string) {
		const date: Record<string, string> = {
			'=': 'on',
			'<': 'before',
			'>': 'after',
			'>=': 'from',
			'<=': 'until'
		};
		return words.operators[type === 'date' ? (date[op] ?? op) : op] ?? op;
	}
	const booleans = [
		['any', words.any],
		['true', words.yes],
		['false', words.no],
		['blank', words.operators.blank]
	] as const;
</script>

{#if !embedded}<h2>{words.filterOf(col.name)}</h2>{/if}
{#if typed && (kit.listed(id) || mode === 'values')}
	<div class="hkg-row" role="group" aria-label={words.filterOf(col.name)}>
		{#each ['conditions', 'values'] as const as m (m)}
			{@const on = m === 'values' ? !!listOf(draft) : !!conditionsOf(draft)}
			<Button.Root
				class="hkg-btn hkg-grow"
				aria-pressed={mode === m}
				aria-label={on
					? `${m === 'values' ? words.value : words.condition}, ${words.filtered}`
					: undefined}
				onclick={() => (mode = m)}
				>{m === 'values' ? words.value : words.condition}{#if on}<span aria-hidden="true">
						•</span
					>{/if}</Button.Root
			>
		{/each}
	</div>
{/if}
{#if type === 'custom'}
	<div {@attach custom}></div>
{:else if type === 'boolean'}
	<Choice
		label={words.value}
		value={draft?.op === 'blank' ? 'blank' : draft?.op === '=' ? String(draft.value) : 'any'}
		options={booleans}
		onchange={(v) =>
			change(
				v === 'any'
					? undefined
					: v === 'blank'
						? { field: col.field, op: 'blank' }
						: { field: col.field, op: '=', value: v === 'true' }
			)}
	/>
{:else if mode === 'values'}
	{#key version}
		<ValueList
			{kit}
			{id}
			part={listOf(draft)}
			onpart={(part) => change(both(conditionsOf(draft), part))}
		/>
	{/key}
{:else}
	{#each rows as row, i (row.key)}
		{#if i === 1}
			<div class="hkg-row" role="group" aria-label={words.match}>
				{#each ['and', 'or'] as const as j (j)}
					<Button.Root
						class="hkg-btn"
						aria-pressed={join === j}
						onclick={() => {
							join = j;
							change(fromRows());
						}}>{words[j]}</Button.Root
					>
				{/each}
			</div>
		{/if}
		<div class="hkg-row">
			<Choice
				label={words.condition}
				value={row.op}
				options={names}
				grow
				onchange={(op) => {
					row.op = op;
					change(fromRows());
				}}
			/>
			{#if rows.length > 1}
				<Button.Root
					class="hkg-btn hkg-icon"
					aria-label={words.removeCondition}
					onclick={() => {
						rows.splice(i, 1);
						change(fromRows());
					}}><Icon name="close" /></Button.Root
				>
			{/if}
		</div>
		{#if !noValue(row.op)}
			<div class="hkg-row">
				<Operand
					{type}
					label={row.op === 'between' ? words.from : words.value}
					value={row.value}
					onvalue={(v, typing) => {
						row.value = v;
						change(fromRows(), typing);
					}}
				/>
				{#if row.op === 'between'}
					<Operand
						{type}
						label={words.to}
						value={row.to}
						onvalue={(v, typing) => {
							row.to = v;
							change(fromRows(), typing);
						}}
					/>
				{/if}
			</div>
		{/if}
	{/each}
	{#if rows.length < 5}
		<Button.Root class="hkg-btn" onclick={() => rows.push(blankRow())}
			>{words.addCondition}</Button.Root
		>
	{/if}
{/if}
<div class="hkg-row hkg-end">
	<Button.Root class="hkg-btn" onclick={clear}>{words.clear}</Button.Root>
	{#if buttons}
		<Button.Root class="hkg-btn" onclick={reset}>{words.reset}</Button.Root>
		<Button.Root
			class="hkg-btn"
			data-primary
			onclick={() => {
				commit();
				kit.close();
			}}>{words.apply}</Button.Root
		>
	{:else if !embedded}
		<Button.Root class="hkg-btn" data-primary onclick={() => kit.close()}>{words.close}</Button.Root
		>
	{/if}
</div>
