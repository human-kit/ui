import {
	arrow as legacyArrow,
	computePosition as legacyComputePosition,
	flip as legacyFlip,
	limitShift as legacyLimitShift,
	offset as legacyOffset,
	shift as legacyShift,
	size as legacySize
} from '@floating-ui/dom';
import { describe, it } from 'vitest';
import { commands, page } from 'vitest/browser';
import {
	arrow,
	computePosition,
	flip,
	limitShift,
	offset,
	shift,
	size
} from '../../lib/internal/floating/index.js';
import { el, runOnce, type Options } from '../../lib/internal/floating/parity/harness.js';
import { legacyFloating } from '../../lib/internal/floating/parity/legacy-floating.js';
import { floating } from '../../lib/primitives/floating.js';

// The positioning code of the library against `@floating-ui/dom`, with the options that the
// `floating` action gives to each. Run with
// `TREE_BENCH_FILE=src/bench/floating/floating.perf.ts pnpm --filter @human-kit/ui exec vitest run --config vitest.bench.config.ts`.
// The two sides run in turns, and each number is the median of ROUNDS rounds on this machine.

const ROUNDS = 21;
const COMPUTATIONS = 300;
const CYCLES = 40;
const PADDING = 8;

type Scene = { anchor: HTMLElement; panel: HTMLElement; arrow: HTMLElement; boundary?: Element };

const PANEL = 'position:fixed;box-sizing:border-box;width:220px;height:140px;';
const ANCHOR = 'position:absolute;width:90px;height:32px;padding:0;border:0;';

const scenes: Record<string, (host: HTMLElement) => Scene> = {
	// The panel fits in its first placement.
	fits: (host) => {
		const anchor = el('button', `${ANCHOR}left:400px;top:300px;`, host);
		const panel = el('div', PANEL, host);
		return { anchor, panel, arrow: el('div', 'position:absolute;width:12px;height:6px;', panel) };
	},
	// The anchor is in a corner: the panel changes its side, and moves along the edge.
	'flips and shifts': (host) => {
		const anchor = el('button', `${ANCHOR}left:960px;top:730px;`, host);
		const panel = el('div', PANEL, host);
		return { anchor, panel, arrow: el('div', 'position:absolute;width:12px;height:6px;', panel) };
	},
	// The anchor is in two scroll containers, and the panel is in a transformed ancestor.
	'nested scroll containers': (host) => {
		const outer = el(
			'div',
			'position:absolute;left:80px;top:60px;width:700px;height:500px;overflow:auto;transform:translateZ(0);',
			host
		);
		const inner = el('div', 'width:1400px;height:1400px;overflow:auto;position:relative;', outer);
		const content = el('div', 'width:2000px;height:2000px;position:relative;', inner);
		outer.scrollTop = 120;
		inner.scrollLeft = 60;
		const anchor = el('button', `${ANCHOR}left:300px;top:320px;`, content);
		const panel = el('div', PANEL, content);
		return { anchor, panel, arrow: el('div', 'position:absolute;width:12px;height:6px;', panel) };
	}
};

function applySize(
	panel: HTMLElement,
	width: number,
	height: number,
	reference: DOMRect | { width: number; height: number }
) {
	panel.style.setProperty('--trigger-width', `${reference.width}px`);
	panel.style.setProperty('--trigger-height', `${reference.height}px`);
	panel.style.setProperty('--available-width', `${Math.max(0, width)}px`);
	panel.style.setProperty('--available-height', `${Math.max(0, height)}px`);
	panel.style.maxWidth = `${Math.max(0, width)}px`;
	panel.style.maxHeight = `${Math.max(0, height)}px`;
}

async function legacyCompute({ anchor, panel, arrow: arrowElement }: Scene) {
	const { x, y } = await legacyComputePosition(anchor, panel, {
		placement: 'bottom-start',
		strategy: 'fixed',
		middleware: [
			legacyOffset(PADDING),
			legacyFlip({ padding: PADDING }),
			legacyShift((state) => ({
				padding: PADDING,
				crossAxis: state.placement.startsWith('left') || state.placement.startsWith('right'),
				limiter: legacyLimitShift()
			})),
			legacySize({
				padding: PADDING,
				apply: ({ rects, availableWidth, availableHeight }) =>
					applySize(panel, availableWidth, availableHeight, rects.reference)
			}),
			legacyArrow({ element: arrowElement })
		]
	});
	panel.style.left = `${x}px`;
	panel.style.top = `${y}px`;
}

function currentCompute({ anchor, panel, arrow: arrowElement }: Scene) {
	const { x, y } = computePosition(anchor, panel, 'bottom-start', [
		offset(PADDING),
		flip({ padding: PADDING }),
		shift({
			padding: PADDING,
			crossAxis: (placement) => placement.startsWith('left') || placement.startsWith('right'),
			limiter: limitShift
		}),
		size({
			padding: PADDING,
			apply: ({ rects, availableWidth, availableHeight }) =>
				applySize(panel, availableWidth, availableHeight, rects.reference)
		}),
		arrow(arrowElement)
	]);
	panel.style.left = `${x}px`;
	panel.style.top = `${y}px`;
}

const median = (values: number[]) =>
	[...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

type Action = Parameters<typeof runOnce>[0];

describe('floating position speed', () => {
	it('measures one computation and one cycle from open to positioned', async () => {
		await page.viewport(1024, 768);
		const rows: Record<string, string | number>[] = [];

		for (const [name, build] of Object.entries(scenes)) {
			const host = el('div', '', document.body);
			const scene = build(host);
			const options: Options = {
				anchor: scene.anchor,
				placement: 'bottom-start',
				arrow: scene.arrow
			};

			// Warm the two sides before the first measurement.
			for (let index = 0; index < 200; index++) {
				await legacyCompute(scene);
				currentCompute(scene);
			}

			const compute = { legacy: [] as number[], current: [] as number[] };
			// The layout is read again in each computation: a style of the anchor changes first.
			const dirty = { legacy: [] as number[], current: [] as number[] };
			const cycle = { legacy: [] as number[], current: [] as number[] };
			for (let round = 0; round < ROUNDS; round++) {
				// The side that runs first changes each round.
				const order =
					round % 2 ? (['current', 'legacy'] as const) : (['legacy', 'current'] as const);
				for (const side of order) {
					let start = performance.now();
					for (let index = 0; index < COMPUTATIONS; index++) {
						if (side === 'legacy') await legacyCompute(scene);
						else currentCompute(scene);
					}
					compute[side].push((performance.now() - start) / COMPUTATIONS);

					start = performance.now();
					for (let index = 0; index < COMPUTATIONS; index++) {
						scene.anchor.style.marginLeft = `${index % 2}px`;
						if (side === 'legacy') await legacyCompute(scene);
						else currentCompute(scene);
					}
					dirty[side].push((performance.now() - start) / COMPUTATIONS);

					start = performance.now();
					for (let index = 0; index < CYCLES; index++) {
						await runOnce(
							(side === 'legacy' ? legacyFloating : floating) as Action,
							scene.panel,
							options
						);
					}
					cycle[side].push((performance.now() - start) / CYCLES);
				}
			}

			const row = (measure: string, times: { legacy: number[]; current: number[] }) => {
				const before = median(times.legacy);
				const after = median(times.current);
				rows.push({
					scene: name,
					measure,
					'floating-ui (µs)': Math.round(before * 1000),
					'own (µs)': Math.round(after * 1000),
					change: `${(((after - before) / before) * 100).toFixed(1)}%`
				});
			};
			row('one computation, clean layout', compute);
			row('one computation, with a layout', dirty);
			row('open to positioned, then close', cycle);
			host.remove();
		}

		await commands.writeFile('./results/floating-bench.json', JSON.stringify(rows, null, '\t'));
		await page.viewport(414, 896);
	}, 600_000);
});
