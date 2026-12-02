import { untrack } from 'svelte';

/**
 * Registers a part with its root during setup, and again each time the key changes. The
 * unregister runs on destroy. Call it during component setup.
 *
 * `$effect(() => register(key))` does the same, but its first run writes the state of the root
 * while the page mounts: a state write in an effect of the mount flush makes each later effect
 * of that flush copy the earlier writes, and a page of fields paid that once per label. Here the
 * first registration happens in setup, and the effect only follows a new key.
 */
export function registerAtSetup<K>(register: (key: K) => () => void, key: () => K): void {
	let unregister = register(untrack(key));
	let initialRun = true;
	$effect(() => {
		const current = key();
		if (!initialRun) unregister = untrack(() => register(current));
		initialRun = false;
		return () => unregister();
	});
}
