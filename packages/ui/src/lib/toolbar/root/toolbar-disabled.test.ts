import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ToolbarControlsTest, { CONTROLS, type Control } from './toolbar-controls-test.svelte';

function get<T extends HTMLElement = HTMLElement>(testId: string): T {
	const element = document.querySelector<T>(`[data-testid="${testId}"]`);
	if (!element) throw new Error(`No element with the test id "${testId}"`);
	return element;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The middle of the element in the page of the browser: the tests run in a frame of it. */
function middle(element: Element) {
	const box = element.getBoundingClientRect();
	const frame = window.frameElement?.getBoundingClientRect();
	const scale = frame ? frame.width / window.innerWidth : 1;
	return {
		x: (frame?.left ?? 0) + (box.left + box.width / 2) * scale,
		y: (frame?.top ?? 0) + (box.top + box.height / 2) * scale
	};
}

type Point = { x: number; y: number };
type Button = 'left' | 'middle' | 'right';

const mouse = (type: string, point: Point, options = {}) =>
	cdp().send('Input.dispatchMouseEvent', { type, ...point, ...options } as never);
const touch = (type: string, points: Point[]) =>
	cdp().send('Input.dispatchTouchEvent', { type, touchPoints: points } as never);

/** A press of the mouse, with a small drag, that is held for `hold` milliseconds. */
async function pressMouse(element: Element, { hold = 0, button = 'left' as Button } = {}) {
	const point = middle(element);
	const pressed = { button, buttons: { left: 1, right: 2, middle: 4 }[button], clickCount: 1 };
	await mouse('mouseMoved', point);
	await mouse('mousePressed', point, pressed);
	if (hold) await wait(hold);
	if (button === 'left' && !hold) {
		await mouse('mouseMoved', { x: point.x + 12, y: point.y }, pressed);
		await mouse('mouseMoved', point, pressed);
	}
	await mouse('mouseReleased', point, { ...pressed, buttons: 0 });
}

async function tap(element: Element, hold = 0) {
	const point = middle(element);
	await touch('touchStart', [point]);
	if (hold) await wait(hold);
	else await touch('touchMove', [{ x: point.x + 3, y: point.y }]);
	await touch('touchEnd', []);
}

async function wheel(element: Element) {
	await mouse('mouseMoved', middle(element));
	await mouse('mouseWheel', middle(element), { deltaX: 0, deltaY: 40 });
}

/** Each element of the control that the user can see and touch, from the outside to the inside. */
const parts = () =>
	Array.from(get('control').querySelectorAll<HTMLElement>('*')).filter((element) => {
		const { width, height } = element.getBoundingClientRect();
		return width > 2 && height > 2 && !(element instanceof SVGElement);
	});

/** The state of the control that the user can see. */
const state = () =>
	Array.from(get('control').querySelectorAll<HTMLElement>('*'), (element) => [
		element.localName,
		(element as HTMLInputElement).value,
		(element as HTMLInputElement).checked,
		element.isContentEditable && element.textContent,
		...[
			'aria-expanded',
			'aria-pressed',
			'aria-checked',
			'aria-valuenow',
			'aria-selected',
			'data-state'
		].map((name) => element.getAttribute(name))
	]);

const KEYS = [
	'{ArrowUp}',
	'{ArrowDown}',
	'{ArrowRight}',
	'{ArrowLeft}',
	'{Home}',
	'{End}',
	'{PageUp}',
	'{PageDown}',
	'{Enter}',
	' ',
	'5',
	'x',
	'{Backspace}',
	'{Delete}',
	'{Control>}{ArrowUp}{/Control}',
	'{Control>}a{/Control}',
	'{Control>}x{/Control}',
	'{Control>}v{/Control}',
	'{Escape}'
];

const GESTURES: Record<string, () => Promise<void>> = {
	mouse: async () => {
		for (const part of parts()) await pressMouse(part);
	},
	'other mouse buttons': async () => {
		for (const part of parts()) {
			await pressMouse(part, { button: 'middle' });
			await pressMouse(part, { button: 'right' });
		}
	},
	'long press of the mouse': async () => {
		for (const part of parts().filter((element) => !element.firstElementChild)) {
			await pressMouse(part, { hold: 550 });
		}
	},
	touch: async () => {
		for (const part of parts()) await tap(part);
	},
	'long press of a finger': async () => {
		for (const part of parts().filter((element) => !element.firstElementChild)) {
			await tap(part, 550);
		}
	},
	wheel: async () => {
		for (const part of parts()) {
			part.focus();
			await wheel(part);
		}
	},
	keyboard: async () => {
		for (const part of parts()) {
			part.focus();
			if (document.activeElement !== part) continue;
			for (const key of KEYS) {
				await userEvent.keyboard(key);
				if (document.activeElement !== part) part.focus();
			}
		}
	},
	script: async () => {
		for (const part of parts()) part.click();
	}
};

beforeEach(async () => {
	await cdp().send('Emulation.setTouchEmulationEnabled', { enabled: true } as never);
	await mouse('mouseMoved', { x: 1, y: 1 });
});

afterEach(async () => {
	await cdp().send('Emulation.setTouchEmulationEnabled', { enabled: false } as never);
});

const HOLDS = ['long press of the mouse', 'long press of a finger'];
/** The controls that act while the pointer is down. */
const HELD: Control[] = ['NumberField', 'Slider', 'own button'];

/** The gestures that did something, with what they did. */
async function gesturesThatAct(log: string[], names: string[]) {
	const seen: Record<string, string[]> = {};
	for (const name of names) {
		log.length = 0;
		const before = JSON.stringify(state());
		await GESTURES[name]();
		await wait(30);
		if (JSON.stringify(state()) !== before) log.push('state');
		if (log.length > 0) seen[name] = [...new Set(log)];
	}
	return seen;
}

async function show(control: Control, props = {}) {
	const log: string[] = [];
	const screen = await render(ToolbarControlsTest, {
		control,
		log: (name: string) => log.push(name),
		...props
	});
	await wait(30);
	return { log, screen };
}

const attribute = (testId: string, name: string) => get(testId).getAttribute(name);

describe('Toolbar: a control of each kind', () => {
	it.each(CONTROLS)('does nothing in a disabled toolbar: %s', async (control) => {
		const { log } = await show(control, { disabled: true });
		const names = Object.keys(GESTURES).filter(
			(name) => HELD.includes(control) || !HOLDS.includes(name)
		);
		expect(await gesturesThatAct(log, names)).toEqual({});
	});

	it.each(CONTROLS)('works again in an enabled toolbar: %s', async (control) => {
		const { log, screen } = await show(control, { disabled: true });
		await screen.rerender({ disabled: false });
		await wait(30);
		expect(get('control').querySelector('[aria-disabled],[data-disabled],[readonly]')).toBeNull();
		expect(await gesturesThatAct(log, ['mouse', 'keyboard'])).not.toEqual({});
	});

	it('does nothing in a disabled group', async () => {
		const { log } = await show('NumberField', { groupDisabled: true });
		expect(await gesturesThatAct(log, Object.keys(GESTURES))).toEqual({});
	});

	it('changes an enabled number field with each gesture of these tests', async () => {
		const { log } = await show('NumberField');
		const names = Object.keys(GESTURES).filter((name) => name !== 'other mouse buttons');
		expect(Object.keys(await gesturesThatAct(log, names))).toEqual(names);
	});
});

describe('Toolbar: the inner parts of a disabled control', () => {
	it('gives the disabled state to the steppers, and takes it back', async () => {
		const { screen } = await show('NumberField', { disabled: true });
		for (const part of ['decrement', 'number', 'increment']) {
			expect(attribute(part, 'data-disabled')).toBe('true');
			expect(attribute(part, 'aria-disabled')).toBe('true');
		}
		expect(get('increment').tabIndex).toBe(-1);
		await screen.rerender({ disabled: false });
		for (const part of ['decrement', 'number', 'increment']) {
			await expect.poll(() => attribute(part, 'data-disabled')).toBeNull();
			expect(attribute(part, 'aria-disabled')).toBeNull();
		}
	});

	it('leaves a stepper disabled that is disabled by itself', async () => {
		const { screen } = await show('NumberField', { disabled: true });
		await screen.rerender({ max: 12 });
		await wait(30);
		await screen.rerender({ disabled: false });
		await expect.poll(() => attribute('decrement', 'data-disabled')).toBeNull();
		expect(attribute('increment', 'data-disabled')).toBe('true');
		await screen.rerender({ max: 20 });
		await expect.poll(() => attribute('increment', 'data-disabled')).toBeNull();
	});

	it('makes a text field read-only, and leaves the one that is read-only by itself', async () => {
		const { screen } = await show('NumberField', { disabled: true });
		const input = get<HTMLInputElement>('number');
		expect(input.readOnly).toBe(true);
		await screen.rerender({ disabled: false });
		await expect.poll(() => input.readOnly).toBe(false);
		await screen.rerender({ readonly: true, disabled: true });
		await wait(30);
		await screen.rerender({ disabled: false });
		await wait(30);
		expect(input.readOnly).toBe(true);
	});

	it('does not take the text of an input method editor', async () => {
		const { log } = await show('native text input', { disabled: true });
		const input = get<HTMLInputElement>('text');
		input.focus();
		await cdp().send('Input.imeSetComposition', {
			text: 'に',
			selectionStart: 1,
			selectionEnd: 1
		} as never);
		await cdp().send('Input.insertText', { text: '日' } as never);
		await wait(30);
		expect(input.value).toBe('abc');
		expect(log).toEqual([]);
	});

	it('stops a stepper that is held when the toolbar becomes disabled', async () => {
		const { log, screen } = await show('NumberField');
		const point = middle(get('increment'));
		await mouse('mouseMoved', point);
		await mouse('mousePressed', point, { button: 'left', buttons: 1, clickCount: 1 });
		await expect.poll(() => log.length).toBeGreaterThan(2);
		await screen.rerender({ disabled: true });
		const count = log.length;
		await wait(300);
		await mouse('mouseReleased', point, { button: 'left', clickCount: 1 });
		expect(log.length).toBe(count);
		expect(attribute('increment', 'data-pressed')).toBeNull();
	});

	it.each([
		['Slider', '[data-testid="track"]'],
		['native range input', '[type="range"]']
	] as const)('stops a drag when the toolbar becomes disabled: %s', async (control, selector) => {
		const { log, screen } = await show(control);
		const point = middle(document.querySelector(selector)!);
		const pressed = { button: 'left', buttons: 1, clickCount: 1 };
		await mouse('mouseMoved', point);
		await mouse('mousePressed', point, pressed);
		await mouse('mouseMoved', { x: point.x + 10, y: point.y }, pressed);
		await expect.poll(() => log).toContain('change');
		await screen.rerender({ disabled: true });
		const count = log.length;
		await mouse('mouseMoved', { x: point.x + 40, y: point.y }, pressed);
		await mouse('mouseReleased', { x: point.x + 40, y: point.y }, { button: 'left' });
		await wait(30);
		expect(log.length).toBe(count);
	});
});

describe('Toolbar: the page around a disabled toolbar', () => {
	it('gets Escape one time, and the search field keeps its text', async () => {
		const keys: string[] = [];
		const { log } = await show('SearchField', {
			disabled: true,
			onOuterKeyDown: (event: KeyboardEvent) => keys.push(event.key)
		});
		get('search').focus();
		await userEvent.keyboard('{Escape}');
		expect(keys).toEqual(['Escape']);
		expect(log).toEqual([]);
		expect(get<HTMLInputElement>('search').value).toBe('abc');
		expect(document.activeElement).toBe(get('search'));
	});

	it('gets the end of a drag that started somewhere else', async () => {
		const { log } = await show('own button', { disabled: true });
		const ends: string[] = [];
		const end = (event: Event) => ends.push(event.type);
		window.addEventListener('pointerup', end);
		window.addEventListener('mouseup', end);
		const pressed = { button: 'left', buttons: 1, clickCount: 1 };
		await mouse('mousePressed', { x: 1, y: 1 }, pressed);
		await mouse('mouseMoved', middle(get('own')), pressed);
		await mouse('mouseReleased', middle(get('own')), { button: 'left' });
		window.removeEventListener('pointerup', end);
		window.removeEventListener('mouseup', end);
		expect(ends).toEqual(['pointerup', 'mouseup']);
		expect(log).toEqual([]);
	});

	it('scrolls with the wheel over the toolbar', async () => {
		const { log } = await show('NumberField', { disabled: true });
		get('number').focus();
		const event = new WheelEvent('wheel', { deltaY: 40, bubbles: true, cancelable: true });
		get('number').dispatchEvent(event);
		expect(event.defaultPrevented).toBe(false);
		expect(log).toEqual([]);
	});
});
