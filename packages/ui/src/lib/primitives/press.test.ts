import { afterEach, describe, expect, it, vi } from 'vitest';
import { trackPress } from './press.js';

const up = () =>
	window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));

afterEach(() => document.body.replaceChildren());

describe('trackPress', () => {
	it('calls end once when the pointer goes up', () => {
		const button = document.body.appendChild(document.createElement('button'));
		const end = vi.fn();
		button.addEventListener('pointerdown', (event) => trackPress(event, end));
		button.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, pointerType: 'mouse' }));
		up();
		up();
		expect(end).toHaveBeenCalledOnce();
	});

	it('stops the press when the signal aborts, and calls no end', () => {
		const button = document.body.appendChild(document.createElement('button'));
		const end = vi.fn();
		const leaving = new AbortController();
		button.addEventListener('pointerdown', (event) =>
			trackPress(event, end, undefined, leaving.signal)
		);
		button.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, pointerType: 'mouse' }));
		leaving.abort();
		up();
		expect(end).not.toHaveBeenCalled();
	});

	it('leaves no listener on the signal after the press ends', () => {
		const button = document.body.appendChild(document.createElement('button'));
		const leaving = new AbortController();
		const add = vi.spyOn(leaving.signal, 'addEventListener');
		const remove = vi.spyOn(leaving.signal, 'removeEventListener');
		button.addEventListener('pointerdown', (event) =>
			trackPress(event, () => {}, undefined, leaving.signal)
		);
		for (let press = 0; press < 3; press++) {
			button.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, pointerType: 'mouse' }));
			up();
		}
		// A listener that is added with its own `signal` is removed by the browser when that aborts.
		const [, , options] = add.mock.calls[0] as [string, unknown, AddEventListenerOptions];
		expect(add).toHaveBeenCalledTimes(3);
		expect(options.signal?.aborted).toBe(true);
		expect(remove).not.toHaveBeenCalled();
	});
});
