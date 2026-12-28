import { MediaQuery } from 'svelte/reactivity';

const read = () => {
	try {
		return JSON.parse(localStorage.getItem('hk-kitchen-ui') ?? '{}');
	} catch {
		return {};
	}
};
const stored = read();
const one = <const T extends string>(value: unknown, list: readonly T[], fallback: T) =>
	list.find((item) => item === value) ?? fallback;

export const prefs = $state({
	lang: one(stored.lang, ['es', 'en'], 'es'),
	theme: one(stored.theme, ['system', 'light', 'dark'], 'system'),
	density: one(stored.density, ['compact', 'normal', 'roomy'], 'normal'),
	dir: one(stored.dir, ['ltr', 'rtl'], 'ltr')
});

export const savePrefs = () => {
	try {
		localStorage.setItem('hk-kitchen-ui', JSON.stringify(prefs));
	} catch {
		// The sandbox can refuse the storage.
	}
};

/** The text in the language of the page. */
export const t = (es: string, en: string) => (prefs.lang === 'es' ? es : en);
export const locale = () => (prefs.lang === 'es' ? 'es-AR' : 'en-US');
/** Right to left with a language that reads left to right: a sign stays at its side of the number. */
export const bidi = (text: string) => (prefs.dir === 'rtl' ? `\u2066${text}\u2069` : text);

export const narrow = new MediaQuery('(max-width: 899px)');
export const coarse = new MediaQuery('(pointer: coarse)');

/** The height of a row for the density. A finger needs 44px. */
export const rowHeight = () => {
	if (coarse.current) return prefs.density === 'compact' ? 36 : prefs.density === 'roomy' ? 52 : 44;
	return prefs.density === 'compact' ? 28 : prefs.density === 'roomy' ? 44 : 34;
};

export type Entry = { id: number; time: string; text: string };

const clock = new Intl.DateTimeFormat('es-AR', { timeStyle: 'medium', hour12: false });

export const createLog = () => {
	let entries = $state.raw<Entry[]>([]);
	let next = 0;
	return {
		get entries() {
			return entries;
		},
		add(text: string) {
			const time = clock.format(Date.now());
			entries = [{ id: ++next, time, text }, ...entries].slice(0, 30);
		},
		clear() {
			entries = [];
		}
	};
};
export type Log = ReturnType<typeof createLog>;
