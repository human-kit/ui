/** Charts of a grid: `<Grid {charting}>`. Pass `charting` from `@human-kit/ui/grid/chart`. */
import { mount, unmount } from 'svelte';
import type { ChartPngOptions } from '../../chart/export/index.js';
import type { PluginHooks, PluginHost } from '../core.js';
import { ChartController, type ChartOptions } from './controller.svelte.js';
import type { ChartTable } from './data.js';
import type { ChartModel } from './model.js';
import type { ToolKit } from '../agent.js';

export { en as chartEn, es as chartEs, type GridChartMessages } from './messages.js';
export { default as GridChart } from './grid-chart.svelte';
export type { ChartAggregate, ChartModel, ChartSource, ChartType } from './model.js';
export type {
	ChartCategory,
	ChartDatum,
	ChartDot,
	ChartNotice,
	ChartSeriesInfo,
	ChartTable
} from './data.js';

/** `grid.chart`. `I` are the ids of the columns. */
export type GridChartApi<I extends string = string> = {
	/** What the chart shows. The members that are not there are guesses. */
	readonly model: ChartModel<I>;
	/** Replaces the model. `onChartChange` hears it. */
	set(model: ChartModel<I>): void;
	/** `true` while the dialog of the chart is open. */
	readonly isOpen: boolean;
	/** Opens the chart in a dialog. A model replaces the one that is there. */
	open(model?: ChartModel<I>): void;
	close(): void;
	/** The data of the chart: its categories, its series and its values. Reactive. */
	read(model?: ChartModel<I>): ChartTable;
	/** The chart as an SVG document. */
	svg(options?: ChartPngOptions): Promise<string>;
	/** The chart as a PNG image. */
	png(options?: ChartPngOptions): Promise<Blob>;
	/** Saves the image of the chart in a file. */
	download(format: 'svg' | 'png', name?: string): Promise<void>;
	/** The state that `GridChart` reads. */
	readonly controller: ChartController;
	/** The tools for an agent: see `exposeToAgents`. */
	tools?(kit: ToolKit): void;
};

/** The module of the charts. Pass it to the `charting` prop. */
export function charting<T>(host: PluginHost<T>): PluginHooks<T, { chart: GridChartApi }> {
	const controller = new ChartController<T>(host);
	const shared = controller as unknown as ChartController;
	const o = () => host.options() as ChartOptions & { context?: Map<unknown, unknown> };
	let dialog: Record<string, unknown> | undefined;
	let asked = false;
	let columns = '';
	let scroll = '';
	const root = host.root;
	const changed = () => controller.bump();
	root.addEventListener('hkg-rows', changed);

	async function show() {
		if (dialog || asked) return;
		asked = true;
		const view = await import('./dialog.svelte');
		if (dead) return;
		dialog = mount(view.default, {
			target: root.parentElement ?? root.ownerDocument.body,
			props: { controller: shared },
			context: o().context
		});
	}
	let dead = false;

	async function image<V>(make: (module: typeof import('./offscreen.js')) => Promise<V>) {
		return make(await import('./offscreen.js'));
	}

	const api: GridChartApi = {
		get model() {
			return controller.model;
		},
		set: (model) => controller.set(model),
		get isOpen() {
			return controller.dialog;
		},
		open(model) {
			if (model) controller.set(model);
			controller.dialog = true;
			void show();
		},
		close() {
			controller.dialog = false;
		},
		read: (model) => controller.read(model).table,
		svg: (options) => image((m) => m.svg(shared, options)),
		png: (options) => image((m) => m.png(shared, options)),
		async download(format, name) {
			const made =
				format === 'svg' ? new Blob([await api.svg()], { type: 'image/svg+xml' }) : await api.png();
			const doc = root.ownerDocument;
			const link = doc.createElement('a');
			const url = URL.createObjectURL(made);
			link.href = url;
			link.download = name ?? `${controller.model.title || 'chart'}.${format}`;
			doc.body.append(link);
			link.click();
			link.remove();
			setTimeout(() => URL.revokeObjectURL(url), 1000);
		},
		controller: shared
	};
	controller.download = (format) => api.download(format);

	return {
		api: { chart: api },
		shape(view) {
			controller.order = view;
			controller.bump();
			return view;
		},
		refresh() {
			// The grid also refreshes when a scroll stops, with the same rows and values.
			const at = `${root.scrollTop} ${root.scrollLeft}`;
			if (at === scroll) controller.bump();
			scroll = at;
		},
		laid() {
			// Not `host.grid`: the grid places its columns before it exists.
			const next = host.geometry.columns.map((c) => c.id).join();
			if (next !== columns) {
				columns = next;
				controller.reset();
			}
		},
		update(changes) {
			const next = changes as ChartOptions & Record<string, unknown>;
			if (next.chart !== undefined && next.chart !== controller.model)
				controller.set(next.chart, false);
			if ('columns' in next || 'locale' in next) controller.reset();
			else if ('chartMessages' in next) controller.bump();
			return undefined;
		},
		destroy() {
			dead = true;
			root.removeEventListener('hkg-rows', changed);
			if (dialog) void unmount(dialog);
			dialog = undefined;
		}
	};
}
