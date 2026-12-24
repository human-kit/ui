<!--
	The native control that makes a form refuse a submit, for a control that has no native one that the
	browser can validate. It has no name, thus the form sends nothing for it.

	Put it right before the control, never in it: a slider cannot have a control in it. It is a select,
	and not a text input: a second text input stops the submit with Enter of a form with no button.
	`missing` changes `required` and not the option, because Safari does not validate again for an
	option.
-->
<script lang="ts">
	import { isClosingRefusalMessage, placeRefusalMessage } from './refused-submit.js';

	type Props = {
		missing: boolean;
		disabled?: boolean;
		form?: string | null;
		control: () => HTMLElement | null | undefined;
		/** The part that takes the focus after a refused submit. */
		target: () => HTMLElement | null | undefined;
	};
	let { missing, disabled = false, form, control, target }: Props = $props();

	function handleFocus(event: FocusEvent) {
		const element = control();
		if (isClosingRefusalMessage() || !element) return;
		placeRefusalMessage(event.currentTarget as HTMLSelectElement, element);
		target()?.focus();
	}
</script>

<select
	required={missing}
	{form}
	{disabled}
	tabindex="-1"
	aria-hidden="true"
	onfocus={handleFocus}
	style="position:absolute;width:1px;height:1px;margin:0;padding:0;border:0;opacity:0;overflow:hidden;pointer-events:none;"
>
	<option value=""></option>
</select>
