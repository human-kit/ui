import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { commands } from 'vitest/browser';
import LevelTest from './accordion-header-level-test.svelte';

const FIXTURE = 'src/lib/accordion/header/accordion-header-level-test.svelte';

function headings(root: ParentNode = document) {
	return Array.from(root.querySelectorAll('[data-accordion-header]'));
}

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

describe('Accordion.Header level', () => {
	it('binds the element of every part, and the context of the root', async () => {
		const screen = await render(LevelTest);
		await expect.element(screen.getByTestId('bound')).toMatchTextContent('DIV,DIV,H3,BUTTON,DIV');
		await expect.element(screen.getByTestId('context')).not.toMatchTextContent('none');
	});

	it('renders one heading per level, in place, with its content and its binding', async () => {
		const screen = await render(LevelTest, { level: 2 });
		expect(headings().map((node) => node.tagName)).toEqual(['H2']);

		await screen.rerender({ level: 5 });
		const [heading] = headings();
		expect(headings()).toHaveLength(1);
		expect(heading.tagName).toBe('H5');
		// Where the old one was: before the text that follows it.
		expect(heading.nextElementSibling?.hasAttribute('data-after')).toBe(true);
		expect(heading.querySelector('button')?.textContent).toBe('One');
		await expect.element(screen.getByTestId('bound')).toMatchTextContent('DIV,DIV,H5,BUTTON,DIV');

		await screen.rerender({ level: 1 });
		expect(headings().map((node) => node.tagName)).toEqual(['H1']);
	});

	it('leaves nothing behind when it goes after a change of level', async () => {
		const screen = await render(LevelTest);
		await screen.rerender({ level: 4 });
		await screen.rerender({ shown: false, level: 4 });
		expect(headings()).toHaveLength(0);
		expect(document.querySelector('[data-after]')).toBeNull();
		expect(document.querySelector('[data-accordion-panel]')).not.toBeNull();
	});

	it('keeps the server heading on hydration, and changes its level after', async () => {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, { level: 2 });
		document.body.append(target);
		const server = target.querySelector('h2');
		expect(server).not.toBeNull();

		const warn = vi.spyOn(console, 'warn');
		const props = $state({ level: 2 as 1 | 2 | 3 | 4 | 5 | 6, shown: true });
		try {
			app = hydrate(LevelTest, { target, props });
			flushSync();
			expect(warn).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
		}
		expect(target.querySelector('h2')).toBe(server);

		props.level = 6;
		flushSync();
		expect(headings(target).map((node) => node.tagName)).toEqual(['H6']);
		expect(target.querySelector('h6 button')?.textContent).toBe('One');

		props.shown = false;
		flushSync();
		expect(headings(target)).toHaveLength(0);
		expect(target.querySelector('[data-after]')).toBeNull();
	});
});
