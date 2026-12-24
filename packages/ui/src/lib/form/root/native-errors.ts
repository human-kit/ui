import {
	FORM_EMAIL,
	FORM_REQUIRED,
	FORM_TOO_LONG,
	FORM_TOO_SHORT,
	FORM_URL,
	NUMBER_FIELD_INVALID_VALUE,
	NUMBER_FIELD_VALUE_GREATER_OR_EQUAL,
	NUMBER_FIELD_VALUE_LESS_OR_EQUAL,
	localize,
	type LocalizedTable
} from '../../internal/localized-strings.js';
import type { FieldConstraint } from '../../field/types.js';
import { nativeControls, type NativeControl } from './native-controls.js';
import type { FormField } from './context.js';

// The browser has its own messages, but in the language of the browser and not of the page.
function messageOf(control: NativeControl, constraint: string): LocalizedTable {
	switch (constraint) {
		case 'valueMissing':
			return FORM_REQUIRED;
		case 'typeMismatch':
			return control.type === 'email' ? FORM_EMAIL : FORM_URL;
		case 'tooShort':
			return FORM_TOO_SHORT;
		case 'tooLong':
			return FORM_TOO_LONG;
		case 'rangeUnderflow':
			return NUMBER_FIELD_VALUE_GREATER_OR_EQUAL;
		case 'rangeOverflow':
			return NUMBER_FIELD_VALUE_LESS_OR_EQUAL;
	}
	return NUMBER_FIELD_INVALID_VALUE;
}

const isEmpty = (value: unknown) =>
	value == null || value === '' || (Array.isArray(value) && value.length === 0);

/** The first native constraint that the value of a field does not meet, as a message. */
export function nativeErrors(field: FormField, locale: string | undefined): string[] {
	const messages = field.props.messages;
	if (field.required && field.tracksValue && isEmpty(field.value)) {
		return [messages?.valueMissing ?? localize(locale, FORM_REQUIRED)];
	}
	for (const control of nativeControls(field.element)) {
		const validity = control.validity;
		if (!control.willValidate || validity.valid) continue;
		if (validity.customError) return [control.validationMessage];
		for (const constraint in validity) {
			if (constraint === 'valid' || !validity[constraint as FieldConstraint]) continue;
			const { min, max, minLength, maxLength } = control as HTMLInputElement;
			return [
				messages?.[constraint as FieldConstraint] ??
					localize(locale, messageOf(control, constraint), {
						min: constraint === 'tooShort' ? minLength : min,
						max: constraint === 'tooLong' ? maxLength : max
					})
			];
		}
	}
	return [];
}
