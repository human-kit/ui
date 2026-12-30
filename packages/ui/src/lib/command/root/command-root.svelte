<script lang="ts" generics="T extends CommandItem = CommandItem">
	import { untrack, type Snippet } from 'svelte';
	import { readable } from 'svelte/store';
	import { isComposingKey } from '../../internal/composition.js';
	import {
		COMBOBOX_MULTIPLE_RESULTS,
		COMBOBOX_NO_RESULTS,
		COMBOBOX_ONE_RESULT,
		COMMAND_ERROR,
		localize
	} from '../../internal/localized-strings.js';
	import { useLocaleContextOptional } from '../../locale-provider/context.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import { announcePolite } from '../../primitives/live-announcer.js';
	import { isTypedKeys, matchesKeys } from '../keys.js';
	import type { CommandContext, CommandItem, CommandRootProps } from '../types.js';
	import { CommandState, type CommandSource } from './command-state.svelte.js';
	import { setCommandContext, type CommandInternals } from './context.js';

	/**
	 * Command.Root — a searchable menu of commands, in the page or in a `Command.Dialog`.
	 *
	 * It renders no element. Give it the commands as data: it filters them, puts the best match
	 * first, and puts them in groups.
	 */
	let {
		items = [],
		load,
		loadDelay = 150,
		loading = false,
		query: queryProp = $bindable(),
		filter,
		open: openProp = $bindable(),
		hotkey,
		registerShortcuts = false,
		escape = 'close',
		loop = true,
		onQueryChange,
		onOpenChange,
		onAction,
		children,
		...rest
	}: CommandRootProps<T> = $props();

	const query = keptProp(
		() => [rest.valueOf(), rest],
		'query',
		() => queryProp,
		(next) => (queryProp = next)
	);
	const open = keptProp(
		() => [rest.valueOf(), rest],
		'open',
		() => openProp,
		(next) => (openProp = next)
	);

	const locale = useLocaleContextOptional()?.locale ?? readable<string | undefined>(undefined);
	const id = $props.id();

	let ownQuery = $state('');
	let ownOpen = $state(false);

	const menu = new CommandState(id, {
		get items() {
			return items;
		},
		get load() {
			return load;
		},
		get loadDelay() {
			return loadDelay;
		},
		get loading() {
			return loading;
		},
		get filter() {
			return filter;
		},
		get loop() {
			return loop;
		},
		get escape() {
			return escape;
		},
		get query() {
			return query.value ?? ownQuery;
		},
		set query(next) {
			if (next === (query.value ?? ownQuery)) return;
			ownQuery = next;
			query.value = next;
			onQueryChange?.(next);
		},
		get open() {
			return open.value ?? ownOpen;
		},
		set open(next) {
			ownOpen = next;
			open.value = next;
			onOpenChange?.(next);
		},
		onAction: (item) => onAction?.(item as T)
	} as CommandSource);

	const context: CommandInternals = {
		state: menu,
		get hotkey() {
			return hotkey;
		},
		text: (table, params) => localize($locale, table, params)
	};
	setCommandContext(context);
	menu.connectLoad();

	function onKeydown(event: KeyboardEvent) {
		if (event.defaultPrevented || isComposingKey(event) || !event.key) return;
		// A held key acts one time. The browser has its own use for some of these keys, thus the
		// repeats of a shortcut do not go to it.
		if (hotkey && matchesKeys(event, hotkey)) {
			event.preventDefault();
			if (event.repeat) return;
			if (menu.isOpen) menu.close();
			else menu.open();
			return;
		}
		if (!registerShortcuts) return;
		const target = event.target as HTMLElement | null;
		const writes = !!target?.closest?.('input, textarea, select, [contenteditable]');
		const item = menu.findItem(
			({ shortcut }) =>
				!!shortcut && matchesKeys(event, shortcut) && !(writes && isTypedKeys(shortcut))
		);
		if (!item || item.disabled) return;
		event.preventDefault();
		if (event.repeat) return;
		// A page needs the menu to show it.
		if (item.items || item.load) menu.open();
		menu.press(item);
	}

	$effect(() => {
		if (!hotkey && !registerShortcuts) return;
		document.addEventListener('keydown', onKeydown);
		return () => document.removeEventListener('keydown', onKeydown);
	});

	// The focus stays in the search field, thus a screen reader must hear what the search found. It
	// waits for a pause: a message for each letter would talk over the letters.
	let heard = '';
	$effect(() => {
		const { query: searched, page, count, isLoading, error } = menu;
		const key = `${page?.id ?? ''} ${searched} ${count}`;
		if (!menu.input || isLoading) return;
		if (untrack(() => heard) === '' && !searched && !page) {
			heard = key;
			return;
		}
		if (key === heard && !error) return;
		const timer = setTimeout(() => {
			heard = key;
			const result = error
				? COMMAND_ERROR
				: count === 0
					? COMBOBOX_NO_RESULTS
					: count === 1
						? COMBOBOX_ONE_RESULT
						: COMBOBOX_MULTIPLE_RESULTS;
			const found = context.text(result, { count });
			announcePolite(page && !searched ? `${page.label}, ${found}` : found);
		}, 500);
		return () => clearTimeout(timer);
	});
</script>

{@render (children as Snippet<[CommandContext]> | undefined)?.(menu)}
