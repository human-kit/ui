<script lang="ts">
	import { ScrollArea } from '@human-kit/ui';

	const cities = [
		{ name: 'Bogotá', degrees: 14, sky: 'Rain' },
		{ name: 'Buenos Aires', degrees: 27, sky: 'Sunny' },
		{ name: 'Lima', degrees: 22, sky: 'Cloudy' },
		{ name: 'Madrid', degrees: 9, sky: 'Clear' },
		{ name: 'México', degrees: 19, sky: 'Sunny' },
		{ name: 'Montevideo', degrees: 24, sky: 'Windy' },
		{ name: 'Santiago', degrees: 29, sky: 'Sunny' }
	];
</script>

<ScrollArea.Root orientation="horizontal" visibility="auto" class="w-72 max-w-full">
	<ScrollArea.Viewport
		aria-label="Weather"
		class="outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-900 dark:focus-visible:outline-white"
	>
		<ul class="flex w-max gap-3 pb-5">
			{#each cities as city (city.name)}
				<li
					class="w-32 border border-neutral-200 p-3 text-sm text-neutral-900 dark:border-neutral-800 dark:text-white"
				>
					<p class="truncate">{city.name}</p>
					<p class="mt-2 text-2xl tabular-nums">{city.degrees}°</p>
					<p class="text-neutral-500 dark:text-neutral-400">{city.sky}</p>
				</li>
			{/each}
		</ul>
	</ScrollArea.Viewport>
	<!-- The bar stays thin on a touch screen. The `after` of the thumb makes only the press area larger. -->
	<ScrollArea.Scrollbar class="h-1.5 rounded-full bg-neutral-100 dark:bg-neutral-900">
		<ScrollArea.Thumb
			class="relative rounded-full bg-neutral-400 transition-opacity duration-200 pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-top-5 pointer-coarse:after:-bottom-0.5 dark:bg-neutral-600"
		/>
	</ScrollArea.Scrollbar>
</ScrollArea.Root>
