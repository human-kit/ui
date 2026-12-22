/** The props of the parts of a form that do not go to the element. */
export const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
	...['$$slots', '$$events', '$$legacy', 'children', 'class', 'element', 'context'],
	...['schema', 'values', 'errors', 'validateOn', 'revalidateOn', 'onSubmit', 'enhance'],
	'aria-live'
]);
