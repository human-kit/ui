// Test stub for `$app/navigation`. SvelteKit's router is not running under
// vitest, so `goto` only records where the component tried to send the reader.
import { onDestroy } from 'svelte';

export const navigations: string[] = [];

export function goto(url: string): Promise<void> {
	navigations.push(url);
	return Promise.resolve();
}

export function resetNavigations(): void {
	navigations.length = 0;
}

type NavigationStub = {
	type: string;
	from: { url: URL } | null;
	to: { url: URL } | null;
};

const beforeNavigateCallbacks = new Set<(navigation: NavigationStub) => void>();

// Registers for the length of the component, as the real function does.
export function beforeNavigate(callback: (navigation: NavigationStub) => void): void {
	beforeNavigateCallbacks.add(callback);
	onDestroy(() => beforeNavigateCallbacks.delete(callback));
}

/** Runs what the components passed to `beforeNavigate`, as the router does before it leaves a page. */
export function emitBeforeNavigate(navigation: NavigationStub): void {
	for (const callback of [...beforeNavigateCallbacks]) callback(navigation);
}
