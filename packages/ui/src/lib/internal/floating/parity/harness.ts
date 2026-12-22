// Helpers of the parity tests: they run the action of the library and the action that used
// `@floating-ui/dom` on the same DOM, and read what each one wrote.
import {
	floating,
	type FloatingOptions,
	type FloatingAnchor
} from '../../../primitives/floating.js';
import { legacyFloating } from './legacy-floating.js';

export type Options = { anchor: FloatingAnchor } & FloatingOptions;

export type Outcome = {
	x: number;
	y: number;
	placement: string;
	left: string;
	top: string;
	maxWidth: string;
	maxHeight: string;
	vars: string;
	arrow: string;
};

const VARS = [
	'--trigger-width',
	'--trigger-height',
	'--available-width',
	'--available-height',
	'--transform-origin'
];

type Action = (
	element: HTMLElement,
	options: Options
) => { update(options: Options): void; destroy(): void };

/** Runs one action until its first position, reads what it wrote, and destroys it. */
export async function runOnce(
	action: Action,
	panel: HTMLElement,
	options: Options
): Promise<Outcome> {
	const cssText = panel.style.cssText;
	const arrow = options.arrow;
	const arrowCss = arrow?.style.cssText;
	let handle: ReturnType<Action> | undefined;
	const position = await new Promise<{ x: number; y: number; placement: string }>((resolve) => {
		handle = action(panel, {
			...options,
			onPositionUpdate: (x, y, placement) => resolve({ x, y, placement })
		});
	});
	handle?.destroy();
	const outcome: Outcome = {
		...position,
		left: panel.style.left,
		top: panel.style.top,
		maxWidth: panel.style.maxWidth,
		maxHeight: panel.style.maxHeight,
		vars: VARS.map((name) => panel.style.getPropertyValue(name)).join(' | '),
		arrow: arrow ? `${arrow.dataset.placement} ${arrow.style.left} ${arrow.style.top}` : ''
	};
	// The panel is as it was before, for the next action.
	panel.style.cssText = cssText;
	if (arrow) {
		arrow.style.cssText = arrowCss ?? '';
		delete arrow.dataset.placement;
	}
	return outcome;
}

/** Runs the two actions on the same panel. `legacyFirst` gives the order. */
export async function runBoth(panel: HTMLElement, options: Options, legacyFirst = true) {
	const run = (action: Action) => runOnce(action, panel, options);
	if (legacyFirst) {
		const legacy = await run(legacyFloating as Action);
		return { legacy, current: await run(floating as Action) };
	}
	const current = await run(floating as Action);
	return { legacy: await run(legacyFloating as Action), current };
}

/** A small random generator with a seed, so that each run makes the same cases. */
export function random(seed: number) {
	let state = seed >>> 0;
	const next = () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	return {
		next,
		between: (min: number, max: number) => min + next() * (max - min),
		pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)],
		chance: (probability: number) => next() < probability
	};
}

export type Random = ReturnType<typeof random>;

export function el<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	style: string,
	parent: Node
): HTMLElementTagNameMap[K] {
	const element = document.createElement(tag);
	element.style.cssText = style;
	parent.appendChild(element);
	return element;
}

export const PLACEMENTS = [
	'top',
	'top-start',
	'top-end',
	'right',
	'right-start',
	'right-end',
	'bottom',
	'bottom-start',
	'bottom-end',
	'left',
	'left-start',
	'left-end'
] as const;
