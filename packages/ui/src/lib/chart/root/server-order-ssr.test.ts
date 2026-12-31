// @vitest-environment node

import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import ServerOrderTest from './server-order-test.svelte';

type Part = 'stack' | 'rule' | 'label' | 'grid' | 'legend' | 'compare' | 'interval';
/** The HTML without the markers of Svelte and the ids that it counts. */
const html = (part: Part, known: boolean) =>
	render(ServerOrderTest, { props: { part, known } })
		.body.replace(/<!--[^]*?-->/g, '')
		.replace(/-rule-s\d+/g, '-rule')
		// The label of an axis is not in the names, and the label of a channel is.
		.replace(/Sales (?=\d)/g, '');
const plot = (body: string) => body.slice(body.indexOf('<svg'), body.lastIndexOf('</svg>'));
const legend = (body: string) => /<ul[^]*<\/ul>/.exec(body)?.[0];

// The server writes the parts in the order of the markup, and a chart in the browser does not
// depend on it. Thus the two must not be different.
describe('a part that changes what comes before it, on a server', () => {
	it.each<{ part: Part; what: string }>([
		{ part: 'stack', what: 'the top of a stack is in the domain of the grid' },
		{ part: 'rule', what: 'the value of a rule is in the domain of the grid' },
		{ part: 'label', what: 'the label of an axis has its space' },
		{ part: 'grid', what: 'a grid without axes has no space for labels' }
	])('$part: $what', ({ part }) => {
		expect(plot(html(part, false))).toBe(plot(html(part, true)));
	});

	it.each<Part>(['stack', 'rule', 'label', 'grid', 'legend'])(
		'%s: the chart renders again only when it must',
		(part) => {
			const renders = (known: boolean) => {
				let count = 0;
				const props = { part, known, onRender: () => void count++ };
				// The read of the body renders the chart.
				expect(render(ServerOrderTest, { props }).body).toContain('data-plot');
				return count;
			};
			expect(renders(true)).toBe(1);
			expect(renders(false)).toBe(2);
		}
	);

	// A mark writes its names before the parts that come after it start.
	it.each<{ part: Part; known: boolean; name: string }>([
		{ part: 'compare', known: false, name: '40 of 30' },
		{ part: 'compare', known: true, name: '40 of 30' },
		{ part: 'interval', known: false, name: 'Range 10 – 30' },
		{ part: 'interval', known: true, name: 'Range 10 – 30' }
	])('$part: the names have its note, known domain $known', ({ part, known, name }) => {
		expect(plot(html(part, known))).toMatch(new RegExp(`aria-label="[^"]*${name}`));
	});

	it('legend: a legend before the plot has the names of the series', () => {
		const first = legend(html('legend', false));
		expect(first).toContain('b');
		expect(first).toBe(legend(html('legend', true)));
	});
});
