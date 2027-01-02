// The value behind every stub that is not a component (hooks, scales, plain functions), and the
// argument that the stub components pass to snippets: callable, constructible, every property
// is itself, iterates as empty and prints as ''.
export const inert = new Proxy(function () {}, {
	get: (_, key) =>
		key === Symbol.toPrimitive
			? () => ''
			: key === Symbol.iterator
				? [][Symbol.iterator].bind([])
				: inert,
	apply: () => inert,
	construct: () => inert
});
