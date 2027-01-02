<script>
	import { Avatar } from '@human-kit/ui/avatar';
	import { portrait } from './data.js';

	let { tick = 0 } = $props();
</script>

<Avatar.Root>
	<Avatar.Image src={portrait} alt="Ada Lovelace {tick}" />
	<Avatar.Fallback>AL {tick}</Avatar.Fallback>
</Avatar.Root>
