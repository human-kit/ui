// The report of a history: component by version, for one metric at a time. It returns the text
// of one HTML page with no external request, and a Markdown summary. Generic over what the
// components and the metrics are.

import { formatChange, formatValue } from './format.mjs';
import { DEFAULT_RULES, judge } from './gate.mjs';
import { compareVersions } from './semver.mjs';
import { sameLine, toolchainLine } from './toolchain.mjs';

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

// Where the line of the toolchain changes: [{ version, from, to, index }].
function breaksOf(ordered, breaking) {
	const found = [];
	let last = null;
	ordered.forEach((history, index) => {
		const line = toolchainLine(history.toolchain, breaking);
		if (!sameLine(last, line)) {
			found.push({ version: history.version, from: last, to: line, index });
		}
		last = line ?? last;
	});
	return found;
}

/**
 * The rows of the report: for each component and metric, one entry per version. Each change is
 * against the closest older version that has the value, and there is none across a break of the
 * toolchain.
 */
export function buildTable(histories, metrics, rules = DEFAULT_RULES, breaking) {
	const ordered = [...histories].sort((a, b) => compareVersions(a.version, b.version));
	const lines = ordered.map((h) => toolchainLine(h.toolchain, breaking));
	const versions = ordered.map((h) => h.version);
	const components = [...new Set(ordered.flatMap((h) => Object.keys(h.components)))].sort();
	const table = {};
	for (const metric of metrics) {
		const rows = {};
		for (const component of components) {
			let previous = null;
			let previousVersion = null;
			let previousLine = null;
			let any = false;
			const cells = ordered.map((history, index) => {
				const entry = history.components[component];
				const stored = entry?.values?.[metric.id];
				if (stored == null) {
					const error = entry?.errors?.[metric.group];
					return error ? { error } : null;
				}
				any = true;
				const across = previous != null && !sameLine(previousLine, lines[index]);
				const change =
					previous == null || across ? null : changeOf(metric, previous, stored, rules);
				const result = { value: raw(stored), change, against: across ? null : previousVersion };
				previousLine = lines[index] ?? previousLine;
				previous = stored;
				previousVersion = history.version;
				return result;
			});
			if (any || cells.some(Boolean)) rows[component] = cells;
		}
		if (Object.keys(rows).length) table[metric.id] = rows;
	}
	return { versions, components, table, ordered, breaks: breaksOf(ordered, breaking) };
}

/** Every change for the worse, worst first. `metric` and `version` filter the list. */
export function regressions(histories, metrics, { metric, version, rules, breaking } = {}) {
	const { versions, table } = buildTable(histories, metrics, rules, breaking);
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

// The gate compares with the version before, so a small growth in each release never fails.
// The lowest value of the history says how much has added up.
const distanceOf = (metric, row) => (metric.kind === 'leak' ? row.delta : row.percent);
const finite = (value) => (Number.isFinite(value) ? value : Math.sign(value) * 1e9);

/**
 * For each component of the latest version: the lowest value of a metric in the history, the
 * newest version that had it, and how far the latest is from it. Worst first. `above` says that
 * the distance is more than the gate lets one release add. Only the versions of the line of the
 * toolchain of the latest one count.
 */
export function bestSoFar(histories, metrics, id, rules = DEFAULT_RULES, breaking) {
	const metric = metrics.find((m) => m.id === id);
	if (!metric) throw new Error(`unknown metric "${id}"`);
	const ordered = [...histories].sort((a, b) => compareVersions(a.version, b.version));
	const latest = ordered.at(-1);
	const line = toolchainLine(latest?.toolchain, breaking);
	const comparables = ordered.filter((h) => sameLine(toolchainLine(h.toolchain, breaking), line));
	const rows = [];
	for (const [component, entry] of Object.entries(latest?.components ?? {})) {
		const now = entry.values?.[id];
		if (now == null) continue;
		let best = now;
		let bestVersion = latest.version;
		for (const history of [...comparables].reverse()) {
			const stored = history.components[component]?.values?.[id];
			if (stored != null && comparable(stored) < comparable(best)) {
				best = stored;
				bestVersion = history.version;
			}
		}
		const change = changeOf(metric, best, now, rules);
		rows.push({
			component,
			best: raw(best),
			bestVersion,
			latest: raw(now),
			latestVersion: latest.version,
			// Two timings of two versions can be of two machines: only their ratio says something.
			delta: metric.kind === 'timing' ? null : raw(now) - raw(best),
			percent: change.percent,
			above: change.status === 'worse'
		});
	}
	return rows.sort(
		(a, b) =>
			finite(distanceOf(metric, b)) - finite(distanceOf(metric, a)) ||
			(b.delta ?? 0) - (a.delta ?? 0) ||
			(a.component < b.component ? -1 : 1)
	);
}

function formatDistance(metric, row) {
	if (metric.kind !== 'timing') {
		return row.delta === 0 ? '' : formatChange(row.best, row.latest, metric.unit);
	}
	const sign = row.percent > 0 ? '+' : row.percent < 0 ? '−' : '';
	return sign ? `${sign}${Math.abs(row.percent).toFixed(1)}%` : '';
}

export function reportMarkdown({
	title,
	histories,
	metrics,
	limit = 15,
	rules,
	bestMetric,
	breaking
}) {
	const { versions, breaks } = buildTable(histories, metrics, rules, breaking);
	const byId = new Map(metrics.map((m) => [m.id, m]));
	const latest = versions.at(-1);
	const lines = [`## ${title}`, '', `${versions.length} versions, up to \`${latest}\`.`, ''];
	for (const at of breaks) {
		lines.push(
			`**Toolchain break at ${at.version}** (${at.from} to ${at.to}): no value is compared across it.`,
			''
		);
	}
	const rows = regressions(histories, metrics, { version: latest, rules, breaking });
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

	// The whole list: it is what the owner reads to set budgets.
	const id =
		bestMetric ?? (metrics.find((m) => m.budget) ?? metrics.find((m) => m.kind === 'weight'))?.id;
	if (id) {
		const metric = byId.get(id);
		const above = bestSoFar(histories, metrics, id, rules, breaking).filter((row) => row.above);
		lines.push('', `### Above the best so far: ${metric.label} (${above.length})`, '');
		if (above.length) {
			lines.push('| component | best | in | latest | distance |', '|---|---:|---|---:|---:|');
			for (const row of above) {
				lines.push(
					`| ${row.component} | ${formatValue(row.best, metric.unit)} | ${row.bestVersion} | ${formatValue(row.latest, metric.unit)} | ${formatDistance(metric, row)} |`
				);
			}
		} else lines.push('None.');
	}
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
.best{position:sticky;z-index:1;border-right:1px solid var(--line)}
thead th.name,thead th.best{z-index:3}
thead button{font:inherit;font-weight:600;border:0;padding:0;background:none;color:inherit;cursor:pointer;text-decoration:underline dotted}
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
			if (data.breaks[i]) pen = 'M';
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
	let byDistance = false;
	// The second column stays in view beside the first, whatever its width is.
	function pin(table) {
		const width = table.querySelector('th.name').offsetWidth;
		for (const cell of table.querySelectorAll('.best')) cell.style.left = `${width}px`;
	}
	function bestCell(entry) {
		const td = el('td', null, 'best');
		if (!entry) {
			td.textContent = '·';
			td.title = 'not in the latest version';
			return td;
		}
		const [value, version, distance, , above] = entry;
		td.textContent = `${value} in ${version}`;
		if (above) td.classList.add('worse');
		td.append(el('small', distance ? (above ? '▲ ' : '') + distance : 'no distance'));
		return td;
	}
	function draw() {
		const rows = data.table[pick.value] || {};
		const table = document.getElementById('grid');
		table.replaceChildren();
		const head = table.createTHead().insertRow();
		head.append(el('th', 'component and trend', 'name'));
		const order = el('th', null, 'best');
		order.setAttribute('aria-sort', byDistance ? 'descending' : 'none');
		const button = el('button', byDistance ? 'best so far ▼' : 'best so far');
		button.type = 'button';
		button.title = 'Sort by the distance of the latest version from the best';
		button.addEventListener('click', () => {
			byDistance = !byDistance;
			draw();
		});
		order.append(button);
		head.append(order);
		data.versions.forEach((v, i) => {
			const th = el('th', v, data.breaks[i] ? 'toolchain' : '');
			th.title = data.lines[i] || '';
			if (data.breaks[i]) th.append(el('small', ` ${data.lines[i]}`));
			head.append(th);
		});
		const body = table.createTBody();
		const query = find.value.trim().toLowerCase();
		const best = data.best[pick.value] || {};
		const names = Object.keys(rows);
		const distance = (component) => (best[component] ? best[component][3] : -Infinity);
		if (byDistance) names.sort((a, b) => distance(b) - distance(a) || a.localeCompare(b));
		for (const component of names) {
			const cells = rows[component];
			if (query && !component.toLowerCase().includes(query)) continue;
			if (only.checked && !cells.some((c) => c && c[3] === 'w')) continue;
			const row = body.insertRow();
			// The trend is in the column that stays in view: the versions scroll sideways.
			const name = el('th', null, 'name');
			const both = el('div');
			both.append(el('span', component), spark(cells));
			name.append(both);
			row.append(name);
			row.append(bestCell(best[component]));
			cells.forEach((c, i) => {
				const td = row.insertCell();
				if (data.breaks[i]) td.style.borderLeft = '2px solid #888';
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
		pin(table);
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

export function reportHtml({ title, histories, metrics, rules, worst = 12, breaking }) {
	const { versions, table, ordered, breaks } = buildTable(histories, metrics, rules, breaking);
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
	const best = {};
	for (const metric of used) {
		best[metric.id] = Object.fromEntries(
			bestSoFar(histories, metrics, metric.id, rules, breaking).map((row) => [
				row.component,
				[
					formatValue(row.best, metric.unit),
					row.bestVersion,
					formatDistance(metric, row),
					finite(distanceOf(metric, row)),
					row.above
				]
			])
		);
	}
	const data = {
		versions,
		table: compact,
		best,
		lines: ordered.map((h) => toolchainLine(h.toolchain, breaking)),
		breaks: ordered.map((_, i) => breaks.some((at) => at.index === i))
	};
	const all = regressions(histories, metrics, { rules, breaking });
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
<p>Best so far is the lowest value of the history, and under it the distance of the latest version from it. Each other cell is a version and its change against the previous version that has the value. Red with ▲ is worse, blue with ▼ is better. A dot means the version does not have the component. A dark line marks a new major version of the bundler or the compiler: no value is compared across it, and best so far starts again there. The change of a timing is read relative to the calibration, and it is only indicative: the two versions did not run together.</p>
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
