/**
 * Calls `run` with each element of the page that gets the focus, a frame included. For a press in
 * an `<iframe>`, and for a `Tab` into it, the page gets no `mousedown` and no `focusin`: the window
 * loses the focus, and the frame is then the active element.
 *
 * @returns The function that stops it.
 */
export function onFocusMove(run: (target: Node, event: FocusEvent) => void): () => void {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const handleFocusIn = (event: FocusEvent) => run(event.target as Node, event);
	const handleBlur = (event: FocusEvent) => {
		// A task later: Firefox sets the active element after the event.
		timer = setTimeout(() => {
			const active = document.activeElement;
			if (active?.tagName === 'IFRAME') run(active, event);
		});
	};
	document.addEventListener('focusin', handleFocusIn);
	window.addEventListener('blur', handleBlur);
	return () => {
		clearTimeout(timer);
		document.removeEventListener('focusin', handleFocusIn);
		window.removeEventListener('blur', handleBlur);
	};
}
