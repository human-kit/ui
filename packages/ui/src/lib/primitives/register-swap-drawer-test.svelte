<script lang="ts">
	import { Drawer } from '../drawer/index.js';

	type Api = {
		swap?: () => void;
		remove?: (index: number) => void;
		setId?: (id: string) => void;
	};
	type Props = {
		/** The swap runs from an attachment, while the page mounts. */
		swapAtMount?: boolean;
		/** The id of each title in the first branch. A missing id is a generated one. */
		ids?: (string | undefined)[];
		/** The id of the title in the second branch. */
		ownId?: string;
		api?: Api;
	};
	let { swapAtMount = false, ids = [undefined], ownId, api = {} }: Props = $props();

	let own = $state(false);
	let list = $state<{ key: number; id?: string }[]>([]);
	let counter = 0;
	// svelte-ignore state_referenced_locally
	list = ids.map((id) => ({ key: counter++, id }));
	let changing = $state<string | undefined>(undefined);

	api.swap = () => (own = true);
	api.remove = (index) => (list = list.filter((_, at) => at !== index));
	api.setId = (id) => (changing = id);

	function swapNow() {
		own = true;
	}
</script>

<Drawer.Root open>
	<Drawer.Portal>
		<Drawer.Content data-testid="content">
			{#if own}
				<Drawer.Title id={ownId} data-testid="own">Own</Drawer.Title>
			{:else}
				{#each list as entry (entry.key)}
					<Drawer.Title id={changing ?? entry.id} data-testid="title-{entry.key}"
						>Default</Drawer.Title
					>
				{/each}
				{#if swapAtMount}
					<span {@attach () => void swapNow()}></span>
				{/if}
			{/if}
		</Drawer.Content>
	</Drawer.Portal>
</Drawer.Root>
