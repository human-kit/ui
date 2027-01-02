<!-- The filter builder: groups with And, Or and Not. Each column gives only the operators of its type. -->
<script lang="ts">
	import Icon from '../icon.svelte';
	import { onDestroy, tick, untrack } from 'svelte';
	import * as Button from '../../button/index.parts.js';
	import Input from '../../input/input.svelte';
	import * as Toggle from '../../toggle/index.parts.js';
	import Choice from '../parts/choice.svelte';
	import Operand from './operand.svelte';
	import ValueList from './value-list.svelte';
	import type { FilterKit } from './index.js';
	import { complete, operatorsOf, type FilterNode } from './model.js';

	let { kit }: { kit: FilterKit } = $props();

	// The panel is new for each grid, so `kit` does not change.
	// svelte-ignore state_referenced_locally
	const words = kit.words();
	// svelte-ignore state_referenced_locally
	const options = kit.options();
	const buttons = options.filterApply === 'button';
	// svelte-ignore state_referenced_locally
	const columns = kit.columns().filter((c) => c.type !== 'custom');
	const byField = new Map(columns.map((c) => [c.field, c]));

	type Group = { key: number; join: 'and' | 'or'; not: boolean; items: Item[] };
	type Rule = { key: number; field: string; op: string; value: unknown; to: unknown };
	type Quick = { key: number; quick: string; fields?: readonly string[] };
	/** A part that the builder cannot change, such as the one of a custom filter. */
	type Other = { key: number; other: FilterNode };
	type Item = Group | Rule | Quick | Other;

	let next = 0;
	function read(node: FilterNode, not = false): Item {
		if (node.not && !not) return read(node.not, true);
		if (node.and || node.or)
			return {
				key: next++,
				join: node.or ? 'or' : 'and',
				not,
				items: (node.and ?? node.or)!.map((child) => read(child))
			};
		if (not || node.not) return { key: next++, join: 'and', not, items: [read(node.not ?? node)] };
		if (node.quick !== undefined) return { key: next++, quick: node.quick, fields: node.fields };
		if (!byField.has(node.field!)) return { key: next++, other: node };
		const between = node.op === 'between' ? (node.value as unknown[]) : undefined;
		return {
			key: next++,
			field: node.field!,
			op: node.op!,
			value: between ? between[0] : node.value,
			to: between?.[1]
		};
	}
	function start(): Group {
		const model = untrack(() => kit.model());
		const item = model && read(model);
		return item && 'join' in item
			? item
			: { key: next++, join: 'and', not: false, items: item ? [item] : [] };
	}
	let root = $state<Group>(start());

	const noValue = (op: string) => op === 'blank' || op === 'notBlank';
	const isList = (op: string) => op === 'in' || op === 'notIn';
	function write(item: Item): FilterNode | undefined {
		if ('other' in item) return item.other;
		if ('quick' in item)
			return item.quick.trim()
				? { quick: item.quick, ...(item.fields && { fields: $state.snapshot(item.fields) }) }
				: undefined;
		if ('join' in item) {
			const list = item.items.map(write).filter((n) => n !== undefined);
			if (!list.length) return undefined;
			const node = list.length === 1 ? list[0] : { [item.join]: list };
			return item.not ? { not: node } : node;
		}
		const node: FilterNode = { field: item.field, op: item.op };
		if (isList(item.op)) node.value = $state.snapshot(item.value) as unknown;
		else if (!noValue(item.op))
			node.value = item.op === 'between' ? [item.value, item.to] : item.value;
		return complete(node) ? node : undefined;
	}

	let wait: ReturnType<typeof setTimeout> | undefined;
	function commit() {
		clearTimeout(wait);
		wait = undefined;
		kit.set(write(root));
	}
	function change(typing = false) {
		if (buttons) return;
		clearTimeout(wait);
		if (typing) wait = setTimeout(commit, options.filterDebounce ?? 200);
		else commit();
	}
	onDestroy(() => {
		if (wait !== undefined) commit();
	});

	function rule(): Rule {
		const c = columns[0];
		return { key: next++, field: c.field, op: ops(c.field)[0], value: undefined, to: undefined };
	}
	const ops = (field: string) => {
		const c = byField.get(field)!;
		return (c.operators as readonly string[] | undefined) ?? operatorsOf(c.type);
	};
	const names = (field: string) => ops(field).map((op) => [op, words.operators[op] ?? op] as const);
	const fields = columns.map((c) => [c.field, c.name] as const);
	const booleans = [
		['true', words.yes],
		['false', words.no]
	] as const;

	/** The focus stays in the builder after a part goes away. */
	function remove(group: Group, i: number, event: MouseEvent) {
		let fieldset = (event.currentTarget as HTMLElement).closest('fieldset')!;
		// The button of a group is inside the group that goes away.
		if ('join' in group.items[i]) fieldset = fieldset.parentElement!.closest('fieldset')!;
		group.items.splice(i, 1);
		change();
		void tick().then(() =>
			fieldset.querySelector<HTMLElement>(':scope>.hkg-row>[data-add]')?.focus()
		);
	}
</script>

{#snippet group(g: Group, parent?: Group, index = 0)}
	<fieldset class="hkg-node" aria-label={g.join === 'and' ? words.allOf : words.anyOf}>
		<div class="hkg-row">
			<Choice
				label={words.match}
				value={g.join}
				options={[
					['and', words.allOf],
					['or', words.anyOf]
				]}
				onchange={(j) => {
					g.join = j as 'and' | 'or';
					change();
				}}
			/>
			<Toggle.Root
				class="hkg-btn"
				selected={g.not}
				onChange={(not) => {
					g.not = not;
					change();
				}}>{words.not}</Toggle.Root
			>
			<span class="hkg-grow"></span>
			{#if parent}
				<Button.Root
					class="hkg-btn hkg-icon"
					aria-label={words.removeGroup}
					onclick={(e) => remove(parent, index, e)}><Icon name="close" /></Button.Root
				>
			{/if}
		</div>
		{#each g.items as item, i (item.key)}
			{#if 'join' in item}
				{@render group(item, g, i)}
			{:else}
				<!-- The fields wrap. The button that removes the rule stays at the end of the first line. -->
				<div class="hkg-rule">
					<div class="hkg-row">
						{#if 'other' in item}
							<span class="hkg-grow">{item.other.field} {words.operators[item.other.op!]}</span>
						{:else if 'quick' in item}
							<Input
								class="hkg-in hkg-grow"
								aria-label={words.quickRule}
								value={item.quick}
								oninput={(e) => {
									item.quick = e.currentTarget.value;
									change(true);
								}}
							/>
						{:else}
							<Choice
								label={words.column}
								value={item.field}
								options={fields}
								onchange={(f) => {
									item.field = f;
									item.op = ops(f)[0];
									item.value = item.to = undefined;
									change();
								}}
							/>
							<Choice
								label={words.condition}
								value={item.op}
								options={names(item.field)}
								onchange={(op) => {
									if (isList(op) !== isList(item.op)) item.value = isList(op) ? [] : undefined;
									item.op = op;
									change();
								}}
							/>
							{@const col = byField.get(item.field)!}
							{#if noValue(item.op) || isList(item.op)}
								<span class="hkg-grow"></span>
							{:else if col.type === 'boolean'}
								<Choice
									label={words.value}
									value={item.value === undefined ? '' : String(item.value)}
									options={booleans}
									grow
									onchange={(v) => {
										item.value = v === 'true';
										change();
									}}
								/>
							{:else}
								{#key item.field}
									<Operand
										type={col.type}
										label={item.op === 'between' ? words.from : words.value}
										value={item.value}
										onvalue={(v, typing) => {
											item.value = v;
											change(typing);
										}}
									/>
									{#if item.op === 'between'}
										<Operand
											type={col.type}
											label={words.to}
											value={item.to}
											onvalue={(v, typing) => {
												item.to = v;
												change(typing);
											}}
										/>
									{/if}
								{/key}
							{/if}
						{/if}
					</div>
					<Button.Root
						class="hkg-btn hkg-icon"
						aria-label={words.removeRule}
						onclick={(e) => remove(g, i, e)}><Icon name="close" /></Button.Root
					>
				</div>
				{#if 'field' in item && isList(item.op)}
					{#key item.field + item.op}
						<ValueList
							{kit}
							compact
							id={byField.get(item.field)!.id}
							part={{ field: item.field, op: item.op, value: $state.snapshot(item.value) }}
							onpart={(part) => {
								item.op = part?.op ?? 'notIn';
								item.value = part?.value ?? [];
								change();
							}}
						/>
					{/key}
				{/if}
			{/if}
		{:else}
			<p class="hkg-none">{words.noRules}</p>
		{/each}
		<div class="hkg-row">
			<Button.Root
				class="hkg-btn"
				data-add
				onclick={() => {
					g.items.push(rule());
					change();
				}}>{words.addRule}</Button.Root
			>
			<Button.Root
				class="hkg-btn"
				onclick={() => g.items.push({ key: next++, join: 'or', not: false, items: [] })}
				>{words.addGroup}</Button.Root
			>
		</div>
	</fieldset>
{/snippet}

<div style="display:contents">
	{@render group(root)}
	<div class="hkg-row hkg-end">
		<Button.Root
			class="hkg-btn"
			onclick={() => {
				root.items = [];
				root.not = false;
				commit();
			}}>{words.clear}</Button.Root
		>
		{#if buttons}
			<Button.Root
				class="hkg-btn"
				data-primary
				onclick={() => {
					commit();
					kit.close();
				}}>{words.apply}</Button.Root
			>
		{/if}
	</div>
</div>

<style>
	.hkg-rule {
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
	}
	.hkg-rule > .hkg-row {
		flex: 1;
		min-width: 0;
	}
	.hkg-node {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		min-width: 0;
		margin: 0;
		padding: 0.75rem;
		border: 1px solid color-mix(in srgb, var(--hkg-ink) 11%, var(--hkg-paper));
		border-radius: var(--hkg-radius, 8px);
	}
</style>
