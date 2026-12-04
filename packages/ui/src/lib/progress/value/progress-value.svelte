<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import { hostContent, type ContentHost } from '../../primitives/content-host.svelte.js';
	import type { ProgressContext } from '../root/context.js';
	import { ProgressPart, PART_PROPS } from '../root/part.js';
	import type { ProgressValueState } from '../types.js';

	const OWN_PROPS = new Set<string | symbol>([...PART_PROPS, 'aria-hidden', 'data-progress-value']);

	/** The part, and the state that its children get. */
	class ValuePart extends ProgressPart implements ProgressValueState {
		readonly #fallback: Snippet<[ValuePart]>;

		constructor(
			props: Record<string | symbol, unknown>,
			progress: ProgressContext,
			fallback: Snippet<[ValuePart]>
		) {
			super(props, progress, OWN_PROPS);
			this.#fallback = fallback;
		}

		override get content() {
			return (this.props.children ?? this.#fallback) as ContentHost['content'];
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
</script>

<script lang="ts">
	import { ssr } from '../../internal/environment.js';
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
	const part = new ValuePart(props, useProgressContext('Progress.Value'), formattedText);

	const render = ssr ? serverValue : clientValue;
</script>

{#snippet formattedText(part: ValuePart)}{part.formattedValue}{/snippet}

{#snippet clientValue(part: ValuePart)}
	<span aria-hidden="true" data-progress-value={part.sync}>{@render hostContent(part)}</span>
{/snippet}

{#snippet serverValue(part: ValuePart)}
	<span {...part.serverAttributes} aria-hidden="true" data-progress-value="true">
		{@render (part.content as Snippet<[ValuePart]>)(part)}
	</span>
{/snippet}

{@render render(part)}
