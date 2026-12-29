<script lang="ts">
	import { NavigationMenu, type NavigationMenuValue } from '../index.js';

	type Props = { value?: NavigationMenuValue | null; delay?: number; forceMount?: boolean };

	let { value: start, delay = 0, forceMount }: Props = $props();

	// svelte-ignore state_referenced_locally
	let value = $state(start);
</script>

<!-- The application owns the value, as `bind:value` in a layout does. -->
<div style="position:relative;padding:40px 16px;color:#111;background:#fff">
	<NavigationMenu.Root aria-label="Main" bind:value {delay}>
		<NavigationMenu.List style="display:flex;gap:8px;margin:0;padding:0;list-style:none">
			{#each ['Products', 'Company'] as name (name)}
				<NavigationMenu.Item value={name}>
					<NavigationMenu.Trigger>{name}</NavigationMenu.Trigger>
					<NavigationMenu.Content {forceMount} style="width:200px;height:80px;background:#fff">
						<NavigationMenu.Link href="#{name}" onclick={(event) => event.preventDefault()}>
							All {name}
						</NavigationMenu.Link>
					</NavigationMenu.Content>
				</NavigationMenu.Item>
			{/each}
		</NavigationMenu.List>
		<NavigationMenu.Viewport />
	</NavigationMenu.Root>
	<div style="margin-top:160px">
		<output>{JSON.stringify(value ?? null)}</output>
		<button type="button" onclick={() => (value = 'Company')}>Open company</button>
		<button type="button" onclick={() => (value = null)}>Close all</button>
	</div>
</div>
