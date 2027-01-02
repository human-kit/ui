import { tick } from 'svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CarouselTest from '../root/carousel-test.svelte';
import {
	atRest,
	byTestId,
	current,
	dragBy,
	expectAt,
	newLog,
	release,
	viewport
} from '../../test-utils/carousel.js';

/** Long enough to see that nothing moves: more than five intervals. */
const LONG = 500;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const rotates = () => byTestId('autoplay').hasAttribute('data-rotating');
const autoplay = { interval: 80 };

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('Carousel.Autoplay', () => {
	it('changes the slide by itself, and goes back to the first one at the end', async () => {
		const log = newLog();
		await render(CarouselTest, { log, slides: 3, autoplay });
		await expect
			.poll(() => log.changes.slice(0, 4), { timeout: 8000 })
			.toEqual([
				[1, 'autoplay'],
				[2, 'autoplay'],
				[0, 'autoplay'],
				[1, 'autoplay']
			]);
	});

	it('goes on over the end of a loop', async () => {
		const log = newLog();
		await render(CarouselTest, { log, slides: 2, loop: true, autoplay });
		const start = viewport().scrollLeft;
		await expect.poll(() => log.changes.length, { timeout: 8000 }).toBeGreaterThan(3);
		expect(viewport().scrollLeft).toBeGreaterThan(start);
	});

	it('tells the other parts that it runs, and for how long', async () => {
		await render(CarouselTest, { autoplay: { interval: 60_000 } });
		await atRest();
		const root = byTestId('root');
		const interval = () =>
			getComputedStyle(byTestId('indicators')).getPropertyValue('--carousel-autoplay-interval');
		expect(root.hasAttribute('data-rotating')).toBe(true);
		expect(interval()).toBe('60000ms');
		await userEvent.click(byTestId('autoplay'));
		expect(root.hasAttribute('data-rotating')).toBe(false);
		expect(interval()).toBe('60000ms');
	});

	it('makes the live region silent while it runs, and says what the button does', async () => {
		await render(CarouselTest, { autoplay: { interval: 60_000 } });
		await atRest();
		const button = byTestId('autoplay');
		expect(button.getAttribute('aria-label')).toBe('Stop automatic slides');
		expect(viewport().getAttribute('aria-live')).toBe('off');
		await userEvent.click(button);
		expect(button.getAttribute('aria-label')).toBe('Start automatic slides');
		expect(viewport().getAttribute('aria-live')).toBe('polite');
		expect(button.hasAttribute('aria-pressed')).toBe(false);
		// It is the first control of the carousel.
		const first = byTestId('root').querySelector('button, [tabindex="0"]');
		expect(first).toBe(button);
	});

	it('waits while the mouse is over the carousel', async () => {
		const log = newLog();
		await render(CarouselTest, { log, autoplay });
		await userEvent.hover(byTestId('status'));
		await expect.poll(rotates).toBe(false);
		expect(viewport().getAttribute('aria-live')).toBe('polite');
		const { length } = log.changes;
		await wait(LONG);
		expect(log.changes.length).toBe(length);
		await userEvent.hover(byTestId('outside'));
		await expect.poll(() => log.changes.length, { timeout: 8000 }).toBeGreaterThan(length);
	});

	it('does not wait for the mouse when the option is off', async () => {
		const log = newLog();
		await render(CarouselTest, { log, autoplay: { ...autoplay, pauseOnHover: false } });
		await userEvent.hover(byTestId('status'));
		const { length } = log.changes;
		await expect.poll(() => log.changes.length, { timeout: 8000 }).toBeGreaterThan(length + 1);
	});

	it('starts for a user who presses the button with the mouse over it', async () => {
		const log = newLog();
		await render(CarouselTest, { log, autoplay: { ...autoplay, defaultPlaying: false } });
		await atRest();
		expect(rotates()).toBe(false);
		await userEvent.click(byTestId('autoplay'));
		await expect.poll(() => log.changes.length, { timeout: 8000 }).toBeGreaterThan(1);
	});

	it('stops when the keyboard focus comes to the slides', async () => {
		const onPlayingChange = vi.fn();
		await render(CarouselTest, { autoplay: { interval: 60_000, onPlayingChange } });
		await atRest();
		byTestId('autoplay').focus();
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement).toBe(viewport());
		expect(onPlayingChange.mock.calls).toEqual([[false]]);
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		expect(rotates()).toBe(false);
	});

	it('waits for the focus to leave when it does not stop', async () => {
		await render(CarouselTest, { autoplay: { interval: 60_000, stopOnInteraction: false } });
		await atRest();
		byTestId('autoplay').focus();
		expect(rotates()).toBe(true);
		await userEvent.keyboard('{Tab}');
		await expect.poll(rotates).toBe(false);
		expect(byTestId('autoplay').hasAttribute('data-playing')).toBe(true);
		byTestId('outside').focus();
		await expect.poll(rotates).toBe(true);
	});

	it.each(['a button', 'a drag', 'a scroll'])('stops after %s', async (way) => {
		const onPlayingChange = vi.fn();
		await render(CarouselTest, { autoplay: { interval: 60_000, onPlayingChange } });
		await atRest();
		if (way === 'a button') byTestId('next').click();
		else if (way === 'a drag') await release(await dragBy(-200));
		else viewport().scrollTo({ left: 300, behavior: 'smooth' });
		await expectAt('s1');
		expect(onPlayingChange.mock.calls).toEqual([[false]]);
	});

	it('goes on after the user moves the slides, when the option is off', async () => {
		const log = newLog();
		await render(CarouselTest, { log, autoplay: { ...autoplay, stopOnInteraction: false } });
		byTestId('next').click();
		const { length } = log.changes;
		await expect.poll(() => log.changes.length, { timeout: 8000 }).toBeGreaterThan(length + 1);
	});

	it('waits while a finger holds the slides, and keeps the time that is left', async () => {
		let now = 0;
		const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
		await render(CarouselTest, { autoplay: { interval: 60_000 } });
		await atRest();
		const touch = async (type: string, count: number) => {
			const event = new Event(type, { bubbles: true });
			Object.defineProperty(event, 'touches', { value: Array.from({ length: count }) });
			viewport().dispatchEvent(event);
			await tick();
			return [rotates(), byTestId('root').hasAttribute('data-waiting')];
		};
		now = 20_000;
		expect(await touch('touchstart', 1)).toEqual([false, true]);
		now = 50_000;
		const timeouts = vi.spyOn(window, 'setTimeout');
		expect(await touch('touchend', 0)).toEqual([true, false]);
		const times = timeouts.mock.calls.map(([, time]) => time);
		timeouts.mockRestore();
		clock.mockRestore();
		expect(times).toContain(40_000);
	});

	it('stops when a finger takes the slides from a movement of the autoplay', async () => {
		await render(CarouselTest, { autoplay: { interval: 200 } });
		const touches = (type: string, count: number) =>
			viewport().dispatchEvent(
				Object.defineProperty(new Event(type, { bubbles: true }), 'touches', {
					value: { length: count }
				})
			);
		await expect.poll(() => viewport().scrollLeft, { interval: 5 }).toBeGreaterThan(10);
		touches('touchstart', 1);
		// The scroll of the finger.
		viewport().scrollLeft += 40;
		await expect.poll(() => byTestId('autoplay').hasAttribute('data-playing')).toBe(false);
		touches('touchend', 0);
	});

	it('waits in a hidden tab', async () => {
		await render(CarouselTest, { autoplay: { interval: 60_000 } });
		await atRest();
		const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
		document.dispatchEvent(new Event('visibilitychange'));
		await expect.poll(rotates).toBe(false);
		hidden.mockRestore();
		document.dispatchEvent(new Event('visibilitychange'));
		await expect.poll(rotates).toBe(true);
	});

	it('follows its prop, and leaves a refused change alone', async () => {
		const onPlayingChange = vi.fn();
		const screen = await render(CarouselTest, {
			autoplay: { interval: 60_000, playing: false, onPlayingChange }
		});
		await atRest();
		expect(rotates()).toBe(false);
		await screen.rerender({ autoplay: { interval: 60_000, playing: true, onPlayingChange } });
		await expect.poll(rotates).toBe(true);
		await screen.rerender({ disabled: true });
		await expect.poll(rotates).toBe(false);
		expect(current()).toBe('s0');
	});

	it('goes on when the parent does not accept a slide', async () => {
		const log = newLog();
		await render(CarouselTest, { log, index: 0, controlledIndex: true, refuse: true, autoplay });
		await expect.poll(() => log.changes.length, { timeout: 8000 }).toBeGreaterThan(2);
		expect(current()).toBe('s0');
	});

	it('does nothing with one slide, and without a carousel to stop', async () => {
		await render(CarouselTest, { slides: 1, autoplay });
		await atRest();
		expect(rotates()).toBe(false);
	});

	it('does not start, and does not move the slides, for a user who asks for less motion', async () => {
		const matches = vi.spyOn(window, 'matchMedia').mockImplementation(
			(query) =>
				({
					matches: query.includes('reduce'),
					addEventListener() {},
					removeEventListener() {}
				}) as unknown as MediaQueryList
		);
		const log = newLog();
		await render(CarouselTest, { log, autoplay });
		await atRest();
		expect(rotates()).toBe(false);
		await wait(LONG);
		expect(log.changes).toEqual([]);
		byTestId('next').click();
		// At its place in the same task: no movement.
		expect(viewport().scrollLeft).toBe(300);
		matches.mockRestore();
	});
});

describe('Carousel.Autoplay, with a focused element that leaves the page', () => {
	const errors: string[] = [];
	const onError = (event: ErrorEvent) => {
		errors.push(event.message);
		event.preventDefault();
	};
	const slides = [{ id: 's0' }, { id: 's1' }, { id: 's2' }];
	const stays = { interval: 60_000, stopOnInteraction: false };

	beforeEach(() => {
		errors.length = 0;
		window.addEventListener('error', onError);
		return () => window.removeEventListener('error', onError);
	});

	/** Gives the keyboard focus to the viewport, which is after the button. */
	async function focusViewport() {
		await atRest();
		byTestId('autoplay').focus();
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement).toBe(viewport());
		await expect.poll(rotates).toBe(false);
	}

	it('throws nothing when the whole carousel goes with the focus', async () => {
		const onPlayingChange = vi.fn();
		const screen = await render(CarouselTest, { autoplay: { ...stays, onPlayingChange } });
		await focusViewport();

		await screen.rerender({ shown: false });
		await wait(50);

		expect(document.querySelector('[data-carousel-root]')).toBeNull();
		expect(errors).toEqual([]);
		expect(onPlayingChange).not.toHaveBeenCalled();
	});

	it.each([true, false])(
		'turns again when the focused slide goes (stopOnInteraction: %s)',
		async (stopOnInteraction) => {
			const onPlayingChange = vi.fn();
			const screen = await render(CarouselTest, {
				slides,
				controls: true,
				autoplay: { ...stays, stopOnInteraction, onPlayingChange }
			});
			await focusViewport();
			// Safari goes to the inputs with Tab, and not to the links.
			await userEvent.keyboard('{Tab}');
			const focused = document.activeElement!.closest<HTMLElement>('[data-slide]')!.dataset.slide;
			const calls = onPlayingChange.mock.calls.length;

			await screen.rerender({ slides: slides.filter((slide) => slide.id !== focused) });
			await wait(50);

			expect(errors).toEqual([]);
			// The focus that left is not a new reason to stop.
			expect(onPlayingChange.mock.calls.length).toBe(calls);
			// A carousel that the focus stopped stays stopped.
			await expect.poll(rotates).toBe(!stopOnInteraction);
		}
	);
});
