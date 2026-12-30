/**
 * Whether a key belongs to an IME composition, such as the `Enter` that takes a candidate or the
 * `Escape` that drops one. Some browsers end the composition before that `keydown`: there only
 * `keyCode` 229 tells it.
 */
export function isComposingKey(event: KeyboardEvent): boolean {
	return event.isComposing || event.keyCode === 229;
}

/** Whether a key asks to dismiss: an `Escape` that is not for a composition. */
export function isDismissKey(event: KeyboardEvent): boolean {
	return event.key === 'Escape' && !isComposingKey(event);
}
