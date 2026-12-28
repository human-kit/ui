export type HeaderGroupMessages = {
	/** The name of the button of a header group. */
	expandGroup(title: string): string;
	collapseGroup(title: string): string;
	/** The name of the handle that changes the width of a header group. */
	resizeGroup(title: string): string;
};

export const en: HeaderGroupMessages = {
	expandGroup: (title) => `Expand ${title}`,
	collapseGroup: (title) => `Collapse ${title}`,
	resizeGroup: (title) => `Resize ${title}`
};

export const es: HeaderGroupMessages = {
	expandGroup: (title) => `Expandir ${title}`,
	collapseGroup: (title) => `Contraer ${title}`,
	resizeGroup: (title) => `Cambiar el ancho de ${title}`
};
