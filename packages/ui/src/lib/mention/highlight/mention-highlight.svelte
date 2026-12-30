<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { untrack, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { trackDirection } from '../../internal/rtl.js';
	import { useMentionContext } from '../root/context.js';
	import { splitMentionText } from '../core/ranges.js';
	import { MIRROR_PROPERTIES, padForScrollbar } from '../core/caret.js';
	import type { MentionRange } from '../core/markup.js';

	/**
	 * Mention.Highlight - a copy of the text of the field, with an element around each token. Put
	 * it behind a field with a transparent background, in the same place: the tokens then show
	 * through the field. It follows the scroll of the field, and screen readers do not read it.
	 */
	type MentionHighlightProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
		/** Makes a token. It gets the range and the text. The default is a `span`. */
		token?: Snippet<[MentionRange, string]>;
		/**
		 * Copies the text layout of the field to the layer: the font, the padding, the border widths,
		 * the line height and the wrap. It also copies the size of the field.
		 * @default true
		 */
		syncStyles?: boolean;
		/**
		 * Says that the classes of the layer already give it the text styles and the size of the
		 * field. The server HTML then shows the layer, and the tokens are in their place before the
		 * script runs. The copy of `syncStyles` runs as usual.
		 * @default false
		 */
		matchesField?: boolean;
		/** The highlight element. */
		element?: HTMLDivElement | null;
	};

	let {
		token,
		syncStyles = true,
		matchesField = false,
		element = $bindable(),
		...restProps
	}: MentionHighlightProps = $props();

	const ctx = useMentionContext('Mention.Highlight');
	const field = $derived(ctx.textField);
	const parts = $derived(field ? splitMentionText(field.text, field.ranges) : []);
	const isInput = $derived(field?.element?.nodeName === 'INPUT');

	// A server does not come back to a layer that it wrote before the field: see `Mention.Root`.
	if (!browser) {
		untrack(() => {
			if ((matchesField || !syncStyles) && !ctx.textField) ctx.awaitTextField?.();
		});
	}

	let layer = $state<HTMLDivElement | null>(null);

	$effect(() => {
		element = layer;
	});

	function copyStyles(source: HTMLInputElement | HTMLTextAreaElement, target: HTMLDivElement) {
		const computed = getComputedStyle(source);
		const style = target.style;
		for (const property of MIRROR_PROPERTIES) {
			if (property === 'overflowX' || property === 'overflowY') continue;
			style[property] = computed[property];
		}
		style.borderColor = 'transparent';
		style.overflow = 'hidden';
		// The room of a gutter of the field comes as padding below: a gutter of the layer's own, from
		// the classes of the field, would take it two times.
		style.scrollbarGutter = 'auto';
		style.whiteSpace = source.nodeName === 'INPUT' ? 'pre' : 'pre-wrap';
		if (source.nodeName !== 'INPUT' && computed.overflowWrap === 'normal') {
			style.overflowWrap = 'break-word';
		}
		style.boxSizing = 'border-box';
		style.width = `${source.offsetWidth}px`;
		style.height = `${source.offsetHeight}px`;
		padForScrollbar(source, computed, style);
	}

	$effect(() => {
		const source = field?.element;
		const target = layer;
		if (!source || !target) return;
		// A change of `dir` resizes nothing, but the layer must copy it.
		trackDirection();
		const sync = () => {
			target.scrollTop = source.scrollTop;
			target.scrollLeft = source.scrollLeft;
		};
		if (syncStyles) copyStyles(source, target);
		sync();
		source.addEventListener('scroll', sync, { passive: true });
		let observer: ResizeObserver | undefined;
		if (syncStyles && typeof ResizeObserver !== 'undefined') {
			observer = new ResizeObserver(() => {
				copyStyles(source, target);
				sync();
			});
			observer.observe(source);
		}
		return () => {
			source.removeEventListener('scroll', sync);
			observer?.disconnect();
		};
	});

	// A new text can change the scroll of the field: the browser keeps the caret in view.
	$effect(() => {
		void parts;
		const source = field?.element;
		if (!source || !layer) return;
		layer.scrollTop = source.scrollTop;
		layer.scrollLeft = source.scrollLeft;
	});
</script>

<!-- Hidden in the server HTML, unless it matches the field or has its own styles: else the tokens are
     not in their place before the first copy of the styles. A layer that matches also gets there what
     the copy writes with no measure of the field.
     No space between the blocks: a space there would be text in the layer. -->
<div
	bind:this={layer}
	aria-hidden="true"
	data-mention-highlight=""
	{...restProps}
	style:visibility={browser || !syncStyles || matchesField ? undefined : 'hidden'}
	style:border-color={matchesField ? 'transparent' : undefined}
	style:overflow={matchesField ? 'hidden' : undefined}
	style:overflow-wrap={matchesField ? 'break-word' : undefined}
	style:white-space={matchesField ? (field?.multiline === false ? 'pre' : 'pre-wrap') : undefined}
>
	{#each parts as part (part.start)}{#if part.type === 'text'}{part.text}{:else if token}{@render token(
				part.range,
				part.text
			)}{:else}<span data-mention-token="" data-trigger={part.range.token.trigger}>{part.text}</span
			>{/if}{/each}{#if !isInput}&#8203;{/if}
</div>
