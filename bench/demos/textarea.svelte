<script>
	import { Label } from '@human-kit/ui/label';
	import { TextArea } from '@human-kit/ui/textarea';

	let { tick = 0 } = $props();
	const uid = $props.id();
</script>

<Label for="{uid}-note">Note {tick}</Label>
<TextArea id="{uid}-note" disabled={tick % 2 === 1} />
