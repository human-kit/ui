export * as Form from './index.parts.js';

export { default as FormRoot } from './root/form-root.svelte';
export { default as FormError } from './error/form-error.svelte';

export { getFormContext } from './root/context.js';
export { formDataToObject, validateForm } from './schema.js';
export type {
	FormContext,
	FormEnhance,
	FormErrorProps,
	FormErrors,
	FormRootProps,
	FormSubmitDetails,
	FormTrigger,
	FormValidation,
	StandardSchema
} from './types.js';

import * as FormParts from './index.parts.js';
export default FormParts;
