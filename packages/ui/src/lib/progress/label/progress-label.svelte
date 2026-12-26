<script lang="ts" module>
	import { serverSpan } from '../../primitives/server-element.svelte';
	import { untrack } from 'svelte';
	import { partContent } from '../root/part-content.svelte.js';
	import type { ProgressContext } from '../root/context.js';
	import { ProgressPart, PART_PROPS } from '../root/part.js';

	const OWN_PROPS = new Set<string | symbol>(PART_PROPS);

	// Registered during setup, so the bar has its name on its first render; `connect(null)`
	// unregisters it, and `attributes` follows a new id. The root untracks what it writes.
	class LabelPart extends ProgressPart {
		#generatedId = '';
		#id = '';
		#unregister: (() => void) | null = null;

		constructor(props: Record<string | symbol, unknown>, progress: ProgressContext, id: string) {
			super(props, progress, OWN_PROPS, { 'data-progress-label': 'true' });
			untrack(() => {
				// The first label takes the id that the server gave to the bar (see `Progress.Root`).
				this.#generatedId = progress.labelledBy ? id : `${progress.id}-label`;
				this.#register();
			});
		}

		/** Registers the id of the label, again when it changed, and returns it. */
		#register() {
			const id = (this.props.id as string | undefined) ?? this.#generatedId;
			if (!this.#unregister || id !== this.#id) {
				this.#unregister?.();
				this.#id = id;
				this.#unregister = this.progress.registerLabel(id);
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
			const attributes = super.attributes;
			attributes.id = this.#unregister ? this.#register() : this.#id;
			return attributes;
		}
	}
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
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
	const part = new LabelPart(
		props.valueOf() as Record<string | symbol, unknown>,
		useProgressContext('Progress.Label'),
		generatedId
	);

	const render = browser ? clientLabel : serverSpan;
</script>

{#snippet clientLabel(part: LabelPart)}
	<span data-progress-label="true" data-orientation="horizontal" data-progressing="true"
		>{@render partContent(part)}</span
	>
{/snippet}

{@render render(part)}
