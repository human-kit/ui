<script lang="ts">
	import ComboBox from '../index.js';

	type City = { id: string; name: string };

	type Props = {
		/**
		 * Where the consumer sets `pending`: in `onInputChange`, in an effect, or never. With
		 * `derived`, it compares the query with the one that the rows answer.
		 */
		mark?: 'event' | 'effect' | 'never' | 'derived';
		/** The rows at the start. */
		start?: string[];
		autoHighlight?: boolean;
		selectionMode?: 'single' | 'multiple';
		virtualized?: boolean;
		controlledInput?: boolean;
		/** A local filter in the place of the server. */
		local?: boolean;
		/** A "Create …" action whose text follows the query, or stays the same. */
		create?: 'query' | 'static';
		filterActionItems?: boolean;
		/** Each result is an action. */
		asActions?: boolean;
		onRequest?: (query: string, answer: (names: string[] | null) => void) => void;
		onSelect?: (value: unknown) => void;
		onRun?: (id: string | number) => void;
		onSubmit?: () => void;
	};

	let {
		mark = 'event',
		start = ['London', 'Lisbon', 'Lima'],
		autoHighlight = true,
		selectionMode = 'single',
		virtualized = false,
		controlledInput = false,
		local = false,
		create,
		filterActionItems = true,
		asActions = false,
		onRequest,
		onSelect,
		onRun,
		onSubmit
	}: Props = $props();

	const toCities = (names: string[]) => names.map((name) => ({ id: name.toLowerCase(), name }));

	let cities = $state.raw<City[]>((() => toCities(start))());
	let text = $state('');
	let query = $state('');
	let typed = $state('');
	let pending = $state(false);
	let request = 0;
	let answered = $state('');

	function send(next: string) {
		pending = true;
		const own = ++request;
		// An old answer is dropped, as an aborted request. `null` is a request that failed.
		onRequest?.(next, (names) => {
			if (own !== request) return;
			if (names) cities = toCities(names);
			answered = next;
			pending = false;
		});
	}

	function handleInput(next: string) {
		typed = next;
		if (controlledInput) text = next;
		if (mark === 'derived') {
			query = next;
			if (next !== answered) send(next);
		} else if (mark === 'event') send(next);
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
	<ComboBox.Item
		id={city.id}
		textValue={city.name}
		onAction={asActions ? () => onRun?.(city.id) : undefined}
		style="height: 24px"
	>
		{city.name}
	</ComboBox.Item>
{/snippet}

<form
	onsubmit={(event) => {
		event.preventDefault();
		onSubmit?.();
	}}
>
	<ComboBox.Root
		{autoHighlight}
		{selectionMode}
		pending={mark === 'derived' ? query !== answered : pending}
		{filterActionItems}
		items={cities}
		filter={local ? undefined : null}
		inputValue={controlledInput ? text : undefined}
		controlledInputValue={controlledInput}
		onInputChange={handleInput}
		onChange={onSelect}
	>
		<ComboBox.Input aria-label="City" />
		<ComboBox.Clear />
		<ComboBox.Popover>
			{#if virtualized}
				<ComboBox.List virtualizer={{ rowHeight: 24 }} style="max-height: 96px; overflow: auto">
					{#snippet children(city: City)}
						{@render row(city)}
					{/snippet}
				</ComboBox.List>
			{:else}
				<ComboBox.List>
					{#each cities as city (city.id)}
						{@render row(city)}
					{/each}
					{#if create}
						<ComboBox.Item
							id="create"
							textValue={create === 'query' ? `Create ${typed}` : 'Create'}
							onAction={() => onRun?.('create')}
						>
							Create
						</ComboBox.Item>
					{/if}
				</ComboBox.List>
			{/if}
		</ComboBox.Popover>
	</ComboBox.Root>
	<button>Send</button>
</form>
