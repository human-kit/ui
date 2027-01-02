import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, server, userEvent } from 'vitest/browser';
import { followPress } from '../primitives/press.js';
import PressPartsTest from './press-parts-test.svelte';
import { createFinger, dragMouseOver, wait } from './real-input.js';

type Group = 'buttons' | 'fields' | 'collections' | 'menu' | 'content';

/** Every part that a person presses. A new one goes in the fixture and in this list. */
const PARTS: Record<Exclude<Group, 'content'>, string[]> = {
	buttons: [
		'button',
		'toggle',
		'dialog',
		'command-trigger',
		'drawer',
		'popover',
		'menu',
		'menubar',
		'tooltip',
		'collapsible',
		'accordion',
		'tab',
		'link',
		'wizard-step',
		'wizard-next',
		'nav-trigger',
		'nav-link',
		'preview-link',
		'dropzone',
		'reasoning',
		'step-retry',
		'step-copy',
		'toast-action',
		'toast-close'
	],
	fields: [
		'checkbox',
		'switch',
		'radio',
		'increment',
		'search-clear',
		'select',
		'combobox',
		'tag-remove-two',
		'tags-clear',
		'time-trigger',
		'swatch',
		'eye-dropper',
		'composer-toggle'
	],
	collections: [
		'option',
		'command-new',
		'command-home',
		'[data-tree-item]',
		'calendar-next',
		'[data-cell="2026-03-11"] > div',
		'handle',
		'sortable-item',
		'sort',
		'section'
	],
	menu: ['item', 'checkbox-item', 'radio-item', 'submenu']
};

// A long press opens the menu of a link and selects the content of a row. The user drops files on
// a Dropzone, and presses it one time. Sortable stops the selection in its item itself.
const KEEPS_LONG_PRESS = [
	'link',
	'nav-link',
	'preview-link',
	'section',
	'dropzone',
	'sortable-item',
	'command-home'
];
// A key does not reach these: the input has the focus, or the row takes no focus from the test.
const NO_KEYS = [
	'increment',
	'section',
	'submenu',
	'[data-cell="2026-03-11"] > div',
	'command-new',
	'command-home'
];

const query = (name: string) =>
	document.querySelector<HTMLElement>(name.startsWith('[') ? name : `[data-testid="${name}"]`);
const isPressed = (name: string) => query(name)?.getAttribute('data-pressed') === 'true';

async function open(group: Group, name: string, props = {}) {
	await render(PressPartsTest, { group, ...props });
	if (group === 'menu') await userEvent.click(document.querySelector('button')!);
	await expect.poll(() => query(name)).not.toBeNull();
	query(name)!.scrollIntoView({ block: 'center' });
	// A popup and a toast move while they enter.
	await wait(group === 'menu' || name.startsWith('toast') ? 300 : 30);
	return query(name)!;
}

const cases = (Object.entries(PARTS) as [Group, string[]][]).flatMap(([group, names]) =>
	names.map((name) => [name, group] as const)
);

afterEach(() => window.scrollTo(0, 0));

type TraceEvent = {
	name: string;
	args: { elementCount?: number; beginData?: { dirtyObjects?: number } };
};

/** Counts the elements that the browser restyles, and the boxes that it must lay out again. */
async function traceWork(act: () => Promise<void>) {
	const session = cdp() as unknown as {
		send(method: string, params?: object): Promise<unknown>;
		on(event: string, listener: (data: { value: TraceEvent[] }) => void): void;
		off(event: string, listener: (data: { value: TraceEvent[] }) => void): void;
	};
	const events: TraceEvent[] = [];
	const collect = ({ value }: { value: TraceEvent[] }) => events.push(...value);
	session.on('Tracing.dataCollected', collect);
	await session.send('Tracing.start', {
		transferMode: 'ReportEvents',
		traceConfig: { includedCategories: ['devtools.timeline'] }
	});
	await act();
	const complete = new Promise<void>((resolve) =>
		session.on('Tracing.tracingComplete', () => resolve())
	);
	await session.send('Tracing.end');
	await complete;
	session.off('Tracing.dataCollected', collect);
	const sum = (name: string, count: (args: TraceEvent['args']) => number | undefined) =>
		events.reduce((all, event) => all + (event.name === name ? (count(event.args) ?? 0) : 0), 0);
	return {
		restyled: sum('UpdateLayoutTree', (args) => args.elementCount),
		laidOut: sum('Layout', (args) => args.beginData?.dirtyObjects)
	};
}

describe.skipIf(server.browser !== 'chromium')('Press with a finger', () => {
	it.each(cases)('%s shows the press until the finger goes up', async (name, group) => {
		const element = await open(group, name);
		const finger = createFinger();

		await finger.down(element);
		expect(isPressed(name)).toBe(true);
		const style = getComputedStyle(query(name)!);
		expect(style.userSelect === 'none').toBe(!KEEPS_LONG_PRESS.includes(name));
		// A drag part keeps the value it has for its drag.
		if (name === 'handle') expect(style.touchAction).toBe('none');
		else if (!KEEPS_LONG_PRESS.includes(name)) expect(style.touchAction).toBe('manipulation');

		await finger.up();
		// What the tap opened keeps its trigger pressed: that is the open state and not the finger.
		if (query(name)?.getAttribute('aria-expanded') !== 'true') expect(isPressed(name)).toBe(false);
	});

	it.each(cases)('%s ends the press when the finger leaves', async (name, group) => {
		const element = await open(group, name);
		const finger = createFinger();

		await finger.down(element);
		await finger.move(0, name === 'handle' ? 120 : -120);
		expect(isPressed(name)).toBe(false);

		await finger.up();
		expect(isPressed(name)).toBe(false);
	});

	it('ends the press when the finger leaves to the side, with no scroll to say it', async () => {
		const element = await open('buttons', 'button');
		const finger = createFinger();
		await finger.down(element);
		await finger.move(element.offsetWidth / 2 + 20, 0);
		expect(isPressed('button')).toBe(false);
		// The browser sends no click after this, so the finger that comes back does not press.
		await finger.move(-40, 0);
		expect(isPressed('button')).toBe(false);
		await finger.up();
	});

	it('ends the press when the page stops the pointerup', async () => {
		const element = await open('content', 'stopped');
		const finger = createFinger();
		await finger.down(element);
		expect(isPressed('stopped')).toBe(true);
		await finger.up();
		expect(isPressed('stopped')).toBe(false);
	});

	it('does not press a disabled part', async () => {
		for (const name of ['button', 'toggle', 'dropzone']) {
			const element = await open('buttons', name, { disabled: true });
			const finger = createFinger();
			await finger.down(element);
			expect(isPressed(name)).toBe(false);
			await finger.up();
			document.body.replaceChildren();
		}
	});

	it('stops the steps of a NumberField when the finger leaves the button', async () => {
		const element = await open('fields', 'increment');
		const input = document.querySelector<HTMLInputElement>('input[aria-label="Number"]')!;
		const finger = createFinger();
		await finger.down(element);
		await wait(700);
		await finger.move(0, 80);
		const value = input.value;
		expect(Number(value)).toBeGreaterThan(6);
		await wait(300);
		expect(input.value).toBe(value);
		await finger.up();
	});

	it('takes the rule away a moment after the touch, and keeps it for a second tap', async () => {
		const element = await open('buttons', 'button');
		const finger = createFinger();
		await finger.down(element);
		await finger.up();
		await finger.down(element);
		await wait(600);
		expect(getComputedStyle(element).userSelect).toBe('none');
		await finger.up();
		expect(element.hasAttribute('data-touch-press')).toBe(true);
		await expect.poll(() => element.hasAttribute('data-touch-press')).toBe(false);
		expect(getComputedStyle(element).touchAction).toBe('auto');
	});

	it('lets a class of the page win, in a layer too', async () => {
		const element = await open('content', 'selectable');
		const finger = createFinger();
		await finger.down(element);
		expect(getComputedStyle(element).userSelect).toBe('text');
		expect(getComputedStyle(element).touchAction).toBe('pan-x');
		await finger.up();
	});

	it('does not restyle or lay out the page at the first touch', async () => {
		// The rule of an earlier test would make this the second touch.
		for (const style of document.querySelectorAll('style')) {
			if (style.textContent.includes('data-touch-press')) style.remove();
		}
		const styles = document.createElement('style');
		styles.textContent = `@layer base, utilities; @property --test-size { syntax: '<length>'; inherits: false; initial-value: 0px }`;
		document.head.append(styles);
		const page = document.createElement('div');
		page.innerHTML = '<p>Text <b>of the page</b></p>'.repeat(500);
		document.body.append(page);
		const element = await open('buttons', 'button');
		const finger = createFinger();
		await finger.down(document.body);
		await finger.up();

		const work = await traceWork(async () => {
			await finger.down(element);
			await finger.up();
		});
		styles.remove();
		page.remove();
		expect(getComputedStyle(element).touchAction).toBe('manipulation');
		expect(work.restyled).toBeGreaterThan(0);
		expect(work.restyled).toBeLessThan(100);
		expect(work.laidOut).toBeLessThan(100);
	});

	it('does not take the selection from text next to a control or marked as text', async () => {
		const element = await open('content', 'mixed');
		const finger = createFinger();
		await finger.down(element);
		expect(getComputedStyle(element).userSelect).toBe('none');
		expect(getComputedStyle(query('mixed-text')!).userSelect).toBe('text');
		expect(getComputedStyle(query('text')!).userSelect).not.toBe('none');
		await finger.up();
	});
});

describe.skipIf(server.browser !== 'chromium')('Text in a part that a person presses', () => {
	async function longPressLink(link: HTMLElement) {
		const finger = createFinger();
		await finger.down(link);
		// The rule has the only `-webkit-touch-callout` of the library: no rule, no lost callout.
		expect(link.closest('[data-touch-press]')).toBeNull();
		const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
		expect(link.dispatchEvent(menu)).toBe(true);
		await finger.up();
	}

	it.each(['link', 'preview-link'])(
		'leaves the long press of a %s to the browser',
		async (name) => {
			await longPressLink(await open('buttons', name));
		}
	);

	it('leaves the long press of a link in a control to the browser', async () => {
		const option = await open('collections', 'option');
		const link = document.createElement('a');
		link.href = '#press';
		link.textContent = 'Guide';
		option.append(link);
		await longPressLink(link);
	});

	it('selects the text of a row with the mouse', async () => {
		await open('collections', 'section');
		await dragMouseOver(query('address')!);
		expect(getSelection()!.toString()).toContain('street');
	});

	it('selects the text of an input in a row with the mouse', async () => {
		await open('collections', 'section');
		const input = query('input') as HTMLInputElement;
		await dragMouseOver(input);
		expect(input.selectionEnd! - input.selectionStart!).toBeGreaterThan(3);
	});
});

describe('Press with a mouse and with the keyboard', () => {
	const pointer = (element: Element, type: string, init: PointerEventInit = {}) =>
		element.dispatchEvent(
			new PointerEvent(type, {
				bubbles: type !== 'pointerenter' && type !== 'pointerleave',
				cancelable: true,
				pointerId: 1,
				pointerType: 'mouse',
				button: 0,
				buttons: type === 'pointerup' ? 0 : 1,
				...init
			})
		);

	it.each(cases)('%s shows the press of a mouse, with no rule for touch', async (name, group) => {
		const element = await open(group, name);
		// The section listens on the cell that spans it.
		pointer(name === 'section' ? element.firstElementChild! : element, 'pointerdown');
		await expect.poll(() => isPressed(name)).toBe(true);
		expect(query(name)!.hasAttribute('data-touch-press')).toBe(false);
		pointer(document.body, 'pointerup');
		await expect.poll(() => isPressed(name)).toBe(false);
	});

	it.each(cases.filter(([name]) => !NO_KEYS.includes(name)))(
		'%s shows the press of the Enter key or the space bar',
		async (name, group) => {
			const element = await open(group, name);
			element.focus();
			// The item of a list or a menu has the focus of the test, whatever its container does.
			const key = /link|^item$/.test(name) ? 'Enter' : ' ';
			const event = { key, bubbles: true, cancelable: true };
			element.dispatchEvent(new KeyboardEvent('keydown', event));
			await expect.poll(() => isPressed(name)).toBe(true);
			element.dispatchEvent(new KeyboardEvent('keyup', event));
			if (query(name)?.getAttribute('aria-expanded') !== 'true')
				await expect.poll(() => isPressed(name)).toBe(false);
		}
	);

	it('ends the press of a key when the focus goes away', async () => {
		const element = await open('fields', 'eye-dropper');
		element.focus();
		element.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
		expect(isPressed('eye-dropper')).toBe(true);
		element.blur();
		expect(isPressed('eye-dropper')).toBe(false);
	});

	it('does not press a sortable item with the press of a button in it', async () => {
		await open('collections', 'sortable-item');
		pointer(query('in-sortable-item')!, 'pointerdown');
		await wait(30);
		expect(isPressed('sortable-item')).toBe(false);
		pointer(document.body, 'pointerup');
	});

	it('does not press a link with the space bar', async () => {
		const element = await open('buttons', 'link');
		element.focus();
		element.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
		expect(isPressed('link')).toBe(false);
	});

	it('presses again when the mouse comes back with its button down', async () => {
		const element = await open('fields', 'eye-dropper');
		pointer(element, 'pointerdown');
		pointer(element, 'pointerleave');
		expect(isPressed('eye-dropper')).toBe(false);
		pointer(element, 'pointerenter');
		expect(isPressed('eye-dropper')).toBe(true);
		pointer(document.body, 'pointerup');
		pointer(element, 'pointerenter');
		expect(isPressed('eye-dropper')).toBe(false);
	});
});

/** Touches the button of a page with this head, and gives what the button has and was refused. */
async function touchIn(head: string, button = '<button>Save</button>') {
	const frame = document.createElement('iframe');
	frame.srcdoc = `<!doctype html><head>${head}</head>${button}`;
	const loaded = new Promise((resolve) => (frame.onload = resolve));
	document.body.append(frame);
	await loaded;
	const page = frame.contentWindow!;
	const element = frame.contentDocument!.querySelector('button')!;
	const refused: string[] = [];
	frame.contentDocument!.addEventListener('securitypolicyviolation', (event) =>
		refused.push(event.effectiveDirective)
	);
	let error: unknown;
	element.addEventListener('pointerdown', (event) => {
		try {
			followPress(event, () => {});
		} catch (thrown) {
			error = thrown;
		}
	});
	element.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', pointerId: 7 }));
	await wait(50);
	// Not `user-select`: Firefox gives `none` to each button from its own styles.
	const { touchAction } = page.getComputedStyle(element);
	window.dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch', pointerId: 7 }));
	frame.remove();
	return { error, refused, touchAction };
}

describe('The rule of a touch and the layers of the page', () => {
	const PANS = 'button { touch-action: pan-x }';
	const data = (css: string) => `data:text/css,${encodeURIComponent(css)}`;

	it.each([
		['no layer', `<style>* { touch-action: pan-x }</style>`],
		[
			'the first layer',
			`<style>@layer base { ${PANS} } @layer utilities { p { color: red } }</style>`
		],
		['the first name of a list', `<style>@layer base, utilities; @layer base { ${PANS} }</style>`],
		['a layer in a layer', `<style>@layer site.base { ${PANS} }</style>`],
		['a layer after other rules', `<style>p { color: red } @layer base { ${PANS} }</style>`],
		[
			'a layer of a second sheet',
			`<style>p { color: red }</style><style>@layer base { ${PANS} }</style>`
		],
		[
			'a layer with no name',
			`<style>@layer { ${PANS} } @layer utilities { p { color: red } }</style>`
		],
		[
			'a layer in a condition',
			`<style>@supports (color: red) { @layer base { ${PANS} } } @layer utilities { p { color: red } }</style>`
		],
		[
			'an import with a layer',
			`<style>@import url("${data(PANS)}") layer(base); @layer utilities { p { color: red } }</style>`
		],
		[
			'a sheet of another origin',
			`<link rel="stylesheet" href="${data(`@layer base { ${PANS} }`)}">`
		]
	])('lets a rule in %s win', async (_, head) => {
		expect(await touchIn(head)).toEqual({ error: undefined, refused: [], touchAction: 'pan-x' });
	});

	it('is on a control with no rule of the page', async () => {
		const head = `<style>@layer base, utilities; @layer utilities { p { touch-action: pan-x } }</style>`;
		expect((await touchIn(head)).touchAction).toBe('manipulation');
	});
});

describe('Press on a page with a Content Security Policy', () => {
	it('does not throw when the policy refuses the style, and adds no rule', async () => {
		const policy = `<meta http-equiv="Content-Security-Policy" content="style-src 'none'">`;
		const { error, refused, touchAction } = await touchIn(policy);
		expect(error).toBeUndefined();
		expect(refused).toHaveLength(1);
		expect(touchAction).toBe('auto');
	});

	it('has the style on a page with no policy', async () => {
		expect(await touchIn('')).toEqual({
			error: undefined,
			refused: [],
			touchAction: 'manipulation'
		});
	});
});
