/** A shortcut of the browser or of the system, such as `Alt` and an arrow: it is not for the component. */
export function isShortcut(event: KeyboardEvent): boolean {
	return event.ctrlKey || event.metaKey || event.altKey;
}
