import { createSubscriber } from 'svelte/reactivity';
import type { Readable } from 'svelte/store';

/**
 * Reads a store as `fromStore(store).current` does, without the store module of Svelte: an
 * app bundles `createSubscriber` anyway. In an effect, the read subscribes for as long as the
 * effect lives; outside one, it reads the value of the moment.
 *
 * `$store` would cost each instance an effect, also without a store to read.
 */
export function storeReader<T>(store: Readable<T> | undefined): () => T | undefined {
	if (!store) return () => undefined;
	let value: T | undefined;
	let subscribed = false;
	const track = createSubscriber((update) => {
		let started = false;
		subscribed = true;
		const stop = store.subscribe((next) => {
			value = next;
			if (started) update();
		});
		started = true;
		return () => {
			subscribed = false;
			stop();
		};
	});
	return () => {
		track();
		if (!subscribed) store.subscribe((next) => (value = next))();
		return value;
	};
}
