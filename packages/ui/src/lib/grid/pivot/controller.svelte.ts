/* eslint-disable @typescript-eslint/no-explicit-any -- rows and values of each type go through this file. */
/**
 * The state of the pivot of one grid: the model, the items that the plain grid shows, and the view that
 * comes from them. The view of the pivot, the panel and the tools of an agent read it.
 */
import type { ColumnDef, GridApi, GridOptions } from '../core.js';
import { cube, type Cube } from './engine.js';
import { fieldsOf, filterItems, levelSpec, levelText, levelValue } from './fields.js';
import type { PivotFieldInfo } from './fields.js';
import { pivotWords, type GridPivotMessages } from './messages.js';
import type { AnyPivotModel, DatePart } from './model.js';
import { levelsOf, measuresOf, pivotView, type PivotRow, type PivotView } from './view.js';
import type { PivotDrill } from './index.js';

export const MAX_PIVOT_COLUMNS = 1000;
/** The time of the first part of the work, which the page waits for. */
const FIRST = 100;
/** The time of each part after it. */
const SLICE = 12;

export type PivotOptions = GridOptions<any> & {
	pivoting?: unknown;
	pivot?: AnyPivotModel;
	defaultPivot?: AnyPivotModel;
	onPivotChange?: (model: AnyPivotModel) => void;
	pivotMessages?: Partial<GridPivotMessages>;
	pivotColumnLimit?: number;
	/** `false` turns the list of the source rows off. A function takes its place. */
	pivotDrill?: false | ((drill: PivotDrill<any>) => void);
	exporting?: unknown;
	printing?: unknown;
	tooltips?: unknown;
	exportOptions?: unknown;
};

/** A copy of the model that JSON can hold, to compare two models. */
const text = (model: AnyPivotModel | undefined) => JSON.stringify(model ?? null);

export class PivotController {
	model: AnyPivotModel = $state.raw({});
	/** The options of the plain grid. */
	options: PivotOptions = $state.raw({} as PivotOptions);
	/** The columns of the plain grid. */
	source: ColumnDef<any>[] = $state.raw([]);
	/** The rows that the plain grid shows, after its filters. */
	items: readonly unknown[] = $state.raw([]);
	view: PivotView | undefined = $state.raw();
	busy = $state(false);
	tooMany: number | undefined = $state();
	/** The rows that passed the filters of the model. */
	filtered: readonly unknown[] = $state.raw([]);
	/** The grid that shows the pivot. */
	grid: GridApi<PivotRow> | undefined = $state.raw();

	/** Reads the items of the plain grid again, when they changed. */
	pull?: () => void;
	/** The view of the pivot must show, or go away. */
	onchange?: () => void;

	#cube: Cube | undefined;
	#fields: { of: readonly unknown[]; columns: unknown; list: PivotFieldInfo[] } | undefined;
	#job = 0;
	#queued = false;
	#computed = '';
	#waiting: (() => void)[] = [];
	#dead = false;

	get active() {
		return !!this.options.pivoting && this.model.active !== false && this.hasModel;
	}
	/** A grid with the module and no model yet stays plain. */
	get hasModel() {
		const m = this.model;
		return !!(m.rows || m.columns || m.values || m.filters || m.active);
	}
	get words(): GridPivotMessages {
		return pivotWords(this.options.locale, this.options.pivotMessages);
	}
	get fields(): PivotFieldInfo[] {
		const items = this.items,
			columns = this.source;
		if (!this.#fields || this.#fields.of !== items || this.#fields.columns !== columns)
			this.#fields = { of: items, columns, list: fieldsOf(columns, items) };
		return this.#fields.list;
	}
	get fieldMap(): Map<string, PivotFieldInfo> {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- made again in each read, not state
		return new Map(this.fields.map((f) => [f.id, f]));
	}
	get yesNo() {
		const messages = this.options.messages;
		const es = this.options.locale?.toLowerCase().startsWith('es');
		return { yes: messages?.yes ?? (es ? 'Sí' : 'Yes'), no: messages?.no ?? 'No' };
	}

	/** A change from the user, the panel or a tool: the application hears it. */
	set(next: AnyPivotModel) {
		if (text(next) === text(this.model)) return;
		this.model = next;
		this.options.onPivotChange?.(next);
		this.schedule();
	}
	/** A change from the options of the grid. */
	take(next: AnyPivotModel) {
		if (text(next) === text(this.model)) return;
		this.model = next;
		this.schedule();
	}
	change(change: Partial<AnyPivotModel>) {
		this.set({ ...this.model, ...change });
	}

	/** A promise of the end of the calculation. */
	settled(): Promise<void> {
		if (!this.#queued && !this.busy) return Promise.resolve();
		return new Promise((done) => this.#waiting.push(done));
	}

	schedule() {
		if (this.#queued || this.#dead) return;
		this.#queued = true;
		queueMicrotask(() => {
			if (!this.#queued) return;
			this.#queued = false;
			this.#compute();
		});
	}

	#done() {
		this.busy = false;
		this.onchange?.();
		const waiting = this.#waiting;
		this.#waiting = [];
		for (const done of waiting) done();
	}

	#viewed = '';
	#viewKey(model: AnyPivotModel) {
		return JSON.stringify({ ...model, expanded: undefined, collapsed: undefined });
	}

	/** What the numbers depend on. A change of the rest of the model only makes the view again. */
	#shape(model: AnyPivotModel) {
		return JSON.stringify([
			model.rows,
			model.columns,
			model.values?.map((v) => [v.field, v.fn]),
			model.filters,
			this.options.pivotColumnLimit
		]);
	}

	#last: { items: readonly unknown[]; columns: unknown } | undefined;

	#compute() {
		const job = ++this.#job;
		if (!this.active) {
			this.view = this.#cube = undefined;
			this.#computed = '';
			this.#done();
			return;
		}
		this.pull?.();
		const model = this.model;
		const shape = this.#shape(model);
		if (
			this.#cube &&
			shape === this.#computed &&
			this.#last?.items === this.items &&
			this.#last.columns === this.source
		) {
			// The open groups do not change what the grid gets, only what some group rows show.
			if (this.view && this.#viewKey(model) === this.#viewed) {
				if (model.subtotals?.rows === false) this.grid?.refresh();
			} else this.#show();
			this.#done();
			return;
		}
		const fields = this.fieldMap;
		const words = this.words;
		const items = filterItems(this.items, model, fields);
		const specs = (side: AnyPivotModel['rows']) =>
			levelsOf(side, fields, words).map((l) => levelSpec(l.info, l.by));
		const work = cube({
			items,
			rows: specs(model.rows),
			columns: specs(model.columns),
			measures: measuresOf(model, fields, words).map(({ fn, info }) => ({
				fn,
				get: info && ((row: unknown) => info.get(row))
			})),
			limit: this.options.pivotColumnLimit ?? MAX_PIVOT_COLUMNS
		});
		const finish = (made: Cube) => {
			this.#cube = made;
			this.#computed = shape;
			this.#last = { items: this.items, columns: this.source };
			this.filtered = items;
			this.tooMany = made.tooMany;
			this.#show();
			this.#done();
		};
		/** `true` when the work ended in this part. */
		const run = (budget: number) => {
			const start = performance.now();
			for (;;) {
				const step = work.next();
				if (step.done) {
					finish(step.value);
					return true;
				}
				if (performance.now() - start > budget) return false;
			}
		};
		if (run(FIRST)) return;
		this.busy = true;
		this.onchange?.();
		// A message and not a timer: a hidden tab makes each timer wait much longer.
		const channel = new MessageChannel();
		channel.port1.onmessage = () => {
			if (job !== this.#job || this.#dead) return channel.port1.close();
			if (run(SLICE)) channel.port1.close();
			else channel.port2.postMessage(null);
		};
		channel.port2.postMessage(null);
	}

	#show() {
		const cubeNow = this.#cube!;
		if (cubeNow.tooMany !== undefined) {
			this.view = undefined;
			return;
		}
		this.#viewed = this.#viewKey(this.model);
		this.view = pivotView({
			cube: cubeNow,
			model: this.model,
			fields: this.fieldMap,
			items: this.filtered,
			words: this.words,
			locale: this.options.locale,
			yesNo: this.yesNo,
			isOpen: (row) => this.grid?.expansion?.isExpanded('hkg:g:' + row.id) ?? true
		});
	}

	/** The options of the plain grid changed in a way that the texts or the columns depend on. */
	refresh() {
		this.#computed = '';
		this.schedule();
	}

	/** The values of a field, with their texts and the number of rows of each one, for a filter. */
	values(field: string, by?: DatePart): { value: unknown; label: string; count: number }[] {
		const info = this.fieldMap.get(field);
		if (!info) return [];
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- made again in each read, not state
		const counts = new Map<ReturnType<typeof levelValue>, number>();
		for (const row of this.items) {
			const value = levelValue(info.get(row), by);
			counts.set(value, (counts.get(value) ?? 0) + 1);
		}
		const words = this.words,
			locale = this.options.locale,
			yesNo = this.yesNo;
		return [...counts]
			.sort(([a], [b]) =>
				a === null || b === null
					? Number(a === null) - Number(b === null)
					: typeof a === 'number' && typeof b === 'number'
						? a - b
						: String(a).localeCompare(String(b), locale, { numeric: true })
			)
			.map(([value, count]) => ({
				value,
				count,
				label: levelText(value, info, by, words, locale, yesNo)
			}));
	}

	/** The source rows of one cell. `column` is the id of a generated column. */
	drill(row: number, column: string): PivotDrill<unknown> | undefined {
		const view = this.view,
			made = this.#cube;
		const info = view?.byId.get(column);
		if (!view || !made || !info) return;
		const rowPath: string[] = [];
		const fields = this.fieldMap;
		const levels = levelsOf(this.model.rows, fields, this.words);
		for (let at = row; at >= 0; at = made.rows[at].parent) {
			const node = made.rows[at];
			const level = levels[node.depth];
			rowPath.unshift(
				levelText(node.value, level.info, level.by, this.words, this.options.locale, this.yesNo)
			);
		}
		const value = view.value(row, info);
		return {
			rows: made.items(row, info.node).map((i) => this.filtered[i]),
			rowPath,
			columnPath: info.path,
			label: info.label,
			value,
			text: view.text(value, info)
		};
	}

	destroy() {
		this.#dead = true;
		this.#job++;
		this.#done();
	}
}
