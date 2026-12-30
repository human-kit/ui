/*
 * The classes that the demos of one family share. A page shows the code of one demo, and a reader
 * copies it, thus `lib/docs/shared-classes.ts` writes these strings in place of each name, such as
 * `{listRow.touch}`, in that code.
 */

/** A row of a list of options, and of a menu. */
export const listRow = {
	/** On a touch screen, each row is a target of 40px. */
	touch: 'pointer-coarse:min-h-10 pointer-coarse:py-2.5',
	/** The press of a finger or of a mouse, for a row that gets `data-pressed`. */
	press: 'data-[pressed=true]:bg-neutral-200 dark:data-[pressed=true]:bg-neutral-700',
	/** The highlighted row in a contrast theme, which takes the backgrounds away. */
	forced:
		'forced-colors:data-[focused=true]:forced-color-adjust-none forced-colors:data-[focused=true]:bg-[Highlight] forced-colors:data-[focused=true]:text-[HighlightText] forced-colors:data-[focused=true]:**:text-inherit'
};

/**
 * The height of the list of a popup on a touch screen. A long list stops in the middle of a row,
 * thus a person sees that it scrolls. A list of ten rows is no taller than it was with rows of
 * 27px, thus its popup opens on the same side of the field.
 */
export const popupList = {
	/** Six rows and a half. `ComboBox` and `Select` keep it inside the room of their popup. */
	touch: 'pointer-coarse:max-h-[16.25rem] pointer-coarse:overflow-auto',
	/** For `Mention`: its list must keep itself inside the room, padding and border apart. */
	mention:
		'pointer-coarse:max-h-[min(16.25rem,calc(var(--available-height,100dvh)-0.625rem))] pointer-coarse:overflow-auto',
	/** Under a search field, which takes the room of one row. */
	underSearch: 'pointer-coarse:max-h-[min(13.75rem,calc(var(--available-height,100dvh)-2.75rem))]'
};

/** A `Select.Trigger` with a border. */
export const selectTrigger = {
	/** The hover of a mouse and the press. */
	states:
		'transition-colors duration-100 data-hovered:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 dark:data-hovered:bg-neutral-800 dark:data-pressed:bg-neutral-700',
	/** The ring of the keyboard. */
	focus:
		'data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-solid data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white'
};

/** A day of a calendar. Each demo adds the size of its cells and the colour of their numbers. */
export const calendarDay = {
	/** The hover, the press, the ring of the keyboard, today and the days out of reach. */
	look: 'items-center justify-center text-sm outline-none transition-colors duration-150 data-hovered:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 data-focus-visible:relative data-focus-visible:z-10 data-focus-visible:outline-offset-1 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-neutral-900 forced-colors:data-focus-visible:outline-solid forced-colors:data-focus-visible:outline-[CanvasText] data-today:font-semibold data-today:underline data-today:underline-offset-4 data-disabled:cursor-not-allowed data-disabled:opacity-40 data-unavailable:opacity-40 data-outside-month:opacity-40 dark:data-hovered:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-focus-visible:outline-white',
	/** The selected day of a calendar that takes one day. */
	selected:
		'data-selected:bg-neutral-900 data-selected:text-white dark:data-selected:bg-white dark:data-selected:text-neutral-900 forced-colors:data-selected:forced-color-adjust-none forced-colors:data-selected:bg-[Highlight] forced-colors:data-selected:text-[HighlightText]',
	/** The two ends of a range and the days between them. */
	range:
		'data-in-range:bg-neutral-100 data-range-start:bg-neutral-900 data-range-start:text-white data-range-end:bg-neutral-900 data-range-end:text-white dark:data-in-range:bg-neutral-800 dark:data-range-start:bg-white dark:data-range-start:text-neutral-900 dark:data-range-end:bg-white dark:data-range-end:text-neutral-900 forced-colors:data-in-range:forced-color-adjust-none forced-colors:data-in-range:bg-[Highlight] forced-colors:data-in-range:text-[HighlightText] forced-colors:data-range-start:forced-color-adjust-none forced-colors:data-range-start:bg-[Highlight] forced-colors:data-range-start:text-[HighlightText] forced-colors:data-range-end:forced-color-adjust-none forced-colors:data-range-end:bg-[Highlight] forced-colors:data-range-end:text-[HighlightText]'
};

/**
 * A field with tags: `TagsInput` and the multiple `ComboBox`. `tag-field.test.ts` compares its
 * measures in the demos.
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
	input: 'pointer-coarse:h-7.5 pointer-coarse:text-[16px]'
};
