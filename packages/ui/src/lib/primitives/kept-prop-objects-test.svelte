<!-- What `keptProp` receives. `onlyRest` gives it the rest proxy two times, as a Svelte that does
not write the props object for `rest.valueOf()` would. -->
<script lang="ts">
	import { keptProp } from './kept-prop.svelte.js';

	type Props = {
		value?: unknown;
		/** What the button writes. */
		written?: unknown;
		onlyRest?: boolean;
		onObjects?: (props: object, rest: object) => void;
	};
	let { value = $bindable(), ...rest }: Props = $props();

	const kept = keptProp(
		() => (rest.onlyRest ? [rest, rest] : [rest.valueOf(), rest]),
		'value',
		() => value,
		(next) => (value = next)
	);
	/** What the component reads after a write. */
	export const read = () => kept.value;
	const give = () => rest.onObjects?.(rest.valueOf(), rest);
	give();
</script>

<button type="button" aria-label="Write" onclick={() => (kept.value = rest.written ?? 'written')}>
	{kept.value}
</button>
