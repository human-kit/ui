import type { LocalizedTable } from '../../internal/localized-strings.js';

// One constant per string, thus a bundle takes only the strings that its parts use.

export const PREVIOUS = {
	en: 'Previous',
	es: 'Anterior',
	pt: 'Anterior',
	fr: 'Précédent',
	de: 'Zurück',
	it: 'Precedente'
} satisfies LocalizedTable;

export const NEXT = {
	en: 'Next',
	es: 'Siguiente',
	pt: 'Próximo',
	fr: 'Suivant',
	de: 'Weiter',
	it: 'Successivo'
} satisfies LocalizedTable;

export const ALL_DAY = {
	en: 'All day',
	es: 'Todo el día',
	pt: 'Dia inteiro',
	fr: 'Toute la journée',
	de: 'Ganztägig',
	it: 'Tutto il giorno'
} satisfies LocalizedTable;

export const NO_EVENTS = {
	en: 'No events',
	es: 'Sin eventos',
	pt: 'Sem eventos',
	fr: 'Aucun événement',
	de: 'Keine Termine',
	it: 'Nessun evento'
} satisfies LocalizedTable;

export const MORE = {
	en: '+{count} more',
	es: '{count} más',
	pt: 'Mais {count}',
	fr: '+{count} autres',
	de: '+{count} weitere',
	it: 'Altri {count}'
} satisfies LocalizedTable;

export const MORE_LABEL = {
	en: '{count} more events, {date}',
	es: '{count} eventos más, {date}',
	pt: 'Mais {count} eventos, {date}',
	fr: '{count} autres événements, {date}',
	de: '{count} weitere Termine, {date}',
	it: 'Altri {count} eventi, {date}'
} satisfies LocalizedTable;

export const EVENT_COUNT = {
	en: '{date}, events: {count}',
	es: '{date}, eventos: {count}',
	pt: '{date}, eventos: {count}',
	fr: '{date}, événements : {count}',
	de: '{date}, Termine: {count}',
	it: '{date}, eventi: {count}'
} satisfies LocalizedTable;

export const EMPTY_TIME = {
	en: 'Empty time, {time}',
	es: 'Tiempo libre, {time}',
	pt: 'Horário livre, {time}',
	fr: 'Créneau libre, {time}',
	de: 'Freie Zeit, {time}',
	it: 'Orario libero, {time}'
} satisfies LocalizedTable;

export const INSTRUCTIONS = {
	en: 'Press Space to pick up the event. Use the arrow keys to move it, and Shift with the arrow keys to change its end. Press Space to drop it, or Escape to cancel.',
	es: 'Pulse Espacio para tomar el evento. Use las flechas para moverlo, y Mayús con las flechas para cambiar su final. Pulse Espacio para soltarlo, o Escape para cancelar.',
	pt: 'Pressione Espaço para pegar o evento. Use as setas para movê-lo, e Shift com as setas para mudar o fim. Pressione Espaço para soltá-lo, ou Esc para cancelar.',
	fr: 'Appuyez sur Espace pour saisir l’événement. Utilisez les flèches pour le déplacer, et Maj avec les flèches pour changer sa fin. Appuyez sur Espace pour le déposer, ou sur Échap pour annuler.',
	de: 'Drücken Sie die Leertaste, um den Termin aufzunehmen. Verschieben Sie ihn mit den Pfeiltasten, und ändern Sie sein Ende mit Umschalt und den Pfeiltasten. Drücken Sie die Leertaste zum Ablegen oder Escape zum Abbrechen.',
	it: 'Premi Spazio per prendere l’evento. Usa le frecce per spostarlo, e Maiusc con le frecce per cambiarne la fine. Premi Spazio per rilasciarlo, o Esc per annullare.'
} satisfies LocalizedTable;

export const CREATE_INSTRUCTIONS = {
	en: 'Use the arrow keys to go to a time, and Shift with the arrow keys to select more. Press Enter to create an event.',
	es: 'Use las flechas para ir a una hora, y Mayús con las flechas para seleccionar más. Pulse Intro para crear un evento.',
	pt: 'Use as setas para ir a um horário, e Shift com as setas para selecionar mais. Pressione Enter para criar um evento.',
	fr: 'Utilisez les flèches pour aller à une heure, et Maj avec les flèches pour sélectionner plus. Appuyez sur Entrée pour créer un événement.',
	de: 'Gehen Sie mit den Pfeiltasten zu einer Zeit, und wählen Sie mit Umschalt und den Pfeiltasten mehr aus. Drücken Sie Eingabe, um einen Termin zu erstellen.',
	it: 'Usa le frecce per andare a un orario, e Maiusc con le frecce per selezionare di più. Premi Invio per creare un evento.'
} satisfies LocalizedTable;
