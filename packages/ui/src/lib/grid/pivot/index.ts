/** Pivot: `<Grid {pivoting} bind:pivot>`. Pass `pivoting` from `@human-kit/ui/grid/pivot`. */
import { mount, unmount } from 'svelte';
import type { ToolKit } from '../agent.js';
import type { GridApi, PluginHooks, PluginHost } from '../core.js';
import { PivotController, type PivotOptions } from './controller.svelte.js';
import type { PivotFieldInfo } from './fields.js';
import type { AnyPivotModel, DatePart, PivotModel } from './model.js';
import { tools } from './tool.js';
import View from './pivot-view.svelte';
import type { PivotRow } from './view.js';

export { en as pivotEn, es as pivotEs, type GridPivotMessages } from './messages.js';
export { default as PivotPanel } from './pivot-panel.svelte';
export { MAX_PIVOT_COLUMNS } from './controller.svelte.js';
export type { FieldKind, PivotFieldInfo } from './fields.js';
export type {
	AnyPivotModel,
	DatePart,
	PivotField,
	PivotFilter,
	PivotModel,
	PivotValue,
	ShowPivotAs
} from './model.js';
export type { PivotRow } from './view.js';

/** The source rows of one cell of a pivot. */
export type PivotDrill<T = unknown> = {
	rows: T[];
	/** The texts of the row and of its parents, from the first level. */
	rowPath: string[];
	/** The texts of the column, from the first level. */
	columnPath: string[];
	/** The name of the value, such as "Sum of Total". */
	label: string;
	value: unknown;
	/** The value as the cell shows it. */
	text: string;
};

/** `grid.pivot`. */
export type GridPivotApi<T = unknown> = {
	/** `true` while the grid shows the pivot. */
	readonly active: boolean;
	readonly model: PivotModel<T>;
	/** Replaces the model. `onPivotChange` hears it. */
	set(model: PivotModel<T>): void;
	/** Shows the pivot or the plain rows. The model stays. */
	toggle(on?: boolean): void;
	/** The fields that the pivot can use. */
	readonly fields: readonly PivotFieldInfo[];
	/** The values of one field, for a filter. */
	values(field: string, by?: DatePart): { value: unknown; label: string; count: number }[];
	/** `true` while a large pivot is calculated. */
	readonly busy: boolean;
	/** Ends when the calculation is done and the pivot shows. */
	settled(): Promise<void>;
	/** The size of the result, or nothing while the pivot does not show. */
	readonly result: { rows: number; columns: number; tooMany?: number } | undefined;
	/** The grid that shows the pivot: use it to export or to print what you see. */
	readonly grid: GridApi<PivotRow> | undefined;
	/** The source rows of one cell: the key of its row and the id of its column in `grid`. */
	drill(row: string, column: string): PivotDrill<T> | undefined;
	/** The state that the panel reads. */
	readonly controller: PivotController;
	/** The tools for an agent: see `exposeToAgents`. */
	tools?(kit: ToolKit): void;
};

/** The module of the pivot. Pass it to the `pivoting` prop. */
export function pivoting<T>(host: PluginHost<T>): PluginHooks<T, { pivot: GridPivotApi<T> }> {
	const o = () => host.options() as PivotOptions;
	const controller = new PivotController();
	/** The positions of the rows that pass the filter of the plain grid. */
	let order: Uint32Array | null = null;
	let stale = false;
	let shown: { view: Record<string, unknown>; holder: HTMLElement } | undefined;
	let scroll = { top: 0, left: 0 };
	let first = true;

	controller.options = o();
	controller.model = o().pivot ?? o().defaultPivot ?? {};
	controller.pull = () => {
		if (!stale) return;
		stale = false;
		const source = host.source();
		const { isSection, getChildren } = o();
		const items: T[] = [];
		const length = order ? order.length : source.length;
		for (let k = 0; k < length; k++) {
			const row = source.row(order ? order[k] : k);
			if (row === undefined || isSection?.(row) || getChildren?.(row)?.length) continue;
			items.push(row);
		}
		controller.items = items;
		controller.source = o().columns.map((c) => ({
			...c,
			id: c.id ?? String(c.accessorKey)
		}));
	};

	/** The panel reads the items while it renders, so they come in a task of their own. */
	function changed() {
		if (stale) return;
		stale = true;
		queueMicrotask(() => controller.pull!());
	}

	const inside = (element: Element) => element.contains(element.ownerDocument.activeElement);

	function show() {
		const root = host.root;
		const parent = root.parentElement;
		if (!parent) return;
		const holder = root.ownerDocument.createElement('div');
		holder.className = 'hkg-pv';
		if (!o().fit) holder.style.height = '100%';
		const focused = inside(root);
		scroll = { top: root.scrollTop, left: root.scrollLeft };
		parent.insertBefore(holder, root.nextSibling);
		root.style.display = 'none';
		const view = mount(View, {
			target: holder,
			props: { controller, say: host.say, takeFocus: focused },
			context: o().context as Map<unknown, unknown> | undefined
		});
		shown = { view, holder };
	}

	function hide(restore: boolean) {
		if (!shown) return;
		const { view, holder } = shown;
		shown = undefined;
		const focused = inside(holder);
		void unmount(view);
		holder.remove();
		controller.grid = undefined;
		if (!restore) return;
		const root = host.root;
		root.style.display = '';
		root.scrollTop = scroll.top;
		root.scrollLeft = scroll.left;
		if (focused) root.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
	}

	controller.onchange = () => {
		if (controller.active === !!shown) return;
		if (controller.active) show();
		else hide(true);
	};

	const api: GridPivotApi<T> = {
		get active() {
			return controller.active;
		},
		get model() {
			return controller.model as PivotModel<T>;
		},
		set: (model) => controller.set(model as AnyPivotModel),
		toggle: (on = !controller.active) => controller.set({ ...controller.model, active: on }),
		get fields() {
			return controller.fields;
		},
		values: (field, by) => controller.values(field, by),
		get busy() {
			return controller.busy;
		},
		settled: () => controller.settled(),
		get result() {
			const view = controller.view;
			if (!controller.active) return;
			if (controller.tooMany !== undefined)
				return { rows: 0, columns: 0, tooMany: controller.tooMany };
			return view && { rows: view.rowCount, columns: view.columns.length - 1 };
		},
		get grid() {
			return controller.grid;
		},
		drill(row, column) {
			const node = controller.view?.byKey.get(row);
			return node === undefined
				? undefined
				: (controller.drill(node, column) as PivotDrill<T> | undefined);
		},
		controller
	};
	api.tools = (kit) => tools(api, kit);

	if (controller.hasModel) controller.schedule();

	return {
		api: { pivot: api },
		view(next) {
			order = next;
			changed();
			if (controller.active) controller.schedule();
			return next;
		},
		refresh() {
			// The first call comes from the mount, and the rows did not change.
			if (first) return void (first = false);
			changed();
			if (controller.active) controller.refresh();
		},
		update(options) {
			const next = o();
			controller.options = next;
			if ('pivot' in options) controller.take(next.pivot ?? {});
			if ('columns' in options) changed();
			if (
				'columns' in options ||
				'locale' in options ||
				'pivotMessages' in options ||
				'pivotColumnLimit' in options ||
				'pivoting' in options
			)
				controller.refresh();
			return undefined;
		},
		destroy() {
			// First: the end of the calculation must not show the view again.
			controller.onchange = undefined;
			controller.destroy();
			hide(false);
		}
	};
}
