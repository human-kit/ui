<script lang="ts" module>
	import { partContent } from '../../progress/root/part-content.svelte.js';
	import { PART_PROPS } from '../../progress/root/part.js';
	import { serverRest } from '../../primitives/rest-props.svelte.js';
	import { serverSpan } from '../../primitives/server-element.svelte';
	import { MeterPart } from '../root/part.js';
	import type { MeterValueState } from '../types.js';

	const OWN_PROPS = new Set<string | symbol>(PART_PROPS);

	/** The part, and the state that its children get. Without children, `sync` writes the text. */
	class ValuePart extends MeterPart implements MeterValueState {
		override get sync(): undefined {
			void super.sync;
			const element = this.element;
			if (element && !this.props.children) {
				const text = this.formattedValue;
				if (element.textContent !== text) element.textContent = text;
			}
			return undefined;
		}
		get formattedValue() {
			return this.meter.formattedValue;
		}
		get value() {
			return this.meter.value;
		}
		get status() {
			return this.meter.status;
		}
	}

	/** The attributes that the server spreads, as `serverSpan` does. A client build drops it. */
	function serverAttributes(part: ValuePart): Record<string, unknown> {
		return {
			...serverRest(part.props as Record<string, unknown>, part.own),
			...part.attributes,
			...part.fixed
		};
	}
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { useMeterContext } from '../root/context.js';
	import type { MeterValueProps } from '../types.js';

	/**
	 * Meter.Value — the value as text, for the user.
	 *
	 * It is `aria-hidden`: the screen reader already gets the value from the meter.
	 */
	const props: MeterValueProps = $props();

	// svelte-ignore state_referenced_locally
	const part = new ValuePart(
		props.valueOf() as Record<string | symbol, unknown>,
		useMeterContext('Meter.Value'),
		OWN_PROPS,
		{ 'aria-hidden': 'true', 'data-meter-value': 'true' }
	);

	// svelte-ignore state_referenced_locally
	const render = browser ? clientValue : props.children ? serverSpan : serverText;
</script>

{#snippet serverText(part: ValuePart)}
	<span {...serverAttributes(part)}>{part.formattedValue}</span>
{/snippet}

{#snippet clientValue(part: ValuePart)}
	<span
		aria-hidden="true"
		data-meter-value="true"
		data-orientation="horizontal"
		data-status="optimum"
	>
		{@render partContent(part)}
	</span>
{/snippet}

{@render render(part)}
