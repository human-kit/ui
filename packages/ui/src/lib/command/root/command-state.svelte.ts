import { untrack } from 'svelte';
import { isComposingKey } from '../../internal/composition.js';
import { onFormReset } from '../../primitives/form-reset.js';
import { commandScore } from '../rank.js';
import type { CommandContext, CommandItem, CommandLoad, CommandRootProps } from '../types.js';

export type CommandSection = { group: string | undefined; items: CommandItem[]; start: number };

type Page = { item: CommandItem; query: string; active: CommandItem['id'] | null };

/** The rows that each key moves over. */
const STEPS: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10 };

/** The props of the root, as the state reads and writes them. */
export type CommandSource = {
	readonly items: CommandItem[];
	readonly load: CommandLoad | undefined;
	readonly loadDelay: number;
	readonly loading: boolean;
	readonly filter: CommandRootProps['filter'];
	readonly loop: boolean;
	readonly escape: 'close' | 'clear';
	query: string;
	open: boolean;
	onAction: (item: CommandItem) => void;
};

function sectionsOf(items: CommandItem[]): CommandSection[] {
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- it lives in this call only
	const groups = new Map<string | undefined, CommandItem[]>();
	for (const item of items) {
		const group = item.group || undefined;
		const members = groups.get(group);
		if (members) members.push(item);
		else groups.set(group, [item]);
	}
	let start = 0;
	return Array.from(groups, ([group, members]) => {
		const section = { group, items: members, start };
		start += members.length;
		return section;
	});
}

export class CommandState implements CommandContext {
	readonly id: string;
	readonly #source: CommandSource;
	readonly #firstQuery: string;

	#pages = $state.raw<Page[]>([]);
	#active = $state<CommandItem['id'] | null>(null);
	#loaded = $state.raw<CommandItem[]>([]);
	/** The `load` and the query of the last answer, or of its error. */
	#answered = $state.raw<{ load: CommandLoad; query: string }>();
	#attempt = $state(0);
	#inDialog = $state(false);
	error = $state.raw<unknown>();
	/** Whether the keyboard moved the active row last. */
	keyboard = $state(true);
	input = $state.raw<HTMLInputElement | null>(null);
	hasList = $state(false);
	trigger = $state.raw<HTMLElement | null>(null);
	/** Where the focus was when something that is not the trigger opened the menu. */
	origin = $state.raw<HTMLElement | null>(null);

	constructor(id: string, source: CommandSource) {
		this.id = id;
		this.#source = source;
		this.#firstQuery = untrack(() => source.query);
	}

	get query() {
		return this.#source.query;
	}
	get page() {
		return this.#pages.at(-1)?.item;
	}
	get isOpen() {
		return this.#source.open;
	}
	get isLoading() {
		return this.#source.loading || this.#isDue;
	}
	/** Whether `load` did not answer for this query yet. It is true before the effect that calls it. */
	get #isDue() {
		const answered = this.#answered;
		return this.#runsLoad && (answered?.load !== this.#load || answered?.query !== this.query);
	}
	get count() {
		return this.options.length;
	}
	get #load() {
		return this.page ? this.page.load : this.#source.load;
	}

	/** A menu in a dialog loads only while it is open. */
	get #runsLoad() {
		return !!this.#load && !(this.#inDialog && !this.isOpen);
	}

	readonly sections: CommandSection[] = $derived.by(() => {
		const items = this.page ? (this.page.items ?? []) : this.#source.items;
		const { filter } = this.#source;
		const query = this.query.trim();
		if (!query || filter === null) return sectionsOf(items.concat(this.#loaded));
		const score = filter ?? commandScore;
		return sectionsOf(
			items
				.map((item) => ({ item, score: Number(score(item, query)) }))
				.filter((entry) => entry.score > 0)
				.sort((a, b) => b.score - a.score)
				.map((entry) => entry.item)
				.concat(this.#loaded)
		);
	});

	/** The rows in the order of the screen. */
	readonly options: CommandItem[] = $derived(this.sections.flatMap((section) => section.items));

	/**
	 * The rows that the keys can go to. The rows of an older query stay on screen until the new ones
	 * come, but Enter must not run them. With `loading`, each row can be one of those.
	 */
	private readonly choices: CommandItem[] = $derived.by(() => {
		if (this.#source.loading) return [];
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- it lives in this call only
		const old = new Set(this.#isDue ? this.#loaded : []);
		return this.options.filter((item) => !item.disabled && !old.has(item));
	});

	/** The last row that the user went to, and otherwise the first one. */
	private readonly current: CommandItem | undefined = $derived(
		this.options.find((item) => item.id === this.#active && !item.disabled) ??
			this.options.find((item) => !item.disabled)
	);

	/** The row that Enter runs. */
	readonly active: CommandItem | undefined = $derived(
		this.choices.find((item) => item === this.current) ?? this.choices[0]
	);

	/**
	 * The row that the list keeps in view. While no row is active it is the current one, thus the
	 * list does not move when the rows of a `loading` become active again.
	 */
	readonly inView: CommandItem | undefined = $derived(this.active ?? this.current);

	optionId(item: CommandItem) {
		return `${this.id}-item-${item.id}`;
	}
	get listId() {
		return `${this.id}-list`;
	}

	setActive(item: CommandItem, keyboard = false) {
		// A pointer on an old row must not choose it for the answer that comes.
		if (!this.choices.some((choice) => choice.id === item.id)) return;
		this.keyboard = keyboard;
		this.#active = item.id;
	}

	/** Moves the active row over `step` rows that are not disabled. */
	move(step: number) {
		const choices = this.choices;
		if (!choices.length) return;
		const from = this.active ? choices.indexOf(this.active) : -1;
		const last = choices.length - 1;
		let to = from + step;
		if (this.#source.loop && Math.abs(step) === 1) to = (to + choices.length) % choices.length;
		this.setActive(choices[Math.max(0, Math.min(last, to))], true);
	}

	setQuery = (query: string) => {
		if (query === this.query) return;
		this.#active = null;
		this.keyboard = true;
		this.#source.query = query;
	};

	setOpen(open: boolean, origin: HTMLElement | null = null) {
		if (open === this.isOpen) return;
		if (open) this.origin = origin === this.trigger ? null : origin;
		this.#source.open = open;
	}

	open = () => {
		const active = document.activeElement;
		this.setOpen(true, active instanceof HTMLElement && active !== document.body ? active : null);
	};
	close = () => this.setOpen(false);

	run(item: CommandItem) {
		if (item.disabled) return;
		if (item.items || item.load) {
			this.#pages = [...this.#pages, { item, query: this.query, active: item.id }];
			this.#show('', null);
			return;
		}
		// First the close, so an action that opens a dialog or moves the focus has the last word.
		if (!item.keepOpen && this.#inDialog) this.close();
		item.onAction?.();
		this.#source.onAction(item);
	}

	back = () => {
		const page = this.#pages.at(-1);
		if (!page) return;
		this.#pages = this.#pages.slice(0, -1);
		this.#show(page.query, page.active);
		this.input?.focus({ preventScroll: true });
	};

	retry = () => {
		this.#attempt += 1;
		// The button that called this goes away with the error.
		this.input?.focus({ preventScroll: true });
	};

	#show(query: string, active: CommandItem['id'] | null) {
		this.#loaded = [];
		this.#answered = undefined;
		this.error = undefined;
		this.#source.query = query;
		this.#active = active;
		this.keyboard = true;
	}

	/** The menu is in a dialog: it starts again each time that it opens. */
	connectDialog() {
		this.#inDialog = true;
		$effect.pre(() => {
			// The panel of the last time is still there, in its exit animation.
			if (this.isOpen && untrack(() => this.input)) untrack(() => this.#reset());
		});
	}

	#reset() {
		if (!this.#inDialog) return;
		this.#pages = [];
		this.#show('', null);
	}

	/** The form of the field goes back to its first values. */
	#resetWithForm = () => {
		const query = this.#firstQuery;
		if (this.page) {
			this.#pages = [];
			this.#show(query, null);
		} else this.setQuery(query);
		this.#active = null;
	};

	connectInput(input: HTMLInputElement) {
		this.input = input;
		onFormReset(input, this.#resetWithForm);
		return () => {
			this.input = null;
			// The panel is gone: a reset at the close would change its content while it goes.
			this.#reset();
		};
	}

	/** Runs `load` for the page and the query, and drops the answer of the one before. */
	connectLoad() {
		let last: CommandLoad | undefined;
		$effect(() => {
			const load = this.#load;
			const query = this.query;
			void this.#attempt;
			if (!load || !this.#runsLoad) {
				last = undefined;
				return;
			}
			const controller = new AbortController();
			const { signal } = controller;
			const delay = load === last ? untrack(() => this.#source.loadDelay) : 0;
			last = load;
			// Also for a query that had its answer before, and for `retry`.
			this.#answered = undefined;
			const timer = setTimeout(async () => {
				try {
					const items = await load(query, { signal });
					if (signal.aborted) return;
					this.#loaded = items;
					this.error = undefined;
				} catch (error) {
					if (signal.aborted) return;
					this.#loaded = [];
					this.error = error;
				}
				this.#answered = { load, query };
			}, delay);
			return () => {
				clearTimeout(timer);
				controller.abort();
			};
		});
	}

	onKeydown = (event: KeyboardEvent) => {
		if (isComposingKey(event)) return;
		const { key } = event;
		const step = STEPS[key];
		if (step) {
			// With a modifier, these keys select text, move the caret or change the tab.
			if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
			this.move(step);
		} else if (key === 'Enter') {
			// A held key must not run a row that came after the press, nor submit a form.
			if (!event.repeat) {
				if (this.active) this.press(this.active, event);
				// While the rows are on their way, a form around the field must not take the key.
				else if (!this.isLoading) return;
			}
		} else if (key === 'Backspace' && !this.query && this.page) {
			// A held key that emptied the field stops there.
			if (!event.repeat) this.back();
		} else if (
			key === 'Escape' &&
			this.#source.escape === 'clear' &&
			(event.repeat || this.query || this.page)
		) {
			// The dialog around it must not take the same key.
			event.stopPropagation();
			// A held key makes one step: its repeats must not clear, go back or close.
			if (!event.repeat) {
				if (this.query) this.setQuery('');
				else this.back();
			}
		} else return;
		event.preventDefault();
	};

	/** Runs an item from a key. A link gets a click, so the router of the app sees it. */
	press(item: CommandItem, event?: KeyboardEvent) {
		if (item.disabled) return;
		if (!item.href) return this.run(item);
		const row = document.getElementById(this.optionId(item));
		const link = row ?? Object.assign(document.createElement('a'), { href: item.href });
		if (!row) {
			link.hidden = true;
			document.body.append(link);
			this.run(item);
		}
		link.dispatchEvent(
			new MouseEvent('click', {
				bubbles: true,
				cancelable: true,
				ctrlKey: event?.ctrlKey,
				metaKey: event?.metaKey,
				shiftKey: event?.shiftKey
			})
		);
		if (!row) link.remove();
	}

	/** An item, on this page or on one below it, that agrees with the test. */
	findItem(test: (item: CommandItem) => boolean): CommandItem | undefined {
		const search = (items: CommandItem[]): CommandItem | undefined => {
			for (const item of items) {
				const found = test(item) ? item : item.items && search(item.items);
				if (found) return found;
			}
		};
		return search(this.#source.items);
	}
}
