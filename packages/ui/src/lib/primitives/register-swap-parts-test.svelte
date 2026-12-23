<script lang="ts">
	import { Progress } from '../progress/index.js';
	import { RadioGroup } from '../radio-group/index.js';
	import { Slider } from '../slider/index.js';

	type Api = {
		remove?: (index: number) => void;
		swap?: () => void;
	};
	type Props = {
		part: 'Progress' | 'RadioGroup' | 'Slider';
		/** The swap runs from an attachment, while the page mounts. */
		swapAtMount?: boolean;
		ids?: (string | undefined)[];
		ownId?: string;
		api?: Api;
	};
	let { part, swapAtMount = false, ids = [undefined], ownId, api = {} }: Props = $props();

	let own = $state(false);
	let counter = 0;
	// svelte-ignore state_referenced_locally
	let list = $state(ids.map((id) => ({ key: counter++, id })));
	api.swap = () => (own = true);
	api.remove = (index) => (list = list.filter((_, at) => at !== index));
	function swapNow() {
		own = true;
	}

	const Label = $derived(
		{ Progress: Progress.Label, RadioGroup: RadioGroup.Label, Slider: Slider.Label }[part]
	);
</script>

{#snippet labels()}
	{#if own}
		<Label id={ownId} data-testid="own">Own</Label>
	{:else}
		{#each list as entry (entry.key)}
			<Label id={entry.id} data-testid="label-{entry.key}">Default</Label>
		{/each}
		{#if swapAtMount}
			<span {@attach () => void swapNow()}></span>
		{/if}
	{/if}
{/snippet}

{#if part === 'Progress'}
	<Progress.Root value={31} data-testid="root">{@render labels()}</Progress.Root>
{:else if part === 'RadioGroup'}
	<RadioGroup.Root data-testid="root">{@render labels()}</RadioGroup.Root>
{:else}
	<Slider.Root value={[31]} data-testid="root">{@render labels()}</Slider.Root>
{/if}
