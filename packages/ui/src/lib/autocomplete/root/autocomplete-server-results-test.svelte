<script lang="ts">
	import Autocomplete from '../index.js';

	type City = { id: string; name: string };

	type Props = {
		/** Where the consumer sets `pending`: in `onInputChange`, in an effect, or never. */
		mark?: 'event' | 'effect' | 'never';
		autoHighlight?: boolean;
		virtualized?: boolean;
		selectionMode?: 'single' | 'multiple';
		/** A local filter in the place of the server. */
		local?: boolean;
		onRequest?: (query: string, answer: (names: string[] | null) => void) => void;
		onSelect?: (value: (string | number)[]) => void;
		onSubmit?: () => void;
	};

	let {
		mark = 'event',
		autoHighlight = true,
		virtualized = false,
		selectionMode = 'single',
		local = false,
		onRequest,
		onSelect,
		onSubmit
	}: Props = $props();

	const toCities = (names: string[]) => names.map((name) => ({ id: name.toLowerCase(), name }));

	let cities = $state.raw<City[]>(toCities(['London', 'Lisbon', 'Lima']));
	let query = $state('');
	let pending = $state(false);
	let request = 0;

	function send(next: string) {
		pending = true;
		const own = ++request;
		// An old answer is dropped, as an aborted request. `null` is a request that failed.
		onRequest?.(next, (names) => {
			if (own !== request) return;
			if (names) cities = toCities(names);
			pending = false;
		});
	}

	function handleInput(next: string) {
		if (mark === 'event') send(next);
		else query = next;
	}

	let effectRuns = 0;
	$effect(() => {
		const next = query;
		if (mark === 'effect' && effectRuns++ > 0) send(next);
	});

	export function setPending(next: boolean) {
		pending = next;
	}
</script>

{#snippet row(city: City)}
	<Autocomplete.Item id={city.id} textValue={city.name} style="height: 24px">
		{city.name}
	</Autocomplete.Item>
{/snippet}

<form
	onsubmit={(event) => {
		event.preventDefault();
		onSubmit?.();
	}}
>
	<Autocomplete.Root
		{autoHighlight}
		{pending}
		items={cities}
		filter={local ? undefined : null}
		onInputChange={handleInput}
	>
		<Autocomplete.Input aria-label="City" />
		{#if virtualized}
			<Autocomplete.List
				{selectionMode}
				onChange={(value) => onSelect?.([...value])}
				virtualizer={{ rowHeight: 24 }}
				style="max-height: 96px; overflow: auto"
			>
				{#snippet children(city: City)}
					{@render row(city)}
				{/snippet}
			</Autocomplete.List>
		{:else}
			<Autocomplete.List {selectionMode} onChange={(value) => onSelect?.([...value])}>
				{#each cities as city (city.id)}
					{@render row(city)}
				{/each}
			</Autocomplete.List>
		{/if}
	</Autocomplete.Root>
	<button>Send</button>
</form>
