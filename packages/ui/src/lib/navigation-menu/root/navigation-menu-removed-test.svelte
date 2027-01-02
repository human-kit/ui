<script lang="ts">
	import {
		NavigationMenu,
		type NavigationMenuChangeDetails,
		type NavigationMenuValue
	} from '../index.js';

	type Props = {
		onChange?: (value: NavigationMenuValue | null, details: NavigationMenuChangeDetails) => void;
	};

	let { onChange }: Props = $props();
	let names = $state(['Products', 'Company', 'Docs']);
	let version = $state(0);

	export function setNames(next: string[]) {
		names = next;
	}
	/** Makes the parts again, with the same values. */
	export function refresh() {
		version++;
	}
</script>

<div style="position:relative">
	<NavigationMenu.Root aria-label="Main" delay={400} {onChange}>
		<NavigationMenu.List style="display:flex;gap:8px;margin:0;padding:0;list-style:none">
			{#key version}
				{#each names as name (name)}
					<NavigationMenu.Item value={name}>
						<NavigationMenu.Trigger>{name}</NavigationMenu.Trigger>
						<NavigationMenu.Content>
							<NavigationMenu.Link href="#{name}">{name} link</NavigationMenu.Link>
						</NavigationMenu.Content>
					</NavigationMenu.Item>
				{/each}
			{/key}
		</NavigationMenu.List>
		<NavigationMenu.Viewport style="background:#fff" />
	</NavigationMenu.Root>
</div>
