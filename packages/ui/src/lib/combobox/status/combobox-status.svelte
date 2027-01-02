<script lang="ts">
	import { readable } from 'svelte/store';
	import {
		COMBOBOX_MULTIPLE_RESULTS,
		COMBOBOX_NO_RESULTS,
		COMBOBOX_ONE_RESULT,
		localize
	} from '../../internal/localized-strings.js';
	import { useLocaleContextOptional } from '../../locale-provider/context.js';
	import { useComboBoxContext } from '../root/context.js';
	import { visuallyHiddenStyle } from '../../primitives/visually-hidden.js';

	/**
	 * ComboBox.Status - Visually-hidden live region that announces the number of
	 * results visible in the popover to screen readers as the filter changes.
	 *
	 * Mirrors Autocomplete.Status. The announcement only happens while the popover
	 * is open: items live inside the popover and unregister when it unmounts, so a
	 * closed combobox would otherwise incorrectly announce "no results".
	 */
	type ComboBoxStatusProps = {
		/** Makes the announced message from the number of the items that the user sees. */
		formatMessage?: (count: number) => string;
	};

	let { formatMessage }: ComboBoxStatusProps = $props();

	const localeContext = useLocaleContextOptional();
	const emptyLocaleStore = readable<string | undefined>(undefined);
	const localeStore = localeContext?.locale ?? emptyLocaleStore;

	const ctx = useComboBoxContext();

	const defaultMessage = $derived.by(() => {
		const count = ctx.visibleCount;
		if (count === 0) return localize($localeStore, COMBOBOX_NO_RESULTS);
		if (count === 1) return localize($localeStore, COMBOBOX_ONE_RESULT);
		return localize($localeStore, COMBOBOX_MULTIPLE_RESULTS, { count });
	});

	// After a removed tag the region keeps its text: no new text, thus nothing on top of the tag.
	let spoken = '';
	const message = $derived.by(() => {
		if (!ctx.isStatusQuiet) {
			spoken = ctx.isOpen ? (formatMessage ? formatMessage(ctx.visibleCount) : defaultMessage) : '';
		}
		return spoken;
	});
</script>

<span role="status" aria-live="polite" aria-atomic="true" style={visuallyHiddenStyle}>
	{message}
</span>
