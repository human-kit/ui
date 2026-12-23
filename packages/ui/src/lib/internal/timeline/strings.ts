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

/** A change that your code did not accept. `from` is where the item stays. */
export const REFUSED = {
	en: 'The change of {item} was not accepted. It stays at {from}.',
	es: 'No se aceptó el cambio de {item}. Se queda en {from}.',
	pt: 'A alteração de {item} não foi aceita. Fica em {from}.',
	fr: 'La modification de {item} n’a pas été acceptée. Reste à {from}.',
	de: 'Die Änderung von {item} wurde nicht angenommen. Bleibt bei {from}.',
	it: 'La modifica di {item} non è stata accettata. Resta a {from}.'
} satisfies LocalizedTable;

/** A drop on a place that `canChange` or a blocked range refuses. `from` is where the item stays. */
export const CANNOT_MOVE = {
	en: 'Cannot move {item} to {time}. It stays at {from}.',
	es: 'No se puede mover {item} a {time}. Se queda en {from}.',
	pt: 'Não é possível mover {item} para {time}. Fica em {from}.',
	fr: 'Impossible de déplacer {item} vers {time}. Reste à {from}.',
	de: '{item} kann nicht nach {time} verschoben werden. Bleibt bei {from}.',
	it: 'Impossibile spostare {item} a {time}. Resta a {from}.'
} satisfies LocalizedTable;
