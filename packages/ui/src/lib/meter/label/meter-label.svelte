<script lang="ts" module>
	import { untrack } from 'svelte';
	import { partContent } from '../../progress/root/part-content.svelte.js';
	import { PART_PROPS } from '../../progress/root/part.js';
	import { serverSpan } from '../../primitives/server-element.svelte';
	import type { MeterContext } from '../root/context.js';
	import { MeterPart } from '../root/part.js';

	const OWN_PROPS = new Set<string | symbol>(PART_PROPS);

	// Registered during setup, so the meter has its name on its first render; `connect(null)`
	// unregisters it, and `attributes` follows a new id.
	class LabelPart extends MeterPart {
		#generatedId = '';
		#id = '';
		#unregister: (() => void) | null = null;

		constructor(props: Record<string | symbol, unknown>, meter: MeterContext, id: string) {
			super(props, meter, OWN_PROPS, { 'data-meter-label': 'true' });
			untrack(() => {
				// The first label takes the id that the server gave to the meter (see `Meter.Root`).
				this.#generatedId = meter.labelledBy ? id : `${meter.id}-label`;
				this.#register();
			});
		}

		#register() {
			const id = (this.props.id as string | undefined) ?? this.#generatedId;
			if (!this.#unregister || id !== this.#id) {
				this.#unregister?.();
				this.#id = id;
				this.#unregister = this.meter.registerLabel(id);
			}
			return id;
		}

		override connect(element: Element | null, from?: Element) {
			super.connect(element, from);
			if (element) this.#register();
			else {
				this.#unregister?.();
				this.#unregister = null;
			}
		}

		override get attributes() {
			return { ...super.attributes, id: this.#unregister ? this.#register() : this.#id };
		}
	}
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { useMeterContext } from '../root/context.js';
	import type { MeterLabelProps } from '../types.js';

	/**
	 * Meter.Label — the name of the measurement.
	 *
	 * It gives its id to the meter as `aria-labelledby`. It renders a `<span>` and not a
	 * `<label>`: a `<label>` names a form control, and this meter is not one.
	 */
	const generatedId = $props.id();
	const props: MeterLabelProps = $props();

	// svelte-ignore state_referenced_locally
	const part = new LabelPart(
		props.valueOf() as Record<string | symbol, unknown>,
		useMeterContext('Meter.Label'),
		generatedId
	);
	const render = browser ? clientLabel : serverSpan;
</script>

{#snippet clientLabel(part: LabelPart)}
	<span data-meter-label="true" data-orientation="horizontal" data-status="optimum"
		>{@render partContent(part)}</span
	>
{/snippet}

{@render render(part)}
