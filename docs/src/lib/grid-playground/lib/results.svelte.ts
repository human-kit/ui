import { checks, sections, type Check, type SectionId } from './checks';
import { coarse, t } from './ui.svelte';

/** What the person said of a check: it works, or it does not, with a note. */
export type Result = { state: 'ok' | 'bad'; note?: string };

const KEY = 'hk-grid-checks';
const read = (): Record<string, Result> => {
	try {
		return JSON.parse(localStorage.getItem(KEY) ?? '{}');
	} catch {
		return {};
	}
};

let results = $state.raw(read());
const write = (next: Record<string, Result>) => {
	results = next;
	try {
		localStorage.setItem(KEY, JSON.stringify(next));
	} catch {
		// The frame of the page can refuse the storage: the results stay until the page closes.
	}
};

/** The checks of a section, without the ones that need a keyboard or a mouse on a phone. */
export const checksOf = (section: SectionId) =>
	checks.filter((check) => check.section === section && !(check.desktop && coarse.current));

export const resultOf = (check: Check): Result | undefined => results[check.id];

/** The same answer again takes it away. */
export const mark = (check: Check, state: Result['state']) => {
	const { [check.id]: before, ...others } = results;
	write(before?.state === state ? others : { ...others, [check.id]: { ...before, state } });
};
export const annotate = (check: Check, note: string) =>
	write({ ...results, [check.id]: { state: results[check.id]?.state ?? 'bad', note } });
export const clearResults = () => write({});

export const progress = (list: readonly Check[]) => {
	const answered = list.map((check) => results[check.id]?.state);
	return {
		total: list.length,
		ok: answered.filter((state) => state === 'ok').length,
		bad: answered.filter((state) => state === 'bad').length
	};
};

/** The results as a text to send: what fails, with its notes, and what nobody tried. */
export const report = () => {
	const shown = sections.flatMap(({ id }) => checksOf(id));
	const { total, ok, bad } = progress(shown);
	const lines = [
		`Grid: ${ok} ${t('andan', 'work')}, ${bad} ${t('fallan', 'fail')}, ${total - ok - bad} ${t('sin probar', 'not tried')}`,
		`${navigator.userAgent}`
	];
	for (const { id, es, en } of sections) {
		const failed = checksOf(id).filter((check) => results[check.id]?.state === 'bad');
		if (failed.length) lines.push('', t(es, en));
		for (const check of failed) {
			const note = results[check.id].note?.trim();
			lines.push(`✗ ${t(check.es, check.en)}${note ? `\n  → ${note}` : ''}`);
		}
	}
	return lines.join('\n');
};
