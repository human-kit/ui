import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import AxisTest from '../axis/axis-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof mount> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = target = null;
});

describe('Chart with axes, started in the browser', () => {
	it('makes the marks once, at the places that the measures of the axes give', () => {
		target = document.createElement('div');
		document.body.append(target);
		// Each change of a mark after it is in the page: a second pass over the points.
		const moved: string[] = [];
		const observer = new MutationObserver((records) => {
			for (const record of records) {
				const element = record.target as Element;
				if (record.type === 'attributes' && element.closest('[data-mark]')) {
					moved.push(`${element.tagName} ${record.attributeName}`);
				}
			}
		});
		observer.observe(target, { subtree: true, attributes: true });

		app = mount(AxisTest, { target, props: {} });
		// The marks wait for the measure of the axes, and the same flush makes them.
		expect(target.querySelector('[data-mark] *')).toBeNull();
		expect(target.querySelector('[data-axis]')).not.toBeNull();
		flushSync();
		expect(target.querySelectorAll('[data-point]')).toHaveLength(6);
		for (const record of observer.takeRecords()) {
			if ((record.target as Element).closest('[data-mark]')) moved.push(record.attributeName!);
		}
		observer.disconnect();
		expect(moved).toEqual([]);
	});
});
