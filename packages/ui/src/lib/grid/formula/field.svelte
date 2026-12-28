<!--
	The editor of a formula, for a cell and for the formula bar. It uses `Mention` for the suggestions of
	functions, at a name, and of fields, after `[`.
-->
<script lang="ts">
	import * as Mention from '../../mention/index.parts.js';
	import { byMatch } from '../match.js';
	import Input from './field-input.svelte';
	import type { FieldProps, Suggestion } from './field.js';

	let {
		fields,
		functions,
		suggestions,
		...rest
	}: FieldProps & {
		fields: readonly Suggestion[];
		functions: readonly Suggestion[];
		/** The name of the list. */
		suggestions: string;
	} = $props();

	let input = $state<ReturnType<typeof Input>>();

	export const value = () => input!.value();
	export const element = () => input!.element();
	export const open = () => input!.open();
	export const insert = (next: string, start: number, end: number) =>
		input!.insert(next, start, end);
	export const set = (next: string, select?: boolean) => input!.set(next, select);
	export const focus = () => input!.focus();
	export const fail = (message: string) => input!.fail(message);
</script>

<Mention.Root
	triggers={[
		{
			char: '[',
			// The name of the field or the title of its column.
			items: (query: string) => byMatch(fields, query, (item) => [item.label, item.hint]),
			debounce: 0,
			allowSpaces: true,
			boundary: () => true
		},
		{
			char: '\u0001',
			items: functions,
			filter: (item: Suggestion, query: string) => item.label.startsWith(query.toUpperCase())
		}
	]}
	insertSpace={false}
>
	<Input bind:this={input} {...rest} />
	<Mention.Popup class="hkg-fx-pop" offset={11}>
		<Mention.List class="hkg-fx-list" aria-label={suggestions}>
			{#snippet children(item: Suggestion)}
				<Mention.Item class="hkg-fx-item" {item} textValue={item.label}>
					<span class="hkg-fx-name">{item.label}</span>
					<span class="hkg-fx-hint">{item.hint}</span>
				</Mention.Item>
			{/snippet}
		</Mention.List>
	</Mention.Popup>
</Mention.Root>

<style>
	:global(.hkg-fx-field) {
		display: grid;
		flex: 1;
		min-width: 0;
		align-self: stretch;
		-webkit-text-fill-color: initial;
	}
	:global(.hkg-fx-mirror),
	:global(.hkg-fx-input) {
		grid-area: 1 / 1;
		box-sizing: border-box;
		min-width: 0;
		margin: 0;
		border: 0;
		padding: 0 8px;
		font: inherit;
		letter-spacing: inherit;
		font-variant-numeric: tabular-nums;
		text-align: left;
		white-space: pre;
		direction: ltr;
	}
	:global(.hkg-fx-mirror) {
		display: block;
		overflow: hidden;
		align-self: center;
		pointer-events: none;
		color: CanvasText;
		color: var(--hkg-fg, CanvasText);
	}
	:global(.hkg-fx-input) {
		outline: 0;
		background: none;
		color: transparent;
		caret-color: CanvasText;
		caret-color: var(--hkg-fg, CanvasText);
	}
	:global(.hkg-fx-input)::selection {
		background: var(--hkg-accent, Highlight);
		color: var(--hkg-accent-fg, HighlightText);
	}
	/* The colors of the references. The cells of each one have the same color. */
	:global(.hkg-fx-mirror [data-color='0']),
	:global([data-formula-ref='0']) {
		--hkg-fx-color: #1558b0;
		--hkg-fx-color: light-dark(#1558b0, #8ab4f8);
	}
	:global(.hkg-fx-mirror [data-color='1']),
	:global([data-formula-ref='1']) {
		--hkg-fx-color: #a8380b;
		--hkg-fx-color: light-dark(#a8380b, #ffab91);
	}
	:global(.hkg-fx-mirror [data-color='2']),
	:global([data-formula-ref='2']) {
		--hkg-fx-color: #6b2fa8;
		--hkg-fx-color: light-dark(#6b2fa8, #cf9fff);
	}
	:global(.hkg-fx-mirror [data-color='3']),
	:global([data-formula-ref='3']) {
		--hkg-fx-color: #1b6e2f;
		--hkg-fx-color: light-dark(#1b6e2f, #81c995);
	}
	:global(.hkg-fx-mirror [data-color='4']),
	:global([data-formula-ref='4']) {
		--hkg-fx-color: #8c5a00;
		--hkg-fx-color: light-dark(#8c5a00, #fdd663);
	}
	:global(.hkg-fx-mirror [data-color='5']),
	:global([data-formula-ref='5']) {
		--hkg-fx-color: #a3195b;
		--hkg-fx-color: light-dark(#a3195b, #ff8bcb);
	}
	:global(.hkg-fx-mirror [data-color]) {
		color: var(--hkg-fx-color);
	}
	:global(.hkg-c[data-formula-ref]) {
		box-shadow: inset 0 0 0 2px var(--hkg-fx-color);
		background-image: linear-gradient(
			color-mix(in srgb, var(--hkg-fx-color) 12%, transparent),
			color-mix(in srgb, var(--hkg-fx-color) 12%, transparent)
		);
	}
	:global(.hkg-fx-error) {
		position: absolute;
		z-index: 1;
		top: calc(100% + 2px);
		inset-inline-start: -2px;
		width: max-content;
		max-width: 28em;
		box-sizing: border-box;
		padding: 2px 8px;
		border: 1px solid #b3261e;
		border-color: light-dark(#b3261e, #ff8a80);
		background: Canvas;
		color: CanvasText;
		font-size: 0.875em;
		font-weight: normal;
		line-height: normal;
		white-space: normal;
		text-align: start;
		-webkit-text-fill-color: initial;
	}
	:global(.hkg-fx-pop) {
		box-sizing: border-box;
		width: max-content;
		min-width: 14em;
		max-width: min(30em, calc(100vw - 16px));
		border: 1px solid color-mix(in srgb, CanvasText 18%, transparent);
		border-radius: var(--hkg-radius, 8px);
		background: Canvas;
		color: CanvasText;
		box-shadow: 0 6px 24px rgb(0 0 0 / 0.18);
		font-size: 14px;
	}
	:global(.hkg-fx-list) {
		max-height: 15em;
		overflow: auto;
		overscroll-behavior: contain;
		padding: 4px;
	}
	:global(.hkg-fx-item) {
		display: flex;
		align-items: baseline;
		gap: 12px;
		justify-content: space-between;
		padding: 4px 8px;
		border-radius: var(--hkg-radius, 4px);
		cursor: pointer;
	}
	:global(.hkg-fx-item[data-focused]),
	:global(.hkg-fx-item[data-hovered]) {
		background: color-mix(in srgb, var(--hkg-accent, Highlight) 22%, Canvas);
	}
	:global(.hkg-fx-hint) {
		opacity: 0.7;
		font-size: 0.85em;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		direction: ltr;
		unicode-bidi: isolate;
	}
	@media (pointer: coarse) {
		:global(.hkg-fx-item) {
			min-height: var(--hkg-touch, 44px);
			align-items: center;
		}
	}
	@media (forced-colors: active) {
		:global(.hkg-fx-mirror) {
			visibility: hidden;
		}
		:global(.hkg-fx-input) {
			color: CanvasText;
		}
		:global(.hkg-c[data-formula-ref]) {
			outline: 2px dashed CanvasText;
			outline-offset: -2px;
		}
		:global(.hkg-fx-item[data-focused]) {
			forced-color-adjust: none;
			background: Highlight;
			color: HighlightText;
		}
	}
</style>
