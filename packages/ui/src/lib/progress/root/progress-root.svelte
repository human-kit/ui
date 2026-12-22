<script lang="ts" module>
	import { untrack } from 'svelte';
	import type { Readable } from 'svelte/store';
	import { browser } from '../../internal/environment.js';
	import { partContent } from './part-content.svelte.js';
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
		'value',
		'min',
		'max',
		'format',
		'getValueText',
		'orientation',
		'element',
		'context'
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
		if (browser) $effect(() => stop);
		else stop();
		return () => current;
	}

	// The template of the root has the range of a bar without `min` and `max` too.
	const TEMPLATE = { ...TEMPLATE_STATE, 'aria-valuemin': 0, 'aria-valuemax': 100 };

	// The numbers are getters, not deriveds: a clamp is cheaper to redo than a derived to make.
	class ProgressState extends ProgressPart implements ProgressContext, PartRegistry {
		declare readonly props: RootProps;
		readonly id: string;
		#locale: (() => string | undefined) | undefined;
		#labels = $state.raw<string[]>([]);
		// The parts whose elements are in the page; `#partsChanged` tells the template effect.
		readonly #parts = new Set<ElementPart>();
		#partsChanged = $state(0);
		#connected = false;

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

		override connect(element: Element | null, from?: Element) {
			// The id that the server gave can have no label. The first sync writes the right one.
			if (!this.#connected) element?.removeAttribute('aria-labelledby');
			this.#connected = true;
			super.connect(element, from);
		}

		override get templateAttributes() {
			return TEMPLATE;
		}

		override get attributes() {
			const attributes = super.attributes;
			attributes.id = this.id;
			// The server writes the root before its label: it gives the id that the first label takes.
			attributes['aria-labelledby'] =
				this.labelledBy ?? (browser || this.props['aria-label'] ? undefined : `${this.id}-label`);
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

		/** Syncs the root, then the parts (see `PartRegistry`), in the effect of the root. */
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
	import { writeBindable } from '../../primitives/bindable.js';

	/**
	 * Progress.Root — the status of a task that takes time.
	 *
	 * It is the `role="progressbar"` element, and it holds the numbers for the parts in it. A
	 * screen reader reads its name and its value; it does not read the parts. The value is
	 * `aria-valuenow` with `aria-valuetext`, or nothing at all while the end of the task is not
	 * known: a number for an indeterminate progress would be a lie.
	 */
	const generatedId = $props.id();

	// `element` and `context` are named only to declare them bindable. The root never assigns
	// them, so Svelte makes no prop signal for them; `writeBindable` writes the bindings.
	let { element = $bindable(), context = $bindable(), ...props }: ProgressRootProps = $props();

	// The props object itself, not the rest proxy (see `Button.Root`): the root reads every prop
	// from it, and `OWN_PROPS` names the ones that do not go to the element.
	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as RootProps;

	// The id is fixed at creation: the labels and the consumer refer to it.
	const progress = new ProgressState(
		own,
		untrack(() => own.id as string | undefined) ?? generatedId,
		getLocaleContext()?.locale,
		(node) => writeBindable(own, 'element', node)
	);

	setProgressContext(progress);
	writeBindable(own, 'context', progress);

	// The client renders the element without a spread (see `ElementPart`).
	const render = browser ? clientRoot : serverDiv;
</script>

{#snippet clientRoot(state: ProgressState)}
	<div
		role="progressbar"
		data-progress-root="true"
		data-orientation="horizontal"
		data-progressing="true"
		aria-valuemin="0"
		aria-valuemax="100"
	>
		{@render partContent(state)}
	</div>
{/snippet}

{@render render(progress)}
