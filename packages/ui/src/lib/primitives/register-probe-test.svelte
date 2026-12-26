<script lang="ts">
	import { registerAtSetup } from './register-at-setup.svelte.js';

	type Props = {
		register: (key: string) => () => void;
		id: string;
	};
	let { register, id }: Props = $props();

	registerAtSetup(
		(key) => register(key),
		() => id
	);
</script>
