<script lang="ts">
	import ComboBox from '../index.js';
	import Probe from '../../primitives/older-rows-probe-test.svelte';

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
		/**
		 * A "Create …" row. An action whose text follows the query, stays the same, or that is
		 * there for one letter only; or a normal item with a text that follows the query, given as
		 * `textValue` or only drawn.
		 */
		create?: 'query' | 'static' | 'one-letter' | 'item' | 'drawn';
		/** The results that the consumer has for a query before the server answers. */
		cache?: Record<string, string[]>;
		/** The consumer takes the selected values out of the options. */
		hideSelected?: boolean;
		/** The consumer marks the selected rows: in the `textValue`, or only in what they draw. */
		markSelected?: 'textValue' | 'drawn';
		/** A "Type more" item, there while the query has less than three letters. */
		hint?: boolean;
		onText?: (query: string) => void;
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
		cache,
		hideSelected = false,
		markSelected,
		hint = false,
		onText,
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
	let selected = $state.raw<unknown[]>([]);
	let fromEffect = $state('');
	let clear = $state(false);
	let off = $state.raw<string[]>([]);

	const shown = $derived(
		hideSelected ? cities.filter((city) => !selected.includes(city.id)) : cities
	);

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
		onText?.(next);
		if (cache?.[next]) cities = toCities(cache[next]);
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
	export function typeFromEffect(text: string) {
		fromEffect = text;
	}
	export function clearFromEffect() {
		clear = true;
	}
	export function disable(ids: string[]) {
		off = ids;
	}
</script>

{#snippet row(city: City)}
	{@const mark = selected.includes(city.id) ? ' *' : ''}
	{#if markSelected === 'drawn'}
		<ComboBox.Item id={city.id} style="height: 24px">{city.name}{mark}</ComboBox.Item>
	{:else}
		<ComboBox.Item
			id={city.id}
			textValue={markSelected ? city.name + mark : city.name}
			disabled={off.includes(city.id)}
			onAction={asActions ? () => onRun?.(city.id) : undefined}
			style="height: 24px"
		>
			{city.name}{markSelected ? mark : ''}
		</ComboBox.Item>
	{/if}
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
		items={shown}
		filter={local ? undefined : null}
		inputValue={controlledInput ? text : undefined}
		controlledInputValue={controlledInput}
		onInputChange={handleInput}
		onChange={(value) => {
			if (Array.isArray(value)) selected = value;
			onSelect?.(value);
		}}
	>
		<Probe text={fromEffect} {clear} />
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
					{#each shown as city (city.id)}
						{@render row(city)}
					{/each}
					{#if hint && typed.length < 3}
						<ComboBox.Item id="hint" textValue="Type more">Type more</ComboBox.Item>
					{/if}
					{#if create === 'query' || create === 'static' || (create === 'one-letter' && typed.length === 1)}
						<ComboBox.Item
							id="create"
							textValue={create === 'query' ? `Create ${typed}` : 'Create'}
							onAction={() => onRun?.('create')}
						>
							Create
						</ComboBox.Item>
					{:else if create === 'item' && typed}
						<ComboBox.Item id="create" textValue={`Create ${typed}`}>Create {typed}</ComboBox.Item>
					{:else if create === 'drawn' && typed}
						<ComboBox.Item id="create">Create {typed}</ComboBox.Item>
					{/if}
				</ComboBox.List>
			{/if}
		</ComboBox.Popover>
	</ComboBox.Root>
	<button>Send</button>
</form>
