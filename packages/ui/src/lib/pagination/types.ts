import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';

/** A page number, or a gap between two of them. */
export type PaginationPlace = number | 'start-gap' | 'end-gap';

export type PaginationContext = {
	/** The current page, from 1. */
	readonly page: number;
	/** How many pages there are. It is `undefined` when nobody knows. */
	readonly count: number | undefined;
	readonly pageSize: number;
	/** How many items there are, when you give `total`. */
	readonly total: number | undefined;
	/** The number of the first item of the page, from 1. It is 0 when there are no items. */
	readonly from: number;
	/** The number of the last item of the page. */
	readonly to: number;
	/** The places of the row, for a list of your own. */
	readonly places: readonly PaginationPlace[];
	readonly hasPrevious: boolean;
	readonly hasNext: boolean;
	setPage: (page: number) => void;
	/** Changes the page size, and goes to the page that has the first item of the current one. */
	setPageSize: (pageSize: number) => void;
};

export type PaginationRootProps = Omit<HTMLAttributes<HTMLElement>, 'children' | 'class'> & {
	/** The current page, from 1. Use `bind:page`. */
	page?: number;
	/** The page at the start, when you give no `page`. */
	defaultPage?: number;
	/** How many pages there are. */
	count?: number;
	/** How many items there are. With `pageSize`, it gives the number of pages. */
	total?: number;
	/** How many items a page has. Use `bind:pageSize`. */
	pageSize?: number;
	/** There is a next page. Use it when you give no `count` and no `total`. */
	hasNext?: boolean;
	/** How many pages show on each side of the current one. */
	siblings?: number;
	/** The address of a page. The controls are then links, and the page comes from your address. */
	href?: (page: number) => string;
	/** Disables all of the controls. */
	disabled?: boolean;
	/** The component calls it when the user goes to a different page. */
	onPageChange?: (page: number) => void;
	/** The component calls it when `setPageSize` changes the page size. */
	onPageSizeChange?: (pageSize: number) => void;
	/** The parts. The snippet receives the state of the pagination. */
	children?: Snippet<[pagination: PaginationContext]>;
	class?: string;
	/** A bindable reference to the element. */
	element?: HTMLElement | null;
};

export type PaginationListProps = Omit<HTMLAttributes<HTMLUListElement>, 'children' | 'class'> & {
	/** Draws one place. By default it is a `Pagination.Item` with no style. */
	children?: Snippet<[place: PaginationPlace]>;
	class?: string;
	/** A bindable reference to the element. */
	element?: HTMLUListElement | null;
};

type ControlProps = Omit<
	HTMLAttributes<HTMLAnchorElement | HTMLButtonElement>,
	'children' | 'class'
> & {
	class?: string;
	/** A bindable reference to the link or the button. */
	element?: HTMLElement | null;
};

export type PaginationItemProps = ControlProps & {
	/** The place that the snippet of `Pagination.List` gives. */
	place: PaginationPlace;
	/** The content. By default it is the number, or an ellipsis for a gap. */
	children?: Snippet;
};

export type PaginationStepProps = ControlProps & {
	/** Disables this control. At an end it is disabled without this prop. */
	disabled?: boolean;
	/** The content, for example an icon. The name comes from the component. */
	children?: Snippet;
};

export type PaginationStatusProps = Omit<HTMLAttributes<HTMLElement>, 'children' | 'class'> & {
	/** The text. By default it is "Page 2 of 10". */
	children?: Snippet<[pagination: PaginationContext]>;
	class?: string;
	/** A bindable reference to the element. */
	element?: HTMLElement | null;
};
