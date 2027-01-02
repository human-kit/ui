<!-- The chart of the grid in a dialog. `grid.chart.open()` shows it. -->
<script lang="ts">
	import { LocaleProvider } from '../../locale-provider/index.js';
	import Modal from '../parts/modal.svelte';
	import ChartPanel from './chart-panel.svelte';
	import type { ChartController } from './controller.svelte.js';

	let { controller }: { controller: ChartController } = $props();
</script>

<LocaleProvider locale={controller.locale}>
	<Modal
		open={controller.dialog}
		title={controller.words.chart}
		close={controller.words.close}
		wide
		rtl={controller.host.geometry.rtl}
		onclose={() => (controller.dialog = false)}
	>
		<ChartPanel {controller} height={360} />
	</Modal>
</LocaleProvider>
