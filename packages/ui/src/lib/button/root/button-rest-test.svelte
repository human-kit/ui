<script lang="ts">
	import { untrack } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { Button } from '../index.js';

	let { on = false }: { on?: boolean } = $props();
	let log = $state<string[]>([]);

	const mark: Attachment<HTMLElement> = (node) => {
		node.dataset.attached = 'true';
		// Untracked: an attachment runs in an effect, which would read `log` and write it.
		untrack(() => log.push('attach'));
		return () => {
			delete node.dataset.attached;
			untrack(() => log.push('detach'));
		};
	};

	// Present only while `on` is true, as a parent spread that gains and loses keys.
	const extra = $derived(
		on
			? {
					onclickcapture: () => log.push('capture'),
					hidden: false,
					tabindex: 3,
					[Symbol('@attach')]: mark
				}
			: {}
	);
</script>

<Button.Root aria-label="Rest" {...extra} onclick={() => log.push(on ? 'click on' : 'click off')}>
	Rest
</Button.Root>

<output data-testid="log">{log.join(',')}</output>
