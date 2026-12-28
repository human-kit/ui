/** The table of a chart from the pivot: its first level of rows, and one series per column. */
import type { PivotView } from '../pivot/view.js';
import type { AnyPivotModel } from '../pivot/model.js';
import {
	emptyTable,
	MAX_BARS,
	MAX_SERIES,
	MAX_SLICES,
	type ChartNotice,
	type ChartPlan,
	type ChartTable
} from './data.js';

export function pivotTable(
	view: PivotView,
	chart: ChartPlan,
	options: {
		model: AnyPivotModel;
		allow?: (field: string) => boolean;
	}
): ChartTable {
	const { model, allow } = options;
	const fields = [
		...(model.rows ?? []),
		...(model.columns ?? []),
		...(model.values ?? []),
		...(model.filters ?? [])
	].map((f) => (typeof f === 'string' ? f : f.field));
	// A pivot of a column that the caller does not see gives nothing.
	if (allow && fields.some((field) => field !== undefined && !allow(field)))
		return emptyTable(chart, 'empty');
	// The totals are not series: they repeat the values.
	const leaves = view.info.filter((info) => info.kind === 'leaf');
	const pie = chart.type === 'pie' || chart.type === 'donut';
	const shown = leaves.slice(0, pie ? 1 : MAX_SERIES);
	const several = new Set(leaves.map((info) => info.measure)).size > 1;
	const series = shown.map((info) => ({
		id: info.id,
		name: [...info.path, ...(several || !info.path.length ? [info.label] : [])].join(' · '),
		line: false
	}));
	if (chart.type === 'combined' && series.length > 1) series[series.length - 1]!.line = true;
	const rows = view.rows.length ? view.rows : view.total ? [view.total] : [];
	const cap = pie ? MAX_SLICES : MAX_BARS;
	const notices: ChartNotice[] = [];
	if (rows.length > cap) notices.push({ code: 'first', shown: cap, total: rows.length });
	if (leaves.length > shown.length && !pie)
		notices.push({ code: 'moreSeries', shown: shown.length, total: leaves.length });
	const table = emptyTable(chart, 'empty');
	table.notices = notices;
	table.series = series;
	table.type = chart.type === 'scatter' ? 'bar' : chart.type;
	table.categoryLabel = view.rowNames[0] ?? '';
	table.valueLabel = series.length === 1 ? (view.info[0]?.label ?? '') : '';
	table.stacked = chart.stacked && series.length > 1;
	const labels = new Set<string>();
	for (const row of rows.slice(0, cap)) {
		let label = row.label;
		for (let n = 2; labels.has(label); n++) label = `${row.label} (${n})`;
		labels.add(label);
		const k = table.categories.length;
		table.categories.push({ label, values: [] });
		shown.forEach((info, s) => {
			const v = view.value(row.node, info);
			const value = typeof v === 'bigint' ? Number(v) : v;
			if (typeof value !== 'number' || value !== value || (pie && !(value > 0))) return;
			table.data.push({ c: label, k, s: series[s]!.name, v: value });
		});
	}
	// Long names read better in horizontal bars.
	table.horizontal =
		table.type === 'bar' &&
		(chart.horizontal || (rows.length <= 30 && table.categories.some((c) => c.label.length > 12)));
	if (table.data.length) delete table.empty;
	return table;
}
