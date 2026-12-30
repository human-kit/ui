/*
 * The classes that the demos of a field with tags share: the ones of `TagsInput` and the one of
 * `ComboBox`. A page shows the code of one demo, and a reader copies it, thus
 * `lib/docs/shared-classes.ts` writes these strings in place of each `{tagField.name}` of that code.
 */
export const tagField = {
	/** The box of the field on a touch screen: its height and the room at its sides. */
	box: 'pointer-coarse:min-h-11 pointer-coarse:px-1.5',
	/** The rows of tags in the box on a touch screen. */
	rows: 'pointer-coarse:gap-x-1.5 pointer-coarse:gap-y-2 pointer-coarse:py-1.5',
	tag: 'inline-flex max-w-full items-center gap-1 bg-neutral-100 py-0.5 ps-2 pe-1 text-xs text-neutral-700 pointer-coarse:h-7.5 pointer-coarse:gap-0.5 pointer-coarse:py-0 pointer-coarse:ps-2.5 pointer-coarse:pe-0.5 dark:bg-neutral-800 dark:text-neutral-200',
	/** The text of a tag. Its minimum width keeps the touch area of the cross off its middle. */
	name: 'min-w-6 truncate text-center pointer-coarse:min-w-7',
	/** The cross. `::after` is what a finger can touch: it grows away from the name only. */
	remove:
		'relative shrink-0 after:absolute after:-inset-[5px] pointer-coarse:grid pointer-coarse:w-6 pointer-coarse:place-items-center pointer-coarse:self-stretch pointer-coarse:after:-inset-y-1 pointer-coarse:after:start-0 pointer-coarse:after:-end-2',
	/** The text field beside the tags. Under 16px, iOS zooms the page when the field gets focus. */
	input: 'pointer-coarse:h-7.5 pointer-coarse:text-base'
};
