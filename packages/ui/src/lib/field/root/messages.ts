export const NO_MESSAGES: readonly string[] = [];

/** One message or a list of them, as a list. */
export function toMessages(value: string | readonly string[] | null | undefined | void) {
	if (!value) return NO_MESSAGES;
	return typeof value === 'string' ? [value] : value;
}
