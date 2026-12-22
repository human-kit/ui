import type { LocalizedTable } from '../localized-strings.js';

// One constant per string, thus a bundle takes only the strings that its parts use.

export const TODAY = {
	en: 'Today',
	es: 'Hoy',
	pt: 'Hoje',
	fr: 'Aujourd’hui',
	de: 'Heute',
	it: 'Oggi'
} satisfies LocalizedTable;

export const NO_TITLE = {
	en: 'No title',
	es: 'Sin título',
	pt: 'Sem título',
	fr: 'Sans titre',
	de: 'Ohne Titel',
	it: 'Senza titolo'
} satisfies LocalizedTable;

export const NOT_AVAILABLE = {
	en: '{time}. Not available.',
	es: '{time}. No disponible.',
	pt: '{time}. Indisponível.',
	fr: '{time}. Non disponible.',
	de: '{time}. Nicht verfügbar.',
	it: '{time}. Non disponibile.'
} satisfies LocalizedTable;

export const MOVED = {
	en: '{item} is now at {time}.',
	es: '{item} ahora está en {time}.',
	pt: '{item} agora está em {time}.',
	fr: '{item} est maintenant à {time}.',
	de: '{item} ist jetzt bei {time}.',
	it: '{item} ora è alle {time}.'
} satisfies LocalizedTable;

export const REFUSED = {
	en: 'The change of {item} was not accepted.',
	es: 'No se aceptó el cambio de {item}.',
	pt: 'A alteração de {item} não foi aceita.',
	fr: 'La modification de {item} n’a pas été acceptée.',
	de: 'Die Änderung von {item} wurde nicht angenommen.',
	it: 'La modifica di {item} non è stata accettata.'
} satisfies LocalizedTable;
