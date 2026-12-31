import { trackInteractionModality } from '../../primitives/input-modality.js';
import type { DataGridContext } from '../root/context.svelte.js';
import { isComposingKey } from '../../internal/composition.js';

type DataGridBodyKeydownOptions = {
	event: KeyboardEvent;
	table: Pick<
		DataGridContext,
		| 'selectionMode'
		| 'selectAllRows'
		| 'moveToGridStart'
		| 'moveToGridEnd'
		| 'moveFocus'
		| 'moveFocusByPage'
	>;
	focusTarget: HTMLElement | null | undefined;
	isDisabled: boolean;
	onHome: () => void;
	onEnd: () => void;
	onEnter: () => void;
	onSpace: () => void;
};

function getInteraction(event: KeyboardEvent) {
	return {
		shiftKey: event.shiftKey,
		ctrlKey: event.ctrlKey,
		metaKey: event.metaKey,
		altKey: event.altKey
	};
}

export function handleDataGridBodyKeydown({
	event,
	table,
	focusTarget,
	isDisabled,
	onHome,
	onEnd,
	onEnter,
	onSpace
}: DataGridBodyKeydownOptions) {
	// A field in a cell composes with `Enter` and the arrows: the grid must not take them.
	if (isComposingKey(event)) return;
	trackInteractionModality(event, focusTarget ?? null);

	if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
		if (table.selectionMode === 'multiple') {
			event.preventDefault();
			table.selectAllRows();
		}
		return;
	}

	if ((event.ctrlKey || event.metaKey) && event.key === 'Home') {
		event.preventDefault();
		table.moveToGridStart();
		return;
	}

	if ((event.ctrlKey || event.metaKey) && event.key === 'End') {
		event.preventDefault();
		table.moveToGridEnd();
		return;
	}

	switch (event.key) {
		case 'ArrowUp':
			event.preventDefault();
			table.moveFocus('up', getInteraction(event));
			return;
		case 'ArrowDown':
			event.preventDefault();
			table.moveFocus('down', getInteraction(event));
			return;
		case 'ArrowLeft':
			event.preventDefault();
			table.moveFocus('left');
			return;
		case 'ArrowRight':
			event.preventDefault();
			table.moveFocus('right');
			return;
		case 'PageUp':
		case 'PageDown':
			// The focus moves a page of rows; left to the browser, the scroller moved and the
			// focus stayed behind, on a row a virtualized body then unmounted.
			event.preventDefault();
			table.moveFocusByPage(event.key === 'PageUp' ? 'up' : 'down', getInteraction(event));
			return;
		case 'Home':
			event.preventDefault();
			onHome();
			return;
		case 'End':
			event.preventDefault();
			onEnd();
			return;
		case 'Enter':
			event.preventDefault();
			if (event.repeat || isDisabled) return;
			onEnter();
			return;
		case ' ':
			event.preventDefault();
			if (event.repeat || isDisabled) return;
			onSpace();
			return;
	}
}
