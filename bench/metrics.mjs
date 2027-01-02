// What the benchmark measures. The ids and kinds are read by the generic core: the kind picks
// the rule of the gate. `floor` is the smallest difference of a timing that counts, `noise` the
// growth that a leak measurement gives on its own, and `gate: false` marks a metric that only
// explains another one.

const m = (id, kind, unit, label, extra = {}) => ({
	id,
	group: id.split('.')[0],
	kind,
	unit,
	label,
	...extra
});

const timing = (id, label, floor, extra) => m(id, 'timing', 'ms', label, { floor, ...extra });
const part = (id, label) => timing(id, label, 1, { gate: false });

export const metrics = [
	m('weight.gzip', 'weight', 'B', 'weight (net gzip)', { budget: true }),
	m('weight.brotli', 'weight', 'B', 'weight (net brotli)'),
	m('weight.own', 'weight', 'B', 'own code (minified)'),
	m('dom.elements', 'count', '', 'elements of one copy'),
	m('dom.listeners', 'count', '', 'listeners of one copy'),
	m('ram.heap', 'heap', 'MB-from-B', 'heap after mount'),
	m('leak.heap', 'leak', 'B', 'heap left after unmount', { noise: 100_000 }),
	m('leak.nodes', 'leak', '', 'DOM nodes left after unmount', { noise: 2 }),
	m('leak.listeners', 'leak', '', 'listeners left after unmount', { noise: 1 }),
	timing('cpu.mount', 'mount', 2),
	part('cpu.mount.script', 'mount: script'),
	part('cpu.mount.layout', 'mount: layout'),
	part('cpu.mount.style', 'mount: style'),
	timing('cpu.update', 'update', 1),
	timing('cpu.cold', 'interaction, first time (4x)', 8),
	timing('cpu.warm', 'interaction, again (4x)', 8),
	part('cpu.cold.script', 'interaction: script'),
	part('cpu.cold.layout', 'interaction: layout'),
	part('cpu.cold.style', 'interaction: style'),
	timing('cpu.idle', 'script time while idle (2 s)', 5),
	timing('ssr.time', 'server render', 0.05),
	m('ssr.bytes', 'output', 'B', 'server HTML')
];

export const GROUPS = ['weight', 'dom', 'ram', 'leak', 'cpu', 'ssr'];
