<script lang="ts">
	import Mention from '../index.js';

	type Props = {
		field?: 'input' | 'textarea';
		initial?: string;
		/** The value that the "Set value" button gives to the first field. */
		next?: string;
		/** A `copy` handler of the app. */
		oncopy?: (event: Event) => void;
	};

	let { field = 'textarea', initial = '', next = '', oncopy }: Props = $props();
	// svelte-ignore state_referenced_locally
	let first = $state(initial);
	let second = $state('');
	const people = [
		{ id: 'u1', label: 'Lucía Fernández' },
		{ id: 'u2', label: 'Ana' },
		// A second person with the same name.
		{ id: 'u3', label: 'Ana' }
	];

	/** The value of the first field, as the app has it. */
	export function get() {
		return first;
	}

	/** Gives the first field a new value from the app. */
	export function set(value: string) {
		first = value;
	}
</script>

{#snippet mention(name: string, get: () => string, set: (value: string) => void)}
	<Mention.Root id={name} triggers={[{ char: '@', items: people }]}>
		{#if field === 'input'}
			<Mention.Input aria-label={name} bind:value={get, set} {oncopy} style="width: 300px" />
		{:else}
			<Mention.Textarea
				aria-label={name}
				bind:value={get, set}
				{oncopy}
				rows={3}
				style="width: 300px"
			/>
		{/if}
		<Mention.Popup>
			<Mention.List aria-label="People">
				{#snippet children(item)}
					<Mention.Item {item}>{item.label}</Mention.Item>
				{/snippet}
			</Mention.List>
		</Mention.Popup>
	</Mention.Root>
{/snippet}

<form>
	{@render mention(
		'First',
		() => first,
		(value) => (first = value)
	)}
	<button type="reset">Reset</button>
</form>
{@render mention(
	'Second',
	() => second,
	(value) => (second = value)
)}
<textarea aria-label="Plain"></textarea>
<button type="button" onclick={() => (first = next)}>Set value</button>
<output data-testid="first">{first}</output>
<output data-testid="second">{second}</output>
