import type { InputModality } from '../../primitives/input-modality.js';
import { focusWhenPageReturns } from '../../primitives/page-release.js';
import { canReturnFocusTo } from '../../primitives/trigger-focus-state.js';

export function applyTriggerSelectionCloseState(
	triggerRef: HTMLElement | null,
	modality: InputModality
) {
	if (!triggerRef) return;
	requestAnimationFrame(() => {
		if (!triggerRef || !triggerRef.isConnected) return;
		// A press in the frame before this one gave the focus to another control: leave it there.
		if (!canReturnFocusTo(triggerRef)) return;
		focusWhenPageReturns(triggerRef, modality);
	});
}

export function computeDatePickerFocusWithin(rootId: string): boolean {
	const root = document.getElementById(rootId);
	const activeElement = document.activeElement;
	return !!root && !!activeElement && root.contains(activeElement);
}
