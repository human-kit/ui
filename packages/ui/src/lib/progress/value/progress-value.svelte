<script lang="ts" module>
	import { serverSpan } from '../../primitives/server-element.svelte';
	import { serverRest } from '../../primitives/rest-props.svelte.js';
	import { partContent } from '../root/part-content.svelte.js';
	import type { ProgressContext } from '../root/context.js';
	import { ProgressPart, PART_PROPS } from '../root/part.js';
	import type { ProgressValueState } from '../types.js';

	const OWN_PROPS = new Set<string | symbol>([...PART_PROPS, 'aria-hidden', 'data-progress-value']);

	/**
	 * The part, and the state that its children get.
	 *
	 * Without children, the client writes the text itself from `sync`: a snippet for it was a
	 * text node and an effect more per bar. The server renders the text as the only child of the
	 * element (see `serverText`), which is where hydration finds it.
	 */
	class ValuePart extends ProgressPart implements ProgressValueState {
		constructor(props: Record<string | symbol, unknown>, progress: ProgressContext) {
			super(props, progress, OWN_PROPS, {
				'aria-hidden': 'true',
				'data-progress-value': 'true'
			});
		}

		override get sync(): undefined {
			void super.sync;
			const element = this.element;
			// Children replace the text; `hostContent` empties the element when they come.
			if (element && !this.props.children) {
				const text = this.progress.formattedValue;
				if (element.textContent !== text) element.textContent = text;
			}
			return undefined;
		}
		get formattedValue() {
			return this.progress.formattedValue;
		}
		get value() {
			return this.progress.value;
		}
		get status() {
			return this.progress.status;
		}
	}

	/** The attributes that the server spreads, as `serverSpan` does. A function, so that a client
	 * build drops it with the server snippet. */
	function serverAttributes(part: ValuePart): Record<string, unknown> {
		return {
			...serverRest(part.props as Record<string, unknown>, part.own),
			...part.attributes,
			...part.fixed
		};
	}
</script>

<script lang="ts">
	import { BROWSER } from 'esm-env';
	import type { ProgressValueProps } from '../types.js';
	import { useProgressContext } from '../root/context.js';

	/**
	 * Progress.Value — the value as text, for the user.
	 *
	 * It is `aria-hidden`: the screen reader already gets the value from the progress bar, thus a
	 * second copy would read twice. Give it children to shape the text; without them, it shows
	 * the formatted value, and nothing while the progress is indeterminate.
	 */
	const props: ProgressValueProps = $props();

	// svelte-ignore state_referenced_locally
	const part = new ValuePart(
		props.valueOf() as Record<string | symbol, unknown>,
		useProgressContext('Progress.Value')
	);

	// svelte-ignore state_referenced_locally
	const render = BROWSER ? clientValue : props.children ? serverSpan : serverText;
</script>

<!-- The text alone in the element: on the client, `hostContent` takes it as its anchor. -->
{#snippet serverText(part: ValuePart)}
	<span {...serverAttributes(part)}>{part.formattedValue}</span>
{/snippet}

{#snippet clientValue(part: ValuePart)}
	<span
		aria-hidden="true"
		data-progress-value="true"
		data-orientation="horizontal"
		data-progressing="true">{@render partContent(part)}</span
	>
{/snippet}

{@render render(part)}
