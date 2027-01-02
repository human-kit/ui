import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { hydration, names, table } from '../../test-utils/chart.js';
import WordsTest from './words-test.svelte';

const MARKS = {
	box: {
		en: ['Median', 'Quartiles', 'Range', 'Outliers'],
		es: ['Mediana', 'Cuartiles', 'Rango', 'Valores atípicos'],
		pt: ['Mediana', 'Quartis', 'Intervalo', 'Valores atípicos'],
		fr: ['Médiane', 'Quartiles', 'Étendue', 'Valeurs aberrantes'],
		de: ['Median', 'Quartile', 'Spannweite', 'Ausreißer'],
		it: ['Mediana', 'Quartili', 'Intervallo', 'Valori anomali']
	},
	violin: {
		en: ['Median', 'Quartiles', 'Range', 'Values'],
		es: ['Mediana', 'Cuartiles', 'Rango', 'Valores'],
		pt: ['Mediana', 'Quartis', 'Intervalo', 'Valores'],
		fr: ['Médiane', 'Quartiles', 'Étendue', 'Valeurs'],
		de: ['Median', 'Quartile', 'Spannweite', 'Werte'],
		it: ['Mediana', 'Quartili', 'Intervallo', 'Valori']
	},
	candlestick: {
		en: ['Open', 'High', 'Low', 'Close'],
		es: ['Apertura', 'Máximo', 'Mínimo', 'Cierre'],
		pt: ['Abertura', 'Máxima', 'Mínima', 'Fechamento'],
		fr: ['Ouverture', 'Plus haut', 'Plus bas', 'Clôture'],
		de: ['Eröffnung', 'Hoch', 'Tief', 'Schluss'],
		it: ['Apertura', 'Massimo', 'Minimo', 'Chiusura']
	},
	chord: {
		en: ['Out', 'In'],
		es: ['Salida', 'Entrada'],
		pt: ['Saída', 'Entrada'],
		fr: ['Sortant', 'Entrant'],
		de: ['Ausgehend', 'Eingehend'],
		it: ['In uscita', 'In entrata']
	}
} as const;
type Mark = keyof typeof MARKS;
type Language = keyof (typeof MARKS)['box'];

const cases = Object.entries(MARKS).flatMap(([mark, languages]) =>
	Object.entries(languages).map(
		([language, list]) => [mark as Mark, language as Language, list] as const
	)
);
/** The words of the first name, without the key at its start and without the numbers. */
const words = () =>
	names()
		// The first point of a chord is a link, and a link has no words.
		.find((name) => name!.startsWith('a, '))!
		.split(', ')
		.slice(1)
		.map((part) => part.replace(/\s[\d.,\s–]+$/, ''));

describe('the built-in words of the marks', () => {
	it.each(cases)('%s has words for %s', async (mark, language, expected) => {
		await render(WordsTest, { mark, locale: language });
		expect(words()).toEqual(expected);
		// The table of a chord has the links, thus it has no words.
		if (mark !== 'chord') expect(table()[0].slice(-expected.length)).toEqual(expected);
	});

	it.each(Object.keys(MARKS) as Mark[])('%s uses the locale of the provider', async (mark) => {
		const screen = await render(WordsTest, { mark, provided: 'es-CO' });
		expect(words()).toEqual(MARKS[mark].es);
		await screen.rerender({ provided: 'de' });
		flushSync();
		expect(words()).toEqual(MARKS[mark].de);
		// The locale of the chart is nearer.
		await screen.rerender({ locale: 'fr-FR' });
		expect(words()).toEqual(MARKS[mark].fr);
	});

	it.each(Object.keys(MARKS) as Mark[])('%s keeps the words of the consumer', async (mark) => {
		const key = { box: 'median', violin: 'median', candlestick: 'open', chord: 'out' }[mark];
		await render(WordsTest, { mark, locale: 'es', valueLabels: { [key]: 'Mine' } });
		expect(words()).toEqual(['Mine', ...MARKS[mark].es.slice(1)]);
	});

	it.each(Object.keys(MARKS) as Mark[])(
		'%s uses English for a different language',
		async (mark) => {
			await render(WordsTest, { mark, locale: 'ja' });
			expect(words()).toEqual(MARKS[mark].en);
		}
	);

	it.each(Object.keys(MARKS) as Mark[])('%s hydrates the words of the provider', async (mark) => {
		const props = { mark, provided: 'es' };
		const result = await hydration('src/lib/chart/internal/words-test.svelte', WordsTest, props);
		expect(result.warnings).toEqual([]);
		expect(result.difference).toBe('');
		expect(result.server).toContain(MARKS[mark].es[0]);
	});
});
