// The report of a history: component by version, for one metric at a time. It returns the text
// of one HTML page with no external request, and a Markdown summary. Generic over what the
// components and the metrics are.

import { formatChange, formatValue } from './format.mjs';
import { DEFAULT_RULES, judge } from './gate.mjs';
import { compareVersions } from './semver.mjs';

// A stored value is a number, or `{ value, relative }` for a timing. Timings of two releases can
// come from two machines, so their change is read on the value relative to the calibration.
const raw = (stored) => (typeof stored === 'number' ? stored : (stored?.value ?? null));
const comparable = (stored) =>
	typeof stored === 'number' ? stored : (stored?.relative ?? stored?.value ?? null);

function changeOf(metric, before, after, rules) {
	const base = comparable(before);
	const head = comparable(after);
	if (base == null || head == null) return null;
	const timing = metric.kind === 'timing';
	// The floor of a timing is in milliseconds, and it must apply to the raw values.
	const floorOk =
		!timing || Math.abs(raw(after) - raw(before)) > (metric.floor ?? rules.timing.absolute);
	const probe = judge(
		{ ...metric, kind: timing ? 'weight' : metric.kind, gate: true },
		base,
		head,
		timing ? { ...rules, weight: { relative: rules.timing.relative, absolute: 0 } } : rules
	);
	const status = floorOk && probe.status !== 'new' ? probe.status : 'pass';
	const percent = base ? ((head - base) / Math.abs(base)) * 100 : head ? Infinity : 0;
	return {
		base: raw(before),
		head: raw(after),
		percent,
		status: status === 'fail' ? 'worse' : status === 'improved' ? 'better' : 'same'
	};
}

/**
 * The rows of the report: for each component and metric, one entry per version. Each change is
 * against the closest older version that has the value.
 */
export function buildTable(histories, metrics, rules = DEFAULT_RULES) {
	const ordered = [...histories].sort((a, b) => compareVersions(a.version, b.version));
	const versions = ordered.map((h) => h.version);
	const components = [...new Set(ordered.flatMap((h) => Object.keys(h.components)))].sort();
	const table = {};
	for (const metric of metrics) {
		const rows = {};
		for (const component of components) {
			let previous = null;
			let previousVersion = null;
			let any = false;
			const cells = ordered.map((history) => {
				const entry = history.components[component];
				const stored = entry?.values?.[metric.id];
				if (stored == null) {
					const error = entry?.errors?.[metric.group];
					return error ? { error } : null;
				}
				any = true;
				const change = previous == null ? null : changeOf(metric, previous, stored, rules);
				const result = { value: raw(stored), change, against: previousVersion };
				previous = stored;
				previousVersion = history.version;
				return result;
			});
			if (any || cells.some(Boolean)) rows[component] = cells;
		}
		if (Object.keys(rows).length) table[metric.id] = rows;
	}
	return { versions, components, table, ordered };
}

/** Every change for the worse, worst first. `metric` and `version` filter the list. */
export function regressions(histories, metrics, { metric, version, rules } = {}) {
	const { versions, table } = buildTable(histories, metrics, rules);
	const found = [];
	for (const [id, rows] of Object.entries(table)) {
		if (metric && id !== metric) continue;
		for (const [component, cells] of Object.entries(rows)) {
			cells.forEach((c, index) => {
				if (c?.change?.status !== 'worse') return;
				if (version && versions[index] !== version) return;
				found.push({
					component,
					metric: id,
					version: versions[index],
					against: c.against,
					...c.change
				});
			});
		}
	}
	const growth = (r) => (Number.isFinite(r.percent) ? r.percent : 1e9);
	return found.sort((a, b) => growth(b) - growth(a) || b.head - b.base - (a.head - a.base));
}

export function reportMarkdown({ title, histories, metrics, limit = 15, rules }) {
	const { versions } = buildTable(histories, metrics, rules);
	const byId = new Map(metrics.map((m) => [m.id, m]));
	const latest = versions.at(-1);
	const lines = [`## ${title}`, '', `${versions.length} versions, up to \`${latest}\`.`, ''];
	const rows = regressions(histories, metrics, { version: latest, rules });
	lines.push(`### Changes for the worse in ${latest} (${rows.length})`, '');
	if (rows.length) {
		lines.push('| component | metric | before | after | change |', '|---|---|---:|---:|---:|');
		for (const r of rows.slice(0, limit)) {
			const m = byId.get(r.metric);
			lines.push(
				`| ${r.component} | ${m.label} | ${formatValue(r.base, m.unit)} | ${formatValue(r.head, m.unit)} | ${formatChange(r.base, r.head, m.unit)} |`
			);
		}
		if (rows.length > limit) lines.push('', `And ${rows.length - limit} more.`);
	} else lines.push('None.');
	return `${lines.join('\n')}\n`;
}

const STYLE = `
:root{color-scheme:light;--ink:#191919;--ink-2:#666;--line:#e4e4e4;--worse:#b42318;--worse-bg:#fde4e1;--better:#1459b3;--better-bg:#e2eefc}
*{box-sizing:border-box}
body{margin:0;padding:24px;background:#fff;color:var(--ink);font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
h1{font-size:20px;margin:0 0 4px}h2{font-size:16px;margin:32px 0 8px}
p{margin:0 0 12px;color:var(--ink-2)}
.filters{display:flex;flex-wrap:wrap;gap:16px;align-items:center;margin:16px 0}
select,input[type=search]{font:inherit;padding:4px 8px;border:1px solid #bbb;border-radius:6px;background:#fff;color:inherit}
.scroll{overflow:auto;max-height:75vh;border:1px solid var(--line);border-radius:8px}
table{border-collapse:separate;border-spacing:0;font-variant-numeric:tabular-nums}
th,td{padding:4px 10px;border-bottom:1px solid var(--line);white-space:nowrap;text-align:right;background:#fff}
thead th{position:sticky;top:0;z-index:2;font-weight:600;border-bottom-color:#bbb}
th.name{position:sticky;left:0;z-index:1;text-align:left;font-weight:500;border-right:1px solid var(--line)}
th.name div{display:flex;align-items:center;justify-content:space-between;gap:12px}
thead th.name{z-index:3}
td.worse{background:var(--worse-bg)}td.better{background:var(--better-bg)}
td small{display:block;font-size:11px;color:var(--ink-2)}
td.worse small{color:var(--worse)}td.better small{color:var(--better)}
td.absent{color:#aaa}td.error{color:var(--worse)}
th.toolchain{border-left:2px solid #888}
svg{display:block}
details{border:1px solid var(--line);border-radius:8px;padding:6px 12px;margin:6px 0}
summary{cursor:pointer}
details table{margin:8px 0}
details td,details th{text-align:left}
`;

// Runs in the page. It draws the table of the chosen metric from the embedded data.
function client() {
	const data = JSON.parse(document.getElementById('data').textContent);
	const pick = document.getElementById('metric');
	const only = document.getElementById('only');
	const find = document.getElementById('find');
	const el = (tag, text, className) => {
		const node = document.createElement(tag);
		if (text != null) node.textContent = text;
		if (className) node.className = className;
		return node;
	};
	function spark(cells) {
		const ns = 'http://www.w3.org/2000/svg';
		const values = cells.map((c) => (c && c[0] != null ? c[0] : null));
		const known = values.filter((v) => v != null);
		const svg = document.createElementNS(ns, 'svg');
		svg.setAttribute('width', '96');
		svg.setAttribute('height', '24');
		svg.setAttribute('role', 'img');
		if (!known.length) return svg;
		const min = Math.min(...known);
		const span = Math.max(...known) - min || 1;
		const step = values.length > 1 ? 92 / (values.length - 1) : 0;
		let path = '';
		let pen = 'M';
		values.forEach((v, i) => {
			if (v == null) return (pen = 'M');
			path += `${pen}${(2 + i * step).toFixed(1)} ${(22 - ((v - min) / span) * 20).toFixed(1)}`;
			pen = 'L';
		});
		const line = document.createElementNS(ns, 'path');
		line.setAttribute('d', path);
		line.setAttribute('fill', 'none');
		line.setAttribute('stroke', '#555');
		line.setAttribute('stroke-width', '2');
		line.setAttribute('stroke-linejoin', 'round');
		const label = document.createElementNS(ns, 'title');
		label.textContent = `trend: ${cells.find((c) => c && c[1])[1]} to ${[...cells].reverse().find((c) => c && c[1])[1]}`;
		svg.append(label, line);
		return svg;
	}
	function draw() {
		const rows = data.table[pick.value] || {};
		const table = document.getElementById('grid');
		table.replaceChildren();
		const head = table.createTHead().insertRow();
		head.append(el('th', 'component and trend', 'name'));
		data.versions.forEach((v, i) =>
			head.append(el('th', v, data.toolchainChanged[i] ? 'toolchain' : ''))
		);
		const body = table.createTBody();
		const query = find.value.trim().toLowerCase();
		for (const [component, cells] of Object.entries(rows)) {
			if (query && !component.toLowerCase().includes(query)) continue;
			if (only.checked && !cells.some((c) => c && c[3] === 'w')) continue;
			const row = body.insertRow();
			// The trend is in the column that stays in view: the versions scroll sideways.
			const name = el('th', null, 'name');
			const both = el('div');
			both.append(el('span', component), spark(cells));
			name.append(both);
			row.append(name);
			cells.forEach((c, i) => {
				const td = row.insertCell();
				if (data.toolchainChanged[i]) td.style.borderLeft = '2px solid #888';
				if (!c) {
					td.className = 'absent';
					td.textContent = '·';
					td.title = 'not in this version';
				} else if (c[0] == null) {
					td.className = 'error';
					td.textContent = '✕';
					td.title = c[4];
				} else {
					td.textContent = c[1];
					if (c[3] === 'w') td.className = 'worse';
					if (c[3] === 'b') td.className = 'better';
					if (c[2]) td.append(el('small', (c[3] === 'w' ? '▲ ' : c[3] === 'b' ? '▼ ' : '') + c[2]));
					td.title = `${component} ${data.versions[i]}: ${c[1]}${c[4] ? ` (${c[2] || 'no change'} against ${c[4]})` : ''}`;
				}
			});
		}
		const box = table.parentElement;
		box.scrollLeft = box.scrollWidth;
	}
	pick.addEventListener('change', draw);
	only.addEventListener('change', draw);
	find.addEventListener('input', draw);
	draw();
}

const escapeHtml = (text) =>
	String(text).replace(
		/[&<>"]/g,
		(c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]
	);

export function reportHtml({ title, histories, metrics, rules, worst = 12 }) {
	const { versions, table, ordered } = buildTable(histories, metrics, rules);
	const byId = new Map(metrics.map((m) => [m.id, m]));
	const used = metrics.filter((m) => table[m.id]);
	const compact = {};
	for (const metric of used) {
		compact[metric.id] = {};
		for (const [component, cells] of Object.entries(table[metric.id])) {
			compact[metric.id][component] = cells.map((c) => {
				if (!c) return null;
				if (c.error) return [null, '', '', '', c.error];
				const changed = c.change && c.change.base !== c.change.head;
				return [
					c.value,
					formatValue(c.value, metric.unit),
					changed ? formatChange(c.change.base, c.change.head, metric.unit) : '',
					c.change?.status === 'worse' ? 'w' : c.change?.status === 'better' ? 'b' : '',
					c.against ?? ''
				];
			});
		}
	}
	const toolchains = ordered.map((h) => JSON.stringify(h.toolchain ?? null));
	const data = {
		versions,
		table: compact,
		toolchainChanged: toolchains.map((t, i) => i > 0 && t !== toolchains[i - 1])
	};
	const all = regressions(histories, metrics, { rules });
	const releases = [...versions]
		.reverse()
		.map((version) => {
			const rows = all.filter((r) => r.version === version);
			if (!rows.length) return '';
			const body = rows
				.slice(0, worst)
				.map((r) => {
					const m = byId.get(r.metric);
					return `<tr><td>${escapeHtml(r.component)}</td><td>${escapeHtml(m.label)}</td><td>${formatValue(r.base, m.unit)}</td><td>${formatValue(r.head, m.unit)}</td><td>${formatChange(r.base, r.head, m.unit)}</td></tr>`;
				})
				.join('');
			return `<details><summary><b>${version}</b>: ${rows.length} change${rows.length === 1 ? '' : 's'} for the worse</summary><table><thead><tr><th>component</th><th>metric</th><th>before</th><th>after</th><th>change</th></tr></thead><tbody>${body}</tbody></table></details>`;
		})
		.join('\n');
	// `<` is escaped so that no stored text can close the script element.
	const json = JSON.stringify(data).replaceAll('<', '\\u003c');
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(title)}</title>
<style>${STYLE}</style>
</head>
<body>
<h1>${escapeHtml(title)}</h1>
<p>Each cell is a version and its change against the previous version that has the value. Red with ▲ is worse, blue with ▼ is better. A dot means the version does not have the component. A dark line marks a change of toolchain. The change of a timing is read relative to the calibration, and it is only indicative: the two versions did not run together.</p>
<div class="filters">
<label>Metric <select id="metric">${used.map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.label)}</option>`).join('')}</select></label>
<label><input type="checkbox" id="only"> Only components with a regression</label>
<label>Component <input type="search" id="find"></label>
</div>
<div class="scroll"><table id="grid"></table></div>
<h2>Worst changes of each release</h2>
${releases || '<p>No regressions.</p>'}
<script type="application/json" id="data">${json}</script>
<script>(${client.toString()})()</script>
</body>
</html>
`;
}
