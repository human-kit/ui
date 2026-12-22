import { describe, expect, it } from 'vitest';
import { buildDatePickerSegments } from './date-utils.js';

// The letters of the empty segments, as day, month and year.
function letters(locale: string): [string, string, string] {
	const byType = new Map(
		buildDatePickerSegments(locale)
			.filter((part) => part.type !== 'literal')
			.map((part) => [part.type, part.placeholder])
	);
	return [byType.get('day')!, byType.get('month')!, byType.get('year')!];
}

function emptyText(locale: string): string {
	return buildDatePickerSegments(locale)
		.map((part) => part.text)
		.join('');
}

describe('buildDatePickerSegments placeholders', () => {
	it.each([
		['en', ['dd', 'mm', 'yyyy']],
		['en-GB', ['dd', 'mm', 'yyyy']],
		['es', ['dd', 'mm', 'aaaa']],
		['es-CO', ['dd', 'mm', 'aaaa']],
		['pt-BR', ['dd', 'mm', 'aaaa']],
		['fr', ['jj', 'mm', 'aaaa']],
		['de', ['TT', 'MM', 'JJJJ']],
		['it', ['gg', 'mm', 'aaaa']],
		['nl', ['dd', 'mm', 'jjjj']],
		['pl', ['dd', 'mm', 'rrrr']],
		['ru', ['дд', 'мм', 'гггг']],
		['uk', ['дд', 'мм', 'рррр']],
		['tr', ['gg', 'aa', 'yyyy']],
		['sv', ['dd', 'mm', 'åååå']],
		['nb', ['dd', 'mm', 'åååå']],
		['fi', ['pp', 'kk', 'vvvv']],
		['cs', ['dd', 'mm', 'rrrr']],
		['ja', ['日', '月', '年']],
		['ko', ['일', '월', '연도']],
		['zh-Hans-CN', ['日', '月', '年']],
		['ar', ['يوم', 'شهر', 'سنة']],
		['he', ['יום', 'חודש', 'שנה']]
	])('shows the letters of %s for each empty segment', (locale, expected) => {
		expect(letters(locale)).toEqual(expected);
	});

	it('keeps the order of the segments and the separators of Intl', () => {
		expect(emptyText('es-CO')).toBe('dd/mm/aaaa');
		expect(emptyText('fr')).toBe('jj/mm/aaaa');
		expect(emptyText('de')).toBe('TT.MM.JJJJ');
		expect(emptyText('en-GB')).toBe('dd/mm/yyyy');
		expect(emptyText('en-US')).toBe('mm/dd/yyyy');
	});

	it('uses the English letters for a language that has no entry', () => {
		expect(letters('xx-YY')).toEqual(['dd', 'mm', 'yyyy']);
		expect(letters('ro')).toEqual(['dd', 'mm', 'yyyy']);
	});

	it('resolves a regional variant to its language, in any case', () => {
		expect(letters('ES-co')).toEqual(letters('es'));
		expect(letters('pt-PT')).toEqual(letters('es'));
	});

	it('keeps the filled value and the placeholder letters apart', () => {
		const parts = buildDatePickerSegments('fr', '2026-02-10').filter(
			(part) => part.type !== 'literal'
		);
		expect(parts.map((part) => part.text)).toEqual(['10', '02', '2026']);
		expect(parts.map((part) => part.placeholder)).toEqual(['jj', 'mm', 'aaaa']);
		expect(parts.some((part) => part.isPlaceholder)).toBe(false);
	});
});
