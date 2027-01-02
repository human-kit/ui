<script>
	import { Toast } from '@human-kit/ui/toast';

	let { tick = 0 } = $props();
	let manager = $state();
</script>

<Toast.Provider bind:manager>
	<button
		type="button"
		onclick={() => manager?.add({ title: 'File saved', description: 'The copy is on the server.' })}
	>
		Add toast {tick}
	</button>
	<Toast.Viewport>
		{#snippet children(toast)}
			<Toast.Root {toast}>
				<Toast.Content>
					<Toast.Title />
					<Toast.Description />
				</Toast.Content>
				<Toast.Close aria-label="Close">×</Toast.Close>
			</Toast.Root>
		{/snippet}
	</Toast.Viewport>
</Toast.Provider>
