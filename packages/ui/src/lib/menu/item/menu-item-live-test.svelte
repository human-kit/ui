<script lang="ts">
	import Probe from '../../test-utils/kept-element-probe.svelte';
	import { getMenuContext, Menu } from '../index.js';

	type Props = {
		onAction?: (value: string) => void;
		/** Counts who reads each move of the highlight. */
		onHighlightReader?: () => void;
	};

	let { onAction, onHighlightReader }: Props = $props();

	let keyed = $state(['copy', 'paste', 'delete']);
	// With no key, the parts stay and only their values move.
	let unkeyed = $state(['red', 'green', 'blue']);
	let allDisabled = $state(false);

	export function setKeyed(next: string[]) {
		keyed = next;
	}
	export function setUnkeyed(next: string[]) {
		unkeyed = next;
	}
	export function setAllDisabled(next: boolean) {
		allDisabled = next;
	}
</script>

<Menu.Root closeOnSelect={false}>
	<Menu.Trigger>Open</Menu.Trigger>
	<Menu.Content>
		<Probe
			get={getMenuContext}
			take={(ctx) => {
				const store = ctx!.keyboardNav.state.focusedId;
				const { subscribe } = store;
				store.subscribe = (...args) => {
					onHighlightReader?.();
					return subscribe(...args);
				};
			}}
		/>
		{#each keyed as value (value)}
			<Menu.Item {value} disabled={allDisabled} onAction={() => onAction?.(value)}>
				{value}
			</Menu.Item>
		{/each}
		<!-- eslint-disable-next-line svelte/require-each-key -- the values move between the parts -->
		{#each unkeyed as value}
			<Menu.Item {value} onAction={() => onAction?.(value)}>{value}</Menu.Item>
		{/each}
	</Menu.Content>
</Menu.Root>
