export type NativeControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/** The native controls of a field, without the ones of a field in it. */
export function nativeControls(root: HTMLElement | null): NativeControl[] {
	if (!root) return [];
	return Array.from(
		root.querySelectorAll<NativeControl>('input:not([type=hidden]),select,textarea')
	).filter((control) => control.closest('[data-field-root]') === root);
}
