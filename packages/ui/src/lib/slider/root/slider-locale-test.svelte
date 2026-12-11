<script lang="ts">
	import { LocaleProvider } from '../../index.js';
	import { Slider } from '../index.js';

	let { locale, defaultValue }: { locale: string; defaultValue: number } = $props();
</script>

<LocaleProvider {locale}>
	<Slider.Root {defaultValue} max={10000} aria-label="Amount">
		<Slider.Output data-testid="output" />
		<Slider.Track>
			<Slider.Thumb />
		</Slider.Track>
	</Slider.Root>
</LocaleProvider>
