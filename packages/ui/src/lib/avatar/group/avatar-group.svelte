<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { renderTwice } from '../../primitives/render-twice.js';
	import type { AvatarGroupProps } from '../types.js';
	import { setAvatarGroupContext, type AvatarGroupContext } from './context.js';

	/**
	 * Avatar.Group — a row of avatars, such as the people on a task.
	 *
	 * It is a `role="group"`: give it a name with `aria-label`, thus a screen reader user knows
	 * what the row is. `max` limits the avatars on the screen. The ones past it render nothing,
	 * and `Avatar.Count` says how many they are.
	 */
	let {
		children,
		class: className = '',
		max,
		element = $bindable(),
		...restProps
	}: AvatarGroupProps = $props();

	let groupRef: HTMLDivElement | null = $state(null);
	let ids = $state<string[]>([]);

	const limit = $derived(max === undefined || max < 0 ? Infinity : Math.floor(max));

	// Only on the server: the number of avatars, for the second render.
	let serverCount: number | undefined;

	const context: AvatarGroupContext = {
		get count() {
			return ids.length;
		},
		get max() {
			return limit;
		},
		get overflow() {
			return Math.max(0, (serverCount ?? ids.length) - limit);
		},
		register(id) {
			ids = [...ids, id];
			return () => {
				ids = ids.filter((candidate) => candidate !== id);
			};
		},
		indexOf(id) {
			return ids.indexOf(id);
		}
	};

	setAvatarGroupContext(context);

	$effect(() => {
		element = groupRef;
		return () => {
			element = null;
		};
	});

	// The avatars come after the root: the server renders again when they do not all fit.
	const render = browser
		? group
		: renderTwice(group, () => {
				serverCount = ids.length;
				ids = [];
				return context.overflow > 0;
			});
</script>

{#snippet group()}
	<div
		{...restProps}
		bind:this={groupRef}
		role="group"
		class={className}
		data-avatar-group="true"
		data-overflow={context.overflow > 0 || undefined}
	>
		{@render children?.()}
	</div>
{/snippet}

{@render render()}
