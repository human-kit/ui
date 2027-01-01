<script lang="ts">
	import { Autocomplete } from '../autocomplete/index.js';
	import { ComboBox } from '../combobox/index.js';
	import { Command } from '../command/index.js';
	import { Input } from '../input/index.js';
	import { Mention } from '../mention/index.js';
	import { NumberField } from '../numberfield/index.js';
	import { SearchField } from '../search-field/index.js';
	import { TextArea } from '../textarea/index.js';

	// One field per way of owning a value: written one way and heard through `oninput`, and
	// bound, for each component whose element a person types into.
	let heard = $state('');
	let bound = $state('');
	let notes = $state('');
	let query = $state('');
	let amount = $state<number | null>(null);
	let search = $state('');
	let city = $state('');
	let formHeard = $state('');
	let command = $state('');
	let person = $state('');
	let comment = $state('');
</script>

<form oninput={(event) => (formHeard = (event.target as HTMLInputElement).name)}>
	<Input
		aria-label="Heard"
		name="heard"
		value={heard}
		oninput={(event) => (heard = event.currentTarget.value)}
	/>
	<Input aria-label="Bound" bind:value={bound} />
	<TextArea aria-label="Notes" bind:value={notes} />
	<SearchField.Root bind:value={query}>
		<SearchField.Input aria-label="Query" />
	</SearchField.Root>
	<NumberField.Root bind:value={amount}>
		<NumberField.Input aria-label="Amount" />
	</NumberField.Root>
	<Autocomplete.Root bind:inputValue={search} aria-label="Fruit">
		<Autocomplete.Input aria-label="Fruit" />
	</Autocomplete.Root>
	<ComboBox.Root bind:inputValue={city}>
		<ComboBox.Input aria-label="City" />
	</ComboBox.Root>
	<Command.Root bind:query={command}>
		<Command.Input aria-label="Command" />
	</Command.Root>
	<Mention.Root>
		<Mention.Input aria-label="Person" bind:value={person} />
	</Mention.Root>
	<Mention.Root>
		<Mention.Textarea aria-label="Comment" bind:value={comment} />
	</Mention.Root>
</form>

<output data-testid="state">
	{JSON.stringify({
		heard,
		bound,
		notes,
		query,
		amount,
		search,
		city,
		formHeard,
		command,
		person,
		comment
	})}
</output>
