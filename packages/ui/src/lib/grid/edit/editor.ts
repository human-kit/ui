/* eslint-disable @typescript-eslint/no-explicit-any -- rows and values of each type go through this file. */
/** The DOM of one editor: the control of a draft, or the content of the application. */
import type { ColumnDef } from '../core.js';
import type { Draft } from '../data/edit.js';

export type EditorUi = {
	/** The box that covers the cell. All the events of the editor come from it. */
	box: HTMLElement;
	/** `true` when the content is from the application. */
	custom: boolean;
	/** Puts the text of the editor where the text of the cell is. Call it with the box in the cell. */
	fit(): void;
	focus(): void;
	/** Shows the state of the draft: the error, and a check that waits. */
	sync(): void;
	destroy(): void;
};

export const FOCUSABLE =
	'input:not([disabled]),select:not([disabled]),textarea:not([disabled]),button:not([disabled]),[tabindex]:not([tabindex="-1"]),[contenteditable=true]';

let count = 0;

export function createEditorUi(
	doc: Document,
	draft: Draft<any>,
	column: ColumnDef<any>,
	label: string,
	options: {
		multiline: boolean;
		/** The first key of the user goes into an empty editor. */
		typing: boolean;
		commit(): void;
		cancel(): void;
		/** The texts of the list with search. */
		search?: { empty: string; locale: string | undefined };
	}
): EditorUi {
	const box = doc.createElement('div'),
		message = doc.createElement('div'),
		id = `hkg-ed-${++count}`;
	box.className = 'hkg-ed';
	box.setAttribute('data-grid-editor', '');
	// Only for assistive technology: the user reads the same text in the bubble of the grid.
	message.className = 'hkg-ed-msg hkg-sr';
	message.id = id;
	const custom = !!column.editor;
	let control: HTMLElement, renderer: ReturnType<NonNullable<ColumnDef<any>['editor']>> | undefined;
	const context = () => ({
		row: draft.row,
		value: draft.value,
		set: (value: unknown) => draft.set(value as never),
		commit: options.commit,
		cancel: options.cancel,
		error: draft.error
	});
	const kind = draft.kind;
	box.dataset.kind = custom ? 'custom' : kind;
	const edit = column.edit as { search?: boolean; multiple?: boolean } | undefined;
	/** A list with search: its component loads on the first use. */
	const searchable = !custom && kind === 'options' && !!(edit?.search || edit?.multiple);
	let field: HTMLInputElement | undefined,
		wanted = false,
		gone = false,
		unmountList: (() => void) | undefined;

	if (custom) {
		control = doc.createElement('div');
		control.setAttribute('role', 'group');
		box.append(control);
		renderer = column.editor!(control, context());
	} else if (searchable) {
		box.dataset.search = edit!.multiple ? 'multiple' : 'single';
		control = doc.createElement('div');
		control.setAttribute('role', 'group');
		box.append(control);
		// Whether the list was open before the key: the list itself handles the key first.
		box.addEventListener(
			'keydown',
			(event) => {
				const open = field?.getAttribute('aria-expanded') === 'true';
				box.toggleAttribute('data-open', open);
				if (event.isComposing) return;
				// With the list closed, `Enter` saves: the list would open again. `Escape` drops the value, and
				// for several values the first one only closes the list.
				const run =
					event.key === 'Enter' && !open
						? options.commit
						: event.key === 'Escape' && !(open && edit!.multiple)
							? options.cancel
							: undefined;
				if (!run) return;
				event.preventDefault();
				event.stopPropagation();
				run();
			},
			true
		);
		const list = draft.options!;
		const initial = [draft.value as unknown]
			.flat()
			.map((value) => list.findIndex((o) => sameValue(o.value, value)))
			.filter((k) => k >= 0);
		void Promise.all([import('svelte'), import('./select-editor.svelte')]).then(
			([svelte, component]) => {
				if (gone) return;
				const mounted = svelte.mount(component.default, {
					target: control,
					props: {
						labels: list.map((o) => o.label),
						initial,
						multiple: !!edit!.multiple,
						label,
						empty: options.search?.empty ?? '',
						locale: options.search?.locale,
						rtl: doc.defaultView!.getComputedStyle(box).direction === 'rtl',
						anchor: box,
						pick(selected: number[]) {
							const values = selected.map((k) => list[k].value);
							if (edit!.multiple) draft.set(values as never);
							else {
								if (values.length) draft.set(values[0] as never);
								options.commit();
							}
						},
						ready(input: HTMLInputElement) {
							field = input;
							if (wanted) select();
						}
					}
				});
				unmountList = () => void svelte.unmount(mounted);
			}
		);
	} else if (kind === 'options') {
		const select = (control = doc.createElement('select'));
		const list = draft.options!;
		const selected = list.findIndex((o) => sameValue(o.value, draft.value));
		if (selected < 0) select.append(new (doc.defaultView as any).Option('', ''));
		list.forEach((o, k) => select.append(new (doc.defaultView as any).Option(o.label, String(k))));
		select.value = selected < 0 ? '' : String(selected);
		select.addEventListener('change', () => {
			if (select.value !== '') draft.set(list[+select.value].value as never);
			else draft.input('');
		});
		box.append(select);
	} else if (kind === 'boolean') {
		// Only for a boolean that the cell cannot show as a box, such as one with a `cell` snippet.
		const check = (control = doc.createElement('input'));
		check.type = 'checkbox';
		check.checked = draft.value === true;
		check.addEventListener('change', () => draft.set(check.checked as never));
		box.append(check);
	} else {
		const input = (control = doc.createElement(
			options.multiline ? 'textarea' : 'input'
		) as HTMLInputElement);
		if (kind === 'date') {
			input.type = 'date';
			// The input has only the day. A text with a time keeps it, and so does a `Date`.
			const value = draft.value as unknown;
			const day = value instanceof Date ? localDay(value) : String(value ?? '').slice(0, 10);
			const time = typeof value === 'string' ? value.slice(10) : '';
			input.value = options.typing ? '' : day;
			input.addEventListener('input', () => draft.input(input.value && input.value + time));
		} else {
			if (kind === 'number') input.inputMode = 'decimal';
			else if (kind === 'bigint') input.inputMode = 'numeric';
			if (!options.multiline) input.type = 'text';
			input.autocomplete = 'off';
			input.value = options.typing ? '' : draft.text;
			input.addEventListener('input', () => draft.input(input.value));
		}
		box.append(input);
	}
	control.setAttribute('aria-label', label);
	box.append(message);
	const select = () => {
		field!.focus({ preventScroll: true });
	};

	const target = (): HTMLElement =>
		searchable
			? (field ?? control)
			: custom
				? (control.querySelector<HTMLElement>('[autofocus]') ??
					control.querySelector<HTMLElement>(FOCUSABLE) ??
					control)
				: control;

	return {
		box,
		custom,
		fit() {
			const cell = box.parentElement!;
			const style = doc.defaultView!.getComputedStyle(cell);
			const s = control.style;
			if (searchable) {
				// The field fills the cell, so the list opens at its edges. Its text is where the cell has it.
				control.style.setProperty('--hkg-start', style.paddingInlineStart);
				return;
			}
			s.paddingLeft = style.paddingLeft;
			s.paddingRight = style.paddingRight;
			const top = parseFloat(style.paddingTop) || 0,
				bottom = parseFloat(style.paddingBottom) || 0;
			// A row that grows with its content has its text at the top. A fixed row has it in the middle.
			const atTop = !style.alignContent.includes('center');
			box.toggleAttribute('data-top', atTop);
			if (custom) {
				const align = style.textAlign;
				s.justifyContent =
					align === 'right' || align === 'end'
						? 'flex-end'
						: align === 'center'
							? 'center'
							: 'flex-start';
			}
			if (control.localName === 'textarea') {
				// A text area has no vertical alignment. Its padding puts the first line where the text is.
				const area = control as HTMLTextAreaElement;
				area.rows = 1;
				s.height = 'auto';
				s.paddingTop = s.paddingBottom = '0px';
				const line = area.clientHeight;
				s.height = '';
				const free = cell.clientHeight - top - bottom - line;
				s.paddingTop = `${top + (atTop ? 0 : Math.max(0, free / 2))}px`;
				return;
			}
			s.paddingTop = style.paddingTop;
			s.paddingBottom = style.paddingBottom;
		},
		focus() {
			if (searchable) {
				// The list may still load: the box holds the focus until then.
				wanted = true;
				if (field) return select();
				control.tabIndex = -1;
				return control.focus({ preventScroll: true });
			}
			const node = target();
			if (node === control && custom) control.tabIndex = -1;
			node.focus({ preventScroll: true });
			const input = node as HTMLInputElement;
			// The caret goes to the end. A date or a checkbox has no caret.
			if (typeof input.setSelectionRange === 'function' && input.selectionStart !== null)
				input.setSelectionRange(input.value.length, input.value.length);
		},
		sync() {
			const error = draft.error;
			const node = custom ? control : target();
			if (error) {
				node.setAttribute('aria-invalid', 'true');
				node.setAttribute('aria-errormessage', id);
				node.setAttribute('aria-describedby', id);
			} else {
				node.removeAttribute('aria-invalid');
				node.removeAttribute('aria-errormessage');
				node.removeAttribute('aria-describedby');
			}
			box.toggleAttribute('data-invalid', !!error);
			if (draft.validating) node.setAttribute('aria-busy', 'true');
			else node.removeAttribute('aria-busy');
			message.textContent = error ?? '';
			renderer?.update(context());
		},
		destroy() {
			gone = true;
			unmountList?.();
			renderer?.destroy?.();
			box.remove();
		}
	};
}

const sameValue = (a: unknown, b: unknown) =>
	Object.is(a, b) || (a instanceof Date && b instanceof Date && a.getTime() === b.getTime());

function localDay(d: Date): string {
	if (Number.isNaN(d.getTime())) return '';
	const two = (n: number) => String(n).padStart(2, '0');
	return `${String(d.getFullYear()).padStart(4, '0')}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
