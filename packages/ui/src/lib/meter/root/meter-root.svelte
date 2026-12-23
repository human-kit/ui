<script lang="ts" module>
	import { untrack } from 'svelte';
	import { fromStore, type Readable } from 'svelte/store';
	import { browser } from '../../internal/environment.js';
	import { partContent } from '../../progress/root/part-content.svelte.js';
	import { PART_PROPS, type PartRegistry } from '../../progress/root/part.js';
	import {
		clampProgressValue,
		formatProgressValue,
		getProgressPercent
	} from '../../progress/root/progress-utils.js';
	import type { ElementPart } from '../../primitives/element-part.js';
	import { serverDiv } from '../../primitives/server-element.svelte';
	import type { MeterRootProps } from '../types.js';
	import type { MeterContext } from './context.js';
	import { getMeterStatus } from './meter-utils.js';
	import { MeterPart, TEMPLATE_STATE } from './part.js';

	const OWN_PROPS = new Set<string | symbol>([
		...PART_PROPS,
		'value',
		'min',
		'max',
		'low',
		'high',
		'optimum',
		'format',
		'getValueText',
		'orientation',
		'element',
		'context'
	]);

	const TEMPLATE = {
		...TEMPLATE_STATE,
		'aria-valuemin': 0,
		'aria-valuemax': 100,
		'aria-valuenow': 0
	};

	// The numbers are getters, not deriveds: a clamp is cheaper to redo than a derived to make.
	class MeterState extends MeterPart implements MeterContext, PartRegistry {
		declare readonly props: MeterRootProps & Record<string | symbol, unknown>;
		readonly id: string;
		readonly #locale: { readonly current: string | undefined } | undefined;
		#labels = $state.raw<string[]>([]);
		// The parts whose elements are in the page; `#partsChanged` tells the template effect.
		readonly #parts = new Set<ElementPart>();
		#partsChanged = $state(0);

		constructor(
			props: Record<string | symbol, unknown>,
			id: string,
			locale: Readable<string | undefined> | undefined,
			bind: (element: HTMLElement | null) => void
		) {
			super(props, null, OWN_PROPS, { role: 'meter', 'data-meter-root': 'true' }, bind);
			this.id = id;
			this.#locale = locale && fromStore(locale);
		}

		/** The position in the range, for the CSS of the root and of everything in it. */
		override get baseStyle() {
			return `--meter-percent: ${this.percent}%;`;
		}

		override get templateAttributes() {
			return TEMPLATE;
		}

		override get attributes() {
			return {
				...super.attributes,
				id: this.id,
				'aria-labelledby': this.labelledBy ?? this.#serverLabel,
				'aria-valuemin': this.min,
				'aria-valuemax': this.max,
				'aria-valuenow': this.value,
				'aria-valuetext': this.valueText
			};
		}

		get min() {
			return this.props.min ?? 0;
		}
		get max() {
			return this.props.max ?? 100;
		}
		get orientation() {
			return this.props.orientation ?? 'horizontal';
		}
		get value() {
			const { value } = this.props;
			// A meter always has a number. Anything else is the start of the range.
			return clampProgressValue(Number.isFinite(value) ? value : this.min, this.min, this.max);
		}
		get percent() {
			return getProgressPercent(this.value, this.min, this.max);
		}
		get status() {
			const { low, high, optimum } = this.props;
			// Without any of them, no part of the range is better than another one.
			if (low == null && high == null && optimum == null) return undefined;
			return getMeterStatus(this.value, this.min, this.max, low, high, optimum);
		}
		get formattedValue() {
			const { value, min, max } = this;
			return formatProgressValue(value, min, max, this.#locale?.current, this.props.format);
		}
		get valueText() {
			const { getValueText, 'aria-valuetext': text } = this.props;
			if (typeof text === 'string') return text;
			const formatted = this.formattedValue;
			return getValueText ? getValueText(formatted, this.value, this.status) : formatted;
		}
		/**
		 * The server writes the root before the label registers. It writes the id that the first
		 * label takes, thus the meter has its name before hydration too.
		 */
		get #serverLabel() {
			return browser || this.props['aria-label'] ? undefined : `${this.id}-label`;
		}
		get labelledBy() {
			return this.props['aria-labelledby'] ?? (this.#labels.join(' ') || undefined);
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
	import { writeBindable } from '../../primitives/bindable.js';
	import { setMeterContext } from './context.js';

	/**
	 * Meter.Root — a value in a known range, such as the disk in use.
	 *
	 * It is the `role="meter"` element, and it holds the numbers for the parts in it. A screen
	 * reader reads its name and its value; it does not read the parts.
	 */
	const generatedId = $props.id();

	// `element` and `context` are named only to declare them bindable (see `Progress.Root`).
	let { element = $bindable(), context = $bindable(), ...props }: MeterRootProps = $props();

	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as Record<string | symbol, unknown>;

	// The id is fixed at creation: the labels and the consumer refer to it.
	const meter = new MeterState(
		own,
		untrack(() => own.id as string | undefined) ?? generatedId,
		getLocaleContext()?.locale,
		(node) => writeBindable(own, 'element', node)
	);

	setMeterContext(meter);
	writeBindable(own, 'context', meter);
	// On the server the props are a copy: only an assignment reaches the parent.
	if (!browser) context = meter;

	const render = browser ? clientRoot : serverDiv;
</script>

{#snippet clientRoot(meter: MeterState)}
	<div
		role="meter"
		data-meter-root="true"
		data-orientation="horizontal"
		data-status="optimum"
		aria-valuemin="0"
		aria-valuemax="100"
		aria-valuenow="0"
	>
		{@render partContent(meter)}
	</div>
{/snippet}

{@render render(meter)}
