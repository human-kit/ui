<script lang="ts">
	/** The drawings of the controls of the grid. One set, so that no control shows a sign of the font. */
	const PATHS = {
		check: 'm5 12.5 4.5 4.5L19 7.5',
		minus: 'M6 12h12',
		close: 'M6 6l12 12M18 6 6 18',
		plus: 'M12 5v14M5 12h14',
		first: 'm11 6-6 6 6 6m8-12-6 6 6 6',
		previous: 'm15 6-6 6 6 6',
		next: 'm9 6 6 6-6 6',
		last: 'm5 6 6 6-6 6m8-12 6 6-6 6',
		down: 'm6 9 6 6 6-6',
		calendar: 'M4 6h16v14H4zM4 10h16M8 3v4m8-4v4'
	} as const;

	let { name }: { name: keyof typeof PATHS } = $props();
	/** Signs with a direction turn in a page from right to left. */
	const flips = $derived(['first', 'previous', 'next', 'last'].includes(name));
</script>

<svg
	class="hkg-ico"
	data-flip={flips ? '' : undefined}
	width="14"
	height="14"
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="1.8"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"><path d={PATHS[name]} /></svg
>

<style>
	:global(:where(.hkg-ico)) {
		flex: none;
		display: inline-block;
		vertical-align: -2px;
	}
	:global(.hkg-ico[data-flip]:dir(rtl)) {
		transform: scaleX(-1);
	}
</style>
