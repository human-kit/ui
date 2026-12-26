export * as Field from './index.parts.js';

export { default as FieldRoot } from './root/field-root.svelte';
export { default as FieldLabel } from './label/field-label.svelte';
export { default as FieldControl } from './control/field-control.svelte';
export { default as FieldDescription } from './description/field-description.svelte';
export { default as FieldError } from './error/field-error.svelte';

export { getFieldContext, type FieldContext } from './root/context.js';
export type {
	FieldConstraint,
	FieldControlProps,
	FieldControlAttributes,
	FieldDescriptionProps,
	FieldErrorProps,
	FieldLabelProps,
	FieldRootProps,
	FieldValidationResult
} from './types.js';

import * as FieldParts from './index.parts.js';
export default FieldParts;
