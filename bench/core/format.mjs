// Numbers as text, one way everywhere. 1 kB is 1000 bytes.

const fixed = (value, digits) => value.toFixed(digits);
const sig = (value) => fixed(value, Math.abs(value) >= 100 ? 0 : Math.abs(value) >= 10 ? 1 : 2);

export function formatValue(value, unit) {
	if (value == null) return '–';
	if (unit === 'B') return Math.abs(value) >= 1000 ? `${sig(value / 1000)} kB` : `${sig(value)} B`;
	if (unit === 'MB-from-B') return `${sig(value / 1e6)} MB`;
	if (unit === 'ms') return `${sig(value)} ms`;
	if (unit === 'x') return `${sig(value)}×`;
	return `${Number.isInteger(value) ? value : sig(value)}`;
}

export function formatChange(base, head, unit) {
	if (base == null || head == null) return '';
	const delta = head - base;
	const sign = delta > 0 ? '+' : delta < 0 ? '−' : '±';
	const amount = formatValue(Math.abs(delta), unit);
	if (!base) return `${sign}${amount}`;
	const percent = (delta / Math.abs(base)) * 100;
	return `${sign}${amount} (${sign}${fixed(Math.abs(percent), Math.abs(percent) >= 100 ? 0 : 1)}%)`;
}
