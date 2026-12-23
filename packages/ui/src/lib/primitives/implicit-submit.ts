// The input types that block the implicit submission of a form without a submit button.
const BLOCKING =
	/^(text|search|url|tel|email|password|date|month|week|time|datetime-local|number)$/;

/**
 * The implicit submission of a form, as a browser does it for the `Enter` key in a field: the
 * first submit button of the form is pressed. Without a submit button, the form is submitted
 * only when it has at most one field that blocks the implicit submission (a text field, for
 * example). A disabled default button blocks the submission.
 */
export function submitImplicitly(form: HTMLFormElement): void {
	const controls = Array.from(form.elements) as HTMLInputElement[];
	const button = controls.find((control) => control.type === 'submit');
	if (button) {
		if (!button.disabled) button.click();
	} else if (controls.filter((control) => BLOCKING.test(control.type)).length <= 1) {
		form.requestSubmit();
	}
}
