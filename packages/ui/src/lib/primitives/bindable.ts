/**
 * Writes a bindable prop of a part straight to the binding of its parent.
 *
 * A component that assigns a prop it destructured gets a prop signal from Svelte: a derived
 * value and three functions per instance, made even when nothing binds the prop, which is the
 * common case: some 350 bytes per button on a page of buttons. A part can declare the prop with `$bindable()`, never assign it, and write it
 * here instead, as Svelte writes a bound prop: through the setter that `bind:` puts on the props
 * object. `props` is the props object of the component, not its rest proxy (see `Button.Root`).
 *
 * Returns whether the parent took the value. When it does not (nothing is bound), the part keeps
 * the value itself if it needs it.
 */
export function writeBindable(
	props: Record<string | symbol, unknown>,
	key: string,
	value: unknown
): boolean {
	const descriptor = Object.getOwnPropertyDescriptor(props, key);
	if (descriptor?.set) {
		descriptor.set(value);
		return true;
	}
	// A plain or `$state` object given to `mount()`, which Svelte also writes to.
	return !!descriptor?.writable && Reflect.set(props, key, value);
}
