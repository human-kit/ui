import { describe, expect, it } from 'vitest';
import { rehypeTableScroll } from './rehype-table-scroll.js';

const element = (tagName: string, children: unknown[] = []) => ({
	type: 'element',
	tagName,
	properties: {},
	children
});

describe('rehypeTableScroll', () => {
	it('wraps a table in a scroll box', () => {
		const table = element('table');
		const tree = { type: 'root', children: [element('p'), table] };
		rehypeTableScroll()(tree);
		const wrapper = tree.children[1] as ReturnType<typeof element>;
		expect(wrapper.tagName).toBe('div');
		expect(wrapper.properties).toEqual({ className: ['table-scroll'] });
		expect(wrapper.children).toEqual([table]);
	});

	it('wraps a table that is deeper in the tree, and each table once', () => {
		const first = element('table');
		const second = element('table');
		const tree = { type: 'root', children: [element('section', [first]), second] };
		rehypeTableScroll()(tree);
		const section = tree.children[0] as ReturnType<typeof element>;
		expect((section.children[0] as ReturnType<typeof element>).properties).toEqual({
			className: ['table-scroll']
		});
		expect((tree.children[1] as ReturnType<typeof element>).children).toEqual([second]);
	});
});
