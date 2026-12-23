<script lang="ts">
	import { CheckboxGroup } from '../checkbox-group/index.js';

	type Api = {
		remove?: (index: number) => void;
		swap?: () => void;
	};
	type Props = {
		swapAtMount?: boolean;
		ids?: (string | undefined)[];
		ownId?: string;
		api?: Api;
	};
	let { swapAtMount = false, ids = [undefined], ownId, api = {} }: Props = $props();

	let own = $state(false);
	let counter = 0;
	// svelte-ignore state_referenced_locally
	let list = $state(ids.map((id) => ({ key: counter++, id })));
	api.swap = () => (own = true);
	api.remove = (index) => (list = list.filter((_, at) => at !== index));
	function swapNow() {
		own = true;
	}
</script>

<CheckboxGroup.Root data-testid="root">
	{#if own}
		<CheckboxGroup.Label id={ownId} data-testid="own">Own</CheckboxGroup.Label>
	{:else}
		{#each list as entry (entry.key)}
			<CheckboxGroup.Label id={entry.id} data-testid="label-{entry.key}"
				>Default</CheckboxGroup.Label
			>
		{/each}
		{#if swapAtMount}
			<span {@attach () => void swapNow()}></span>
		{/if}
	{/if}
</CheckboxGroup.Root>
