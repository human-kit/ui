import { tick } from 'svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { resetTooltipGroup } from './tooltip-group.js';
import TooltipTriggerEventsTest from './tooltip-trigger-events-test.svelte';

function byTestId(id: string): HTMLElement | null {
	return document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
}

async function pointer(target: Element, type: 'pointerenter' | 'pointerdown') {
	target.dispatchEvent(
		new PointerEvent(type, {
			pointerType: 'mouse',
			pointerId: 1,
			button: 0,
			bubbles: type === 'pointerdown',
			composed: true,
			cancelable: true
		})
	);
	await tick();
}

describe('Tooltip trigger events', () => {
	let host: HTMLElement | null = null;

	beforeEach(() => resetTooltipGroup());
	afterEach(() => {
		host?.remove();
		host = null;
	});

	it('adds no listener to the trigger', async () => {
		const added: string[] = [];
		const original = EventTarget.prototype.addEventListener;
		EventTarget.prototype.addEventListener = function (
			this: EventTarget,
			type: string,
			...rest: [EventListenerOrEventListenerObject | null, (boolean | AddEventListenerOptions)?]
		) {
			if (this instanceof HTMLButtonElement) added.push(type);
			return original.call(this, type, ...rest);
		};
		try {
			await render(TooltipTriggerEventsTest);
			await tick();
		} finally {
			EventTarget.prototype.addEventListener = original;
		}
		expect(added).toEqual([]);
	});

	it('closes on a press that starts on an element inside the trigger', async () => {
		await render(TooltipTriggerEventsTest);
		const trigger = document.querySelector('[data-tooltip-trigger]')!;

		await pointer(trigger, 'pointerenter');
		await expect.poll(() => byTestId('icon-content')).not.toBeNull();

		await pointer(byTestId('icon')!, 'pointerdown');
		await expect.poll(() => byTestId('icon-content')).toBeNull();
	});

	it('opens for a trigger inside a shadow root', async () => {
		host = document.createElement('div');
		document.body.append(host);
		const shadow = host.attachShadow({ mode: 'open' });
		const button = document.createElement('button');
		button.textContent = 'Shadow';
		shadow.append(button);

		await render(TooltipTriggerEventsTest, { triggerRef: button });
		await tick();

		await pointer(button, 'pointerenter');
		await expect.poll(() => byTestId('shadow-content')).not.toBeNull();
	});
});
