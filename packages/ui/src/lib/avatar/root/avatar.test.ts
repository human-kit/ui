import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AvatarTest from './avatar-test.svelte';

// A 1 by 1 PNG. The browser loads it at once, from memory.
const PIXEL =
	'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const BROKEN = 'data:image/png;base64,not-an-image';

function byTestId<T extends HTMLElement = HTMLElement>(id: string): T | null {
	return document.querySelector<T>(`[data-testid="${id}"]`);
}

describe('Avatar', () => {
	it('shows the image once it loads, and no fallback after', async () => {
		const onStatusChange = vi.fn();
		await render(AvatarTest, { src: PIXEL, onStatusChange });

		await expect.poll(() => byTestId('root')?.getAttribute('data-status')).toBe('loaded');
		const image = byTestId<HTMLImageElement>('image');
		expect(image?.tagName).toBe('IMG');
		expect(image?.getAttribute('src')).toBe(PIXEL);
		expect(image?.getAttribute('alt')).toBe('Ada Lovelace');
		expect(image?.getAttribute('data-avatar-image')).toBe('true');
		expect(byTestId('fallback')).toBeNull();
		expect(byTestId('image-tag')?.textContent).toBe('IMG');
		expect(byTestId('fallback-tag')?.textContent).toBe('none');
		expect(onStatusChange).toHaveBeenLastCalledWith('loaded');
	});

	it('shows the fallback, and no image, when the image fails', async () => {
		const onStatusChange = vi.fn();
		await render(AvatarTest, { src: BROKEN, onStatusChange });

		await expect.poll(() => byTestId('root')?.getAttribute('data-status')).toBe('error');
		expect(byTestId('image')).toBeNull();
		expect(byTestId('fallback')?.textContent?.trim()).toBe('AL');
		expect(byTestId('fallback')?.getAttribute('data-status')).toBe('error');
		expect(onStatusChange).toHaveBeenLastCalledWith('error');
	});

	it('keeps the element of the fallback when the image then fails', async () => {
		await render(AvatarTest, { src: '/no-such-image.png' });
		const fallback = byTestId('fallback');
		expect(fallback?.getAttribute('data-status')).toBe('loading');

		await expect.poll(() => fallback?.getAttribute('data-status')).toBe('error');
		expect(byTestId('fallback')).toBe(fallback);
	});

	it('gives the fallback the name of the image, and hides it for an empty alt', async () => {
		await render(AvatarTest, { src: BROKEN });
		await expect.poll(() => byTestId('root')?.getAttribute('data-status')).toBe('error');
		const fallback = byTestId('fallback');
		expect(fallback?.getAttribute('role')).toBe('img');
		expect(fallback?.getAttribute('aria-label')).toBe('Ada Lovelace');
		expect(fallback?.hasAttribute('aria-hidden')).toBe(false);

		document.body.innerHTML = '';
		await render(AvatarTest, { src: BROKEN, alt: '' });
		await expect.poll(() => byTestId('root')?.getAttribute('data-status')).toBe('error');
		const decorative = byTestId('fallback');
		expect(decorative?.hasAttribute('role')).toBe(false);
		expect(decorative?.hasAttribute('aria-label')).toBe(false);
		expect(decorative?.getAttribute('aria-hidden')).toBe('true');
	});

	it('gives the fallback a new alt of the image', async () => {
		const screen = await render(AvatarTest, { src: BROKEN, alt: 'Ada Lovelace' });
		await expect.poll(() => byTestId('fallback')?.getAttribute('aria-label')).toBe('Ada Lovelace');

		await screen.rerender({ src: BROKEN, alt: 'Grace Hopper' });
		await expect.poll(() => byTestId('fallback')?.getAttribute('aria-label')).toBe('Grace Hopper');
	});

	it('updates the alt of a loaded image', async () => {
		const screen = await render(AvatarTest, { src: PIXEL, alt: 'Ada Lovelace' });
		await expect.poll(() => byTestId('image')?.getAttribute('alt')).toBe('Ada Lovelace');

		await screen.rerender({ src: PIXEL, alt: 'Grace Hopper' });
		await expect.poll(() => byTestId('image')?.getAttribute('alt')).toBe('Grace Hopper');
	});

	it('removes the image, and lets go of its element, when the image part leaves', async () => {
		const screen = await render(AvatarTest, { src: PIXEL });
		await expect.poll(() => byTestId('image-tag')?.textContent).toBe('IMG');

		await screen.rerender({ src: PIXEL, showImage: false });
		await expect.poll(() => byTestId('image-tag')?.textContent).toBe('none');
		expect(document.querySelector('img')).toBeNull();
	});

	it('shows the fallback at once without a source', async () => {
		await render(AvatarTest, { src: null });

		await expect.poll(() => byTestId('root')?.getAttribute('data-status')).toBe('error');
		expect(byTestId('image')).toBeNull();
		expect(byTestId('fallback')).not.toBeNull();
	});

	it('holds the fallback back for the delay while the image loads, and not on a failure', async () => {
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		try {
			// A source that never answers: the load stays pending.
			await render(AvatarTest, { src: 'http://127.0.0.1:9/never.png', delay: 500 });
			expect(byTestId('root')?.getAttribute('data-status')).toBe('loading');
			expect(byTestId('fallback')).toBeNull();

			await vi.advanceTimersByTimeAsync(400);
			expect(byTestId('fallback')).toBeNull();
			await vi.advanceTimersByTimeAsync(100);
			await expect.poll(() => byTestId('fallback')).not.toBeNull();
		} finally {
			vi.useRealTimers();
		}
	});

	it('shows the fallback at once on a failure, delay or not', async () => {
		await render(AvatarTest, { src: BROKEN, delay: 10000 });
		await expect.poll(() => byTestId('root')?.getAttribute('data-status')).toBe('error');
		expect(byTestId('fallback')).not.toBeNull();
	});

	it('loads again when the source changes', async () => {
		const screen = await render(AvatarTest, { src: BROKEN });
		await expect.poll(() => byTestId('root')?.getAttribute('data-status')).toBe('error');

		await screen.rerender({ src: PIXEL });
		await expect.poll(() => byTestId('root')?.getAttribute('data-status')).toBe('loaded');
		expect(byTestId('image')).not.toBeNull();
		expect(byTestId('fallback')).toBeNull();
	});

	it('waits for the avatar to come into view with loading lazy', async () => {
		await render(AvatarTest, { src: PIXEL, lazy: true });
		// The avatar is below a tall block: out of view until a scroll.
		expect(byTestId('root')?.getAttribute('data-status')).toBe('loading');
		await new Promise((done) => setTimeout(done, 150));
		expect(byTestId('root')?.getAttribute('data-status')).toBe('loading');
		expect(byTestId('image')).toBeNull();

		byTestId('root')?.scrollIntoView();
		await expect.poll(() => byTestId('root')?.getAttribute('data-status')).toBe('loaded');
		expect(byTestId('image')).not.toBeNull();
	});

	it('loads an image once for the avatars that show it', async () => {
		const NativeImage = window.Image;
		let loads = 0;
		window.Image = class extends NativeImage {
			constructor() {
				super();
				loads += 1;
			}
		};
		try {
			await render(AvatarTest, { src: PIXEL });
			await render(AvatarTest, { src: PIXEL });
			const statuses = () =>
				[...document.querySelectorAll('[data-testid="root"]')].map((root) =>
					root.getAttribute('data-status')
				);
			await expect.poll(statuses).toEqual(['loaded', 'loaded']);
			expect(loads).toBe(1);
			expect(document.querySelectorAll('img[data-avatar-image]')).toHaveLength(2);
		} finally {
			window.Image = NativeImage;
		}
	});

	it('is not in the tab order', async () => {
		await render(AvatarTest, { src: null });
		const root = byTestId('root');
		expect(root?.hasAttribute('tabindex')).toBe(false);
		expect(root?.hasAttribute('role')).toBe(false);
	});
});
