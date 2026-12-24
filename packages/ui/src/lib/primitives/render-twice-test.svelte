<script lang="ts">
	import { renderTwice } from './render-twice.js';

	// The part before the children says how many there are, as a trail or a group of avatars does.
	let {
		children = 3,
		max = 2,
		broken = false,
		calls
	}: { children?: number; max?: number; broken?: boolean; calls: string[] } = $props();

	let ids: number[] = [];
	const seen = { count: 0 };

	function register(id: number) {
		calls.push(`child ${id}`);
		if (broken && id === 1) throw new Error('broken child');
		ids.push(id);
		return id;
	}

	const render = renderTwice(part, () => {
		calls.push('again');
		seen.count = ids.length;
		ids = [];
		return seen.count > max;
	});
</script>

{#snippet part()}
	<b>{seen.count} of {max}</b>
	{#each { length: children }, id (id)}<i>{register(id)}</i>{/each}
{/snippet}

<p>before</p>
{@render render()}
<p>after</p>
