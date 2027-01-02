<script lang="ts" module>
	// The attributes that the cell renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'id',
		'type',
		'value',
		'inputmode',
		'autocomplete',
		'autocorrect',
		'autocapitalize',
		'spellcheck',
		'placeholder',
		'disabled',
		'readonly',
		'required',
		'aria-describedby',
		'aria-invalid',
		'data-pin-input-cell',
		'data-index',
		'data-filled',
		'data-active',
		'data-disabled',
		'data-readonly',
		'data-invalid',
		'data-focused',
		'data-focus-visible'
	]);
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { untrack } from 'svelte';
	import { isRtl } from '../../internal/rtl.js';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { stopRest, syncRest, type RestOwner } from '../../primitives/rest-props.svelte.js';
	import { usePinInputContext } from '../root/context.js';
	import type { PinInputCellProps } from '../types.js';
	import { isComposingKey } from '../../internal/composition.js';

	/**
	 * PinInput.Cell — one character of the value.
	 *
	 * The cell is a real `<input>`: the telephone shows the correct keyboard, the password
	 * manager sees a field, and a code from a message fills each cell with one touch. A code
	 * that arrives in one cell, from a message or from the clipboard, goes across the cells from
	 * this one.
	 */
	// `onfocus` and `onblur` of the consumer are not taken here: they reach the element with the
	// other props, and run before the handlers of the cell, as before.
	let {
		index: indexProp,
		'aria-label': ariaLabel,
		element = $bindable<HTMLInputElement | null>(),
		oninput,
		onkeydown,
		onpaste,
		onpointerdown,
		...restProps
	}: PinInputCellProps = $props();

	const ctx = usePinInputContext('PinInput.Cell');

	let inputRef: HTMLInputElement | null = $state(null);
	let stopFocusVisible: (() => void) | null = null;

	const registration = ctx.registerCell({
		index: untrack(() => indexProp),
		inputRef: () => inputRef
	});
	const index = registration.index;

	$effect(() => registration.unregister);

	// The state of the cell as getters rather than deriveds: a page mounts a cell for each
	// character, and each one is cheap to compute. The template reads them as properties, which
	// Svelte does not memoize with a derived of its own as it does a call.
	const cell = {
		get id() {
			return ctx.getCellId(index);
		},
		get label() {
			return ariaLabel ?? ctx.getCellLabel(index);
		},
		get character() {
			return ctx.getCellCharacter(index);
		},
		get focused() {
			return ctx.focusedIndex === index;
		},
		get focusVisible() {
			return ctx.focusedIndex === index && ctx.isFocusVisible;
		},
		/** The cell that takes the next character: the first empty one. */
		get active() {
			return (
				ctx.focusedIndex === index || (ctx.focusedIndex === null && ctx.value.length === index)
			);
		},
		// The props of the consumer go to the element by hand instead of with a spread, which brings
		// a large part of the runtime of Svelte into the bundle (see `syncRest`). The input holds one
		// character, and the context holds the value: a key that the value refuses leaves the
		// character of the DOM ahead of it, thus the two are made equal again after each change, in
		// the one effect of the template rather than in one of their own. The template reads `sync`
		// in that effect, which runs again once the element is bound.
		get sync() {
			const node = inputRef;
			if (node) {
				syncRest(rest, node, restProps, OWN_PROPS);
				const character = ctx.getCellCharacter(index);
				if (node.value !== character) node.value = character;
			}
			return undefined;
		}
	};
	const rest: RestOwner = { rest: null };

	// The setter of `bind:this`, in place of an effect.
	function bindElement(node: HTMLInputElement | null) {
		// The server's markup takes keys, and the code of a message, before the page hydrates. The
		// text goes across the cells in a microtask, when each of them has its element.
		const typed = node && node.value !== node.defaultValue ? node.value : '';
		if (typed) {
			queueMicrotask(() => {
				const active = document.activeElement as HTMLElement | null;
				ctx.insertText(index, typed, { reason: 'input' });
				// The person can be in a different field by now.
				if (!active?.matches('[data-pin-input-cell]')) active?.focus();
			});
		}
		inputRef = node;
		element = node;
		if (!node) {
			stopFocusVisible?.();
			stopRest(rest);
		}
	}

	// `browser` is a constant of the build, read here so that a bundler drops the server copy.
	const render = browser ? cellClient : cellServer;

	function handleInput(event: Event & { currentTarget: EventTarget & HTMLInputElement }) {
		oninput?.(event as never);
		const node = event.currentTarget;
		const raw = node.value;
		const character = cell.character;
		const { inputType = '', data } = event as unknown as InputEvent;
		// What the user typed can come before or after the character that the cell has. A browser
		// that fills a code from a message writes it whole into one cell, and some of them do not
		// tell the text: it is then what the cell has past the character it had.
		const inserted =
			inputType === 'insertText' && data
				? data
				: character && raw.startsWith(character) && raw.length > character.length
					? raw.slice(character.length)
					: raw;

		// A soft keyboard can delete without a `Backspace` key event (it sends only the `input`
		// event). The value is the source of the character, so the DOM edit is undone below, and the
		// deletion goes to the context as the `Backspace` key does.
		const deleted = character !== '' && raw === '' && inputType.startsWith('delete');

		// The value is the source of the character: put back what the value says, and let the
		// context answer the text. A refused character then leaves no trace.
		node.value = character;
		if (deleted) {
			ctx.deleteCharacter(index, { reason: 'delete', event });
			ctx.focusCell(index);
			return;
		}
		if (!inserted) return;
		ctx.insertText(index, inserted, { reason: 'input', event });
	}

	function handleKeyDown(event: KeyboardEvent & { currentTarget: EventTarget & HTMLInputElement }) {
		onkeydown?.(event as never);
		if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
		if (isComposingKey(event)) return;

		const forward = isRtl(inputRef) ? 'ArrowLeft' : 'ArrowRight';
		const backward = isRtl(inputRef) ? 'ArrowRight' : 'ArrowLeft';

		switch (event.key) {
			case 'Backspace':
				event.preventDefault();
				if (cell.character !== '') {
					ctx.deleteCharacter(index, { reason: 'delete', event });
					ctx.focusCell(index);
				} else if (index > 0) {
					ctx.deleteCharacter(index - 1, { reason: 'delete', event });
					ctx.focusCell(index - 1);
				}
				break;
			case 'Delete':
				event.preventDefault();
				ctx.deleteCharacter(index, { reason: 'delete', event });
				break;
			case forward:
				event.preventDefault();
				ctx.focusCell(index + 1);
				break;
			case backward:
				event.preventDefault();
				ctx.focusCell(index - 1);
				break;
			case 'Home':
				event.preventDefault();
				ctx.focusCell(0);
				break;
			case 'End':
				event.preventDefault();
				ctx.focusCell(ctx.length - 1);
				break;
			default:
				break;
		}
	}

	function handlePaste(event: ClipboardEvent & { currentTarget: EventTarget & HTMLInputElement }) {
		onpaste?.(event as never);
		if (event.defaultPrevented) return;
		// The paste goes across the cells, thus the browser must not put it all in this one.
		event.preventDefault();
		const text = event.clipboardData?.getData('text') ?? '';
		ctx.insertText(index, text, { reason: 'paste', event });
	}

	// `focusin` and `focusout` stand in for `focus` and `blur`: an input has no descendants, so
	// they are the same moments, and Svelte delegates them to the root of the app instead of a
	// listener on each cell.
	function handleFocus(event: FocusEvent & { currentTarget: EventTarget & HTMLInputElement }) {
		const node = event.currentTarget;
		trackInteractionModality(event, node);
		// The value has no holes: a press on a cell past the first empty one goes to that one.
		if (index > ctx.value.length) {
			ctx.focusCell(ctx.value.length);
			return;
		}
		ctx.setCellFocus(index, true);
		ctx.setFocusVisible(shouldShowFocusVisible(node));
		// The ring follows the modality while the cell has the focus, without an effect per cell.
		stopFocusVisible?.();
		stopFocusVisible = followFocusVisible(node, (visible) => ctx.setFocusVisible(visible));
		// The character is selected, thus the next key replaces it instead of a second one.
		node.select();
	}

	function handleBlur() {
		stopFocusVisible?.();
		stopFocusVisible = null;
		ctx.setCellFocus(index, false);
	}

	function handlePointerDown(
		event: PointerEvent & { currentTarget: EventTarget & HTMLInputElement }
	) {
		onpointerdown?.(event as never);
		if (event.defaultPrevented || ctx.isDisabled) return;
		if (index <= ctx.value.length) return;
		// A press on a cell past the first empty one must not put the caret there.
		event.preventDefault();
		ctx.focusCell(ctx.value.length, 'pointer');
	}
</script>

{#snippet cellClient()}
	<input
		bind:this={() => inputRef, bindElement}
		id={cell.sync ?? cell.id}
		type={ctx.mask ? 'password' : 'text'}
		inputmode={ctx.type === 'numeric' ? 'numeric' : 'text'}
		autocomplete={ctx.otp ? 'one-time-code' : 'off'}
		autocorrect="off"
		autocapitalize="off"
		spellcheck="false"
		placeholder={ctx.placeholder}
		disabled={ctx.isDisabled}
		readonly={ctx.isReadOnly}
		required={ctx.isRequired}
		aria-label={cell.label}
		aria-describedby={ctx.ariaDescribedBy}
		aria-invalid={ctx.isInvalid || undefined}
		data-pin-input-cell="true"
		data-index={index}
		data-filled={cell.character !== '' || undefined}
		data-active={cell.active || undefined}
		data-disabled={ctx.isDisabled || undefined}
		data-readonly={ctx.isReadOnly || undefined}
		data-invalid={ctx.isInvalid || undefined}
		data-focused={cell.focused || undefined}
		data-focus-visible={cell.focusVisible || undefined}
		oninput={handleInput}
		onkeydown={handleKeyDown}
		onpaste={handlePaste}
		onfocusin={handleFocus}
		onfocusout={handleBlur}
		onpointerdown={handlePointerDown}
	/>
{/snippet}

{#snippet cellServer()}
	<input
		{...restProps}
		id={cell.id}
		type={ctx.mask ? 'password' : 'text'}
		inputmode={ctx.type === 'numeric' ? 'numeric' : 'text'}
		autocomplete={ctx.otp ? 'one-time-code' : 'off'}
		autocorrect="off"
		autocapitalize="off"
		spellcheck="false"
		value={cell.character}
		placeholder={ctx.placeholder}
		disabled={ctx.isDisabled}
		readonly={ctx.isReadOnly}
		required={ctx.isRequired}
		aria-label={cell.label}
		aria-describedby={ctx.ariaDescribedBy}
		aria-invalid={ctx.isInvalid || undefined}
		data-pin-input-cell="true"
		data-index={index}
		data-filled={cell.character !== '' || undefined}
		data-active={cell.active || undefined}
		data-disabled={ctx.isDisabled || undefined}
		data-readonly={ctx.isReadOnly || undefined}
		data-invalid={ctx.isInvalid || undefined}
	/>
{/snippet}

{@render render()}
