<script lang="ts" module>
	import { BROWSER } from 'esm-env';

	// Hands the wrapper to the portal: the element of the anchor it renders at, as the first child
	// of the wrapper. In place of `bind:this`, whose code no other part of a page with a toast
	// needs. Nothing on the server.
	function captureClient(anchor: Node, getSet: () => (wrapper: HTMLElement) => void) {
		getSet()(anchor.parentNode as HTMLElement);
	}

	const capture = (BROWSER ? captureClient : () => {}) as unknown as Snippet<
		[(wrapper: HTMLElement) => void]
	>;
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { onDestroy } from 'svelte';
	import { browser } from '../internal/environment.js';

	type PortalProps = {
		/** Target element or selector to render into. Defaults to document.body */
		target?: string | HTMLElement;
		/** Content to render in the portal */
		children?: Snippet;
	};

	// No default in the destructuring: a default makes a prop signal of `target`.
	let { target: targetProp, children }: PortalProps = $props();

	// Set while the template renders, before the effect below runs.
	let wrapper: HTMLElement | undefined;

	// Resolve and (re-)portal reactively so changing `target` after mount moves
	// the content to the new container. `appendChild` moves the node, so no
	// explicit detach is needed between targets.
	$effect(() => {
		if (!browser || !wrapper) return;

		const target = targetProp ?? 'body';
		const targetEl = typeof target === 'string' ? document.querySelector(target) : target;
		if (!targetEl) {
			// Keep the content where it currently lives (initial inline position
			// or the previous target) and report the unresolved target.
			console.error(`Portal: target "${target}" not found`);
			return;
		}

		targetEl.appendChild(wrapper);
	});

	onDestroy(() => {
		// Wrapper will be automatically removed when component is destroyed
		// because Svelte still controls it
		if (wrapper && wrapper.parentNode) {
			wrapper.parentNode.removeChild(wrapper);
		}
	});
</script>

<div style="display: contents;" data-hk-portal>
	{@render capture((element) => (wrapper = element))}
	{#if children}
		{@render children()}
	{/if}
</div>
