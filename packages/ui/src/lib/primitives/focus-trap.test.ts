import { mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { focusTrap } from './focus-trap.js';
import FocusTrapTest from './focus-trap-test.svelte';

const LINK = '<a href="#row" tabindex="-1" id="link">Row</a>';

let cleanup: (() => void) | null = null;
afterEach(() => {
	cleanup?.();
	cleanup = null;
});

const byId = (id: string) => document.getElementById(id)!;
/** The id of what has the focus, also in a shadow root. */
function active() {
	let element = document.activeElement;
	while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
	return element?.id;
}

/** A trap with `html`, between two buttons that it must not reach. */
function trap(html: string) {
	const host = document.createElement('div');
	host.innerHTML = `<button id="before">Before</button><div id="trap">${html}</div><button id="after">After</button>`;
	document.body.append(host);
	const action = focusTrap(byId('trap'), { restoreFocus: false });
	cleanup = () => {
		action.destroy();
		host.remove();
	};
}

/** The stops of `count` presses of `Tab`, from the element with the id `from`. */
async function stops(from: string, count: number, shift = false) {
	byId(from).focus();
	expect(active()).toBe(from);
	const ids: (string | undefined)[] = [];
	for (let index = 0; index < count; index++) {
		await userEvent.tab({ shift });
		ids.push(active());
	}
	return ids;
}

describe('focusTrap', () => {
	describe('its first focus', () => {
		const frames = async () => {
			for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);
		};
		/** A panel with no trap of its own, after the trap in the page, as a menu in a portal is. */
		function panelAbove() {
			const panel = document.createElement('div');
			panel.setAttribute('role', 'menu');
			panel.innerHTML = '<button id="item">Item</button>';
			document.body.append(panel);
			const before = cleanup;
			cleanup = () => {
				before?.();
				panel.remove();
			};
		}

		it('leaves the focus in a panel that opened above before the frame', async () => {
			trap('<button id="a">A</button>');
			panelAbove();
			byId('item').focus();
			await frames();
			expect(active()).toBe('item');
		});

		it('takes the focus from a panel that had it before the trap', async () => {
			panelAbove();
			byId('item').focus();
			const remove = cleanup;
			const host = document.createElement('div');
			host.innerHTML = '<div id="trap"><button id="a">A</button></div>';
			document.body.prepend(host);
			const action = focusTrap(byId('trap'), { restoreFocus: false });
			cleanup = () => {
				action.destroy();
				host.remove();
				remove?.();
			};
			await frames();
			expect(active()).toBe('a');
		});

		it('takes the focus from the page behind', async () => {
			trap('<button id="a">A</button>');
			byId('after').focus();
			await frames();
			expect(active()).toBe('a');
		});
	});

	it.each([
		['at the start', `${LINK}<button id="a">A</button><button id="b">B</button>`],
		['in the middle', `<button id="a">A</button>${LINK}<button id="b">B</button>`],
		['at the end', `<button id="a">A</button><button id="b">B</button>${LINK}`]
	])('does not stop on a link with a negative tabindex %s', async (_, html) => {
		trap(html);
		expect(await stops('a', 3)).toEqual(['b', 'a', 'b']);
		expect(await stops('a', 3, true)).toEqual(['b', 'a', 'b']);
	});

	it.each([
		['at the start', `${LINK}<button id="a">A</button><button id="b">B</button>`, 'a', 'b'],
		['in the middle', `<button id="a">A</button>${LINK}<button id="b">B</button>`, 'b', 'a'],
		['at the end', `<button id="a">A</button><button id="b">B</button>${LINK}`, 'a', 'b']
	])('keeps the focus that a press put on such a link %s', async (_, html, next, previous) => {
		trap(html);
		expect(await stops('link', 1)).toEqual([next]);
		expect(await stops('link', 1, true)).toEqual([previous]);
	});

	it('goes over the disabled and the hidden elements at the ends', async () => {
		const out = `
			<button disabled tabindex="0">Disabled</button>
			<fieldset disabled><input aria-label="In a disabled fieldset" /></fieldset>
			<button style="display: none">No box</button>
			<button style="visibility: hidden">Not visible</button>
			<div inert><button>Inert</button></div>
			<input type="hidden" value="1" />
			<button tabindex="-2">Negative</button>`;
		trap(`${out}<button id="a">A</button><button id="b">B</button>${out}`);
		expect(await stops('a', 2)).toEqual(['b', 'a']);
		expect(await stops('b', 2, true)).toEqual(['a', 'b']);
	});

	it.each([
		[
			'a closed <details>',
			'<details><summary id="c">More</summary><button>In it</button></details>'
		],
		[
			'a part that is hidden until the user finds it',
			'<button id="c">C</button><div hidden="until-found"><button>In it</button></div>'
		]
	])('goes over the content of %s at the end', async (_, html) => {
		trap(`<button id="a">A</button>${html}`);
		expect(await stops('a', 2)).toEqual(['c', 'a']);
		expect(await stops('a', 1, true)).toEqual(['c']);
	});

	describe('a web component', () => {
		/** Gives the element with the id `id` an open shadow root. */
		function shadow(id: string, html: string) {
			byId(id).attachShadow({ mode: 'open' }).innerHTML = html;
		}

		it('is reached at the two ends', async () => {
			trap('<div id="first"></div><button id="b">B</button><div id="last"></div>');
			shadow('first', '<input id="f1" /><input id="f2" />');
			shadow('last', '<input id="l1" /><button tabindex="-1">Out</button><input id="l2" />');
			expect(await stops('b', 6)).toEqual(['l1', 'l2', 'f1', 'f2', 'b', 'l1']);
			expect(await stops('b', 6, true)).toEqual(['f2', 'f1', 'l2', 'l1', 'b', 'f2']);
		});

		it('gives what it shows in its slot at the place of the slot', async () => {
			trap('<button id="a">A</button><div id="last"><button id="slotted">Slotted</button></div>');
			shadow('last', '<button id="l1">1</button><slot></slot><button id="l2">2</button>');
			expect(await stops('a', 4)).toEqual(['l1', 'slotted', 'l2', 'a']);
			expect(await stops('a', 3, true)).toEqual(['l2', 'slotted', 'l1']);
		});

		it('gets the focus back when it has the trigger', async () => {
			const host = document.createElement('div');
			document.body.append(host);
			const app = mount(FocusTrapTest, { target: host.attachShadow({ mode: 'open' }) });
			cleanup = () => {
				void unmount(app);
				host.remove();
			};
			const trigger = host.shadowRoot!.querySelector('button')!;
			await userEvent.click(trigger);
			const input = page.getByRole('textbox', { name: 'Search' });
			await expect.poll(() => document.activeElement).toBe(input.element());
			await userEvent.keyboard('{Escape}');
			await expect.element(input).not.toBeInTheDocument();
			await expect.poll(() => host.shadowRoot!.activeElement).toBe(trigger);
		});
	});

	it('stops on an editable element', async () => {
		const editable = (id: string) => `<div id="${id}" contenteditable="true">Text</div>`;
		trap(`${editable('a')}<button id="b">B</button>${editable('c')}`);
		expect(await stops('a', 3)).toEqual(['b', 'c', 'a']);
		expect(await stops('a', 1, true)).toEqual(['c']);
	});

	it('takes a group of radios as one stop', async () => {
		const group = (name: string, checked: number) =>
			[0, 1, 2]
				.map(
					(index) =>
						`<input type="radio" name="${name}" id="${name}${index}" aria-label="${index}" ${index === checked ? 'checked' : ''} />`
				)
				.join('');
		trap(`${group('first', 1)}<button id="b">B</button>${group('last', 1)}`);
		expect(await stops('b', 3)).toEqual(['last1', 'first1', 'b']);
		expect(await stops('b', 3, true)).toEqual(['first1', 'last1', 'b']);
	});

	it('stays in when no radio of the last group is checked', async () => {
		trap(`<button id="b">B</button>
			<input type="radio" name="x" id="x0" aria-label="0" />
			<input type="radio" name="x" id="x1" aria-label="1" />`);
		const [first, second] = await stops('b', 2);
		expect(first).toBe('x0');
		expect(second).toBe('b');
		expect((await stops('b', 1, true))[0]).toMatch(/^x/);
	});

	it.each([
		['nothing', 'Text'],
		['only a link with a negative tabindex', LINK]
	])('keeps the focus on itself with %s to stop on', async (_, html) => {
		trap(html);
		await expect.poll(active).toBe('trap');
		await userEvent.tab();
		expect(active()).toBe('trap');
		await userEvent.tab({ shift: true });
		expect(active()).toBe('trap');
	});

	it('keeps the focus in a dialog that starts and ends with such links', async () => {
		await render(FocusTrapTest);
		await userEvent.click(page.getByRole('button', { name: 'Open' }));
		const input = page.getByRole('textbox', { name: 'Search' }).element();
		await expect.poll(() => document.activeElement).toBe(input);
		await userEvent.tab();
		expect(document.activeElement).toBe(input);
		await userEvent.tab({ shift: true });
		expect(document.activeElement).toBe(input);
	});
});
