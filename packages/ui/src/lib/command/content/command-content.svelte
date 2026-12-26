<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { COMMAND_LABEL } from '../../internal/localized-strings.js';
	import { DialogContent } from '../../dialog/index.js';
	import { useCommand } from '../root/context.js';

	/**
	 * Command.Content — the panel of the dialog.
	 *
	 * `--command-viewport-height` is the height of the page that the on-screen keyboard leaves free.
	 * Use it for the maximum height, so the last rows are not behind the keyboard. A pinch zoom does
	 * not change it.
	 */
	let { style, ...props }: ComponentProps<typeof DialogContent> = $props();

	const command = useCommand('Content');

	let height = $state<number>();
	$effect(() => {
		const viewport = window.visualViewport;
		if (!viewport) return;
		// A zoom makes the viewport smaller, thus `scale`. Below 1, the page is wider than the screen.
		const read = () => (height = Math.round(viewport.height * Math.max(1, viewport.scale)));
		read();
		viewport.addEventListener('resize', read);
		return () => viewport.removeEventListener('resize', read);
	});
</script>

<DialogContent
	aria-label={props['aria-labelledby'] ? undefined : command.text(COMMAND_LABEL)}
	{...props}
	style={`--command-viewport-height:${height ? `${height}px` : '100dvh'};${style ?? ''}`}
/>
