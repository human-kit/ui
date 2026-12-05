<script lang="ts" module>
	import { serverSpan } from '../../primitives/server-element.svelte';
	import { untrack } from 'svelte';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import type { ProgressContext } from '../root/context.js';
	import { ProgressPart, PART_PROPS } from '../root/part.js';

	const OWN_PROPS = new Set<string | symbol>([...PART_PROPS, 'id', 'data-progress-label']);

	// Registered during setup, so the bar has its name on its first render; `connect(null)`
	// unregisters it, and `attributes` follows a new id.
	class LabelPart extends ProgressPart {
		readonly #generatedId: string;
		#registeredId = '';
		#unregister: (() => void) | null = null;

		constructor(props: Record<string | symbol, unknown>, progress: ProgressContext, id: string) {
			super(props, progress, OWN_PROPS, { 'data-progress-label': 'true' });
			this.#generatedId = id;
			untrack(() => this.#register(this.#id));
		}

		get #id() {
			return (this.props.id as string | undefined) ?? this.#generatedId;
		}

		#register(id: string) {
			this.#unregister?.();
			this.#registeredId = id;
			this.#unregister = this.progress.registerLabel(id);
		}

		override connect(element: Element | null, from?: Element) {
			super.connect(element, from);
			if (element) {
				if (!this.#unregister) untrack(() => this.#register(this.#id));
			} else if (this.#unregister) {
				this.#unregister();
				this.#unregister = null;
			}
		}

		override get attributes() {
			const attributes = super.attributes;
			const id = this.#id;
			if (this.#unregister && id !== this.#registeredId) untrack(() => this.#register(id));
			attributes.id = id;
			return attributes;
		}
	}
</script>

<script lang="ts">
	import { BROWSER } from 'esm-env';
	import type { ProgressLabelProps } from '../types.js';
	import { useProgressContext } from '../root/context.js';

	/**
	 * Progress.Label — the name of the task.
	 *
	 * It registers its id with the root, which gives it to the progress bar as `aria-labelledby`.
	 * A bare text beside the bar leaves the bar unnamed: a `role="progressbar"` takes its name
	 * from `aria-labelledby` or `aria-label`, never from the text near it. It renders a `<span>`
	 * and not a `<label>`, because a `<label>` names a form control, and a progress bar is none.
	 */
	const generatedId = $props.id();
	const props: ProgressLabelProps = $props();

	// svelte-ignore state_referenced_locally
	const part = new LabelPart(props, useProgressContext('Progress.Label'), generatedId);

	// The root syncs the element of a part that it registered (see `PartRegistry`).
	const render = BROWSER ? (part.registry ? clientLabel : syncedLabel) : serverSpan;
</script>

{#snippet clientLabel(part: LabelPart)}
	<span data-progress-label="true" data-orientation="horizontal" data-progressing="true"
		>{@render hostContent(part)}</span
	>
{/snippet}

{#snippet syncedLabel(part: LabelPart)}
	<span
		data-progress-label="true"
		data-orientation="horizontal"
		data-progressing="true"
		data-sync={part.sync}>{@render hostContent(part)}</span
	>
{/snippet}

{@render render(part)}
