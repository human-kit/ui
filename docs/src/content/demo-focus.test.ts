import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import type { Component } from 'svelte';
// The styles of the site: the focus styles of the demos are Tailwind classes.
import '../app.css';
import DemoInToaster from './demo-in-toaster-test.svelte';

/**
 * Tabs through each demo as a person with a keyboard does, and asks each stop to show where the
 * focus is. A class can be there and paint nothing: `outline-none` takes the style away from a
 * later `outline-2`. Only the computed style tells.
 *
 * The panels that a demo keeps closed are out of reach here. `scripts/check-focus-ring.mjs` reads
 * their classes.
 */
const demos = import.meta.glob<{ default: Component }>([
	'./*/demos/*.svelte',
	// The provider of the other Toast demos, not a demo.
	'!./toast/demos/toaster.svelte'
]);

// More stops than any demo has. A demo that keeps the focus inside does not hold the test.
const MAX_STOPS = 60;

/** Where a demo can draw the focus: the element, what is in it and what is around it. */
function around(element: Element): Element[] {
	const parts = [element, ...element.querySelectorAll('*')];
	// The input of a list keeps the focus, and the option that the arrow keys are on shows it.
	const active = document.getElementById(element.getAttribute('aria-activedescendant') ?? '');
	if (active) parts.push(active);
	for (let up = element.parentElement; up && up !== document.body; up = up.parentElement) {
		parts.push(up, ...[...up.children].filter((sibling) => sibling !== element));
	}
	return parts;
}

/** What a person can see of the elements. An outline with no style or no width is not there. */
function paint(parts: Element[]): string {
	return parts
		.map((part) => {
			const style = getComputedStyle(part);
			const outline =
				style.outlineStyle === 'none' || parseFloat(style.outlineWidth) === 0
					? 'no outline'
					: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`;
			const { boxShadow, borderColor, backgroundColor, color } = style;
			return [outline, boxShadow, borderColor, backgroundColor, color].join();
		})
		.join('|');
}

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

async function showsTheFocus(path: string) {
	const still = document.createElement('style');
	still.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}';
	document.head.append(still);
	const { default: Demo } = await demos[path]();
	if (path.startsWith('./toast/')) await render(DemoInToaster, { Demo });
	else await render(Demo);

	const hidden: string[] = [];
	const stops = new Set<Element>();
	for (let stop = 0; stop < MAX_STOPS; stop++) {
		await userEvent.tab();
		const element = document.activeElement;
		if (!element || element === document.body || stops.has(element)) break;
		stops.add(element);
		// The state of a part goes to the page in the next frames.
		await frame();
		await frame();
		const parts = around(element);
		const focused = paint(parts);
		(element as HTMLElement).blur();
		let changed = false;
		for (let count = 0; count < 10 && !changed; count++) {
			await frame();
			changed = paint(parts) !== focused;
		}
		if (!changed) hidden.push(element.outerHTML.slice(0, 160));
		// Goes on from the same element, as the next Tab of a person does.
		(element as HTMLElement).focus();
	}

	still.remove();
	expect(hidden).toEqual([]);
}

describe('The demos show the focus of the keyboard', () => {
	for (const path of Object.keys(demos)) {
		it(path, { timeout: 60_000 }, () => showsTheFocus(path));
	}
});
