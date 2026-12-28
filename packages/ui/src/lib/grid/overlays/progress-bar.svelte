<!-- The bar of a long task: the `Progress` of the library, with the look of the grid. -->
<script lang="ts">
	import * as Progress from '../../progress/index.parts.js';

	/** `value` goes from 0 to 1. It is `null` while the end of the task is not known. */
	let { value, label }: { value: number | null; label: string } = $props();
</script>

<Progress.Root class="hkg-progress" {value} max={1} aria-label={label}>
	<Progress.Track class="hkg-progress-track">
		<Progress.Indicator class="hkg-progress-fill" />
	</Progress.Track>
</Progress.Root>

<style>
	:global(:where(.hkg-progress)) {
		min-width: 0;
	}
	:global(:where(.hkg-progress-track)) {
		height: 8px;
		border-radius: var(--hkg-radius, 4px);
		background: color-mix(in srgb, CanvasText 14%, transparent);
	}
	:global(:where(.hkg-progress-fill)) {
		border-radius: var(--hkg-radius, 4px);
		/* `Highlight` is too dark on a dark surface, thus the dark theme gets a light blue. */
		background: light-dark(#2563c9, #6ea8fe);
	}
	:global(:where(.hkg-progress-fill[data-indeterminate])) {
		position: absolute;
		inset-block: 0;
		width: 40%;
		animation: hkg-progress 1.4s ease-in-out infinite;
	}
	/* The logical inset makes the movement follow the direction of the text. */
	@keyframes -global-hkg-progress {
		from {
			inset-inline-start: -40%;
		}
		to {
			inset-inline-start: 100%;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		:global(:where(.hkg-progress-fill[data-indeterminate])) {
			width: 100%;
			opacity: 0.45;
			animation: none;
		}
	}
	@media (forced-colors: active) {
		:global(:where(.hkg-progress-track)) {
			border: 1px solid CanvasText;
		}
		:global(:where(.hkg-progress-fill)) {
			background: Highlight;
		}
	}
</style>
