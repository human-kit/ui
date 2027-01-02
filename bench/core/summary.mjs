// The Markdown of a verdict, for the summary of a CI run.

import { formatChange, formatValue } from './format.mjs';

const cell = (text) => String(text).replaceAll('|', '\\|').replaceAll('\n', ' ');

function table(rows, metrics, extra) {
	const byId = new Map(metrics.map((m) => [m.id, m]));
	const head = `| component | metric | before | after | change |${extra ? ` ${extra[0]} |` : ''}`;
	const rule = `|---|---|---:|---:|---:|${extra ? '---|' : ''}`;
	const body = rows.map((row) => {
		const metric = byId.get(row.metric) ?? { label: row.metric, unit: '' };
		const columns = [
			cell(row.component),
			cell(metric.label),
			formatValue(row.base, metric.unit),
			formatValue(row.head, metric.unit),
			formatChange(row.base, row.head, metric.unit)
		];
		if (extra) columns.push(cell(extra[1](row, metric)));
		return `| ${columns.join(' | ')} |`;
	});
	return [head, rule, ...body].join('\n');
}

const worstFirst = (a, b) => (b.head - b.base) / (b.base || 1) - (a.head - a.base) / (a.base || 1);

const MAX_ROWS = 60;

const section = (title, rows, metrics, extra) => {
	if (!rows.length) return '';
	const shown = [...rows].sort(worstFirst).slice(0, MAX_ROWS);
	const more = rows.length > shown.length ? `\n\nAnd ${rows.length - shown.length} more.` : '';
	return `### ${title} (${rows.length})\n\n${table(shown, metrics, extra)}${more}\n`;
};

/** `verdict` is the result of `assess`, with optional `against`, `version` and `notes`. */
export function verdictMarkdown(verdict, metrics, title = 'Benchmark verdict') {
	const passed = verdict.status === 'pass';
	const parts = [
		`## ${title}: ${passed ? '✅ pass' : '❌ fail'}`,
		[
			verdict.version ? `Version \`${verdict.version}\`` : null,
			verdict.against ? `against \`${verdict.against}\`` : null
		]
			.filter(Boolean)
			.join(' '),
		verdict.complete === false
			? '**Incomplete run: some components were not measured. It cannot be used to publish.**'
			: '',
		section(
			'Regressions',
			verdict.failures.filter((c) => c.status === 'fail'),
			metrics,
			['significance', (row) => (row.p == null ? '' : `p = ${row.p.toPrecision(2)}`)]
		),
		section(
			'Over budget',
			verdict.failures.filter((c) => c.status === 'over-budget'),
			metrics,
			['budget', (row, metric) => formatValue(row.budget, metric.unit)]
		)
	];
	const stale = verdict.failures.find((c) => c.status === 'stale-budgets');
	if (stale) {
		parts.push(
			`### Budgets of another toolchain\n\nThe budgets are of ${stale.budgetLine}, and this run uses ${stale.line}. The owner sets them again.\n`
		);
	}
	const broken = verdict.failures.filter((c) => c.status === 'broken');
	if (broken.length) {
		parts.push(
			`### Broken (${broken.length})\n\n${broken.map((c) => `- ${c.component} (${c.metric}): ${cell(c.error)}`).join('\n')}\n`
		);
	}
	parts.push(
		section('Accepted regressions', verdict.accepted, metrics, [
			'accepted by',
			(row) => `${row.approvedBy}: ${row.reason}`
		]),
		section('Warnings', verdict.warnings, metrics, [
			'why',
			(row) => row.error ?? (row.status === 'missing' ? 'not measured' : 'not significant')
		]),
		section('Improvements', verdict.improved ?? [], metrics)
	);
	if (verdict.notes?.length) parts.push(verdict.notes.map((note) => `- ${note}`).join('\n'));
	if (passed && !verdict.warnings.length) parts.push('No regressions.');
	return `${parts.filter(Boolean).join('\n\n')}\n`;
}
