<script lang="ts">
	import { ButtonRoot } from '../../button/index.js';
	import { TODAY } from '../../internal/timeline/strings.js';
	import { useGanttContext } from '../root/context.js';
	import type { GanttTriggerTodayProps } from '../types.js';

	/** Gantt.TriggerToday — brings the current time to the middle of the chart. */
	let { children, class: className = '', ...restProps }: GanttTriggerTodayProps = $props();

	const gantt = useGanttContext('Gantt.TriggerToday');
</script>

<ButtonRoot type="button" class={className} onclick={() => gantt.goToday()} {...restProps}>
	{#if children}{@render children()}{:else}{gantt.text(TODAY)}{/if}
</ButtonRoot>
