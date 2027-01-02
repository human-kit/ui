<!--
	The one look of the controls of the grid and of its modules: the look that the components of the library have in
	the documentation. `Grid` mounts this file one time, thus a module only puts the class names on its parts.
	Do not give a module a button, a field, a list, a menu or a dialog of its own here or in a different file.

	It renders what `Grid` puts in it. A file that renders nothing is not in a build, and its styles go with it.

	Each rule has no weight (`:where`), thus one class of the application changes it. The sizes are in `rem`, and the
	colors come from `--hkg-*` properties with a system color behind them.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();
</script>

{@render children()}

<style>
	:global(:where(:root)) {
		--hkg-ink: CanvasText;
		--hkg-paper: Canvas;
		--hkg-control: 2rem;
		--hkg-touch: 2.75rem;
	}
	/* The room of a chart next to its plot: the legend and the controls. It is here because the styles of the chart
	   come after the page, and the page must keep the room. On a phone, the controls take two lines. */
	:global(:where(.hkg-gc[data-settings])) {
		--hkg-gc-room: calc(28px + var(--hkg-control) + 0.75rem);
	}
	@media (pointer: coarse) {
		:global(:where(.hkg-gc[data-settings])) {
			--hkg-gc-room: calc(28px + var(--hkg-touch) + 0.75rem);
		}
	}
	@media (pointer: coarse) and (max-width: 600px) {
		:global(:where(.hkg-gc[data-settings])) {
			--hkg-gc-room: calc(2 * var(--hkg-touch) + 1.25rem);
		}
	}
	/* ───── the boxes: a menu, a list, a panel, a dialog and a sheet ───── */
	:global(:where(.hkg-menu, .hkg-options, .hkg-panel, .hkg-modal, .hkg-sheet, .hkg-tip)) {
		box-sizing: border-box;
		border: 1px solid color-mix(in srgb, var(--hkg-ink) 11%, var(--hkg-paper));
		border-radius: var(--hkg-radius, 8px);
		outline: none;
		background: var(--hkg-paper);
		color: var(--hkg-ink);
		box-shadow:
			0 4px 6px -1px rgb(0 0 0 / 0.1),
			0 2px 4px -2px rgb(0 0 0 / 0.1);
		font-family: inherit;
		font-size: 0.875rem;
		font-weight: normal;
		line-height: 1.43;
		text-align: start;
		white-space: normal;
	}
	:global(:where(.hkg-menu, .hkg-options)) {
		min-width: 11rem;
		max-width: min(20rem, calc(100vw - 1rem));
		max-height: min(20rem, var(--available-height, 100vh), calc(100vh - 1rem));
		overflow: auto;
		padding: 0.25rem;
	}
	:global(:where(.hkg-options)) {
		min-width: var(--trigger-width, 8rem);
		max-height: min(15rem, var(--available-height, 100vh));
	}
	:global(:where(.hkg-panel)) {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		width: 18rem;
		max-width: calc(100vw - 1rem);
		max-height: min(33rem, calc(100vh - 1rem), var(--available-height, 100vh));
		overflow: auto;
		padding: 1rem;
	}
	:global(:where(.hkg-panel[data-wide])) {
		width: 36rem;
	}
	:global(:where(.hkg-panel-body)) {
		display: contents;
	}
	/* The panel of a calendar or of a note is as wide as what is in it. */
	:global(:where(.hkg-panel[data-fit])) {
		width: auto;
	}
	:global(:where(.hkg-overlay)) {
		position: fixed;
		inset: 0;
		background: rgb(0 0 0 / 0.5);
		transition: opacity 200ms cubic-bezier(0.23, 1, 0.32, 1);
	}
	:global(:where(.hkg-overlay):is([data-starting-style], [data-ending-style])) {
		opacity: 0;
	}
	:global(:where(.hkg-modal)) {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 1rem;
		width: min(28rem, calc(100vw - 1.5rem));
		max-height: calc(100dvh - 1.5rem);
		overflow: auto;
		overscroll-behavior: contain;
		padding: 1.5rem;
		box-shadow:
			0 10px 15px -3px rgb(0 0 0 / 0.1),
			0 4px 6px -4px rgb(0 0 0 / 0.1);
		transition:
			opacity 200ms cubic-bezier(0.23, 1, 0.32, 1),
			scale 200ms cubic-bezier(0.23, 1, 0.32, 1);
	}
	:global(:where(.hkg-modal[data-wide])) {
		width: min(52rem, calc(100vw - 1.5rem));
	}
	:global(:where(.hkg-modal):is([data-starting-style], [data-ending-style])) {
		opacity: 0;
		scale: 0.97;
	}
	:global(:where(.hkg-modal-head, .hkg-sheet-head)) {
		display: flex;
		flex: none;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		min-width: 0;
	}
	/* The button at the end of the head has its sign on the line of the content. */
	:global(:where(.hkg-modal-head > .hkg-btn)) {
		margin-block: -0.375rem;
		margin-inline-end: -0.5rem;
	}
	:global(:where(.hkg-title)) {
		margin: 0;
		min-width: 0;
		font-size: 1.125rem;
		font-weight: 600;
		line-height: 1.4;
	}
	:global(:where(.hkg-panel .hkg-title)) {
		font-size: 0.875rem;
	}
	/* ───── the sheet of a phone ───── */
	:global(:where(.hkg-sheet)) {
		display: flex;
		flex-direction: column;
		max-height: calc(100dvh - 3rem);
		border-width: 1px 0 0;
		border-end-start-radius: 0;
		border-end-end-radius: 0;
		padding-bottom: max(1rem, env(safe-area-inset-bottom));
		box-shadow: none;
		translate: 0 calc(var(--drawer-swipe-movement-y, 0px) + var(--drawer-closed, 0px));
		transition: translate max(120ms, calc(var(--drawer-swipe-strength, 1) * 300ms))
			cubic-bezier(0.32, 0.72, 0, 1);
	}
	:global(:where(.hkg-sheet[data-swiping])) {
		transition: none;
	}
	:global(:where(.hkg-sheet-back)) {
		background: rgb(0 0 0 / calc(0.5 * (1 - var(--drawer-swipe-progress, 0))));
		transition: opacity 250ms cubic-bezier(0.32, 0.72, 0, 1);
	}
	:global(:where(.hkg-sheet-back):is([data-state='closed'], [data-starting-style])) {
		opacity: 0;
	}
	@media (prefers-reduced-motion: no-preference) {
		:global(:where(.hkg-sheet):is([data-state='closed'], [data-starting-style])) {
			--drawer-closed: 100%;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		:global(:where(.hkg-overlay, .hkg-modal, .hkg-sheet, .hkg-sheet-back)) {
			transition-property: opacity;
		}
		:global(:where(.hkg-sheet):is([data-state='closed'], [data-starting-style])) {
			opacity: 0;
		}
		:global(:where(.hkg-modal):is([data-starting-style], [data-ending-style])) {
			scale: none;
		}
	}
	:global(:where(.hkg-sheet-bar)) {
		flex: none;
		width: 2.5rem;
		height: 0.25rem;
		margin: 0.5rem auto 0;
		border-radius: 999px;
		background: color-mix(in srgb, var(--hkg-ink) 18%, var(--hkg-paper));
	}
	:global(:where(.hkg-sheet-head)) {
		min-height: 2.75rem;
		padding-inline: 1rem 0.5rem;
	}
	/* The button that goes back is before the title. */
	:global(:where(.hkg-sheet-head:has(> .hkg-icon + .hkg-title))) {
		gap: 0.25rem;
		padding-inline-start: 0.5rem;
	}
	:global(:where(.hkg-sheet-head .hkg-title)) {
		overflow: hidden;
		font-size: 1rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	:global(:where(.hkg-sheet-body)) {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		min-height: 0;
		overflow: auto;
		overscroll-behavior: contain;
		padding: 0.25rem 1rem 0;
	}
	/* ───── buttons ───── */
	:global(:where(.hkg-btn)) {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		box-sizing: border-box;
		height: var(--hkg-control);
		margin: 0;
		padding: 0 0.75rem;
		border: 1px solid color-mix(in srgb, var(--hkg-ink) 18%, var(--hkg-paper));
		border-radius: var(--hkg-radius, 6px);
		background: var(--hkg-paper);
		color: var(--hkg-ink);
		font: inherit;
		font-size: 0.875rem;
		font-weight: normal;
		line-height: 1;
		text-align: center;
		white-space: nowrap;
		cursor: pointer;
		-webkit-user-select: none;
		user-select: none;
		transition: background-color 100ms;
	}
	:global(:where(.hkg-btn:is([aria-pressed='true'], [data-active]))) {
		background: color-mix(in srgb, var(--hkg-ink) 6%, var(--hkg-paper));
	}
	@media (hover: hover) {
		:global(:where(.hkg-btn:hover)) {
			background: color-mix(in srgb, var(--hkg-ink) 4%, var(--hkg-paper));
		}
	}
	:global(:where(.hkg-btn[data-pressed]:not([data-pressed='false']))) {
		background: color-mix(in srgb, var(--hkg-ink) 11%, var(--hkg-paper));
		transition-duration: 0s;
	}
	/* A button with no box, such as the steps of the pages and the button that closes a panel. */
	:global(:where(.hkg-btn[data-plain])) {
		border-color: transparent;
		background: none;
	}
	@media (hover: hover) {
		:global(:where(.hkg-btn[data-plain]:not([aria-disabled='true']):hover)) {
			background: color-mix(in srgb, var(--hkg-ink) 6%, transparent);
		}
	}
	:global(:where(.hkg-btn[data-plain][data-pressed]:not([data-pressed='false']))) {
		background: color-mix(in srgb, var(--hkg-ink) 12%, transparent);
	}
	:global(:where(.hkg-btn[data-primary], .hkg-btn[aria-current='page'])) {
		border-color: var(--hkg-ink);
		background: var(--hkg-ink);
		color: var(--hkg-paper);
		font-weight: 500;
	}
	@media (hover: hover) {
		:global(:where(.hkg-btn[data-primary]:hover)) {
			background: color-mix(in srgb, var(--hkg-ink) 78%, var(--hkg-paper));
		}
	}
	:global(:where(.hkg-btn[data-primary][data-pressed]:not([data-pressed='false']))) {
		background: color-mix(in srgb, var(--hkg-ink) 70%, var(--hkg-paper));
	}
	:global(:where(.hkg-icon)) {
		min-width: var(--hkg-control);
		padding: 0;
	}
	:global(:where(.hkg-btn:disabled, .hkg-btn[aria-disabled='true'], .hkg-btn[data-disabled])) {
		opacity: 0.4;
		cursor: default;
	}
	:global(
		:where(.hkg-btn:not([data-plain]):is(:disabled, [aria-disabled='true'], [data-disabled]):hover)
	) {
		background: var(--hkg-paper);
	}
	/* ───── fields ───── */
	:global(:where(.hkg-in, .hkg-select)) {
		box-sizing: border-box;
		height: var(--hkg-control);
		margin: 0;
		padding: 0 0.5rem;
		border: 1px solid color-mix(in srgb, var(--hkg-ink) 18%, var(--hkg-paper));
		border-radius: var(--hkg-radius, 6px);
		background: var(--hkg-paper);
		color: var(--hkg-ink);
		font: inherit;
		font-size: 0.875rem;
		font-weight: normal;
		line-height: 1.43;
		transition: border-color 100ms;
	}
	:global(:where(textarea.hkg-in)) {
		height: auto;
		min-height: 4rem;
		padding-block: 0.375rem;
		resize: vertical;
	}
	:global(:where(.hkg-in)) {
		width: 100%;
		min-width: 0;
	}
	:global(:where(.hkg-in)::placeholder) {
		color: color-mix(in srgb, var(--hkg-ink) 62%, var(--hkg-paper));
		opacity: 1;
	}
	:global(:where(.hkg-in:focus, .hkg-in:focus-within)) {
		border-color: var(--hkg-ink);
		outline: none;
	}
	:global(:where(.hkg-in[aria-invalid='true'])) {
		border-color: light-dark(#b3261e, #ffb4ab);
	}
	:global(:where(.hkg-search)) {
		position: relative;
		display: flex;
		align-items: center;
		min-width: 0;
	}
	:global(:where(.hkg-search > input)) {
		padding-inline-end: 1.75rem;
	}
	/* Our own clear button: the one of the browser is different in each, and some paint it blue. */
	:global(:where(.hkg-search > input)::-webkit-search-cancel-button) {
		display: none;
	}
	:global(:where(.hkg-search-clear)) {
		position: absolute;
		inset-inline-end: 0.25rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.5rem;
		height: 1.5rem;
		margin: 0;
		padding: 0;
		border: 0;
		background: none;
		color: color-mix(in srgb, var(--hkg-ink) 62%, var(--hkg-paper));
		cursor: pointer;
	}
	:global(:where(.hkg-search[data-empty='true']) > :where(.hkg-search-clear)) {
		display: none;
	}
	:global(:where(.hkg-select)) {
		display: inline-flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		min-width: 0;
		cursor: pointer;
		text-align: start;
	}
	:global(:where(.hkg-select.hkg-grow)) {
		width: 100%;
	}
	:global(:where(.hkg-select > span)) {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	:global(:where(.hkg-select > .hkg-ico)) {
		color: color-mix(in srgb, var(--hkg-ink) 62%, var(--hkg-paper));
	}
	:global(:where(.hkg-select[aria-expanded='true'] > .hkg-ico)) {
		rotate: 180deg;
	}
	/* ───── the rows of a list and of a menu ───── */
	:global(:where(.hkg-option, .hkg-item)) {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		box-sizing: border-box;
		min-height: 1.875rem;
		padding: 0.25rem 0.5rem;
		border-radius: var(--hkg-radius, 5px);
		outline: none;
		cursor: default;
		-webkit-user-select: none;
		user-select: none;
	}
	:global(:where(.hkg-option > .hkg-mark)) {
		margin-inline-start: auto;
	}
	:global(
		:where(
			.hkg-option:is([data-highlighted], [data-focused='true'], [data-focus-visible='true']),
			.hkg-item:is([data-highlighted], :focus-visible)
		)
	) {
		background: color-mix(in srgb, var(--hkg-ink) 5%, var(--hkg-paper));
	}
	:global(:where(.hkg-option, .hkg-item):is([data-disabled], [aria-disabled='true'])) {
		opacity: 0.4;
		cursor: default;
	}
	:global(:where(.hkg-grow)) {
		flex: 1;
		min-width: 0;
	}
	:global(:where(.hkg-mark)) {
		display: inline-flex;
		flex: none;
		justify-content: center;
		width: 1rem;
	}
	:global(:where(.hkg-more)) {
		display: inline-flex;
		flex: none;
		margin-inline-start: auto;
		color: color-mix(in srgb, var(--hkg-ink) 62%, var(--hkg-paper));
	}
	:global(:where(.hkg-line)) {
		flex: none;
		height: 1px;
		margin: 0.25rem 0;
		background: color-mix(in srgb, var(--hkg-ink) 11%, var(--hkg-paper));
	}
	:global(:where(.hkg-none)) {
		margin: 0;
		padding: 0.25rem 0.5rem;
		color: color-mix(in srgb, var(--hkg-ink) 62%, var(--hkg-paper));
	}
	/* ───── a checkbox and a switch ───── */
	:global(:where(.hkg-box)) {
		display: inline-flex;
		flex: none;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		width: 1rem;
		height: 1rem;
		margin: 0;
		padding: 0;
		border: 1px solid color-mix(in srgb, var(--hkg-ink) 60%, var(--hkg-paper));
		border-radius: var(--hkg-radius, 3px);
		background: var(--hkg-paper);
		color: var(--hkg-paper);
		cursor: pointer;
	}
	:global(:where(.hkg-box > .hkg-ico)) {
		width: 0.75rem;
		height: 0.75rem;
		stroke-width: 2.5;
	}
	:global(
		:where(
			.hkg-box:is([aria-checked='true'], [aria-checked='mixed'], [data-on]),
			[role='option'][aria-selected='true'] > .hkg-box
		)
	) {
		border-color: var(--hkg-ink);
		background: var(--hkg-ink);
	}
	:global(:where([role='option']:not([aria-selected='true']) > .hkg-box > svg)) {
		visibility: hidden;
	}
	:global(:where(.hkg-box:disabled, .hkg-box[data-disabled='true'])) {
		opacity: 0.4;
		cursor: default;
	}
	:global(:where(.hkg-switch)) {
		display: inline-flex;
		flex: none;
		align-items: center;
		box-sizing: border-box;
		width: 1.875rem;
		height: 1.125rem;
		margin: 0;
		padding: 1px;
		border: 1px solid transparent;
		border-radius: var(--hkg-radius, 999px);
		background: color-mix(in srgb, var(--hkg-ink) 60%, var(--hkg-paper));
		cursor: pointer;
		transition: background-color 100ms;
	}
	:global(:where(.hkg-switch[aria-checked='true'])) {
		background: var(--hkg-ink);
	}
	:global(:where(.hkg-thumb)) {
		display: block;
		width: 0.875rem;
		height: 0.875rem;
		border-radius: var(--hkg-radius, 999px);
		background: var(--hkg-paper);
		transition: translate 150ms cubic-bezier(0.23, 1, 0.32, 1);
	}
	:global(:where(.hkg-switch[aria-checked='true'] > .hkg-thumb)) {
		translate: 0.75rem;
	}
	:global(:where(.hkg-switch[aria-checked='true'] > .hkg-thumb:dir(rtl))) {
		translate: -0.75rem;
	}
	:global(:where(.hkg-check)) {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 1.75rem;
		cursor: pointer;
	}
	/* ───── one of a few: two or three buttons in one track ───── */
	:global(:where(.hkg-segments)) {
		display: flex;
		gap: 0.25rem;
		box-sizing: border-box;
		padding: 2px;
		border: 1px solid color-mix(in srgb, var(--hkg-ink) 11%, var(--hkg-paper));
		border-radius: var(--hkg-radius, 7px);
		background: color-mix(in srgb, var(--hkg-ink) 4%, var(--hkg-paper));
	}
	:global(:where(.hkg-segment)) {
		flex: 1;
		box-sizing: border-box;
		min-height: calc(var(--hkg-control) - 0.375rem);
		margin: 0;
		padding: 0 0.75rem;
		border: 0;
		border-radius: var(--hkg-radius, 5px);
		background: none;
		color: color-mix(in srgb, var(--hkg-ink) 70%, var(--hkg-paper));
		font: inherit;
		font-size: 0.875rem;
		font-weight: 500;
		white-space: nowrap;
		cursor: pointer;
	}
	:global(:where(.hkg-segment[aria-pressed='true'])) {
		background: var(--hkg-paper);
		color: var(--hkg-ink);
		box-shadow:
			0 1px 3px 0 rgb(0 0 0 / 0.1),
			0 1px 2px -1px rgb(0 0 0 / 0.1);
	}
	/* ───── the parts of a form ───── */
	:global(:where(.hkg-row)) {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}
	:global(:where(.hkg-row > .hkg-grow)) {
		flex: 1 1 6rem;
	}
	/* The root of a select or of a date field is a box around the control: it grows with it. */
	:global(:where(.hkg-row > :has(> .hkg-grow))) {
		flex: 1 1 6rem;
		min-width: 0;
	}
	:global(:where(.hkg-row > * > .hkg-grow)) {
		box-sizing: border-box;
		width: 100%;
	}
	:global(:where(.hkg-end)) {
		justify-content: flex-end;
	}
	:global(:where(.hkg-form)) {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		margin: 0;
	}
	:global(:where(.hkg-field)) {
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
		min-width: 0;
	}
	:global(:where(.hkg-field > .hkg-select)),
	:global(:where(.hkg-field > * > .hkg-select)) {
		width: 100%;
	}
	:global(:where(.hkg-name, .hkg-field > label)) {
		font-size: 0.875rem;
		font-weight: 500;
	}
	:global(:where(.hkg-hint)) {
		margin: 0;
		color: color-mix(in srgb, var(--hkg-ink) 62%, var(--hkg-paper));
		font-size: 0.75rem;
	}
	:global(:where(.hkg-error)) {
		color: light-dark(#b3261e, #ffb4ab);
	}
	/* The buttons at the end of a panel stay in sight while its content scrolls. */
	:global(:where(.hkg-panel-body > .hkg-end:last-child)) {
		position: sticky;
		bottom: -1rem;
		margin-block-end: -1rem;
		padding-block: 0.5rem 1rem;
		background: var(--hkg-paper);
	}
	:global(:where(.hkg-tip)) {
		max-width: min(20rem, 90vw);
		padding: 0.375rem 0.625rem;
		white-space: pre-line;
		overflow-wrap: anywhere;
	}
	/* ───── a menu in a sheet ───── */
	/* The items of a menu go from one side of the sheet to the other. */
	:global(:where(.hkg-sheet-body:has(> .hkg-menu))) {
		padding-inline: 0;
	}
	:global(:where(.hkg-sheet .hkg-menu)) {
		width: 100%;
		max-width: none;
		max-height: none;
		padding: 0;
		border: 0;
		border-radius: 0;
		box-shadow: none;
	}
	:global(:where(.hkg-sheet .hkg-item)) {
		min-height: 2.75rem;
		padding-inline: 1rem;
		border-radius: 0;
		font-size: 1rem;
	}
	/* ───── the focus ───── */
	:global(
		:where(
			.hkg-btn,
			.hkg-select,
			.hkg-box,
			.hkg-switch,
			.hkg-segment,
			.hkg-search-clear
		):focus-visible
	) {
		outline: 2px solid var(--hkg-accent, Highlight);
		outline-offset: 2px;
	}
	/* ───── a finger ───── */
	@media (pointer: coarse) {
		:global(:where(.hkg-btn, .hkg-in:not(textarea), .hkg-select)) {
			height: var(--hkg-touch);
		}
		:global(:where(.hkg-icon)) {
			min-width: var(--hkg-touch);
		}
		:global(:where(.hkg-segment)) {
			min-height: calc(var(--hkg-touch) - 0.375rem);
		}
		:global(:where(.hkg-option, .hkg-item, .hkg-check)) {
			min-height: var(--hkg-touch);
		}
		:global(:where(.hkg-sheet .hkg-item)) {
			min-height: 2.75rem;
		}
		/* A field with a smaller text makes some phones zoom the page. */
		:global(:where(input.hkg-in, textarea.hkg-in)) {
			font-size: 16px;
		}
		:global(:where(.hkg-box, .hkg-switch)) {
			position: relative;
		}
		/* The small boxes get a target of a finger. */
		:global(:where(button.hkg-box, button.hkg-switch)::after) {
			content: '';
			position: absolute;
			inset: -0.625rem;
		}
	}
	/* ───── forced colors ───── */
	@media (forced-colors: active) {
		:global(
			:where(
				.hkg-option:is([data-highlighted], [data-focused='true'], [data-focus-visible='true']),
				.hkg-item:is([data-highlighted], :focus-visible),
				.hkg-btn:is([data-primary], [aria-current='page']),
				.hkg-segment[aria-pressed='true'],
				.hkg-switch[aria-checked='true']
			)
		) {
			forced-color-adjust: none;
			border-color: Highlight;
			background: Highlight;
			color: HighlightText;
		}
		:global(
			:where(
				.hkg-box:is([aria-checked='true'], [aria-checked='mixed'], [data-on]),
				[role='option'][aria-selected='true'] > .hkg-box
			)
		) {
			forced-color-adjust: none;
			border-color: Highlight;
			background: Highlight;
			color: HighlightText;
		}
		:global(:where(.hkg-btn:is([aria-pressed='true'], [data-active]))) {
			outline: 2px solid Highlight;
		}
		:global(:where(.hkg-switch[aria-checked='false'] > .hkg-thumb)) {
			background: ButtonText;
		}
	}
</style>
