<script lang="ts" module>
	import { untrack, type Snippet } from 'svelte';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import type { ProgressContext } from '../root/context.js';
	import { ProgressPart, PART_PROPS } from '../root/part.js';

	const OWN_PROPS = new Set<string | symbol>([...PART_PROPS, 'id', 'data-progress-label']);

	/**
	 * A label registers its id with the root during setup, so the bar has its name on its first
	 * render, with no effect of its own: the effect that hands the element to the part
	 * unregisters it, and the template effect that sets the `id` follows a new one.
	 */
	class LabelPart extends ProgressPart {
		readonly #generatedId: string;
		#registeredId = '';
		#unregister: (() => void) | null = null;

		constructor(props: Record<string | symbol, unknown>, progress: ProgressContext, id: string) {
			super(props, progress, OWN_PROPS);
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

		override connect(element: Element | null) {
			super.connect(element);
			if (element) {
				if (!this.#unregister) untrack(() => this.#register(this.#id));
			} else if (this.#unregister) {
				this.#unregister();
				this.#unregister = null;
			}
		}

		// A new id replaces the old one in the name of the bar.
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
	import { ssr } from '../../internal/environment.js';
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

	const render = ssr ? serverLabel : clientLabel;
</script>

{#snippet clientLabel(part: LabelPart)}
	<span data-progress-label={part.sync}>{@render hostContent(part)}</span>
{/snippet}

{#snippet serverLabel(part: LabelPart)}
	<span {...part.serverAttributes} data-progress-label="true">
		{@render (part.content as Snippet | undefined)?.()}
	</span>
{/snippet}

{@render render(part)}
