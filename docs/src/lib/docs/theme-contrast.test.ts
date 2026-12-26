import { describe, expect, it } from 'vitest';
import themeCss from './theme.css?raw';

// Lightness (OKLCH) of the Tailwind neutral steps that the theme names. All of them are gray.
const NEUTRAL: Record<string, number> = {
	'50': 0.985,
	'100': 0.97,
	'200': 0.922,
	'300': 0.87,
	'400': 0.708,
	'500': 0.556,
	'600': 0.439,
	'700': 0.371,
	'800': 0.269,
	'900': 0.205,
	'950': 0.145
};

function block(selector: string): Record<string, string> {
	const start = themeCss.indexOf(`\n${selector} {`);
	const end = themeCss.indexOf('\n}', start);
	const vars: Record<string, string> = {};
	for (const match of themeCss.slice(start, end).matchAll(/(--[\w-]+):\s*([^;]+);/g)) {
		vars[match[1]] = match[2].trim();
	}
	return vars;
}

/** The lightness of a gray token: an `oklch(L 0 0)`, a neutral step, or a token that holds one. */
function lightness(vars: Record<string, string>, value: string): number {
	const oklch = value.match(/^oklch\(([\d.]+)\s+0\s+0\)$/);
	if (oklch) return Number(oklch[1]);
	const ref = value.match(/^var\(--([\w-]+)\)$/);
	if (!ref) throw new Error(`The test cannot read ${value}`);
	const neutral = ref[1].match(/^color-neutral-(\d+)$/);
	if (neutral) return NEUTRAL[neutral[1]];
	return lightness(vars, vars[`--${ref[1]}`]);
}

// For a gray, the relative luminance is the cube of the OKLCH lightness.
const luminance = (l: number) => l ** 3;
const contrast = (a: number, b: number) => {
	const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (high + 0.05) / (low + 0.05);
};

describe.each([
	['light', ':root'],
	['dark', '.dark']
])('theme text colors, %s', (_scheme, selector) => {
	const vars = block(selector);

	it.each(['--background', '--muted', '--accent', '--depth-1', '--depth-2', '--depth-4'])(
		'keeps muted text readable (4.5:1) on %s',
		(surface) => {
			const text = lightness(vars, vars['--muted-foreground']);
			const bg = lightness(vars, vars[surface]);
			expect(contrast(text, bg)).toBeGreaterThanOrEqual(4.5);
		}
	);
});
