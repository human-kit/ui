import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import MarksTest, { MARKS } from './marks-test.svelte';

// The browser reads the server HTML before a script runs, thus a bad number is an error in the
// console. A check after hydration does not find it.
describe('the server HTML of a mark', () => {
	for (const own of [false, true]) {
		it.each(MARKS)(
			`has no bad number in the %s mark${own ? ', which has the rows' : ''}`,
			(mark) => {
				const { body } = render(MarksTest, { props: { marks: [mark], width: 400, own } });
				expect(body).toContain(`data-mark="${mark}"`);
				const svg = body.slice(body.indexOf('<svg'), body.lastIndexOf('</svg>'));
				expect(svg.match(/[^"]{0,60}(?:NaN|Infinity|undefined)[^"]{0,20}/g) ?? []).toEqual([]);
				// With the rows in the root, the server draws each point. Only a mark that has the rows can
				// wait for the browser.
				const points = svg.match(/<path[^>]* data-point=""/g) ?? [];
				if (!own) expect(points.filter((path) => !/ d="M/.test(path))).toEqual([]);
			}
		);
	}
});
