// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'svelte/server';
import TreeLazyTest from './tree-lazy-test.svelte';

type Registry = { __treeContentMounts?: Map<string, number> };
const registry = globalThis as Registry;

function mounts(id: string) {
	return registry.__treeContentMounts?.get(id) ?? 0;
}

function openingTag(body: string, id: string) {
	const match = body.match(new RegExp(`<[^>]*id="[^"]*tree-item-${id}"[^>]*>`));
	return match?.[0] ?? '';
}

describe('Tree: lazy descendant propagation on the server', () => {
	const requestIdle = vi.fn();
	const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');

	beforeEach(() => {
		registry.__treeContentMounts = new Map();
		(globalThis as { requestIdleCallback?: unknown }).requestIdleCallback = requestIdle;
		requestIdle.mockClear();
		setTimeoutSpy.mockClear();
	});

	afterEach(() => {
		delete (globalThis as { requestIdleCallback?: unknown }).requestIdleCallback;
	});

	it('renders no closed subtree and schedules no background registration', () => {
		const { body } = render(TreeLazyTest, {
			props: { selectionPropagation: 'descendants', selectedKeys: new Set(['april']) }
		});

		expect(openingTag(body, 'labs')).toContain('aria-expanded="false"');
		for (const id of ['blood', 'hormones', 'march', 'april', 'ultrasound']) {
			expect(mounts(id)).toBe(0);
		}
		expect(requestIdle).not.toHaveBeenCalled();
		expect(setTimeoutSpy).not.toHaveBeenCalled();
	});

	it('paints the hinted branches mixed, and only them', () => {
		const props = {
			selectionPropagation: 'descendants' as const,
			selectedKeys: new Set(['april'])
		};
		const hinted = render(TreeLazyTest, { props: { ...props, partiallySelectedKeys: ['labs'] } });
		const plain = render(TreeLazyTest, { props });

		expect(openingTag(hinted.body, 'labs')).toContain('aria-checked="mixed"');
		expect(openingTag(hinted.body, 'scans')).toContain('aria-checked="false"');
		expect(openingTag(plain.body, 'labs')).toContain('aria-checked="false"');
	});

	it('paints a selected closed branch checked without mounting its subtree', () => {
		const { body } = render(TreeLazyTest, {
			props: { selectionPropagation: 'descendants', selectedKeys: new Set(['labs']) }
		});

		expect(openingTag(body, 'labs')).toContain('aria-checked="true"');
		expect(mounts('march')).toBe(0);
	});
});
