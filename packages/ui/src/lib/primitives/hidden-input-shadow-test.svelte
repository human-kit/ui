<script lang="ts">
	import { Checkbox } from '../checkbox/index.js';
	import { RadioGroup } from '../radio-group/index.js';
</script>

<Checkbox.Root id="terms" />
<label for="terms">I accept the terms</label>
<RadioGroup.Root aria-label="Size">
	<RadioGroup.Item id="small" value="small" />
	<label for="small">Small</label>
</RadioGroup.Root>
