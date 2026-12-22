/**
 * The keys of a bar that the user picked up. It listens on the window and not on the bar: the bar
 * can leave the document while its copy goes to a different page.
 */
export function startKeyboardDrag(options: {
	view: Window;
	/** Any other key without `Ctrl`, `Alt` or `Meta`. */
	onKey: (key: string, shift: boolean) => void;
	onDrop: () => void;
	/** `Escape`, `Tab` or a press of the pointer. The focus goes back only after `Escape`. */
	onCancel: (focusBack: boolean) => void;
}): () => void {
	const { view, onKey, onDrop, onCancel } = options;
	const controller = new AbortController();
	const capture = { capture: true, signal: controller.signal };

	view.addEventListener(
		'keydown',
		(event) => {
			const { key } = event;
			if (key === 'Tab') return onCancel(false);
			if (event.ctrlKey || event.metaKey || event.altKey) return;
			event.preventDefault();
			event.stopPropagation();
			if (key === 'Escape') onCancel(true);
			else if (key === ' ' || key === 'Enter') onDrop();
			else onKey(key, event.shiftKey);
		},
		capture
	);
	view.addEventListener('pointerdown', () => onCancel(false), capture);
	return () => controller.abort();
}
