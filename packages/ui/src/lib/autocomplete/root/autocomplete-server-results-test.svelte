<script lang="ts">
	import Autocomplete from '../index.js';
	import Probe from '../../primitives/older-rows-probe-test.svelte';

	type City = { id: string; name: string };

	type Props = {
		/** Where the consumer sets `pending`: in `onInputChange`, in an effect, or never. */
		mark?: 'event' | 'effect' | 'never';
		autoHighlight?: boolean;
		virtualized?: boolean;
		selectionMode?: 'single' | 'multiple';
		/** A local filter in the place of the server. */
		local?: boolean;
		readonly?: boolean;
		/** The results that the consumer has for a query before the server answers. */
		cache?: Record<string, string[]>;
		/**
		 * A "Create …" item with a text that follows the query, only drawn or also given as
		 * `textValue`.
		 */
		create?: boolean | 'textValue';
		/** The rows at the start. */
		start?: string[];
		/** A "Type more" item, there while the query has less than three letters. */
		hint?: boolean;
		onText?: (query: string) => void;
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
		readonly = false,
		cache,
		create = false,
		start = ['London', 'Lisbon', 'Lima'],
		hint = false,
		onText,
		onRequest,
		onSelect,
		onSubmit
	}: Props = $props();

	const toCities = (names: string[]) => names.map((name) => ({ id: name.toLowerCase(), name }));

	let cities = $state.raw<City[]>((() => toCities(start))());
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

	let typed = $state('');
	let fromEffect = $state('');
	let off = $state.raw<string[]>([]);

	function handleInput(next: string) {
		typed = next;
		onText?.(next);
		if (cache?.[next]) cities = toCities(cache[next]);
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
	export function typeFromEffect(text: string) {
		fromEffect = text;
	}
	export function disable(ids: string[]) {
		off = ids;
	}
</script>

{#snippet row(city: City)}
	<Autocomplete.Item
		id={city.id}
		textValue={city.name}
		disabled={off.includes(city.id)}
		style="height: 24px"
	>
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
		{readonly}
		items={cities}
		filter={local ? undefined : null}
		onInputChange={handleInput}
	>
		<Autocomplete.Input aria-label="City" />
		<Probe auto text={fromEffect} />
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
				{#if hint && typed.length < 3}
					<Autocomplete.Item id="hint" textValue="Type more">Type more</Autocomplete.Item>
				{/if}
				{#if create && typed}
					<Autocomplete.Item
						id="create"
						textValue={create === 'textValue' ? `Create ${typed}` : undefined}
					>
						Create {typed}
					</Autocomplete.Item>
				{/if}
			</Autocomplete.List>
		{/if}
	</Autocomplete.Root>
	<button>Send</button>
</form>
