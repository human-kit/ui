/** Whether the focus is in `root`. In a shadow root, `document.activeElement` is only its host. */
export function hasFocusWithin(root: HTMLElement | null): boolean {
	const active = (root?.getRootNode() as Document | ShadowRoot | undefined)?.activeElement;
	return !!active && root!.contains(active);
}
