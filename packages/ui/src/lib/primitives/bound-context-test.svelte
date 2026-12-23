<script lang="ts">
	import { CheckboxGroup, type CheckboxGroupContext } from '../checkbox-group/index.js';
	import { Progress, type ProgressContext } from '../progress/index.js';

	let group = $state<CheckboxGroupContext>();
	let progress = $state<ProgressContext>();
</script>

<!-- The readers come before the parts that they read. -->
<p data-testid="some">{group?.someSelected}</p>
<p data-testid="percent">{progress?.percent}</p>

<CheckboxGroup.Root bind:context={group} defaultValue={['red']} aria-label="Colors">
	<CheckboxGroup.Item value="red">Red</CheckboxGroup.Item>
	<CheckboxGroup.Item value="blue">Blue</CheckboxGroup.Item>
</CheckboxGroup.Root>
<Progress.Root bind:context={progress} value={72} aria-label="Upload" />
