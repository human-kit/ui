import { untrack } from 'svelte';
import { onFormReset } from '../../primitives/form-reset.js';
import { commandScore } from '../rank.js';
import type { CommandContext, CommandItem, CommandLoad, CommandRootProps } from '../types.js';

export type CommandSection = { group: string | undefined; items: CommandItem[]; start: number };

type Page = { item: CommandItem; query: string; active: CommandItem['id'] | null };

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
	#pending = $state(false);
	/** The `load` that gave the last answer, or its error. */
	#answered = $state.raw<CommandLoad>();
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
		// The first render comes before the effect that calls `load`, and the server has no effects.
		const isDue = this.#runsLoad && this.#load !== this.#answered;
		return this.#pending || this.#source.loading || isDue;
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

	/** The row that Enter runs: the last one that the user went to, and otherwise the first one. */
	readonly active: CommandItem | undefined = $derived(
		this.options.find((item) => item.id === this.#active && !item.disabled) ??
			this.options.find((item) => !item.disabled)
	);

	optionId(item: CommandItem) {
		return `${this.id}-item-${item.id}`;
	}
	get listId() {
		return `${this.id}-list`;
	}

	setActive(item: CommandItem, keyboard = false) {
		this.keyboard = keyboard;
		this.#active = item.id;
	}

	/** Moves the active row over `step` rows that are not disabled. */
	move(step: number) {
		const enabled = this.options.filter((item) => !item.disabled);
		if (!enabled.length) return;
		const from = this.active ? enabled.indexOf(this.active) : -1;
		const last = enabled.length - 1;
		let to = from + step;
		if (this.#source.loop && Math.abs(step) === 1) to = (to + enabled.length) % enabled.length;
		this.setActive(enabled[Math.max(0, Math.min(last, to))], true);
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
			this.#pending = true;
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
				this.#answered = load;
				this.#pending = false;
			}, delay);
			return () => {
				clearTimeout(timer);
				controller.abort();
				this.#pending = false;
			};
		});
	}

	onKeydown = (event: KeyboardEvent) => {
		if (event.isComposing || event.keyCode === 229) return;
		const { key } = event;
		if (key === 'ArrowDown') this.move(1);
		else if (key === 'ArrowUp') this.move(-1);
		else if (key === 'PageDown') this.move(10);
		else if (key === 'PageUp') this.move(-10);
		else if (key === 'Enter') {
			if (!this.active) return;
			this.press(this.active, event);
		} else if (key === 'Backspace' && !this.query && this.page) this.back();
		else if (key === 'Escape' && this.#source.escape === 'clear' && (this.query || this.page)) {
			// The dialog around it must not take the same key.
			event.stopPropagation();
			if (this.query) this.setQuery('');
			else this.back();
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
