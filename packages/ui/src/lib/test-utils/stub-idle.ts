import { flushSync } from 'svelte';
import { vi } from 'vitest';

// Holds the background registration until a test runs it, so a test can act before it.
export function stubIdle() {
	const callbacks = new Map<number, IdleRequestCallback>();
	let next = 1;
	const request = globalThis.requestIdleCallback;
	const cancel = globalThis.cancelIdleCallback;
	const cancelSpy = vi.fn((handle: number) => callbacks.delete(handle));
	globalThis.requestIdleCallback = ((callback: IdleRequestCallback) => {
		const handle = next++;
		callbacks.set(handle, callback);
		return handle;
	}) as typeof requestIdleCallback;
	globalThis.cancelIdleCallback = cancelSpy as unknown as typeof cancelIdleCallback;
	return {
		cancelSpy,
		pending: () => callbacks.size,
		runAll() {
			while (callbacks.size > 0) {
				const [handle, callback] = callbacks.entries().next().value as [
					number,
					IdleRequestCallback
				];
				callbacks.delete(handle);
				callback({ didTimeout: false, timeRemaining: () => 50 });
			}
			flushSync();
		},
		restore() {
			globalThis.requestIdleCallback = request;
			globalThis.cancelIdleCallback = cancel;
		}
	};
}
