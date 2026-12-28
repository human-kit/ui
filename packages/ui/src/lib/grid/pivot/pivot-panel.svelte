<script lang="ts" generics="T">
	import Icon from '../icon.svelte';
	/**
	 * The panel of the pivot: the fields, and the areas for filters, columns, rows and values. A drag moves
	 * a field, and the menu of each field does the same without a drag. It can be anywhere in the
	 * application: give it the handle of the grid.
	 */
	import { tick } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import * as Button from '../../button/index.parts.js';
	import * as Checkbox from '../../checkbox/index.parts.js';
	import * as ListBox from '../../listbox/index.parts.js';
	import { Label } from '../../label/index.js';
	import { LocaleProvider } from '../../locale-provider/index.js';
	import * as Menu from '../../menu/index.parts.js';
	import * as Popover from '../../popover/index.parts.js';
	import { Portal } from '../../portal/index.js';
	import * as SearchField from '../../search-field/index.parts.js';
	import * as Sortable from '../../sortable/index.parts.js';
	import type { SortableMoveDetails } from '../../sortable/root/context.js';
	import * as Switch from '../../switch/index.parts.js';
	import { apiOf } from '../link.js';
	import type { PivotFieldInfo } from './fields.js';
	import type { GridPivotApi } from './index.js';
	import {
		aggregatesOf,
		AREAS,
		change,
		drop,
		entries,
		place,
		remove,
		type Aggregate,
		type Area,
		type Entry
	} from './layout.js';
	import type { AnyPivotModel, DatePart, ShowPivotAs } from './model.js';

	let {
		grid,
		defer = false,
		class: className = '',
		...rest
	}: {
		/** The handle of a grid with `pivoting`, from `gridFor`. */
		grid: { readonly pivot?: Pick<GridPivotApi<T>, 'set'> };
		/** With `true`, the changes of the fields wait for "Apply". Use it for large data. */
		defer?: boolean;
	} & HTMLAttributes<HTMLDivElement> = $props();

	const id = $props.id();
	// The panel reads and writes the model without the types of the rows.
	const api = $derived(apiOf<T>(grid)?.pivot as unknown as GridPivotApi<unknown> | undefined);
	// The options of the grid are not reactive. The columns tell each new layout, also of a new language.
	const words = $derived.by(() => {
		void (grid as { visibleColumns?: unknown }).visibleColumns;
		return api?.controller.words;
	});
	const locale = $derived.by(() => {
		void (grid as { visibleColumns?: unknown }).visibleColumns;
		return api?.controller.options.locale;
	});
	const fields = $derived(api?.fields ?? []);
	const byId = $derived(new Map(fields.map((f) => [f.id, f])));

	/** The model that waits for "Apply". */
	let draft: AnyPivotModel | undefined = $state.raw();
	const applied = $derived((api?.model ?? {}) as AnyPivotModel);
	const model = $derived(draft ?? applied);
	const pending = $derived(!!draft && JSON.stringify(draft) !== JSON.stringify(applied));
	const areas = $derived(
		Object.fromEntries(AREAS.map((area) => [area, entries(model, area)])) as Record<Area, Entry[]>
	);
	const used = $derived(
		new Set(AREAS.flatMap((area) => areas[area].map((entry) => entry.field ?? '')))
	);

	let query = $state('');
	const fold = (text: string) =>
		text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase(locale);
	const shown = $derived(
		query ? fields.filter((f) => fold(f.label).includes(fold(query.trim()))) : fields
	);

	let element: HTMLDivElement | undefined = $state();
	let news = $state('');

	function write(next: AnyPivotModel) {
		if (defer) draft = next;
		else api?.set(next as never);
	}
	function apply() {
		if (draft) api?.set(draft as never);
		draft = undefined;
	}

	const nameOf = (field: string | undefined) =>
		field === undefined ? (words?.rowCount ?? '') : (byId.get(field)?.label ?? field);
	function textOf(entry: Entry): string {
		if (!words) return '';
		const name = nameOf(entry.field);
		if (entry.area === 'values') {
			const value = model.values![entry.index];
			const base =
				value.label ?? (entry.field === undefined ? words.rowCount : words.measure(value.fn, name));
			return value.showAs && !value.label ? words.shownAs(base, words.show[value.showAs]) : base;
		}
		return entry.by ? words.level(name, words.part[entry.by]) : name;
	}

	/** Puts the focus on an entry, or on the nearest thing when it went away. */
	async function focus(selector: string, otherwise?: string) {
		await tick();
		// A menu gives the focus back to its trigger when it closes, and that happens after this.
		setTimeout(() => {
			const target =
				element?.querySelector<HTMLElement>(selector) ??
				(otherwise ? element?.querySelector<HTMLElement>(otherwise) : undefined);
			target?.focus();
		});
	}
	const menuOf = (entry: string) => `[data-pivot-entry="${CSS.escape(entry)}"] [data-pivot-menu]`;
	const fieldBox = (field: string) => `[data-pivot-field="${CSS.escape(field)}"] [role="checkbox"]`;

	/** The entry of a field in an area after a change: the last one with that field. */
	const found = (next: AnyPivotModel, area: Area, field: string | undefined, at?: number) => {
		const list = entries(next, area);
		return (
			(at !== undefined && list[at]?.field === field ? list[at] : undefined) ??
			list.filter((entry) => entry.field === field).at(-1)
		);
	};
	function put(field: string | undefined, area: Area, at?: number, from?: Entry, quiet = false) {
		const next = place(model, { field, kind: byId.get(field ?? '')?.kind }, area, at, from);
		const entry = found(next, area, field, at);
		write(next);
		if (entry && words && !quiet)
			news = (from ? words.moved : words.added)(
				nameOf(field),
				words[area],
				entry.index + 1,
				entries(next, area).length
			);
		return entry;
	}
	function take(entry: Entry) {
		const next = remove(model, entry);
		write(next);
		if (words) news = words.removed(nameOf(entry.field), words[entry.area]);
		const list = entries(next, entry.area);
		const near = list[Math.min(entry.index, list.length - 1)];
		const held =
			element?.contains(document.activeElement) || document.activeElement === document.body;
		if (held)
			void focus(near ? menuOf(near.id) : entry.field ? fieldBox(entry.field) : 'input', 'input');
	}
	async function moveTo(entry: Entry, area: Area) {
		const made = put(entry.field, area, undefined, entry);
		if (made) await focus(menuOf(made.id));
	}
	async function step(entry: Entry, by: number) {
		const made = put(entry.field, entry.area, entry.index + by, entry);
		if (made) await focus(menuOf(made.id));
	}
	/** The checkbox of a field: a number is a value, a date gives its year, and any other field is a row. */
	function toggle(field: PivotFieldInfo, on: boolean) {
		if (on) {
			put(field.id, field.kind === 'number' || field.kind === 'bigint' ? 'values' : 'rows');
		} else {
			write(drop(model, field.id));
			if (words) news = words.removed(field.label, words.pivot);
		}
	}
	/** The id of a field in the list of fields, which is also an item of the drag. */
	const FIELD = 'field:';
	function moved({ itemId, to }: SortableMoveDetails) {
		const key = String(itemId);
		const area = to.listId?.toString().slice(id.length + 1) as Area | 'fields' | undefined;
		if (!area) return;
		const entry = AREAS.flatMap((a) => areas[a]).find((e) => e.id === key);
		if (area === 'fields') {
			if (entry) take(entry);
			return;
		}
		if (key.startsWith(FIELD)) put(key.slice(FIELD.length), area, to.index, undefined, true);
		else if (entry) put(entry.field, area, to.index, entry, true);
	}
	/** The text of the copy that follows the pointer. */
	function ghost(itemId: unknown) {
		const key = String(itemId);
		if (key.startsWith(FIELD)) return nameOf(key.slice(FIELD.length));
		const entry = AREAS.flatMap((a) => areas[a]).find((e) => e.id === key);
		return entry ? textOf(entry) : '';
	}
	const keys = (entry: Entry) => (event: KeyboardEvent) => {
		if (event.key !== 'Delete' && event.key !== 'Backspace') return;
		event.preventDefault();
		take(entry);
	};

	const PARTS: DatePart[] = ['year', 'quarter', 'month', 'week', 'day'];
	const SHOWS: (ShowPivotAs | 'value')[] = [
		'value',
		'percentOfTotal',
		'percentOfRowTotal',
		'percentOfColumnTotal',
		'percentOfParent',
		'difference',
		'percentDifference',
		'runningTotal',
		'percentRunningTotal',
		'rank'
	];
	const ALONG = new Set([
		'difference',
		'percentDifference',
		'runningTotal',
		'percentRunningTotal',
		'rank'
	]);
	/** A part of a total needs numbers: a value of text can only count. */
	const hasShow = (entry: Entry) => {
		const value = model.values?.[entry.index];
		const kind = byId.get(entry.field ?? '')?.kind;
		return value?.fn === 'count' || kind === 'number' || kind === 'bigint';
	};
	function set(entry: Entry, patch: Record<string, unknown>) {
		write(change(model, entry, patch));
		void focus(menuOf(entry.id));
	}

	// ───── the values of a filter ─────
	let filtering: string | undefined = $state();
	let search = $state('');
	const options = $derived.by(() => {
		const entry = areas.filters.find((e) => e.id === filtering);
		return entry?.field && api ? api.values(entry.field, entry.by) : [];
	});
	const matches = $derived(
		options
			.map((option, key) => ({ ...option, key }))
			.filter((option) => !search || fold(option.label).includes(fold(search.trim())))
	);
	const chosen = (entry: Entry) => model.filters?.[entry.index]?.values;
	const selected = (entry: Entry) => {
		const values = chosen(entry);
		const set = values && new Set(values);
		return new Set(matches.filter((o) => !set || set.has(o.value)).map((o) => o.key));
	};
	function choose(entry: Entry, keys: Set<string | number>) {
		const before = chosen(entry);
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- not state
		const set = new Set(before ?? options.map((o) => o.value));
		// The list shows only what matches the search, and the rest stays as it is.
		for (const option of matches)
			if (keys.has(option.key)) set.add(option.value);
			else set.delete(option.value);
		const values = options.map((o) => o.value).filter((value) => set.has(value));
		write(change(model, entry, { values: values.length === options.length ? undefined : values }));
	}
	const count = (n: number) => n.toLocaleString(locale);
	function summary(entry: Entry) {
		const values = chosen(entry);
		if (!words) return '';
		if (!values) return words.all;
		const total = api && entry.field ? api.values(entry.field, entry.by).length : values.length;
		return words.selected(values.length, total);
	}
	const totals = $derived([
		{ key: 'totals', side: 'rows', label: words?.totalRows, on: model.totals?.rows !== false },
		{
			key: 'totals',
			side: 'columns',
			label: words?.totalColumns,
			on: model.totals?.columns !== false
		},
		{
			key: 'subtotals',
			side: 'rows',
			label: words?.subtotalRows,
			on: model.subtotals?.rows !== false
		},
		{
			key: 'subtotals',
			side: 'columns',
			label: words?.subtotalColumns,
			on: !!model.subtotals?.columns
		}
	] as const);
</script>

{#snippet tick_()}
	<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
		<path d="M1.5 5.2l2.3 2.3 4.7-5" fill="none" stroke="currentColor" stroke-width="1.6" />
	</svg>
{/snippet}

{#snippet radio(value: string, label: string)}
	<Menu.RadioItem {value} class="hkg-pp-item">
		<span class="hkg-pp-mark"><Menu.ItemIndicator>{@render tick_()}</Menu.ItemIndicator></span>
		{label}
	</Menu.RadioItem>
{/snippet}

{#snippet menu(entry: Entry, name: string)}
	{@const kind = byId.get(entry.field ?? '')?.kind}
	{@const value = entry.area === 'values' ? model.values?.[entry.index] : undefined}
	{#if words}
		<Menu.Root>
			<Menu.Trigger class="hkg-pp-button" aria-label={words.options(name)} data-pivot-menu>
				<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
					<path d="M3.5 5.25L7 8.75l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.5" />
				</svg>
			</Menu.Trigger>
			<Menu.Content class="hkg-pp-menu">
				{#if value}
					{#if entry.field !== undefined}
						<Menu.SubmenuRoot>
							<Menu.SubmenuTrigger class="hkg-pp-item">
								<span class="hkg-pp-mark"></span>{words.aggregate}
								<span class="hkg-pp-more" aria-hidden="true"><Icon name="next" /></span>
							</Menu.SubmenuTrigger>
							<Menu.Content class="hkg-pp-menu">
								<Menu.RadioGroup
									value={value.fn}
									onValueChange={(fn) => set(entry, { fn: fn as Aggregate })}
								>
									{#each aggregatesOf(kind) as fn (fn)}{@render radio(fn, words.fn[fn])}{/each}
								</Menu.RadioGroup>
							</Menu.Content>
						</Menu.SubmenuRoot>
					{/if}
					{#if hasShow(entry)}
						<Menu.SubmenuRoot>
							<Menu.SubmenuTrigger class="hkg-pp-item">
								<span class="hkg-pp-mark"></span>{words.showAs}
								<span class="hkg-pp-more" aria-hidden="true"><Icon name="next" /></span>
							</Menu.SubmenuTrigger>
							<Menu.Content class="hkg-pp-menu">
								<Menu.RadioGroup
									value={value.showAs ?? 'value'}
									onValueChange={(showAs) =>
										set(entry, {
											showAs: showAs === 'value' ? undefined : showAs,
											along: ALONG.has(showAs as string) ? value.along : undefined
										})}
								>
									{#each SHOWS as show (show)}{@render radio(show, words.show[show])}{/each}
								</Menu.RadioGroup>
							</Menu.Content>
						</Menu.SubmenuRoot>
					{/if}
					{#if value.showAs && ALONG.has(value.showAs)}
						<Menu.SubmenuRoot>
							<Menu.SubmenuTrigger class="hkg-pp-item">
								<span class="hkg-pp-mark"></span>{words.along}
								<span class="hkg-pp-more" aria-hidden="true"><Icon name="next" /></span>
							</Menu.SubmenuTrigger>
							<Menu.Content class="hkg-pp-menu">
								<Menu.RadioGroup
									value={value.along ?? 'rows'}
									onValueChange={(along) =>
										set(entry, { along: along === 'columns' ? along : undefined })}
								>
									{@render radio('rows', words.alongRows)}
									{@render radio('columns', words.alongColumns)}
								</Menu.RadioGroup>
							</Menu.Content>
						</Menu.SubmenuRoot>
					{/if}
					<Menu.Separator class="hkg-pp-line" />
				{:else if kind === 'date'}
					<Menu.SubmenuRoot>
						<Menu.SubmenuTrigger class="hkg-pp-item">
							<span class="hkg-pp-mark"></span>{words.datePart}
							<span class="hkg-pp-more" aria-hidden="true"><Icon name="next" /></span>
						</Menu.SubmenuTrigger>
						<Menu.Content class="hkg-pp-menu">
							<Menu.RadioGroup
								value={entry.by ?? 'day'}
								onValueChange={(by) =>
									set(entry, {
										by,
										...(entry.area === 'filters' && { values: undefined })
									})}
							>
								{#each PARTS as part (part)}{@render radio(part, words.part[part])}{/each}
							</Menu.RadioGroup>
						</Menu.Content>
					</Menu.SubmenuRoot>
					<Menu.Separator class="hkg-pp-line" />
				{/if}
				<Menu.Item
					class="hkg-pp-item"
					disabled={entry.index === 0}
					onAction={() => void step(entry, -1)}
				>
					<span class="hkg-pp-mark"></span>{words.moveUp}
				</Menu.Item>
				<Menu.Item
					class="hkg-pp-item"
					disabled={entry.index === areas[entry.area].length - 1}
					onAction={() => void step(entry, 1)}
				>
					<span class="hkg-pp-mark"></span>{words.moveDown}
				</Menu.Item>
				{#each AREAS as area (area)}
					{#if area !== entry.area && (entry.field !== undefined || area === 'values')}
						<Menu.Item class="hkg-pp-item" onAction={() => void moveTo(entry, area)}>
							<span class="hkg-pp-mark"></span>{words.moveTo(words[area])}
						</Menu.Item>
					{/if}
				{/each}
				<Menu.Separator class="hkg-pp-line" />
				<Menu.Item class="hkg-pp-item" onAction={() => take(entry)}>
					<span class="hkg-pp-mark"></span>{words.remove}
				</Menu.Item>
			</Menu.Content>
		</Menu.Root>
	{/if}
{/snippet}

{#snippet filter(entry: Entry, name: string)}
	{#if words}
		<Popover.Root
			onOpenChange={(open) => {
				filtering = open ? entry.id : undefined;
				search = '';
			}}
		>
			<Popover.Trigger class="hkg-pp-filter" aria-label="{words.valuesOf(name)}: {summary(entry)}">
				{summary(entry)}
			</Popover.Trigger>
			<Popover.Content class="hkg-pp-values" aria-label={words.valuesOf(name)}>
				{#if filtering === entry.id}
					<SearchField.Root bind:value={search} class="hkg-pp-search">
						<SearchField.Input aria-label={words.search} placeholder={words.search} />
						<SearchField.Clear class="hkg-pp-clear"><Icon name="close" /></SearchField.Clear>
					</SearchField.Root>
					<div class="hkg-pp-bulk">
						<Button.Root
							class="hkg-pp-text"
							onclick={() => choose(entry, new Set(matches.map((o) => o.key)))}
						>
							{words.selectAll}
						</Button.Root>
						<Button.Root class="hkg-pp-text" onclick={() => choose(entry, new Set())}>
							{words.selectNone}
						</Button.Root>
					</div>
					{#if matches.length}
						<ListBox.Root
							class="hkg-pp-list-of-values"
							aria-label={words.valuesOf(name)}
							selectionMode="multiple"
							items={matches}
							getItemKey={(option) => option.key}
							getItemText={(option) => option.label}
							virtualizer={{ rowHeight: 32 }}
							controlledValue
							value={selected(entry)}
							onChange={(keys) => choose(entry, keys)}
						>
							{#snippet children(option: (typeof matches)[number])}
								<ListBox.Item id={option.key} textValue={option.label} class="hkg-pp-option">
									<span class="hkg-pp-box">{@render tick_()}</span>
									<span class="hkg-pp-option-text">{option.label}</span>
									<span class="hkg-pp-count">{count(option.count)}</span>
								</ListBox.Item>
							{/snippet}
						</ListBox.Root>
					{:else}
						<p class="hkg-pp-hint">{words.noResults}</p>
					{/if}
				{/if}
			</Popover.Content>
		</Popover.Root>
	{/if}
{/snippet}

{#if api && words}
	<!-- The texts of the parts, such as the news of a drag, are in the language of the grid. -->
	<LocaleProvider {locale}>
		<div
			bind:this={element}
			{...rest}
			class={['hkg-pp', className]}
			role="group"
			aria-label={words.pivot}
			data-grid-pivot-panel
		>
			<Label class="hkg-pp-mode">
				<Switch.Root
					class="hkg-pp-switch"
					checked={api.active}
					onCheckedChange={(on) => api.toggle(on)}
				>
					<Switch.Thumb class="hkg-pp-thumb" />
				</Switch.Root>
				<span class="hkg-pp-title">{words.pivot}</span>
			</Label>
			<SearchField.Root bind:value={query} class="hkg-pp-search">
				<SearchField.Input aria-label={words.search} placeholder={words.search} />
				<SearchField.Clear class="hkg-pp-clear"><Icon name="close" /></SearchField.Clear>
			</SearchField.Root>

			<Sortable.Root controlledItems onMove={moved}>
				<div class="hkg-pp-lists">
					<div class="hkg-pp-section">
						<span class="hkg-pp-title" aria-hidden="true">{words.fields}</span>
						<Sortable.List
							id="{id}-fields"
							label={words.fields}
							items={shown.map((f) => ({ id: FIELD + f.id }))}
							class="hkg-pp-fields"
							accepts={(item) => !String(item.id).startsWith(FIELD)}
						>
							{#each shown as field (field.id)}
								<Sortable.Item id={FIELD + field.id} label={field.label} class="hkg-pp-field">
									<span class="hkg-pp-row" data-pivot-field={field.id}>
										<Checkbox.Root
											class="hkg-pp-check"
											aria-label={field.label}
											checked={used.has(field.id)}
											onCheckedChange={(on) => toggle(field, on)}
										>
											<Checkbox.Indicator class="hkg-pp-check-mark">
												{@render tick_()}
											</Checkbox.Indicator>
										</Checkbox.Root>
										<Sortable.Handle class="hkg-pp-handle" delayTouch>{field.label}</Sortable.Handle
										>
										<Menu.Root>
											<Menu.Trigger class="hkg-pp-button" aria-label={words.add(field.label)}>
												<Icon name="plus" />
											</Menu.Trigger>
											<Menu.Content class="hkg-pp-menu">
												{#each AREAS as area (area)}
													<Menu.Item class="hkg-pp-item" onAction={() => void put(field.id, area)}>
														{words.addTo}
														{words[area]}
													</Menu.Item>
												{/each}
											</Menu.Content>
										</Menu.Root>
									</span>
								</Sortable.Item>
							{/each}
						</Sortable.List>
						{#if !shown.length}<p class="hkg-pp-hint">{words.noFields}</p>{/if}
					</div>

					{#each AREAS as area (area)}
						<div class="hkg-pp-section" data-pivot-area={area}>
							<span class="hkg-pp-title" aria-hidden="true">{words[area]}</span>
							<div class="hkg-pp-drop" data-empty={areas[area].length ? undefined : ''}>
								<Sortable.List
									id="{id}-{area}"
									label={words[area]}
									items={areas[area]}
									class="hkg-pp-area"
								>
									{#each areas[area] as entry (entry.id)}
										{@const name = textOf(entry)}
										<Sortable.Item id={entry.id} label={name} class="hkg-pp-entry">
											<span class="hkg-pp-chip" data-pivot-entry={entry.id}>
												<Sortable.Handle class="hkg-pp-handle" delayTouch onkeydown={keys(entry)}>
													{name}
												</Sortable.Handle>
												{#if area === 'filters'}{@render filter(entry, name)}{/if}
												{@render menu(entry, name)}
											</span>
										</Sortable.Item>
									{/each}
									<Sortable.DropIndicator class="hkg-pp-indicator" />
								</Sortable.List>
								{#if !areas[area].length}
									<p class="hkg-pp-empty">{words.empty(words[area])}</p>
								{/if}
							</div>
						</div>
					{/each}
				</div>
				<Portal>
					<Sortable.Overlay class="hkg-pp-ghost">
						{#snippet children({ itemId })}{ghost(itemId)}{/snippet}
					</Sortable.Overlay>
				</Portal>
			</Sortable.Root>

			<div class="hkg-pp-section" role="group" aria-label={words.total}>
				{#each totals as total (total.key + total.side)}
					<Label class="hkg-pp-row">
						<Checkbox.Root
							class="hkg-pp-check"
							checked={total.on}
							onCheckedChange={(on) =>
								write({ ...model, [total.key]: { ...model[total.key], [total.side]: on } })}
						>
							<Checkbox.Indicator class="hkg-pp-check-mark">{@render tick_()}</Checkbox.Indicator>
						</Checkbox.Root>
						{total.label}
					</Label>
				{/each}
			</div>

			{#if defer}
				<div class="hkg-pp-apply">
					<span class="hkg-pp-pending">{pending ? words.pending : ''}</span>
					<Button.Root class="hkg-pp-text" disabled={!pending} onclick={() => (draft = undefined)}>
						{words.cancel}
					</Button.Root>
					<Button.Root class="hkg-pp-primary" disabled={!pending} onclick={apply}>
						{words.apply}
					</Button.Root>
				</div>
			{/if}
			<span class="hkg-pp-sr" role="status">{news}</span>
		</div>
	</LocaleProvider>
{:else if grid.pivot}
	<!-- On the server and until the mount: the same box, so nothing moves when the panel arrives. -->
	<div {...rest} class={['hkg-pp', className]} data-pending aria-hidden="true"></div>
{/if}

<style>
	:global(:where(.hkg-pp)) {
		display: flex;
		flex-direction: column;
		gap: 12px;
		box-sizing: border-box;
		/* A narrow side bar on a phone is less than 220px. */
		min-width: min(220px, 100%);
		/* A size of its own, not the one of its texts: the page does not move when the panel arrives. */
		width: 280px;
		max-width: 100%;
		height: 480px;
		overflow: auto;
		padding: 12px;
		border: 1px solid color-mix(in srgb, currentColor 18%, transparent);
		border-radius: var(--hkg-radius, 8px);
		font-size: 0.875rem;
		line-height: 1.3;
	}
	:global(:where(.hkg-sb .hkg-pp)) {
		width: auto;
		height: auto;
	}
	:global(:where(.hkg-pp > *)) {
		flex: none;
	}
	:global(:where(.hkg-pp-mode, .hkg-pp-row)) {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 28px;
	}
	:global(:where(label.hkg-pp-mode, label.hkg-pp-row)) {
		cursor: pointer;
	}
	:global(:where(.hkg-pp-title)) {
		font-weight: 600;
	}
	/* The track and the knob have one shape: round, or square with `--hkg-radius: 0`. There are
	   2px of track around the knob. */
	:global(:where(.hkg-pp-switch)) {
		position: relative;
		box-sizing: border-box;
		width: 30px;
		height: 18px;
		flex: none;
		padding: 0;
		border: 1px solid transparent;
		border-radius: var(--hkg-radius, 999px);
		background: color-mix(in srgb, CanvasText 55%, Canvas);
		cursor: pointer;
	}
	:global(:where(.hkg-pp-switch[aria-checked='true'])) {
		background: var(--hkg-accent, Highlight);
	}
	:global(:where(.hkg-pp-thumb)) {
		position: absolute;
		top: 1px;
		inset-inline-start: 1px;
		width: 14px;
		height: 14px;
		border-radius: var(--hkg-radius, 999px);
		background: Canvas;
		transition: inset-inline-start 120ms;
	}
	:global(:where(.hkg-pp-switch[aria-checked='true'] .hkg-pp-thumb)) {
		inset-inline-start: 13px;
		background: var(--hkg-accent-fg, HighlightText);
	}
	:global(:where(.hkg-pp-search)) {
		display: flex;
		align-items: center;
		gap: 4px;
		border: 1px solid color-mix(in srgb, currentColor 30%, transparent);
		border-radius: var(--hkg-radius, 6px);
	}
	:global(:where(.hkg-pp-search input)) {
		flex: 1;
		min-width: 0;
		height: 30px;
		padding-inline: 8px;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
	}
	:global(:where(.hkg-pp-search input::-webkit-search-cancel-button)) {
		display: none;
	}
	:global(:where(.hkg-pp-search[data-empty] .hkg-pp-clear)) {
		display: none;
	}
	:global(:where(.hkg-pp button)),
	:global(:where(.hkg-pp-values button)) {
		font: inherit;
		color: inherit;
	}
	:global(:where(.hkg-pp-lists)) {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	:global(:where(.hkg-pp-section)) {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	:global(:where(.hkg-pp-fields)) {
		max-height: 224px;
		overflow: auto;
		margin: 0;
		padding: 0;
	}
	:global(:where(.hkg-pp-field)) {
		display: block;
		border-radius: var(--hkg-radius, 6px);
	}
	:global(:where(.hkg-pp-field:hover)) {
		background: color-mix(in srgb, currentColor 6%, transparent);
	}
	:global(:where(.hkg-pp-handle)) {
		flex: 1;
		min-width: 0;
		min-height: 28px;
		display: flex;
		align-items: center;
		overflow-wrap: anywhere;
		cursor: grab;
		border-radius: var(--hkg-radius, 4px);
		text-align: start;
	}
	:global(:where(.hkg-pp-check)) {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 16px;
		height: 16px;
		flex: none;
		margin-inline-start: 4px;
		padding: 0;
		border: 1.5px solid color-mix(in srgb, currentColor 55%, transparent);
		border-radius: var(--hkg-radius, 4px);
		background: none;
		cursor: pointer;
	}
	:global(:where(.hkg-pp-check[aria-checked='true'])) {
		border-color: var(--hkg-accent, Highlight);
		background: var(--hkg-accent, Highlight);
		color: var(--hkg-accent-fg, HighlightText);
	}
	:global(:where(.hkg-pp-check-mark)) {
		display: inline-flex;
		color: var(--hkg-accent-fg, HighlightText);
	}
	:global(:where(.hkg-pp-button)) {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 28px;
		height: 28px;
		flex: none;
		padding: 0;
		border: 0;
		border-radius: var(--hkg-radius, 6px);
		background: none;
		cursor: pointer;
	}
	:global(:where(.hkg-pp-button:hover, .hkg-pp-text:hover:not(:disabled), .hkg-pp-filter:hover)) {
		background: color-mix(in srgb, currentColor 10%, transparent);
	}
	:global(:where(.hkg-pp-drop)) {
		position: relative;
		min-height: 40px;
		border: 1px solid color-mix(in srgb, currentColor 18%, transparent);
		border-radius: var(--hkg-radius, 8px);
	}
	:global(:where(.hkg-pp-drop[data-empty])) {
		border-style: dashed;
	}
	:global(:where(.hkg-pp-drop:has([data-drop-target]))) {
		border-color: var(--hkg-accent, Highlight);
		background: color-mix(in srgb, var(--hkg-accent, Highlight) 8%, transparent);
	}
	:global(:where(.hkg-pp-area)) {
		display: flex;
		flex-direction: column;
		gap: 4px;
		position: relative;
		min-height: 38px;
		box-sizing: border-box;
		margin: 0;
		padding: 4px;
	}
	:global(:where(.hkg-pp-drop[data-empty] .hkg-pp-area)) {
		position: absolute;
		inset: 0;
	}
	:global(:where(.hkg-pp-empty)) {
		margin: 0;
		padding: 8px 10px;
		font-size: 0.8125rem;
		opacity: 0.75;
		pointer-events: none;
	}
	:global(:where(.hkg-pp-entry)) {
		display: block;
		translate: 0 var(--sortable-shift, 0px);
		border-radius: var(--hkg-radius, 6px);
	}
	/* After the rule of the shift: in a drag with the keyboard, the item moves to its target. */
	:global(:where(.hkg-pp-field[data-dragging], .hkg-pp-entry[data-dragging])) {
		translate: var(--sortable-drag-x, 0px) var(--sortable-drag-y, 0px);
		position: relative;
		z-index: 2;
		background: Canvas;
		color: CanvasText;
		box-shadow: 0 4px 12px rgb(0 0 0 / 0.2);
	}
	:global(:where(.hkg-pp-field[data-placeholder], .hkg-pp-entry[data-placeholder])) {
		translate: 0 var(--sortable-shift, 0px);
		box-shadow: none;
		opacity: 0;
	}
	:global(:where(.hkg-pp-ghost)) {
		z-index: 2147483000;
		display: flex;
		align-items: center;
		padding-inline: 8px;
		border: 1px solid var(--hkg-accent, Highlight);
		border-radius: var(--hkg-radius, 6px);
		background: Canvas;
		color: CanvasText;
		box-shadow: 0 6px 16px rgb(0 0 0 / 0.25);
		font-size: 0.875rem;
		overflow: hidden;
		white-space: nowrap;
	}
	:global(:where(.hkg-pp-chip)) {
		display: flex;
		align-items: center;
		gap: 2px;
		padding-inline-start: 8px;
		border: 1px solid color-mix(in srgb, currentColor 22%, transparent);
		border-radius: var(--hkg-radius, 6px);
		background: Canvas;
		color: CanvasText;
	}
	:global(:where(.hkg-pp-filter)) {
		flex: none;
		min-height: 24px;
		padding-inline: 8px;
		border: 1px solid color-mix(in srgb, currentColor 25%, transparent);
		border-radius: var(--hkg-radius, 999px);
		background: none;
		cursor: pointer;
	}
	:global(:where(.hkg-pp-indicator)) {
		height: 2px;
		background: var(--hkg-accent, Highlight);
	}
	:global(:where(.hkg-pp-menu, .hkg-pp-values)) {
		box-sizing: border-box;
		min-width: 200px;
		max-height: min(420px, 80vh);
		overflow: auto;
		padding: 4px;
		border: 1px solid color-mix(in srgb, CanvasText 20%, transparent);
		border-radius: var(--hkg-radius, 8px);
		background: Canvas;
		color: CanvasText;
		box-shadow: 0 8px 24px rgb(0 0 0 / 0.2);
		font-size: 0.875rem;
	}
	:global(:where(.hkg-pp-values)) {
		display: flex;
		flex-direction: column;
		gap: 4px;
		width: 260px;
		padding: 8px;
		overflow: hidden;
	}
	:global(:where(.hkg-pp-bulk)) {
		display: flex;
		justify-content: space-between;
		gap: 8px;
	}
	:global(:where(.hkg-pp-list-of-values)) {
		max-height: 240px;
		overflow: auto;
	}
	:global(:where(.hkg-pp-item, .hkg-pp-option)) {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 32px;
		box-sizing: border-box;
		padding-inline: 8px;
		border-radius: var(--hkg-radius, 4px);
		cursor: pointer;
		white-space: nowrap;
	}
	:global(:where(.hkg-pp-option)) {
		height: 32px;
	}
	:global(:where(.hkg-pp-option-text)) {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	:global(:where(.hkg-pp-count)) {
		opacity: 0.7;
		font-variant-numeric: tabular-nums;
	}
	:global(:where(.hkg-pp-box)) {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 14px;
		height: 14px;
		flex: none;
		border: 1.5px solid currentColor;
		border-radius: var(--hkg-radius, 3px);
	}
	:global(:where(.hkg-pp-option[aria-selected='false'] .hkg-pp-box svg)) {
		visibility: hidden;
	}
	:global(:where(.hkg-pp-mark)) {
		display: inline-flex;
		width: 12px;
		flex: none;
	}
	:global(:where(.hkg-pp-more)) {
		margin-inline-start: auto;
	}
	:global([dir='rtl'] :where(.hkg-pp-more)) {
		rotate: 180deg;
	}
	/* A border and not a background: forced colors keep it. */
	:global(:where(.hkg-pp-line)) {
		margin: 4px 0;
		border-top: 1px solid color-mix(in srgb, currentColor 15%, transparent);
	}
	:global(:where(.hkg-pp-item[data-disabled], .hkg-pp-item[aria-disabled='true'])) {
		opacity: 0.45;
		cursor: default;
	}
	:global(
		:where(.hkg-pp-item[data-highlighted], .hkg-pp-item:focus, .hkg-pp-option[data-focus-visible])
	) {
		background: var(--hkg-accent, Highlight);
		color: var(--hkg-accent-fg, HighlightText);
		outline: none;
	}
	:global(:where(.hkg-pp-option:hover)) {
		background: color-mix(in srgb, currentColor 8%, transparent);
	}
	:global(:where(.hkg-pp-hint)) {
		margin: 0;
		padding: 6px 4px;
		opacity: 0.75;
	}
	:global(:where(.hkg-pp-apply)) {
		display: flex;
		align-items: center;
		gap: 8px;
		position: sticky;
		bottom: -12px;
		margin: 0 -12px -12px;
		padding: 8px 12px;
		border-top: 1px solid color-mix(in srgb, currentColor 18%, transparent);
		background: Canvas;
		color: CanvasText;
	}
	:global(:where(.hkg-pp-pending)) {
		flex: 1;
		font-size: 0.8125rem;
	}
	:global(:where(.hkg-pp-text, .hkg-pp-primary)) {
		min-height: 30px;
		padding-inline: 10px;
		border: 1px solid color-mix(in srgb, currentColor 25%, transparent);
		border-radius: var(--hkg-radius, 6px);
		background: none;
		cursor: pointer;
	}
	:global(:where(.hkg-pp-primary:not(:disabled))) {
		border-color: var(--hkg-accent, Highlight);
		background: var(--hkg-accent, Highlight);
		color: var(--hkg-accent-fg, HighlightText);
	}
	:global(:where(.hkg-pp button:disabled)) {
		opacity: 0.45;
		cursor: default;
	}
	:global(:where(.hkg-pp-sr)) {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	:global(:where(.hkg-pp :focus-visible, .hkg-pp-values :focus-visible)) {
		outline: 2px solid var(--hkg-accent, Highlight);
		outline-offset: -2px;
	}
	@media (pointer: coarse) {
		:global(:where(.hkg-pp-handle, .hkg-pp-item, .hkg-pp-text, .hkg-pp-primary, .hkg-pp-filter)) {
			min-height: var(--hkg-touch, 44px);
		}
		:global(:where(.hkg-pp-button)) {
			width: var(--hkg-touch, 44px);
			height: var(--hkg-touch, 44px);
		}
		:global(:where(.hkg-pp-check)) {
			position: relative;
		}
		/* A target of 44 px around the small box. */
		:global(.hkg-pp-check::after) {
			content: '';
			position: absolute;
			inset: -14px;
		}
		:global(:where(.hkg-pp-fields)) {
			max-height: 320px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		:global(:where(.hkg-pp-thumb)) {
			transition: none;
		}
	}
	@media (forced-colors: active) {
		:global(:where(.hkg-pp-switch[aria-checked='true'], .hkg-pp-check[aria-checked='true'])) {
			forced-color-adjust: none;
		}
		:global(:where(.hkg-pp-switch[aria-checked='false'] .hkg-pp-thumb)) {
			background: CanvasText;
		}
	}
</style>
