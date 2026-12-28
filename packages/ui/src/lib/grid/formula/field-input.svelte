<!--
	The text field of a formula: an `Input` that is the host of the suggestions of `Mention`, and a copy of
	its text behind it, with the references in color.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { Input } from '../../input/index.js';
	import { useMentionContext } from '../../mention/root/context.js';
	import type { FieldProps } from './field.js';

	let { initial, label, describedby, spans, onchange, onkey, onfocus, onblur }: FieldProps =
		$props();

	const controller = useMentionContext().controller;
	let text = $state(untrack(() => initial));
	let error = $state('');
	let input = $state<HTMLInputElement | null>(null);
	let mirror = $state<HTMLElement>();

	/** The text in parts, and the color of each part that is a reference. */
	const parts = $derived.by(() => {
		const out: { text: string; color?: number }[] = [];
		let at = 0;
		for (const span of spans(text)) {
			if (span.start > at) out.push({ text: text.slice(at, span.start) });
			out.push({ text: text.slice(span.start, span.end), color: span.color });
			at = span.end;
		}
		out.push({ text: text.slice(at) });
		return out;
	});

	/** The trigger of the suggestions of functions. The text of the user cannot have it. */
	const FUNCTION = '\u0001';
	/** The word at the caret that can be the name of a function. */
	function word(before: string): string | undefined {
		if (!before.startsWith('=')) return;
		// Not inside a text in quotes, and not inside a reference.
		if (before.split('"').length % 2 === 0 || before.lastIndexOf('[') > before.lastIndexOf(']'))
			return;
		return /(?:^=|[(,;+\-*/^&<>=:\s])([A-Za-z_][\w.]*)$/.exec(before)?.[1];
	}
	function beforeCaret(): string | null {
		if (!input || input.selectionStart !== input.selectionEnd) return null;
		const before = input.value.slice(0, input.selectionStart!);
		const open = before.lastIndexOf('[');
		if (before.startsWith('=') && open > before.lastIndexOf(']')) return before.slice(open);
		const found = word(before);
		return found === undefined ? null : FUNCTION + found;
	}

	const caretRect = (back: number) => {
		const node = mirror;
		if (!node || !input) return null;
		let left = (input.selectionStart ?? 0) - back;
		const walker = node.ownerDocument.createTreeWalker(node, NodeFilter.SHOW_TEXT);
		for (let part = walker.nextNode(); part; part = walker.nextNode()) {
			const length = (part as Text).length;
			if (left <= length) {
				const range = node.ownerDocument.createRange();
				range.setStart(part, Math.max(0, left));
				range.collapse(true);
				const rect = range.getBoundingClientRect();
				const box = input.getBoundingClientRect();
				return new DOMRect(rect.left, box.top, 0, box.height);
			}
			left -= length;
		}
		return input.getBoundingClientRect();
	};

	$effect(() =>
		controller.connect({
			getTextBeforeCaret: beforeCaret,
			getCaretRect: caretRect,
			insertToken({ length, token, suffix }) {
				const node = input!;
				const end = node.selectionStart!;
				// The trigger of a function is not in the text.
				const start = end - (token.trigger === FUNCTION ? length - 1 : length);
				const given = token.trigger === FUNCTION ? `${token.label}(` : `[${token.label}]`;
				const after = node.value.slice(end);
				const inserted = given + (given.endsWith('(') && after.startsWith('(') ? '' : suffix);
				write(node.value.slice(0, start) + inserted + after, start + inserted.length);
			},
			get element() {
				return input;
			}
		})
	);

	const align = () => {
		if (input && mirror) mirror.scrollLeft = input.scrollLeft;
	};
	function changed() {
		error = '';
		onchange(input!.value, input!.selectionStart ?? 0);
		requestAnimationFrame(align);
	}
	function write(next: string, caret: number) {
		const node = input!;
		node.value = text = next;
		node.setSelectionRange(caret, caret);
		changed();
		controller.update();
	}

	export const value = () => input!.value;
	export const element = () => input!;
	export const open = () => controller.open;
	/** Replaces the text from `start` to `end`, and puts the caret after the new text. */
	export function insert(next: string, start: number, end: number) {
		const node = input!;
		write(node.value.slice(0, start) + next + node.value.slice(end), start + next.length);
	}
	export function set(next: string, select = false) {
		error = '';
		text = next;
		if (!input) return;
		input.value = next;
		if (select) input.select();
		controller.close();
		requestAnimationFrame(align);
	}
	export function focus() {
		input!.focus({ preventScroll: true });
		input!.setSelectionRange(input!.value.length, input!.value.length);
		requestAnimationFrame(align);
	}
	/** Shows why the text is not correct. An empty text removes the message. */
	export function fail(message: string) {
		error = message;
	}

	const id = $props.id();
</script>

<span class="hkg-fx-field" data-invalid={error ? '' : undefined}>
	<span class="hkg-fx-mirror" aria-hidden="true" bind:this={mirror}
		>{#each parts as part, i (i)}<span data-color={part.color}>{part.text}</span>{/each}</span
	>
	<Input
		bind:element={input}
		class="hkg-fx-input"
		value={text}
		autocomplete="off"
		autocapitalize="off"
		spellcheck="false"
		dir="ltr"
		role="combobox"
		aria-label={label}
		aria-autocomplete="list"
		aria-expanded={controller.open}
		aria-controls={controller.open ? controller.listboxId : undefined}
		aria-activedescendant={controller.open ? controller.activeOptionId : undefined}
		aria-invalid={error ? true : undefined}
		aria-describedby={error ? `${id}-error` : describedby}
		oninput={() => {
			text = input!.value;
			changed();
			controller.update();
		}}
		onkeydown={(event: KeyboardEvent) => {
			if (controller.handleKeydown(event)) {
				event.preventDefault();
				event.stopPropagation();
			} else onkey(event);
		}}
		onkeyup={(event: KeyboardEvent) => {
			if (/^(Arrow|Home|End)/.test(event.key)) controller.update();
			align();
		}}
		onclick={() => controller.update()}
		onscroll={align}
		onfocus={() => onfocus?.()}
		onblur={(event: FocusEvent) => {
			controller.close();
			onblur?.(event);
		}}
		oncompositionstart={() => (controller.composing = true)}
		oncompositionend={() => {
			controller.composing = false;
			controller.update();
		}}
	/>
</span>
{#if error}
	<span class="hkg-fx-error" id="{id}-error" role="alert">{error}</span>
{/if}
