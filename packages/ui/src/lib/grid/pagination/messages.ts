export type PaginationMessages = {
	/** The name of the navigation. */
	label: string;
	first: string;
	previous: string;
	next: string;
	last: string;
	/** The name of the choice of the rows on each page. */
	size: string;
	/** The choice that fits the rows to the height of the grid. */
	auto: string;
	/** The numbers are texts as the locale writes them. */
	range(from: string, to: string, total: string): string;
	page(page: string, pages: string): string;
	/** The name of the button of one page. */
	pageName(page: string): string;
	/** The range while a server has not told how many rows there are. */
	openRange(from: string, to: string): string;
};

export const en: PaginationMessages = {
	label: 'Pagination',
	first: 'First page',
	previous: 'Previous page',
	next: 'Next page',
	last: 'Last page',
	size: 'Rows per page',
	auto: 'Auto',
	range: (from, to, total) => `${from}–${to} of ${total}`,
	page: (page, pages) => `Page ${page} of ${pages}`,
	pageName: (page) => `Page ${page}`,
	openRange: (from, to) => `${from}–${to}`
};

export const es: PaginationMessages = {
	label: 'Paginación',
	first: 'Primera página',
	previous: 'Página anterior',
	next: 'Página siguiente',
	last: 'Última página',
	size: 'Filas por página',
	auto: 'Automático',
	range: (from, to, total) => `${from}–${to} de ${total}`,
	page: (page, pages) => `Página ${page} de ${pages}`,
	pageName: (page) => `Página ${page}`,
	openRange: (from, to) => `${from}–${to}`
};
