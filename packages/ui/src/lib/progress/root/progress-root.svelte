<script lang="ts" module>
	import type { Readable } from 'svelte/store';
	import { ssr } from '../../internal/environment.js';
	import { untrack, type Snippet } from 'svelte';
	import { hostContent, type ContentHost } from '../../primitives/content-host.svelte.js';
	import { ProgressPart, PART_PROPS } from './part.js';
	import type { ProgressContext, ProgressOrientation } from './context.js';
	import {
		clampProgressValue,
		formatProgressValue,
		getProgressPercent,
		getProgressStatus,
		normalizeProgressValue
	} from './progress-utils.js';

	// The props that the root renders or handles itself; the others go to the element.
	const OWN_PROPS = new Set<string | symbol>([
		...PART_PROPS,
		'id',
		'value',
		'min',
		'max',
		'format',
		'getValueText',
		'aria-valuetext',
		'aria-labelledby',
		'orientation',
		'element',
		'context',
		'role',
		'aria-valuemin',
		'aria-valuemax',
		'aria-valuenow',
		'data-progress-root'
	]);

	type RootProps = Record<string | symbol, unknown> & {
		value?: number | null;
		min?: number;
		max?: number;
		format?: Intl.NumberFormatOptions;
		getValueText?: (formattedValue: string, value: number | null) => string;
		'aria-valuetext'?: string;
		'aria-labelledby'?: string;
		orientation?: ProgressOrientation;
	};

	/** The locale of the provider, followed until the bar goes away (read once on the server). */
	function followLocale(store: Readable<string | undefined>) {
		let current = $state.raw<string | undefined>();
		const stop = store.subscribe((value) => (current = value));
		if (ssr) stop();
		else $effect(() => stop);
		return {
			get current() {
				return current;
			}
		};
	}

	/**
	 * The state of a progress bar: the context of its parts, and the part state of the root
	 * element. The numbers are getters over the props, not deriveds: each is a clamp and a
	 * compare, cheaper to redo than a derived is to make, and only the formatted text, a call to
	 * `Intl`, is kept until its inputs change.
	 */
	class ProgressState extends ProgressPart implements ProgressContext, ContentHost {
		declare readonly props: RootProps;
		readonly id: string;
		#bind: (element: HTMLElement | null) => void;
		#locale: { readonly current: string | undefined } | undefined = undefined;
		// The ids of the labels. Raw: the array is replaced, never changed in place.
		#labels = $state.raw<string[]>([]);
		// The last formatted text, and what it was made from. `NaN` matches nothing.
		#formatted = '';
		#fromValue: number | null = NaN;
		#fromMin = NaN;
		#fromMax = NaN;
		#fromLocale: string | undefined;
		#fromFormat: Intl.NumberFormatOptions | undefined;

		constructor(
			props: RootProps,
			id: string,
			locale: Readable<string | undefined> | undefined,
			bind: (element: HTMLElement | null) => void
		) {
			super(props, null, OWN_PROPS);
			this.id = id;
			this.#bind = bind;
			// Only under a `LocaleProvider`: a bar without one subscribes to nothing.
			if (locale) this.#locale = followLocale(locale);
		}

		override get attributes() {
			const attributes = super.attributes;
			attributes.id = this.id;
			attributes['aria-labelledby'] = this.labelledBy;
			attributes['aria-valuemin'] = this.min;
			attributes['aria-valuemax'] = this.max;
			attributes['aria-valuenow'] = this.value ?? undefined;
			attributes['aria-valuetext'] = this.valueText;
			return attributes;
		}

		override connect(element: Element | null) {
			super.connect(element);
			this.#bind(element as HTMLElement | null);
		}

		get #raw() {
			return normalizeProgressValue(this.props.value);
		}
		get min() {
			const min = this.props.min;
			return min === undefined ? 0 : min;
		}
		get max() {
			const max = this.props.max;
			return max === undefined ? 100 : max;
		}
		get orientation(): ProgressOrientation {
			return this.props.orientation ?? 'horizontal';
		}
		get value() {
			const raw = this.#raw;
			return raw === null ? null : clampProgressValue(raw, this.min, this.max);
		}
		get percent() {
			const raw = this.#raw;
			return raw === null ? null : getProgressPercent(raw, this.min, this.max);
		}
		get status() {
			return getProgressStatus(this.#raw, this.min, this.max);
		}
		get formattedValue() {
			const value = this.#raw;
			const min = this.min;
			const max = this.max;
			const locale = this.#locale?.current;
			const format = this.props.format;
			if (
				value !== this.#fromValue ||
				min !== this.#fromMin ||
				max !== this.#fromMax ||
				locale !== this.#fromLocale ||
				format !== this.#fromFormat
			) {
				this.#formatted = formatProgressValue(value, min, max, locale, format);
				this.#fromValue = value;
				this.#fromMin = min;
				this.#fromMax = max;
				this.#fromLocale = locale;
				this.#fromFormat = format;
			}
			return this.#formatted;
		}
		get valueText() {
			const value = this.value;
			if (value === null) return undefined;
			const props = this.props;
			if (props['aria-valuetext'] !== undefined) return props['aria-valuetext'];
			if (props.getValueText) return props.getValueText(this.formattedValue, value);
			return this.formattedValue;
		}
		get labelledBy() {
			const labels = this.#labels;
			return this.props['aria-labelledby'] ?? (labels.length > 0 ? labels.join(' ') : undefined);
		}

		// `untrack` because a label registers from an effect too: reading the labels there would
		// make that effect depend on what it writes, and the pair would run without end.
		registerLabel(id: string) {
			untrack(() => {
				this.#labels = [...this.#labels, id];
			});
			return () =>
				untrack(() => {
					this.#labels = this.#labels.filter((candidate) => candidate !== id);
				});
		}
	}
</script>

<script lang="ts">
	import { getLocaleContext } from '../../locale-provider/context.js';
	import type { ProgressRootProps } from '../types.js';
	import { setProgressContext } from './context.js';

	/**
	 * Progress.Root — the status of a task that takes time.
	 *
	 * It is the `role="progressbar"` element, and it holds the numbers for the parts in it. A
	 * screen reader reads its name and its value; it does not read the parts. The value is
	 * `aria-valuenow` with `aria-valuetext`, or nothing at all while the end of the task is not
	 * known: a number for an indeterminate progress would be a lie.
	 */
	const generatedId = $props.id();

	let {
		element = $bindable<HTMLDivElement | null>(null),
		context = $bindable(),
		...props
	}: ProgressRootProps = $props();

	// The id is fixed at creation: the labels and the consumer refer to it.
	// svelte-ignore state_referenced_locally
	const progress = new ProgressState(
		props as RootProps,
		untrack(() => props.id) ?? generatedId,
		getLocaleContext()?.locale,
		(node) => (element = node as HTMLDivElement | null)
	);

	setProgressContext(progress);
	context = progress;

	// The client renders the element without a spread (see `ProgressPart`); the server renders
	// the same attributes with one. A client build drops the server copy.
	const render = ssr ? serverRoot : clientRoot;
</script>

{#snippet clientRoot(state: ProgressState)}
	<div role="progressbar" data-progress-root={state.sync}>{@render hostContent(state)}</div>
{/snippet}

{#snippet serverRoot(state: ProgressState)}
	<div {...state.serverAttributes} role="progressbar" data-progress-root="true">
		{@render (state.content as Snippet | undefined)?.()}
	</div>
{/snippet}

{@render render(progress)}
