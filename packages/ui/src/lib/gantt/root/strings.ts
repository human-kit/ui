import type { LocalizedTable } from '../../internal/localized-strings.js';

// One constant per string, thus a bundle takes only the strings that its parts use.

export const TASK = {
	en: 'Task',
	es: 'Tarea',
	pt: 'Tarefa',
	fr: 'Tâche',
	de: 'Aufgabe',
	it: 'Attività'
} satisfies LocalizedTable;

export const CHART = {
	en: 'Gantt chart',
	es: 'Diagrama de Gantt',
	pt: 'Gráfico de Gantt',
	fr: 'Diagramme de Gantt',
	de: 'Gantt-Diagramm',
	it: 'Diagramma di Gantt'
} satisfies LocalizedTable;

/** The name of the column with the bars. */
export const DATES = {
	en: 'Dates',
	es: 'Fechas',
	pt: 'Datas',
	fr: 'Dates',
	de: 'Termine',
	it: 'Date'
} satisfies LocalizedTable;

export const ZOOM_IN = {
	en: 'Zoom in',
	es: 'Acercar',
	pt: 'Aumentar zoom',
	fr: 'Zoom avant',
	de: 'Vergrößern',
	it: 'Ingrandisci'
} satisfies LocalizedTable;

export const ZOOM_OUT = {
	en: 'Zoom out',
	es: 'Alejar',
	pt: 'Diminuir zoom',
	fr: 'Zoom arrière',
	de: 'Verkleinern',
	it: 'Riduci'
} satisfies LocalizedTable;

export const MILESTONE = {
	en: 'milestone',
	es: 'hito',
	pt: 'marco',
	fr: 'jalon',
	de: 'Meilenstein',
	it: 'traguardo'
} satisfies LocalizedTable;

export const DEPENDS_ON = {
	en: 'depends on {items}',
	es: 'depende de {items}',
	pt: 'depende de {items}',
	fr: 'dépend de {items}',
	de: 'hängt ab von {items}',
	it: 'dipende da {items}'
} satisfies LocalizedTable;

export const TASK_INSTRUCTIONS = {
	en: 'Press Space to pick up the task. Use the arrow keys to move it, and Shift with the arrow keys to change its end. Press Space to drop it, or Escape to cancel.',
	es: 'Pulse Espacio para tomar la tarea. Use las flechas para moverla, y Mayús con las flechas para cambiar su final. Pulse Espacio para soltarla, o Escape para cancelar.',
	pt: 'Pressione Espaço para pegar a tarefa. Use as setas para movê-la, e Shift com as setas para mudar o fim. Pressione Espaço para soltá-la, ou Esc para cancelar.',
	fr: 'Appuyez sur Espace pour saisir la tâche. Utilisez les flèches pour la déplacer, et Maj avec les flèches pour changer sa fin. Appuyez sur Espace pour la déposer, ou sur Échap pour annuler.',
	de: 'Drücken Sie die Leertaste, um die Aufgabe aufzunehmen. Verschieben Sie sie mit den Pfeiltasten, und ändern Sie ihr Ende mit Umschalt und den Pfeiltasten. Drücken Sie die Leertaste zum Ablegen oder Escape zum Abbrechen.',
	it: 'Premi Spazio per prendere l’attività. Usa le frecce per spostarla, e Maiusc con le frecce per cambiarne la fine. Premi Spazio per rilasciarla, o Esc per annullare.'
} satisfies LocalizedTable;

/** The short name of a quarter of a year. */
export const QUARTER = {
	en: 'Q{number}',
	es: 'T{number}',
	pt: 'T{number}',
	fr: 'T{number}',
	de: 'Q{number}',
	it: 'T{number}'
} satisfies LocalizedTable;
