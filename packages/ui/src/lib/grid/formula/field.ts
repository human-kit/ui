/** What the two parts of the field of a formula get. */
export type Suggestion = { id: string; label: string; hint: string };

export type FieldProps = {
	/** The text at the start. */
	initial: string;
	/** The name of the field. */
	label: string;
	describedby?: string;
	/** The references of a text, in order. Each color is a number from 0 to 5. */
	spans(text: string): readonly { start: number; end: number; color: number }[];
	onchange(text: string, caret: number): void;
	/** A key that the suggestions do not use. */
	onkey(event: KeyboardEvent): void;
	onfocus?(): void;
	onblur?(event: FocusEvent): void;
};
