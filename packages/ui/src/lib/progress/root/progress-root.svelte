<script lang="ts" module>
	import { untrack } from 'svelte';
	import type { Readable } from 'svelte/store';
	import { BROWSER } from 'esm-env';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { serverDiv } from '../../primitives/server-element.svelte';
	import type { ElementPart } from '../../primitives/element-part.js';
	import { ProgressPart, PART_PROPS, TEMPLATE_STATE, type PartRegistry } from './part.js';
	import type { ProgressContext, ProgressOrientation } from './context.js';
	import {
		clampProgressValue,
		formatProgressValue,
		getProgressPercent,
		getProgressStatus,
		normalizeProgressValue
	} from './progress-utils.js';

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

	// Read once on the server; on the client, followed until the bar goes away.
	function followLocale(store: Readable<string | undefined>) {
		let current = $state.raw<string | undefined>();
		const stop = store.subscribe((value) => (current = value));
		if (BROWSER) $effect(() => stop);
		else stop();
		return () => current;
	}

	// The template of the root has the range of a bar without `min` and `max` too.
	const TEMPLATE = Object.freeze({ ...TEMPLATE_STATE, 'aria-valuemin': 0, 'aria-valuemax': 100 });

	// The numbers are getters, not deriveds: a clamp is cheaper to redo than a derived to make.
	class ProgressState extends ProgressPart implements ProgressContext, PartRegistry {
		declare readonly props: RootProps;
		readonly id: string;
		#locale: (() => string | undefined) | undefined;
		#labels = $state.raw<string[]>([]);
		// The parts whose elements are in the page; `#partsChanged` tells the template effect.
		readonly #parts = new Set<ElementPart>();
		#partsChanged = $state(0);

		constructor(
			props: RootProps,
			id: string,
			locale: Readable<string | undefined> | undefined,
			bind: (element: HTMLElement | null) => void
		) {
			super(props, null, OWN_PROPS, { role: 'progressbar', 'data-progress-root': 'true' }, bind);
			this.id = id;
			this.#locale = locale && followLocale(locale);
		}

		override get templateAttributes() {
			return TEMPLATE;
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

		get #raw() {
			return normalizeProgressValue(this.props.value);
		}
		get min() {
			return this.props.min ?? 0;
		}
		get max() {
			return this.props.max ?? 100;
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
			const props = this.props;
			return formatProgressValue(this.#raw, this.min, this.max, this.#locale?.(), props.format);
		}
		get valueText() {
			const value = this.value;
			if (value === null) return undefined;
			const props = this.props;
			if (props['aria-valuetext'] !== undefined) return props['aria-valuetext'];
			const text = this.formattedValue;
			return props.getValueText ? props.getValueText(text, value) : text;
		}
		get labelledBy() {
			const labels = this.#labels;
			return this.props['aria-labelledby'] ?? (labels.length > 0 ? labels.join(' ') : undefined);
		}

		/** Syncs the root, then the parts (see `PartRegistry`), in the template effect of the root. */
		override get sync(): undefined {
			void super.sync;
			void this.#partsChanged;
			for (const part of this.#parts) void part.sync;
			return undefined;
		}

		registerPart(part: ElementPart) {
			if (this.#parts.has(part)) return;
			this.#parts.add(part);
			this.#partsChanged++;
		}
		unregisterPart(part: ElementPart) {
			if (this.#parts.delete(part)) this.#partsChanged++;
		}

		// `untrack`: a label that registers from an effect must not depend on what it writes.
		registerLabel(id: string) {
			untrack(() => (this.#labels = [...this.#labels, id]));
			return () => untrack(() => (this.#labels = this.#labels.filter((other) => other !== id)));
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

	// The client renders the element without a spread (see `ElementPart`).
	const render = BROWSER ? clientRoot : serverDiv;
</script>

{#snippet clientRoot(state: ProgressState)}
	<div
		role="progressbar"
		data-progress-root="true"
		data-orientation="horizontal"
		data-progressing="true"
		aria-valuemin="0"
		aria-valuemax="100"
		data-sync={state.sync}
	>
		{@render hostContent(state)}
	</div>
{/snippet}

{@render render(progress)}
