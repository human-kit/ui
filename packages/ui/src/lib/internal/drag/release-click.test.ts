import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { suppressClick, swallowClickAtRelease } from './release-click.js';

let button: HTMLButtonElement;
const clicks = vi.fn();

function fire(type: string, init: PointerEventInit = {}) {
	button.dispatchEvent(
		new PointerEvent(type, { bubbles: true, pointerId: 1, isPrimary: true, ...init })
	);
}

/** A click as a release makes it. A click of a key or of a script has a `detail` of 0. */
function click(detail = 1) {
	const event = new MouseEvent('click', { bubbles: true, cancelable: true, detail });
	button.dispatchEvent(event);
	return event;
}

beforeEach(() => {
	button = document.body.appendChild(document.createElement('button'));
	button.addEventListener('click', clicks);
});

afterEach(() => {
	// A new press ends each wait.
	fire('pointerdown');
	vi.useRealTimers();
	clicks.mockReset();
	button.remove();
});

describe('suppressClick', () => {
	it('takes the click of the release, also in a later task, and only that one', async () => {
		suppressClick(window);
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(click().defaultPrevented).toBe(true);
		expect(clicks).not.toHaveBeenCalled();
		click();
		expect(clicks).toHaveBeenCalledOnce();
	});

	it('lets the click of a key or of a script through', () => {
		suppressClick(window);
		click(0);
		expect(clicks).toHaveBeenCalledOnce();
	});

	it('ends at a new press', () => {
		suppressClick(window);
		fire('pointerdown');
		click();
		expect(clicks).toHaveBeenCalledOnce();
	});

	it('ends after half a second', () => {
		vi.useFakeTimers();
		suppressClick(window);
		vi.advanceTimersByTime(500);
		click();
		expect(clicks).toHaveBeenCalledOnce();
	});
});

describe('swallowClickAtRelease', () => {
	it('waits for the release of its pointer, however late', () => {
		vi.useFakeTimers();
		swallowClickAtRelease(window, 1);
		vi.advanceTimersByTime(5000);
		fire('pointerup', { pointerId: 2 });
		click();
		fire('pointerup');
		click();
		expect(clicks).toHaveBeenCalledOnce();
	});

	it('ends at a new press, when the release did not arrive', () => {
		swallowClickAtRelease(window, 1);
		fire('pointerdown', { pointerId: 2 });
		fire('pointerup');
		click();
		expect(clicks).toHaveBeenCalledOnce();
	});

	it('does not end at a second finger', () => {
		swallowClickAtRelease(window, 1);
		fire('pointerdown', { pointerId: 2, isPrimary: false });
		fire('pointerup');
		click();
		expect(clicks).not.toHaveBeenCalled();
	});
});
