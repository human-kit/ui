<script>
	import { Dropzone } from '@human-kit/ui/dropzone';

	let { tick = 0 } = $props();
</script>

<Dropzone accept="image/*" multiple disabled={tick % 2 === 1}>Drop files or browse {tick}</Dropzone>
