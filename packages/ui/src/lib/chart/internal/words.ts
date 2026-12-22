import { fromStore, readable } from 'svelte/store';
import { localize, type LocalizedTable } from '../../internal/localized-strings.js';
import { getLocaleContext } from '../../locale-provider/context.js';
import type { ChartContext } from '../root/context.js';

// The built-in words of the marks. They are here and not in the table of the strings by key,
// because a component that reads a string by its key takes all of that table.

const word = (en: string, es: string, pt: string, fr: string, de: string, it: string) =>
	({ en, es, pt, fr, de, it }) satisfies LocalizedTable;

export const SUMMARY_WORDS = /* @__PURE__ */ (() => ({
	median: word('Median', 'Mediana', 'Mediana', 'Médiane', 'Median', 'Mediana'),
	quartiles: word('Quartiles', 'Cuartiles', 'Quartis', 'Quartiles', 'Quartile', 'Quartili'),
	range: word('Range', 'Rango', 'Intervalo', 'Étendue', 'Spannweite', 'Intervallo')
}))();

export const OUTLIERS_WORD = /* @__PURE__ */ word(
	'Outliers',
	'Valores atípicos',
	'Valores atípicos',
	'Valeurs aberrantes',
	'Ausreißer',
	'Valori anomali'
);

export const COUNT_WORD = /* @__PURE__ */ word(
	'Values',
	'Valores',
	'Valores',
	'Valeurs',
	'Werte',
	'Valori'
);

export const CANDLE_WORDS = /* @__PURE__ */ (() => ({
	open: word('Open', 'Apertura', 'Abertura', 'Ouverture', 'Eröffnung', 'Apertura'),
	high: word('High', 'Máximo', 'Máxima', 'Plus haut', 'Hoch', 'Massimo'),
	low: word('Low', 'Mínimo', 'Mínima', 'Plus bas', 'Tief', 'Minimo'),
	close: word('Close', 'Cierre', 'Fechamento', 'Clôture', 'Schluss', 'Chiusura')
}))();

export const EMPTY_WORD = /* @__PURE__ */ word(
	'No data',
	'Sin datos',
	'Sem dados',
	'Aucune donnée',
	'Keine Daten',
	'Nessun dato'
);

export const FLOW_WORDS = /* @__PURE__ */ (() => ({
	out: word('Out', 'Salida', 'Saída', 'Sortant', 'Ausgehend', 'In uscita'),
	in: word('In', 'Entrada', 'Entrada', 'Entrant', 'Eingehend', 'In entrata')
}))();

/**
 * The words of a mark: the ones from the consumer, and for the others the built-in words in the
 * language of the `locale` of the chart, or of `LocaleProvider` when the chart has no `locale`.
 * Call it at the start of the mark, and call its result in a derived value.
 */
export function useWords<K extends string>(
	ctx: ChartContext,
	tables: Record<K, LocalizedTable>,
	own: () => Partial<Record<K, string>> | undefined
): () => Record<K, string> {
	const provided = fromStore(getLocaleContext()?.locale ?? readable(undefined));
	return () => {
		const [locale, labels] = [ctx.locale ?? provided.current, own()];
		const out = {} as Record<K, string>;
		for (const name in tables) out[name] = labels?.[name] ?? localize(locale, tables[name]);
		return out;
	};
}
