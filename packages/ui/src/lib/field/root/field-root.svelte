<script lang="ts" module>
	import { serverDiv } from '../../primitives/server-element.svelte';
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { getFormHost } from '../../form/root/context.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import type { ElementPart } from '../../primitives/element-part.js';
	import { provideField } from '../../primitives/field-context.js';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import type { FieldRootProps } from '../types.js';
	import { setFieldContext } from './context.js';
	import { FieldPart } from './field-part.js';
	import { FieldState } from './field-state.svelte.js';

	/**
	 * Field.Root — one value of a form: its control, its label, its description and its error.
	 *
	 * The controls of the library in it take the id, the name, the description, the error and the
	 * states from the context. Use `Field.Control` for a control of another kind.
	 */
	const generatedId = $props.id();
	let { element = $bindable(), ...props }: FieldRootProps = $props();

	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as FieldRootProps & Record<string | symbol, unknown>;
	const field = new FieldState(own, generatedId, getFormHost());
	setFieldContext(field);
	provideField(() => field.take());

	const part = new FieldPart(
		own,
		field,
		{ 'data-field-root': 'true' },
		(node) => {
			field.connect(node as HTMLDivElement | null);
			writeBindable(own, 'element', node);
		},
		() => ({
			'data-touched': field.touched || undefined,
			'data-dirty': field.dirty || undefined
		}),
		() => content
	);
	$effect(() => field.mount());

	const render = browser ? clientRoot : serverDiv;
</script>

{#snippet content()}
	{@render own.children?.()}
	{#each field.hiddenValues as value, index (index)}
		<input type="hidden" name={field.name} {value} />
	{/each}
{/snippet}

{#snippet clientRoot(part: ElementPart)}
	<div data-field-root="true">{@render syncedContent(part)}</div>
{/snippet}

{@render (render as Snippet<[ElementPart]>)(part)}
