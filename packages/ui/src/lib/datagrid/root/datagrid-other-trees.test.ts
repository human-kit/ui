import { describe, it, expect, afterEach } from 'vitest';
import { mount, unmount } from 'svelte';
import { userEvent } from 'vitest/browser';
import ManyRowsTest from './datagrid-many-rows-test.svelte';

const cleanups: (() => void)[] = [];
afterEach(() => {
	for (const cleanup of cleanups.splice(0)) cleanup();
});

function mountIn(root: Document | ShadowRoot, parent: Node) {
	const target = (parent.ownerDocument ?? document).createElement('div');
	parent.appendChild(target);
	const component = mount(ManyRowsTest, { target, props: { resizer: true } });
	cleanups.push(() => void unmount(component));
	return {
		get: (id: string) => root.querySelector<HTMLElement>(`[data-testid="${id}"]`)!,
		focused: () => root.activeElement?.textContent?.trim(),
		grid: () => root.querySelector('[role="grid"]')!
	};
}

function inShadowRoot() {
	const host = document.body.appendChild(document.createElement('div'));
	cleanups.push(() => host.remove());
	const root = host.attachShadow({ mode: 'open' });
	return mountIn(root, root);
}

function inIframe() {
	const frame = document.body.appendChild(document.createElement('iframe'));
	frame.style.cssText = 'width: 900px; height: 400px;';
	cleanups.push(() => frame.remove());
	return mountIn(frame.contentDocument!, frame.contentDocument!.body);
}

describe.each([
	['a shadow root', inShadowRoot],
	['an iframe', inIframe]
])('DataGrid in %s', (_, create) => {
	it('keeps the place of the focus between two arrow keys', async () => {
		const tree = create();
		await expect.poll(() => tree.get('row-1')?.getAttribute('aria-rowindex')).toBe('2');

		// Not `userEvent`: it does not find an element of an iframe.
		(tree.get('row-1').children[1] as HTMLElement).click();
		await expect.poll(tree.focused).toBe('city 1');
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(tree.focused).toBe('city 2');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(tree.focused).toBe('zip 2');
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(tree.focused).toBe('zip 3');

		expect(tree.grid().getAttribute('data-focus-within')).toBe('true');
		expect(tree.grid().getAttribute('data-focus-visible')).toBe('true');
	});

	it('resizes a column with the pointer', async () => {
		const tree = create();
		const handle = tree.get('resizer-name');
		const width = () => Math.round(tree.get('header-name').getBoundingClientRect().width);
		await expect.poll(() => tree.grid().getAttribute('aria-rowcount')).toBe('4');
		await expect.poll(width).toBeGreaterThan(60);
		const before = width();

		const { x, y } = handle.getBoundingClientRect();
		const view = handle.ownerDocument.defaultView!;
		const point = { bubbles: true, composed: true, pointerId: 7, isPrimary: true, clientY: y + 4 };
		const fire = (type: string, clientX: number) =>
			handle.dispatchEvent(new view.PointerEvent(type, { ...point, clientX }));
		fire('pointerdown', x + 4);
		fire('pointermove', x + 44);
		fire('pointerup', x + 44);

		await expect.poll(width).toBe(before + 40);
	});
});
