<script lang="ts">
	import type { Snippet } from 'svelte';
	import { setContext } from 'svelte';
	import { writable } from 'svelte/store';
	import { PENDING_ANNOUNCEMENT, setLocaleContext, type PendingAnnouncement } from './context.js';
	import { BUTTON_PENDING, localize } from '../internal/localized-strings.js';

	type LocaleProviderProps = {
		locale?: string;
		children?: Snippet;
	};

	let props: LocaleProviderProps = $props();

	// svelte-ignore state_referenced_locally
	const localeStore = writable<string | undefined>(props.locale);
	// The words come from here: a button with no provider then has no table of words.
	const announce: PendingAnnouncement = (name) => {
		const word = localize(props.locale, BUTTON_PENDING);
		return name ? `${name}, ${word}` : word;
	};
	setLocaleContext({ locale: localeStore });
	setContext(PENDING_ANNOUNCEMENT, announce);

	$effect(() => {
		localeStore.set(props.locale);
	});
</script>

{#if props.children}
	{@render props.children()}
{/if}
