import { describe, expect, it, vi } from 'vitest';
import { loadImage } from './image-loader.js';

const PIXEL =
	'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const BROKEN = 'data:image/png;base64,not-an-image-either';

describe('loadImage', () => {
	it('shares one load between the avatars of the same image', async () => {
		const first = vi.fn();
		const second = vi.fn();
		const a = loadImage(`${PIXEL}#shared`, null, null, first);
		const b = loadImage(`${PIXEL}#shared`, null, null, second);
		await expect.poll(() => first.mock.calls.length + second.mock.calls.length).toBe(2);
		expect(first).toHaveBeenCalledWith('loaded');
		expect(second).toHaveBeenCalledWith('loaded');
		a.stop();
		b.stop();
	});

	it('lets go of its listeners once the image settles', async () => {
		const listener = vi.fn();
		const load = loadImage(`${PIXEL}#settled`, null, null, listener);
		await expect.poll(() => listener.mock.calls.length).toBe(1);
		// A later avatar of the same image gets a new load: the settled one holds nobody.
		const later = vi.fn();
		const next = loadImage(`${PIXEL}#settled`, null, null, later);
		expect(next.status).toBe('loaded');
		await expect.poll(() => later.mock.calls.length).toBe(1);
		// The first listener is not told again.
		expect(listener).toHaveBeenCalledTimes(1);
		load.stop();
		next.stop();
	});

	it('tries a failed image again for a later avatar', async () => {
		const listener = vi.fn();
		loadImage(BROKEN, null, null, listener);
		await expect.poll(() => listener.mock.calls[0]?.[0]).toBe('error');
		const again = vi.fn();
		const retry = loadImage(BROKEN, null, null, again);
		expect(retry.status).toBe('loading');
		await expect.poll(() => again.mock.calls[0]?.[0]).toBe('error');
	});
});
