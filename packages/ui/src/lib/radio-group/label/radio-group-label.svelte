<script lang="ts" module>
	import { untrack, type Snippet } from 'svelte';
	import { PlainPart, type Attributes } from '../../primitives/checkable.svelte.js';
	import type { RadioGroupContext } from '../root/context.svelte.js';

	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'$$slots',
		'$$events',
		'$$legacy',
		'children',
		'id',
		'data-radio-group-label'
	]);

	/** The element of a label, which gives its id to the group. */
	class LabelPart extends PlainPart {
		readonly generatedId: string;
		readonly group: RadioGroupContext;
		#registered: string | undefined;
		#unregister: (() => void) | undefined;

		constructor(
			props: Record<string | symbol, unknown>,
			generatedId: string,
			group: RadioGroupContext
		) {
			super(props, OWN_PROPS);
			this.group = group;
			// The first label takes the id that the server gave to the group (see `RadioGroup.Root`).
			// It registers at setup: a second label then sees that.
			const isFirst = untrack(() => !!group.id && !group.labelledBy);
			this.generatedId = isFirst ? `${group.id}-label` : generatedId;
			untrack(() => this.#register());
		}

		get #id() {
			return (this.props.id as string | undefined) ?? this.generatedId;
		}

		attributes(): Attributes {
			return { id: this.#id };
		}

		/** Registers the id of the label, again when it changed. */
		#register() {
			const id = this.#id;
			if (id === this.#registered) return;
			untrack(() => {
				this.#unregister?.();
				this.#unregister = this.group.registerLabel(id);
			});
			this.#registered = id;
		}

		sync() {
			this.#register();
			super.sync();
		}

		connect(element: Element | null) {
			super.connect(element);
			if (!element) {
				this.#unregister?.();
				this.#unregister = this.#registered = undefined;
			}
		}
	}
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { syncedContent } from '../../primitives/checkable.svelte.js';
	import type { RadioGroupLabelProps } from '../types.js';
	import { getRadioGroupContext } from '../root/context.svelte.js';

	/**
	 * RadioGroup.Label — the accessible name of the group.
	 *
	 * It registers its id with the root, which gives it to the group element as
	 * `aria-labelledby`. A bare heading beside the group leaves the group unnamed: a
	 * `role="radiogroup"` takes its name from `aria-labelledby` or `aria-label`, never from the
	 * text near it. It renders a `<span>` and not a `<label>`, because a `<label>` names one
	 * control.
	 */
	let { ...props }: RadioGroupLabelProps = $props();

	const radioGroup = getRadioGroupContext();

	if (!radioGroup) {
		throw new Error('RadioGroup.Label must be used within RadioGroup.Root.');
	}

	const generatedId = $props.id();
	// svelte-ignore state_referenced_locally
	const label = new LabelPart(props.valueOf() as Record<string, unknown>, generatedId, radioGroup);

	// The client renders the label without a spread (see `syncRest`); the server renders the same
	// attributes with one.
	const render = browser ? clientLabel : serverLabel;
</script>

{#snippet clientLabel(label: LabelPart)}
	<span data-radio-group-label="true">{@render syncedContent(label)}</span>
{/snippet}

{#snippet serverLabel(label: LabelPart)}
	<span {...label.serverAttributes({ 'data-radio-group-label': 'true' })}
		>{@render (label.props.children as Snippet | undefined)?.()}</span
	>
{/snippet}

{@render render(label)}
