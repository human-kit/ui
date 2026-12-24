import { formDataToObject } from './root/form-data.js';

type SchemaIssue = {
	readonly message: string;
	readonly path?: readonly (PropertyKey | { readonly key: PropertyKey })[] | undefined;
};

type SchemaResult<Output> =
	| { readonly value: Output; readonly issues?: undefined }
	| { readonly issues: readonly SchemaIssue[] };

/** A validator that follows Standard Schema (https://standardschema.dev), version 1. */
export type StandardSchema<Output = unknown> = {
	readonly '~standard': {
		readonly version: 1;
		readonly vendor: string;
		readonly validate: (value: unknown) => SchemaResult<Output> | Promise<SchemaResult<Output>>;
		readonly types?: { readonly input: unknown; readonly output: Output } | undefined;
	};
};

/** Error messages by the name of the field. The key `''` is for the form. */
export type FormErrors = Record<string, string | readonly string[] | null | undefined>;

/** The messages of the issues, by the path with dots. An issue with no path has the key `''`. */
export function issuesToErrors(
	issues: readonly SchemaIssue[] | undefined
): Record<string, string[]> {
	const errors: Record<string, string[]> = {};
	for (const { path, message } of issues ?? []) {
		const keys = (path ?? []).map((part) => String(typeof part === 'object' ? part.key : part));
		(errors[keys.join('.')] ??= []).push(message);
	}
	return errors;
}

export type FormValidation<Output> =
	| { success: true; values: Output; errors: Record<string, never> }
	| { success: false; values: Record<string, unknown>; errors: Record<string, string[]> };

/**
 * Validates a `FormData` on the server with the schema that the form uses. Give the `errors` of the
 * result to `Form.Root`. When the data is not valid, `values` is the data as the user sent it.
 */
export async function validateForm<Output>(
	schema: StandardSchema<Output>,
	data: FormData
): Promise<FormValidation<Output>> {
	const values = formDataToObject(data);
	const result = await schema['~standard'].validate(values);
	return result.issues
		? { success: false, values, errors: issuesToErrors(result.issues) }
		: { success: true, values: result.value, errors: {} };
}

export { formDataToObject };
