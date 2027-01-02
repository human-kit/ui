<!--
	The values of a column as a tree, each with a box of three states: dates as years, months and days, and
	the values of a column with `path` as their ways.
-->
<script lang="ts">
	import Icon from '../icon.svelte';
	import { tick, untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import type { FilterValue } from './index.js';

	let {
		name,
		values,
		off,
		version,
		set,
		size,
		height,
		format,
		counts,
		locale
	}: {
		name: string;
		values: readonly FilterValue[];
		off: ReadonlySet<FilterValue>;
		/** It changes when `off` changes. */
		version: number;
		set: (values: readonly FilterValue[], on: boolean) => void;
		size: number;
		height: number;
		format: Intl.NumberFormat;
		/** `false` when the list has only the values of some rows. */
		counts: boolean;
		locale: string | undefined;
	} = $props();

	type Node = {
		key: string;
		label: string;
		depth: number;
		values: FilterValue[];
		children?: Node[];
		count: number;
	};
	function tree(list: readonly FilterValue[]): Node[] {
		const out: Node[] = [];
		const month = new Intl.DateTimeFormat(
			untrack(() => locale),
			{
				month: 'long',
				timeZone: 'UTC'
			}
		);
		let year: Node | undefined, mon: Node | undefined;
		/** The branches of the ways, by their way. */
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- it lives in one run of this function
		const branches = new Map<string, Node>();
		list.forEach((v, i) => {
			if (v.path?.length) {
				const above: Node[] = [];
				let into = out,
					way = '';
				for (let depth = 0; depth < v.path.length - 1; depth++) {
					way += `\u0000${v.path[depth]}`;
					let node = branches.get(way);
					if (!node) {
						node = {
							key: 'p' + way,
							label: v.path[depth],
							depth,
							values: [],
							children: [],
							count: 0
						};
						branches.set(way, node);
						into.push(node);
					}
					above.push(node);
					into = node.children!;
				}
				into.push({
					key: 'v' + i,
					label: v.path.at(-1)!,
					depth: above.length,
					values: [v],
					count: v.count
				});
				for (const node of above) {
					node.values.push(v);
					node.count += v.count;
				}
				return;
			}
			if (!v.day) {
				out.push({ key: 'v' + i, label: v.label, depth: 0, values: [v], count: v.count });
				return;
			}
			const y = v.day.slice(0, 4),
				m = v.day.slice(0, 7);
			if (year?.key !== 'y' + y) {
				out.push((year = { key: 'y' + y, label: y, depth: 0, values: [], children: [], count: 0 }));
				mon = undefined;
			}
			if (mon?.key !== 'm' + m) {
				const label = month.format(Date.UTC(+y, +m.slice(5) - 1, 1));
				year.children!.push(
					(mon = { key: 'm' + m, label, depth: 1, values: [], children: [], count: 0 })
				);
			}
			mon.children!.push({
				key: 'd' + v.day,
				label: String(+v.day.slice(8)),
				depth: 2,
				values: [v],
				count: v.count
			});
			for (const n of [year, mon]) {
				n.values.push(v);
				n.count += v.count;
			}
		});
		return out;
	}
	const nodes = untrack(() => tree(values));
	const expanded = new SvelteSet<string>(nodes.length === 1 ? [nodes[0].key] : []);
	type Item = Node & { open?: boolean; position: number; size: number };
	const rows = $derived.by(() => {
		const out: Item[] = [];
		const walk = (list: Node[]) =>
			list.forEach((n, i) => {
				const open = n.children ? expanded.has(n.key) : undefined;
				out.push({ ...n, open, position: i + 1, size: list.length });
				if (open) walk(n.children!);
			});
		walk(nodes);
		return out;
	});

	// As tall as its rows, up to a limit. It does not get smaller, so a branch that closes moves nothing.
	let tall = $state(0);
	$effect.pre(() => {
		const next = Math.min(height, rows.length * size);
		if (next > untrack(() => tall)) tall = next;
	});

	function stateOf(list: readonly FilterValue[], _version: number): 'true' | 'false' | 'mixed' {
		let left = 0;
		for (const v of list) if (off.has(v)) left++;
		return !left ? 'true' : left === list.length ? 'false' : 'mixed';
	}
	const toggle = (list: readonly FilterValue[]) => set(list, stateOf(list, version) !== 'true');

	// ───── only the rows in view ─────
	let list = $state<HTMLElement>();
	let top = $state(0);
	let active = $state(0);
	const at = $derived(Math.min(active, Math.max(0, rows.length - 1)));
	const view = $derived.by(() => {
		const first = Math.max(0, Math.floor(top / size) - 4),
			last = Math.min(rows.length, first + Math.ceil(height / size) + 8),
			out: number[] = [];
		// The row with the focus stays mounted.
		if (at < first && rows.length) out.push(at);
		for (let i = first; i < last; i++) out.push(i);
		if (at >= last && at < rows.length) out.push(at);
		return out.map((i) => [i, rows[i]] as const);
	});
	async function focus(i: number) {
		active = Math.max(0, Math.min(rows.length - 1, i));
		const y = active * size;
		if (y < list!.scrollTop) list!.scrollTop = y;
		else if (y + size > list!.scrollTop + list!.clientHeight)
			list!.scrollTop = y + size - list!.clientHeight;
		top = list!.scrollTop;
		await tick();
		list!.querySelector<HTMLElement>(`[data-index="${active}"]`)?.focus({ preventScroll: true });
	}
	function open(item: Item, on: boolean) {
		if (on) expanded.add(item.key);
		else expanded.delete(item.key);
	}
	function onkeydown(e: KeyboardEvent) {
		if (at >= rows.length) return;
		const item = rows[at];
		const forward = getComputedStyle(list!).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
		const back = forward === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
		const page = Math.floor(height / size) - 1;
		if (e.key === 'ArrowDown') void focus(at + 1);
		else if (e.key === 'ArrowUp') void focus(at - 1);
		else if (e.key === 'Home') void focus(0);
		else if (e.key === 'End') void focus(rows.length - 1);
		else if (e.key === 'PageDown') void focus(at + page);
		else if (e.key === 'PageUp') void focus(at - page);
		else if (e.key === ' ' || e.key === 'Enter') toggle(item.values);
		else if (e.key === forward && item.children) {
			if (item.open) void focus(at + 1);
			else open(item, true);
		} else if (e.key === back) {
			if (item.open) open(item, false);
			else if (item.depth) {
				let i = at - 1;
				while (i >= 0 && rows[i].depth >= item.depth) i--;
				if (i >= 0) void focus(i);
			}
		} else return;
		e.preventDefault();
	}
</script>

<div
	bind:this={list}
	class="hkg-tree"
	style="height:{tall}px"
	role="tree"
	aria-label={name}
	aria-multiselectable="true"
	tabindex="-1"
	onscroll={() => (top = list!.scrollTop)}
	{onkeydown}
>
	<div role="presentation" style="height:{rows.length * size}px;position:relative">
		{#each view as [i, item] (item.key)}
			{@const checked = stateOf(item.values, version)}
			<!-- eslint-disable-next-line svelte/no-unused-svelte-ignore -- `svelte-check` does warn without it -->
			<!-- svelte-ignore a11y_click_events_have_key_events (the tree has the keys) -->
			<div
				class="hkg-value"
				role="treeitem"
				aria-checked={checked}
				aria-selected={undefined}
				aria-level={item.depth + 1}
				aria-expanded={item.open}
				aria-posinset={item.position}
				aria-setsize={item.size}
				data-index={i}
				onfocus={() => (active = i)}
				tabindex={i === at ? 0 : -1}
				style="height:{size}px;top:{i * size}px;padding-inline-start:{8 + item.depth * 18}px"
				onclick={(e) => {
					active = i;
					if ((e.target as Element).closest('.hkg-toggle')) open(item, !item.open);
					else toggle(item.values);
				}}
			>
				<span class="hkg-toggle" aria-hidden="true">
					{#if item.children}<Icon name={item.open ? 'down' : 'next'} />{/if}
				</span>
				<span class="hkg-box" data-on={checked === 'false' ? undefined : ''} aria-hidden="true">
					{#if checked === 'true'}<Icon name="check" />{:else if checked === 'mixed'}<Icon
							name="minus"
						/>{/if}
				</span>
				<span class="hkg-label">{item.label}</span>
				{#if counts}<span class="hkg-count">{format.format(item.count)}</span>{/if}
			</div>
		{/each}
	</div>
</div>

<style>
	.hkg-tree {
		box-sizing: border-box;
		width: 100%;
		overflow: auto;
		overscroll-behavior: contain;
		outline: none;
	}
	.hkg-value {
		position: absolute;
		inset-inline: 0;
	}
	.hkg-toggle {
		display: inline-flex;
		flex: none;
		align-items: center;
		justify-content: center;
		align-self: stretch;
		width: 1.125rem;
		color: color-mix(in srgb, var(--hkg-ink) 62%, var(--hkg-paper));
	}
</style>
