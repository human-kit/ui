<script lang="ts" module>
	/** The keys that are not event attributes, to warn about each one only one time. */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- not state of the page, only a memory of the warnings
	const warned = new Set<string>();
	function warnOnce(message: string) {
		if (warned.has(message)) return;
		warned.add(message);
		console.warn(`[Grid]: ${message}`);
	}
	const EVENT_PROPS = [
		'rowEvents',
		'cellEvents',
		'headerEvents',
		'sectionEvents',
		'footerEvents'
	] as const;
	const SNIPPET = /^(cell|header|edit|aggregate|filter)_(.*)$/;
	/** The props with a module that changes the columns or the rows, in the order in which they work. */
	const MODULES = [
		'printing',
		'exporting',
		// Before the pages and the pinned rows: it reads all the rows.
		'charting',
		// The modules of the columns of the user, in the order in which they make the columns.
		'calculating',
		'duplicating',
		'renaming',
		'showingValues',
		'groupEditing',
		// Before the pages, because it reads the whole list.
		'finding',
		'columnMoving',
		'headerGroups',
		'rowPinning',
		'rowSpanning',
		'pagination',
		'rowDragging',
		'transactions',
		'cellFlash',
		'tooltips',
		'notes',
		'overlays',
		'aligned',
		'pivoting',
		// The sheet of formulas has its plugin in `module`.
		'formulas'
	] as const;
</script>

<script
	lang="ts"
	generics="
		A,
		const E extends AnyColumn<A, BodyRow<A, S>>,
		S extends A = never,
		D extends string = never,
		G extends string = string,
		M = Record<never, never>,
		HE = never,
		V extends boolean = false,
		Sv extends { fetchAll(options?: never): unknown } = never,
		Editing extends object | undefined = undefined,
		Ranges extends object | undefined = undefined,
		Grouping extends object | undefined = undefined,
		Tree extends object | undefined = undefined,
		Detail extends object | undefined = undefined,
		Filtering extends object | undefined = undefined,
		Sorting extends object | undefined = undefined,
		Menus extends object | undefined = undefined,
		ColumnMoving extends object | undefined = undefined,
		HeaderGroups extends object | undefined = undefined,
		RowPinning extends object | undefined = undefined,
		Pagination extends object | undefined = undefined,
		RowDragging extends object | undefined = undefined,
		Tooltips extends object | undefined = undefined,
		Notes extends object | undefined = undefined,
		Overlays extends object | undefined = undefined,
		Exporting extends object | undefined = undefined,
		Pivoting extends object | undefined = undefined,
		Charting extends object | undefined = undefined,
		Renaming extends object | undefined = undefined,
		Duplicating extends object | undefined = undefined,
		Calculating extends object | undefined = undefined,
		ShowingValues extends object | undefined = undefined,
		GroupEditing extends object | undefined = undefined,
		Finding extends object | undefined = undefined
	"
>
	import {
		getAllContexts,
		mount,
		onMount,
		unmount,
		untrack,
		type Component,
		type Snippet
	} from 'svelte';
	import { dev } from '../internal/environment.js';
	import { getLocaleContext } from '../locale-provider/context.js';
	import {
		createGrid,
		en,
		es,
		type CellCtx,
		type ColumnDef,
		type GridApi,
		type GridOptions,
		type HeaderCtx
	} from './core.js';
	import { renderToString } from './ssr.js';
	import { startNear } from './start.js';
	import { firstContent } from './first-content.js';
	import { Box, toRenderer } from './box.svelte.js';
	import Content from './grid-content.svelte';
	import Look from './parts/look.svelte';
	import { writeBindable } from '../primitives/bindable.js';
	import { withIds } from './source.js';
	import { autoColumns } from './auto-columns.js';
	import type { AnyColumn, BodyRow, GridComponentProps } from './types.js';
	import { LINK, type HandleLink } from './link.js';

	/** What a source with modules of its own gives to its grid. */
	type Wiring<A> = {
		addon: NonNullable<GridOptions<A>['plugins']>[number];
		options: Partial<GridOptions<A>>;
	};

	let {
		grid,
		items = $bindable(),
		columns: ownColumns,
		'aria-label': label,
		'aria-labelledby': labelledby,
		style,
		selectedKeys = $bindable(),
		defaultSelectedKeys,
		sortDescriptor = $bindable(),
		defaultSortDescriptor,
		columnWidths = $bindable(),
		defaultColumnWidths,
		hiddenColumns = $bindable(),
		defaultHiddenColumns,
		section,
		empty,
		footer,
		renderCheckbox,
		renderResizer,
		agent,
		element = $bindable(),
		locale,
		messages,
		onSelectionChange,
		onSortChange,
		onColumnWidthsChange,
		onHiddenColumnsChange,
		selectedRanges = $bindable(),
		defaultSelectedRanges,
		onCellSelectionChange,
		rangeStatus,
		groupBy = $bindable(),
		defaultGroupBy,
		onGroupByChange,
		expanded = $bindable(),
		defaultExpanded,
		onExpandedChange,
		detailKeys = $bindable(),
		defaultDetailKeys,
		onDetailKeysChange,
		group,
		rowDetail,
		filter = $bindable(),
		defaultFilter,
		onFilterChange,
		quickFilter = $bindable(),
		defaultQuickFilter,
		onQuickFilterChange,
		sortDescriptors = $bindable(),
		defaultSortDescriptors,
		onSortDescriptorsChange,
		columnOrder = $bindable(),
		defaultColumnOrder,
		onColumnOrderChange,
		columnPins = $bindable(),
		defaultColumnPins,
		onColumnPinsChange,
		collapsedColumnGroups = $bindable(),
		defaultCollapsedColumnGroups,
		onCollapsedColumnGroupsChange,
		page = $bindable(),
		defaultPage,
		onPageChange,
		cellNotes = $bindable(),
		defaultCellNotes,
		onCellNotesChange,
		pageSize = $bindable(),
		defaultPageSize,
		onPageSizeChange,
		pivot = $bindable(),
		defaultPivot,
		onPivotChange,
		chart = $bindable(),
		defaultChart,
		onChartChange,
		columnNames = $bindable(),
		defaultColumnNames,
		onColumnNamesChange,
		columnGroupNames = $bindable(),
		defaultColumnGroupNames,
		onColumnGroupNamesChange,
		columnCopies = $bindable(),
		defaultColumnCopies,
		onColumnCopiesChange,
		calculatedColumns = $bindable(),
		defaultCalculatedColumns,
		onCalculatedColumnsChange,
		shownValues = $bindable(),
		defaultShownValues,
		onShownValuesChange,
		findText = $bindable(),
		defaultFindText,
		onFindTextChange,
		...rest
	}: GridComponentProps<
		A,
		E,
		S,
		D,
		G,
		{
			editing: Editing;
			ranges: Ranges;
			grouping: Grouping;
			tree: Tree;
			detail: Detail;
			filtering: Filtering;
			sorting: Sorting;
			menus: Menus;
			columnMoving: ColumnMoving;
			headerGroups: HeaderGroups;
			rowPinning: RowPinning;
			pagination: Pagination;
			rowDragging: RowDragging;
			tooltips: Tooltips;
			notes: Notes;
			overlays: Overlays;
			exporting: Exporting;
			pivoting: Pivoting;
			charting: Charting;
			renaming: Renaming;
			duplicating: Duplicating;
			calculating: Calculating;
			showingValues: ShowingValues;
			groupEditing: GroupEditing;
			finding: Finding;
		},
		M,
		HE,
		V,
		Sv
	> = $props();

	/**
	 * Gives a change to the `bind:` of the application. The grid has its own state, so a prop with no binding
	 * keeps the value of the application, and only a new value from there changes the grid.
	 */
	// svelte-ignore state_referenced_locally
	const passed = rest.valueOf();
	const write = (name: string, value: unknown) =>
		writeBindable(passed as Record<string, unknown>, name, value);

	// A handle has the items and the modules. The grid takes the one that it got at the start.
	const link = untrack(() => grid && (grid as unknown as { [LINK]: HandleLink<A> })[LINK]);
	/** The items after a change of the grid that no `bind:` took, such as rows in a new order. */
	const given = $derived(items as readonly A[]);
	let list = $derived(given);
	const data = $derived(link ? (link.items() as readonly A[]) : list);
	const columns = $derived(ownColumns ?? link?.columns());
	$effect(() => {
		if (dev && (grid && (grid as unknown as { [LINK]: HandleLink<A> })[LINK]) !== link)
			warnOnce('The "grid" prop cannot change. Use `{#key grid}` for a different handle.');
	});

	// The public types get the names and the values from `items` and `columns`. Inside this file a column is
	// one with a value of any type.
	type Column = Omit<ColumnDef<A>, 'id'> & {
		id?: string;
		renderCell?: Snippet<[CellCtx<A>]>;
		cellComponent?: Component<CellCtx<A>>;
		renderHeader?: Snippet<[HeaderCtx<A>]>;
	};

	const context = getAllContexts();
	let provided = $state<string | undefined>();
	getLocaleContext()?.locale.subscribe((value) => (provided = value));
	const lang = $derived(locale ?? provided);
	const words = $derived({
		...(lang?.toLowerCase().startsWith('es') ? es : en),
		...messages
	});

	// The names of DOM attributes go to the host. All the other names are options of the grid.
	const isAttribute = (name: string) => /^(data-|aria-|on[a-z]|id$|title$|dir$)/.test(name);
	const attributes = $derived(
		Object.fromEntries(Object.entries(rest).filter(([k]) => isAttribute(k)))
	);
	const settings = $derived({
		...Object.fromEntries(
			Object.entries(rest).filter(([k]) => !isAttribute(k) && !SNIPPET.test(k))
		),
		...link?.modules
	} as Partial<GridOptions<A>>);
	// The grid reads only the snippets of its own columns, so a change of a different prop keeps the cells.
	const snippet = (name: string) =>
		(rest as Record<string, unknown>)[name] as Snippet<[unknown]> | undefined;
	/** Without `columns`, they come from the fields of the items. They stay while the fields are the same. */
	let made: { key: string; columns: Column[] } = { key: '', columns: [] };
	function fromData(): Column[] {
		const next = autoColumns<A>(data as A[], {}, lang);
		const key = `${lang} ${next.map((c) => c.accessorKey)}`;
		if (key !== made.key) made = { key, columns: next as unknown as Column[] };
		return made.columns;
	}
	const source = $derived(withIds((columns as unknown as Column[] | undefined) ?? fromData()));

	// The warnings for an application without types.
	$effect(() => {
		if (!dev) return;
		for (const prop of EVENT_PROPS)
			for (const key in settings[prop])
				if (!key.startsWith('on'))
					warnOnce(`"${prop}.${key}" is not an event attribute. Use "on${key}".`);
		const ids = new Set(source.map((c) => c.id));
		if (!settings.editing && source.some((c) => c.edit))
			warnOnce('A column has "edit" and the grid has no "editing" prop: the cells are read-only.');
		for (const name in rest) {
			const id = SNIPPET.exec(name)?.[2];
			if (id !== undefined && !ids.has(id))
				warnOnce(`"${name}" has no column with the id "${id}".`);
		}
		// Some rows, because a section row or an optional field must not give a warning.
		const sample = untrack(() => {
			const rows = data as A[] | { length: number; row(i: number): A | undefined };
			return Array.from({ length: Math.min(50, rows.length) }, (_, i) =>
				Array.isArray(rows) ? rows[i] : rows.row(i)
			).filter((row) => row !== undefined && row !== null);
		});
		if (!sample.length) return;
		for (const c of source)
			if (
				c.kind !== 'selection' &&
				!c.accessorKey &&
				!c.accessor &&
				!c.format &&
				!c.cell &&
				!c.renderCell &&
				!c.cellComponent &&
				!snippet(`cell_${c.id}`) &&
				!sample.some((row) => c.id in (row as object))
			)
				warnOnce(
					`The column "${c.id}" shows nothing: it has no "accessorKey", "accessor" or content.`
				);
	});

	let host: HTMLDivElement;
	let g: GridApi<A> | undefined = $state.raw();
	let sentSel: unknown, sentSort: unknown, sentW: unknown, sentH: unknown, sentR: unknown;
	let sentBy: unknown, sentOpen: unknown, sentDetails: unknown;
	/** A change from the prop `groupBy` is not news for the application. */
	let quiet = false;

	// The same snippet gives the same renderer, so a new array of the same columns keeps the cells and their controls.
	const renderers = new WeakMap<object, ReturnType<typeof toRenderer>>(),
		keyedRenderers = new WeakMap<object, ReturnType<typeof toRenderer>>();
	function rendererOf(
		content: Snippet<[never]> | undefined,
		component?: Component<never>,
		keyed = false
	) {
		const made = keyed ? keyedRenderers : renderers,
			key = content ?? component!;
		let renderer = made.get(key);
		if (!renderer)
			made.set(
				key,
				(renderer = toRenderer(
					context,
					content as Snippet<[unknown]>,
					component as unknown as Component<Record<string, unknown>>,
					keyed
				))
			);
		return renderer;
	}
	// A snippet of the grid is for one column of this grid, so it wins over the content of the column.
	const cols = $derived(
		source.map(({ renderCell, cellComponent, renderHeader, ...c }): ColumnDef<A> => {
			const cell = snippet(`cell_${c.id}`),
				editor = snippet(`edit_${c.id}`),
				header = snippet(`header_${c.id}`) ?? (renderHeader as Snippet<[unknown]> | undefined),
				totals = snippet(`aggregate_${c.id}`),
				custom = snippet(`filter_${c.id}`);
			return {
				...c,
				filterCell: custom ? toRenderer(context, custom) : c.filterCell,
				cell: cell
					? rendererOf(cell, undefined, c.interactive)
					: renderCell || cellComponent
						? rendererOf(renderCell, cellComponent as Component<never>, c.interactive)
						: // A renderer of your own, such as `sparklineCell`.
							c.cell,
				headerCell: header ? rendererOf(header) : c.headerCell,
				aggregateCell: totals ? toRenderer(context, totals) : undefined,
				editor: editor
					? (toRenderer(context, editor) as unknown as ColumnDef<A>['editor'])
					: undefined
			};
		})
	);
	const foot = $derived(
		footer?.map((row) =>
			Object.fromEntries(
				Object.entries(row).map(([id, v]) => [
					id,
					typeof v === 'function' ? toRenderer(context, v as unknown as Snippet<[unknown]>) : v
				])
			)
		)
	);
	let blank: Record<string, unknown> | undefined;
	const parts = $derived({
		footer: foot,
		section: section
			? toRenderer(context, section as Snippet<[unknown]>, undefined, true)
			: undefined,
		checkbox: renderCheckbox
			? toRenderer(context, renderCheckbox as Snippet<[unknown]>)
			: undefined,
		resizer: renderResizer ? toRenderer(context, renderResizer as Snippet<[unknown]>) : undefined,
		group: group ? toRenderer(context, group as Snippet<[unknown]>) : undefined,
		rowDetail: rowDetail
			? (toRenderer(context, rowDetail as Snippet<[unknown]>) as GridOptions<A>['rowDetail'])
			: undefined,
		empty:
			typeof empty === 'function'
				? (target: HTMLElement) => {
						if (blank) void unmount(blank);
						blank = mount(Content, {
							target,
							props: { box: new Box(undefined, empty as Snippet<[unknown]>) },
							context
						});
					}
				: empty
	});
	const start = () => ({
		selectedKeys: selectedKeys ?? defaultSelectedKeys,
		sort:
			sortDescriptor ?? defaultSortDescriptor ?? (sortDescriptors ?? defaultSortDescriptors)?.[0],
		sortDescriptors: sortDescriptors ?? defaultSortDescriptors,
		columnOrder: columnOrder ?? defaultColumnOrder,
		columnPins: columnPins ?? defaultColumnPins,
		collapsedColumnGroups: collapsedColumnGroups ?? defaultCollapsedColumnGroups,
		page: page ?? defaultPage,
		pageSize: pageSize ?? defaultPageSize,
		cellNotes: cellNotes ?? defaultCellNotes,
		pivot: pivot ?? defaultPivot,
		chart: chart ?? defaultChart,
		columnNames: columnNames ?? defaultColumnNames,
		columnGroupNames: columnGroupNames ?? defaultColumnGroupNames,
		columnCopies: columnCopies ?? defaultColumnCopies,
		calculatedColumns: calculatedColumns ?? defaultCalculatedColumns,
		shownValues: shownValues ?? defaultShownValues,
		findText: findText ?? defaultFindText,
		columnWidths: columnWidths ?? defaultColumnWidths,
		hiddenColumns: hiddenColumns ?? defaultHiddenColumns,
		groupBy: groupBy ?? defaultGroupBy,
		expanded: expanded ?? defaultExpanded,
		detailKeys: detailKeys ?? defaultDetailKeys,
		filter: filter ?? defaultFilter,
		quickFilter: quickFilter ?? defaultQuickFilter
	});
	// The options of the core from the props. The types of the props are stricter than the ones of the core.
	const options = (props: Record<string, unknown>) => props as unknown as GridOptions<A>;
	/** How many rows the first content needs: the ones of the height of the grid, or 30. */
	function firstRows(css: string | undefined, { rowHeight = 32 }: Partial<GridOptions<A>>) {
		const height = Number(/(?:^|[;\s])height:\s*([\d.]+)px/.exec(css ?? '')?.[1]);
		return height && typeof rowHeight === 'number'
			? Math.min(80, Math.ceil(height / rowHeight))
			: undefined;
	}
	// The server and the client make the same markup, thus the hydration agrees. The grid replaces it when it mounts.
	const html = untrack(() =>
		renderToString(
			options({
				...settings,
				...start(),
				data,
				columns: source,
				footer,
				rowDetail: rowDetail && (() => ({ update() {} })),
				locale: lang,
				label,
				messages: words
			}),
			firstRows(style, settings),
			// Only on the server: in a browser the grid mounts the snippets.
			{
				cell: (c, ctx) =>
					firstContent(
						context,
						ctx,
						(snippet(`cell_${c.id}`) ?? (c as Column).renderCell) as Snippet<[never]>,
						(c as Column).cellComponent as Component<never>
					),
				header: (c, ctx) =>
					firstContent(
						context,
						ctx,
						(snippet(`header_${c.id}`) ?? (c as Column).renderHeader) as Snippet<[never]>
					),
				section: (ctx) => firstContent(context, ctx, section as Snippet<[never]>),
				checkbox: renderCheckbox
					? (ctx) => firstContent(context, ctx, renderCheckbox as Snippet<[never]>)
					: undefined,
				empty: () =>
					typeof empty === 'function'
						? firstContent(context, undefined, empty as Snippet<[never]>)
						: undefined,
				footer: (part, ctx) => firstContent(context, ctx, part as Snippet<[never]>)
			},
			!style
		)
	);

	onMount(() => {
		if (dev && !label && !labelledby)
			console.warn(
				'[Grid]: Provide either "aria-label" or "aria-labelledby" so the grid has an accessible name.'
			);
		// A handle is for one grid: a second one gets an error here, before it makes anything.
		const release = link?.claim();
		let made: GridApi<A> | undefined;
		const later = startNear(host, () => {
			made = untrack(begin);
			if (link) link.begin = undefined;
		});
		if (link && later) link.begin = later.begin;
		return () => {
			later?.forget();
			if (link) link.begin = undefined;
			g = element = undefined;
			release?.();
			made?.destroy();
			if (blank) void unmount(blank);
		};
	});

	/** Makes the grid in the place of the first content. */
	function begin() {
		sentSel = selectedKeys;
		sentSort = sortDescriptor;
		sentW = columnWidths;
		sentH = hiddenColumns;
		sentBy = groupBy;
		sentOpen = expanded;
		sentDetails = detailKeys;
		const own: Partial<GridOptions<A>> = {
			// The read after the write gives the value that the effects compare: the one of a `bind:`, or the one
			// that the application gave.
			onSelectionChange: (s) => {
				write('selectedKeys', s);
				sentSel = selectedKeys;
				onSelectionChange?.(s);
			},
			onSortChange: (s) => {
				write('sortDescriptor', s);
				sentSort = sortDescriptor;
				onSortChange?.(s as Parameters<NonNullable<typeof onSortChange>>[0]);
			},
			onColumnWidthsChange: (w) => {
				write('columnWidths', w);
				sentW = columnWidths;
				onColumnWidthsChange?.(w as Parameters<NonNullable<typeof onColumnWidthsChange>>[0]);
			},
			onHiddenColumnsChange: (h) => {
				write('hiddenColumns', h);
				sentH = hiddenColumns;
				onHiddenColumnsChange?.(h as Parameters<NonNullable<typeof onHiddenColumnsChange>>[0]);
			},
			onCellSelectionChange: (r) => {
				write('selectedRanges', r);
				sentR = selectedRanges;
				onCellSelectionChange?.(r as Parameters<NonNullable<typeof onCellSelectionChange>>[0]);
			},
			onGroupByChange: (ids) => {
				write('groupBy', ids);
				sentBy = groupBy;
				if (!quiet) onGroupByChange?.(ids as Parameters<NonNullable<typeof onGroupByChange>>[0]);
			},
			onExpandedChange: (state) => {
				write('expanded', state);
				sentOpen = expanded;
				onExpandedChange?.(state);
			},
			onDetailKeysChange: (keys) => {
				write('detailKeys', keys);
				sentDetails = detailKeys;
				onDetailKeysChange?.(keys);
			},
			// The module compares the model by its value, so the change does not come back to the application.
			onFilterChange: (model) => {
				write('filter', model);
				onFilterChange?.(model);
			},
			onQuickFilterChange: (text) => {
				write('quickFilter', text);
				onQuickFilterChange?.(text);
			},
			onColumnOrderChange: (ids) => {
				write('columnOrder', ids);
				onColumnOrderChange?.(ids as Parameters<NonNullable<typeof onColumnOrderChange>>[0]);
			},
			// The options of modules that the core does not know.
			...({
				onPivotChange: (next: NonNullable<typeof pivot>) => {
					write('pivot', next);
					onPivotChange?.(next);
				},
				onChartChange: (next: NonNullable<typeof chart>) => {
					write('chart', next);
					onChartChange?.(next);
				},
				onColumnNamesChange: (next: NonNullable<typeof columnNames>) => {
					write('columnNames', next);
					onColumnNamesChange?.(next);
				},
				onColumnGroupNamesChange: (next: NonNullable<typeof columnGroupNames>) => {
					write('columnGroupNames', next);
					onColumnGroupNamesChange?.(next);
				},
				onColumnCopiesChange: (next: NonNullable<typeof columnCopies>) => {
					write('columnCopies', next);
					onColumnCopiesChange?.(next);
				},
				onCalculatedColumnsChange: (next: NonNullable<typeof calculatedColumns>) => {
					write('calculatedColumns', next);
					onCalculatedColumnsChange?.(next);
				},
				onFindTextChange: (text: string) => {
					write('findText', text);
					onFindTextChange?.(text);
				},
				onShownValuesChange: (next: NonNullable<typeof shownValues>) => {
					write('shownValues', next);
					onShownValuesChange?.(next);
				},
				onItemsChange: (next: A[]) => {
					if (link) link.setItems(next);
					else if (!write('items', next)) list = next;
				},
				onCellNotesChange: (next: NonNullable<typeof cellNotes>) => {
					write('cellNotes', next);
					onCellNotesChange?.(next);
				},
				onPageSizeChange: (next: number | 'auto') => {
					write('pageSize', next);
					onPageSizeChange?.(next);
				},
				onPageChange: (next: number) => {
					write('page', next);
					onPageChange?.(next);
				},
				onCollapsedColumnGroupsChange: (ids: string[]) => {
					write('collapsedColumnGroups', ids);
					onCollapsedColumnGroupsChange?.(ids as G[]);
				}
			} as object),
			onColumnPinsChange: (pins) => {
				write('columnPins', pins);
				onColumnPinsChange?.(pins as Parameters<NonNullable<typeof onColumnPinsChange>>[0]);
			},
			onSortDescriptorsChange: (list) => {
				write('sortDescriptors', list);
				onSortDescriptorsChange?.(
					list as Parameters<NonNullable<typeof onSortDescriptorsChange>>[0]
				);
			}
		};
		// A source that needs modules of its own, such as the rows of a server, brings them.
		const wiring = (data as { wiring?: Wiring<A> }).wiring;
		if (dev && wiring) {
			if (settings.tree || settings.detail || settings.grouping || settings.isSection)
				warnOnce('A grid with server rows cannot have "tree", "detail", "grouping" or sections.');
			if (!columns) warnOnce('A grid with server rows needs "columns".');
		}
		const plugins = MODULES.map((name) => (settings as Record<string, unknown>)[name])
			.filter(Boolean)
			.map((m) => (m as { module?: unknown }).module ?? m) as NonNullable<
			GridOptions<A>['plugins']
		>;
		const made = createGrid<A>(
			host,
			options({
				...settings,
				// The module of the handle is the last one: it sees what the others did.
				plugins: [...plugins, ...(wiring ? [wiring.addon] : []), ...(link ? [link.watch] : [])],
				...parts,
				...start(),
				...own,
				...wiring?.options,
				context,
				data,
				columns: cols,
				label,
				labelledby,
				locale: lang,
				messages: words
			})
		);
		g = made;
		link?.attach(made);
		element = made.root;
		sentR = selectedRanges;
		const first = selectedRanges ?? defaultSelectedRanges;
		if (first) made.ranges?.select(first);
		return made;
	}

	let shown: unknown, applied: Record<string, unknown> | undefined;
	$effect(() => {
		const next = data,
			x = g;
		if (!x) return;
		if (shown === undefined) shown = next;
		else if (next !== shown) {
			shown = next;
			untrack(() => x.setData(next));
		}
	});
	$effect(() => {
		const next = {
				...settings,
				...parts,
				// Only for a grid that has the props, so a plain grid gets no new option.
				...(filter !== undefined && { filter }),
				...(sortDescriptors !== undefined && { sortDescriptors }),
				...(quickFilter !== undefined && { quickFilter }),
				...(columnOrder !== undefined && { columnOrder }),
				...(columnPins !== undefined && { columnPins }),
				...(collapsedColumnGroups !== undefined && { collapsedColumnGroups }),
				...(page !== undefined && { page }),
				...(pageSize !== undefined && { pageSize }),
				...(cellNotes !== undefined && { cellNotes }),
				...(pivot !== undefined && { pivot }),
				...(chart !== undefined && { chart }),
				...(columnNames !== undefined && { columnNames }),
				...(columnGroupNames !== undefined && { columnGroupNames }),
				...(columnCopies !== undefined && { columnCopies }),
				...(calculatedColumns !== undefined && { calculatedColumns }),
				...(shownValues !== undefined && { shownValues }),
				...(findText !== undefined && { findText }),
				columns: cols,
				label,
				labelledby,
				locale: lang,
				messages: words
			},
			x = g;
		if (!x) return;
		const now = next as Record<string, unknown>,
			before = applied;
		applied = now;
		if (!before) return;
		// Only the options with a new value. The core reads all the rows again for some of them.
		const changed = Object.fromEntries(
			[...new Set([...Object.keys(before), ...Object.keys(now)])]
				.filter((name) => before[name] !== now[name])
				.map((name) => [name, now[name]])
		);
		if (Object.keys(changed).length) untrack(() => x.update(options(changed)));
	});
	// `accessor`, `format`, `rowAttributes` and the other functions can read state. This effect reads the mounted rows, so a
	// change of that state paints them again. It also runs when the scroll stops, to read the rows that came in.
	let settled = $state(0);
	$effect(() => {
		const x = g;
		if (x) x.onIdle = () => (settled += 1);
	});
	$effect(() => {
		void settled;
		g?.reread();
	});
	$effect(() => {
		const s = selectedKeys,
			x = g;
		if (x && s !== sentSel) {
			sentSel = s;
			untrack(() => x.setSelectedKeys(s ?? []));
		}
	});
	$effect(() => {
		const s = sortDescriptor,
			x = g;
		if (x && s !== sentSort) {
			sentSort = s;
			untrack(() => x.setSort(s, true));
		}
	});
	$effect(() => {
		const w = columnWidths,
			x = g;
		if (x && w !== sentW) {
			sentW = w;
			untrack(() => x.setColumnWidths(w ?? []));
		}
	});
	$effect(() => {
		const h = hiddenColumns,
			x = g;
		if (x && h !== sentH) {
			sentH = h;
			untrack(() => x.setHiddenColumns(h ?? [], true));
		}
	});
	$effect(() => {
		const r = selectedRanges,
			x = g;
		if (x && r !== sentR) {
			sentR = r;
			untrack(() => x.ranges?.select(r ?? []));
		}
	});
	$effect(() => {
		const ids = groupBy,
			x = g;
		if (x && ids !== sentBy) {
			sentBy = ids;
			untrack(() => {
				quiet = true;
				x.expansion?.setGroupBy((ids ?? []) as never);
				quiet = false;
			});
		}
	});
	$effect(() => {
		const state = expanded,
			x = g;
		if (x && state !== sentOpen) {
			sentOpen = state;
			untrack(() => x.expansion?.setExpanded(state ?? true));
		}
	});
	$effect(() => {
		const keys = detailKeys,
			x = g;
		if (x && keys !== sentDetails) {
			sentDetails = keys;
			untrack(() => x.details?.set(keys ?? []));
		}
	});
	// The totals are read only for the snippet that shows them.
	const totals = $derived(rangeStatus ? g?.ranges?.summary : undefined);
	$effect(() => {
		const x = g,
			a = agent;
		if (!x || !a) return;
		let stop: (() => void) | undefined;
		let gone = false;
		// The tools load with the first grid that has `agent`.
		void import('./agent.js').then(({ exposeToAgents }) => {
			if (!gone) stop = untrack(() => exposeToAgents(x, a).stop);
		});
		return () => {
			gone = true;
			stop?.();
		};
	});
</script>

<div
	bind:this={host}
	style={style ? `width:100%;${style}` : 'display:contents;max-height:inherit'}
	data-grid-root
	{...attributes}
>
	<!-- `renderToString` escapes each value. The HTML of the server also has the content of the snippets, so the
		two texts are not the same: the last comment is for the hydration, not for the compiler. -->
	<!-- eslint-disable svelte/no-at-html-tags, svelte/no-unused-svelte-ignore -->
	<!-- svelte-ignore hydration_html_changed -->
	{@html html}
	<!-- eslint-enable svelte/no-at-html-tags, svelte/no-unused-svelte-ignore -->
</div>
<!-- The styles of the controls of the modules come with this part: one file for all the grids of a page. -->
<Look>
	{#if rangeStatus && totals}{@render rangeStatus(totals)}{/if}
</Look>

<!-- The look of the first content. It is in the styles of the page, not in the content: the browser styles the full
	page again when a style element goes away. The layer lets a class of the application win. -->
<style>
	@layer base {
		:global(:where(.hkg-first .hkg-first-r, .hkg-first .hkg-first-head)) {
			background: var(--hkg-bg, Canvas);
		}
		:global(:where(.hkg-first .hkg-f)) {
			padding-inline: 8px;
			overflow: hidden;
			white-space: nowrap;
			text-overflow: ellipsis;
			align-content: center;
		}
		:global(:where(.hkg-first .hkg-f[data-pinned])) {
			background: var(--hkg-pin-bg, var(--hkg-bg, Canvas));
		}
		:global(:where(.hkg-first .hkg-first-cb[data-custom])) {
			display: flex;
			align-items: center;
			justify-content: center;
			width: 100%;
			height: 100%;
		}
		:global(:where(.hkg-first .hkg-first-cb:not([data-custom]))) {
			display: inline-grid;
			place-items: center;
			width: 1rem;
			height: 1rem;
			box-sizing: border-box;
			border: 1px solid color-mix(in srgb, var(--hkg-ink) 60%, var(--hkg-paper));
			border-radius: var(--hkg-radius, 3px);
			background: var(--hkg-paper);
			color: var(--hkg-paper);
			vertical-align: middle;
			line-height: 1;
		}
		:global(:where(.hkg-first .hkg-first-cb[data-on]:not([data-custom]))) {
			border-color: var(--hkg-ink);
			background: var(--hkg-ink);
		}
		:global(:where(.hkg-first .hkg-first-cb[data-on]:not([data-custom])))::before {
			content: '';
			width: 0.75rem;
			height: 0.75rem;
			background: currentColor;
			mask: url('data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272.5%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27m5 12.5 4.5 4.5L19 7.5%27/%3E%3C/svg%3E')
				center / contain no-repeat;
		}
		:global(:where(.hkg-first .hkg-first-cb[data-on='mixed']:not([data-custom])))::before {
			mask-image: url('data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272.5%27 stroke-linecap=%27round%27%3E%3Cpath d=%27M6 12h12%27/%3E%3C/svg%3E');
		}
		:global(:where(.hkg-first .hkg-f)) {
			position: relative;
		}
		:global(:where(.hkg-first > *)) {
			flex: none;
		}
		:global(:where(.hkg-first > .hkg-first-body)) {
			flex: 1 0 auto;
		}
		:global(:where(.hkg-first > .hkg-first-head)) {
			position: sticky;
			top: 0;
			z-index: 2;
			width: fit-content;
			min-width: 100%;
		}
		:global(:where(.hkg-first > .hkg-first-foot)) {
			position: sticky;
			bottom: 0;
			z-index: 2;
			width: fit-content;
			min-width: 100%;
			background: var(--hkg-bg, Canvas);
		}
		:global(:where(.hkg-first .hkg-first-r[data-group])) {
			background: var(--hkg-group-bg, color-mix(in srgb, CanvasText 4%, var(--hkg-bg, Canvas)));
		}
		:global(:where(.hkg-first .hkg-first-r:is([data-group], [data-total], [data-grid-pinned-row]))),
		:global(:where(.hkg-first .hkg-g)) {
			font-weight: 600;
		}
		:global(:where(.hkg-first .hkg-g)) {
			background: linear-gradient(
					color-mix(in srgb, CanvasText 22%, transparent),
					color-mix(in srgb, CanvasText 22%, transparent)
				)
				bottom / calc(100% - 16px) 1px no-repeat;
		}
		:global(:where(.hkg-first .hkg-f[data-pin-edge][data-pinned='left'])) {
			border-inline-end: 1px solid color-mix(in srgb, CanvasText 18%, transparent);
		}
		:global(:where(.hkg-first .hkg-f[data-pin-edge][data-pinned='right'])) {
			border-inline-start: 1px solid color-mix(in srgb, CanvasText 18%, transparent);
		}
		/* The sign of an expander, open or closed. */
		:global(:where(.hkg-first .hkg-m)) {
			position: absolute;
			top: calc(50% - 12px);
			display: grid;
			place-items: center;
			width: 24px;
			height: 24px;
		}
		:global(:where(.hkg-first .hkg-m))::before {
			content: '';
			width: 6px;
			height: 6px;
			box-sizing: border-box;
			border: solid currentColor;
			border-width: 1.5px 1.5px 0 0;
			rotate: 45deg;
		}
		:global(:where(.hkg-first .hkg-m[data-open]))::before {
			rotate: 135deg;
		}
		:global(:where(.hkg-first .hkg-n)) {
			margin-inline-start: 0.4em;
			opacity: 0.65;
			font-weight: normal;
		}
		/* A value that comes later. */
		:global(:where(.hkg-first .hkg-w)) {
			display: block;
			width: min(60%, 120px);
			height: 10px;
			border-radius: var(--hkg-radius, 5px);
			background: color-mix(in srgb, currentColor 11%, transparent);
		}
		/* The arrow of the sort. */
		:global(:where(.hkg-first .hkg-a)) {
			margin-inline: 0.35em;
			font-size: 0.85em;
		}
		:global(:where(.hkg-first .hkg-a))::before,
		:global(:where(.hkg-first .hkg-b))::before {
			content: '';
			display: inline-block;
			width: 0.95em;
			height: 0.95em;
			vertical-align: -0.125em;
			background: currentColor;
			mask: url('data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272.5%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M12 19V5M6 11l6-6 6 6%27/%3E%3C/svg%3E')
				center / contain no-repeat;
		}
		:global(:where(.hkg-first .hkg-a[data-down]))::before {
			rotate: 180deg;
		}
		:global(:where(.hkg-first .hkg-b)) {
			display: none;
			color: color-mix(in srgb, currentColor 65%, transparent);
		}
		/* The fields of the filter row. */
		:global(:where(.hkg-first .hkg-i)) {
			box-sizing: border-box;
			height: 28px;
			margin-inline: 5px;
			border: 1px solid color-mix(in srgb, var(--hkg-ink) 18%, var(--hkg-paper));
			border-radius: var(--hkg-radius, 6px);
		}
		@media (pointer: coarse) {
			:global(:where(.hkg-first .hkg-f:has(> .hkg-b))) {
				padding-inline-end: 44px;
			}
			:global(:where(.hkg-first .hkg-f:not(:first-child):has(> .hkg-b[data-menu])))::before {
				content: '';
				position: absolute;
				inset-inline-start: 0;
				top: 4px;
				height: 24px;
				border-inline-start: 1px solid color-mix(in srgb, currentColor 18%, transparent);
			}
			:global(:where(.hkg-first .hkg-i)) {
				height: 32px;
			}
			:global(:where(.hkg-first .hkg-b)) {
				position: absolute;
				inset-block: 0;
				inset-inline-end: 10px;
				display: grid;
				place-items: center;
				width: 32px;
			}
			:global(:where(.hkg-first .hkg-f[data-end]:has(> .hkg-b))) {
				padding-inline: 44px 8px;
			}
			:global(:where(.hkg-first .hkg-f[data-end] > .hkg-b)) {
				inset-inline: 4px auto;
			}
			:global(:where(.hkg-first .hkg-b))::before {
				width: 14px;
				height: 14px;
				mask-image: url('data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 16 16%27%3E%3Cpath d=%27M2 3h12l-4.5 5.5V13l-3-1.5v-3z%27 fill=%27none%27 stroke=%27black%27 stroke-width=%271.25%27 stroke-linejoin=%27round%27/%3E%3C/svg%3E');
			}
			:global(:where(.hkg-first .hkg-b[data-menu]))::before {
				width: 16px;
				height: 16px;
				mask-image: url('data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 16 16%27%3E%3Ccircle cx=%278%27 cy=%273.5%27 r=%271.15%27/%3E%3Ccircle cx=%278%27 cy=%278%27 r=%271.15%27/%3E%3Ccircle cx=%278%27 cy=%2712.5%27 r=%271.15%27/%3E%3C/svg%3E');
			}
		}
	}
</style>
