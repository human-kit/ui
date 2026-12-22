/**
 * Calls `measure` now, and after each change of the size of the element. It returns the function
 * that stops it. The size bindings of Svelte do the same with more code.
 */
export function onResize(element: Element, measure: () => void) {
	measure();
	const observer = new ResizeObserver(measure);
	observer.observe(element, { box: 'border-box' });
	return () => observer.disconnect();
}
