/**
 * The last value that a component wrote to a prop, for the effect that follows the prop. The value
 * comes back to that effect, and it must not apply it again. A parent that refuses a write gives
 * the old value, thus the effect must also run when the prop does not change.
 */
export function createPendingWrite<T>() {
	// Raw: a proxy of a plain object is not equal to the object.
	let write = $state.raw<{ value: T }>();
	// Plain: the effect that reads it also writes it, and state would run that effect again.
	let taken: { value: T } | undefined;
	return {
		set(value: T) {
			write = { value };
		},
		/** The last write, one time. */
		take() {
			if (write === taken) return undefined;
			taken = write;
			return taken;
		}
	};
}
