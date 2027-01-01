import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ColorPickerTest from './color-picker-test.svelte';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T {
	const element = document.querySelector<T>(`[data-testid="${id}"]`);
	if (!element) throw new Error(`No element with data-testid="${id}"`);
	return element;
}

function hue(): string {
	return document.querySelector<HTMLInputElement>(
		'[data-color-picker-slider-input="true"][data-channel="hue"]'
	)!.value;
}

/** A touch event at a fraction of an element, plus an offset in px. */
async function touch(target: Element, type: string, fractionX: number, offsetY = 0) {
	const rect = target.getBoundingClientRect();
	target.dispatchEvent(
		new PointerEvent(type, {
			clientX: rect.left + rect.width * fractionX,
			clientY: rect.top + rect.height / 2 + offsetY,
			pointerId: 1,
			pointerType: 'touch',
			button: 0,
			buttons: type === 'pointerup' ? 0 : 1,
			bubbles: true,
			cancelable: true,
			composed: true
		})
	);
	await tick();
}

describe('ColorPicker sliders, with a finger', () => {
	it('lets the page scroll across a channel slider, and keeps the area as it is', async () => {
		await render(ColorPickerTest, { defaultValue: '#3366cc' });

		expect(byTestId('hue-slider').style.touchAction).toBe('pan-y');
		expect(byTestId('hue-thumb').style.touchAction).toBe('pan-y');
		expect(byTestId('area').style.touchAction).toBe('none');
	});

	it('sets the channel with a tap on the track', async () => {
		await render(ColorPickerTest, { defaultValue: '#3366cc' });
		const track = byTestId('hue-slider');

		await touch(track, 'pointerdown', 0.5);
		// The track waits to know if the finger wants the slider or the page.
		expect(hue()).toBe('220');
		await touch(track, 'pointerup', 0.5);

		expect(hue()).toBe('180');
	});

	it('keeps the color for a swipe that starts on the track and goes across it', async () => {
		await render(ColorPickerTest, { defaultValue: '#3366cc' });
		const track = byTestId('hue-slider');

		await touch(track, 'pointerdown', 0.5);
		await touch(track, 'pointermove', 0.5, 30);
		await touch(track, 'pointercancel', 0.5, 60);

		expect(hue()).toBe('220');
	});

	it('drags along the track, and goes back to the color of the press on a cancel', async () => {
		await render(ColorPickerTest, { defaultValue: '#3366cc' });
		const track = byTestId('hue-slider');

		await touch(track, 'pointerdown', 0.5);
		await touch(track, 'pointermove', 0.75);
		expect(hue()).toBe('270');
		await touch(track, 'pointercancel', 0.75);

		expect(hue()).toBe('220');
	});

	it('never changes the color for a page scroll that starts on the thumb', async () => {
		await render(ColorPickerTest, { defaultValue: '#3366cc' });
		const thumb = byTestId('hue-thumb');
		const thumbRect = thumb.getBoundingClientRect();
		const track = byTestId('hue-slider').getBoundingClientRect();
		const fraction = (thumbRect.left + thumbRect.width / 2 - track.left) / track.width;
		const step = 3 / track.width;

		await touch(thumb, 'pointerdown', fraction);
		// The first pixels of a diagonal scroll, before the browser takes the touch.
		await touch(thumb, 'pointermove', fraction + step, 2);
		expect(hue()).toBe('220');
		await touch(thumb, 'pointermove', fraction + step, 20);
		await touch(thumb, 'pointercancel', fraction + step, 40);

		expect(hue()).toBe('220');
	});
});
