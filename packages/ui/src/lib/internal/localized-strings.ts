/**
 * Minimal shared localization tables for the library's internal strings.
 *
 * This intentionally mirrors the lightweight per-locale-table approach that
 * components such as NumberField already used: a small es/pt/fr/de/it table
 * per key with English as the ultimate fallback. Components resolve their
 * locale from the LocaleProvider context; when no locale is available the
 * English string is returned, which keeps SSR output and tests deterministic.
 */

export type LocalizedTable = {
	en: string;
	es: string;
	pt: string;
	fr: string;
	de: string;
	it: string;
};

// One constant per string, thus a bundle takes only the strings that its components use.
// Before, any component with one string pulled the whole table (about 4 kB gzip).

/** `button.pending`, the word after the name of a button. */
export const BUTTON_PENDING = {
	en: 'pending',
	es: 'en curso',
	pt: 'em andamento',
	fr: 'en cours',
	de: 'läuft',
	it: 'in corso'
} satisfies LocalizedTable;

/** `calendar.nextPage` */
export const CALENDAR_NEXT_PAGE = {
	en: 'Next page',
	es: 'Página siguiente',
	pt: 'Página seguinte',
	fr: 'Page suivante',
	de: 'Nächste Seite',
	it: 'Pagina successiva'
} satisfies LocalizedTable;

/** `calendar.previousPage` */
export const CALENDAR_PREVIOUS_PAGE = {
	en: 'Previous page',
	es: 'Página anterior',
	pt: 'Página anterior',
	fr: 'Page précédente',
	de: 'Vorherige Seite',
	it: 'Pagina precedente'
} satisfies LocalizedTable;

/** `calendar.previousYear` */
export const CALENDAR_PREVIOUS_YEAR = {
	en: 'Previous year',
	es: 'Año anterior',
	pt: 'Ano anterior',
	fr: 'Année précédente',
	de: 'Vorheriges Jahr',
	it: 'Anno precedente'
} satisfies LocalizedTable;

/** `calendar.nextYear` */
export const CALENDAR_NEXT_YEAR = {
	en: 'Next year',
	es: 'Año siguiente',
	pt: 'Ano seguinte',
	fr: 'Année suivante',
	de: 'Nächstes Jahr',
	it: 'Anno successivo'
} satisfies LocalizedTable;

/** `calendar.selectYear` */
export const CALENDAR_SELECT_YEAR = {
	en: 'Select year',
	es: 'Seleccionar año',
	pt: 'Selecionar ano',
	fr: 'Choisir l’année',
	de: 'Jahr auswählen',
	it: 'Seleziona anno'
} satisfies LocalizedTable;

/** `calendar.selectMonth` */
export const CALENDAR_SELECT_MONTH = {
	en: 'Select month',
	es: 'Seleccionar mes',
	pt: 'Selecionar mês',
	fr: 'Choisir le mois',
	de: 'Monat auswählen',
	it: 'Seleziona mese'
} satisfies LocalizedTable;

/** `calendar.backToDays` */
export const CALENDAR_BACK_TO_DAYS = {
	en: 'Back to days',
	es: 'Volver a los días',
	pt: 'Voltar aos dias',
	fr: 'Retour aux jours',
	de: 'Zurück zu den Tagen',
	it: 'Torna ai giorni'
} satisfies LocalizedTable;

/** `select.placeholder` */
export const SELECT_PLACEHOLDER = {
	en: 'Select an option',
	es: 'Seleccione una opción',
	pt: 'Selecione uma opção',
	fr: 'Sélectionnez une option',
	de: 'Option auswählen',
	it: 'Seleziona un’opzione'
} satisfies LocalizedTable;

/** `slider.minimum` */
export const SLIDER_MINIMUM = {
	en: 'Minimum',
	es: 'Mínimo',
	pt: 'Mínimo',
	fr: 'Minimum',
	de: 'Minimum',
	it: 'Minimo'
} satisfies LocalizedTable;

/** `slider.maximum` */
export const SLIDER_MAXIMUM = {
	en: 'Maximum',
	es: 'Máximo',
	pt: 'Máximo',
	fr: 'Maximum',
	de: 'Maximum',
	it: 'Massimo'
} satisfies LocalizedTable;

/** `datePicker.calendar` */
export const DATE_PICKER_CALENDAR = {
	en: 'Calendar',
	es: 'Calendario',
	pt: 'Calendário',
	fr: 'Calendrier',
	de: 'Kalender',
	it: 'Calendario'
} satisfies LocalizedTable;

/** `datePicker.chooseDate` */
export const DATE_PICKER_CHOOSE_DATE = {
	en: 'Choose date',
	es: 'Elegir fecha',
	pt: 'Escolher data',
	fr: 'Choisir une date',
	de: 'Datum wählen',
	it: 'Scegli la data'
} satisfies LocalizedTable;

/** `timePicker.chooseTime` */
export const TIME_PICKER_CHOOSE_TIME = {
	en: 'Choose time',
	es: 'Elegir hora',
	pt: 'Escolher hora',
	fr: 'Choisir l’heure',
	de: 'Uhrzeit wählen',
	it: 'Scegli l’ora'
} satisfies LocalizedTable;

/** `tree.selectItem` */
export const TREE_SELECT_ITEM = {
	en: 'Select {label}',
	es: 'Seleccionar {label}',
	pt: 'Selecionar {label}',
	fr: 'Sélectionner {label}',
	de: '{label} auswählen',
	it: 'Seleziona {label}'
} satisfies LocalizedTable;

/** `table.selectAllRows` */
export const TABLE_SELECT_ALL_ROWS = {
	en: 'Select all rows',
	es: 'Seleccionar todas las filas',
	pt: 'Selecionar todas as linhas',
	fr: 'Sélectionner toutes les lignes',
	de: 'Alle Zeilen auswählen',
	it: 'Seleziona tutte le righe'
} satisfies LocalizedTable;

/** `table.selectRow` */
export const TABLE_SELECT_ROW = {
	en: 'Select row {id}',
	es: 'Seleccionar fila {id}',
	pt: 'Selecionar linha {id}',
	fr: 'Sélectionner la ligne {id}',
	de: 'Zeile {id} auswählen',
	it: 'Seleziona riga {id}'
} satisfies LocalizedTable;

/** `table.selectRowUnknown` */
export const TABLE_SELECT_ROW_UNKNOWN = {
	en: 'Select row',
	es: 'Seleccionar fila',
	pt: 'Selecionar linha',
	fr: 'Sélectionner la ligne',
	de: 'Zeile auswählen',
	it: 'Seleziona riga'
} satisfies LocalizedTable;

/** `table.sortedAscending` */
export const TABLE_SORTED_ASCENDING = {
	en: '{label} sorted ascending.',
	es: '{label} ordenado de forma ascendente.',
	pt: '{label} ordenado de forma ascendente.',
	fr: '{label} trié par ordre croissant.',
	de: '{label} aufsteigend sortiert.',
	it: '{label} ordinato in ordine crescente.'
} satisfies LocalizedTable;

/** `table.sortedDescending` */
export const TABLE_SORTED_DESCENDING = {
	en: '{label} sorted descending.',
	es: '{label} ordenado de forma descendente.',
	pt: '{label} ordenado de forma descendente.',
	fr: '{label} trié par ordre décroissant.',
	de: '{label} absteigend sortiert.',
	it: '{label} ordinato in ordine decrescente.'
} satisfies LocalizedTable;

/** `table.sortingCleared` */
export const TABLE_SORTING_CLEARED = {
	en: 'Sorting cleared.',
	es: 'Orden eliminado.',
	pt: 'Ordenação removida.',
	fr: 'Tri effacé.',
	de: 'Sortierung aufgehoben.',
	it: 'Ordinamento rimosso.'
} satisfies LocalizedTable;

/** `table.selectionUnavailable` */
export const TABLE_SELECTION_UNAVAILABLE = {
	en: 'Selection unavailable for this row.',
	es: 'Selección no disponible para esta fila.',
	pt: 'Seleção indisponível para esta linha.',
	fr: 'Sélection indisponible pour cette ligne.',
	de: 'Auswahl für diese Zeile nicht verfügbar.',
	it: 'Selezione non disponibile per questa riga.'
} satisfies LocalizedTable;

/** `table.resizeColumn` */
export const TABLE_RESIZE_COLUMN = {
	en: 'Resize {label} column',
	es: 'Redimensionar la columna {label}',
	pt: 'Redimensionar a coluna {label}',
	fr: 'Redimensionner la colonne {label}',
	de: 'Größe der Spalte {label} ändern',
	it: 'Ridimensiona la colonna {label}'
} satisfies LocalizedTable;

/** `table.columnWidth` */
export const TABLE_COLUMN_WIDTH = {
	en: '{label} width {width}px.',
	es: 'Ancho de {label}: {width}px.',
	pt: 'Largura de {label}: {width}px.',
	fr: 'Largeur de {label} : {width}px.',
	de: 'Breite von {label}: {width}px.',
	it: 'Larghezza di {label}: {width}px.'
} satisfies LocalizedTable;

/** `table.columnFallback` */
export const TABLE_COLUMN_FALLBACK = {
	en: 'Column',
	es: 'Columna',
	pt: 'Coluna',
	fr: 'Colonne',
	de: 'Spalte',
	it: 'Colonna'
} satisfies LocalizedTable;

/** `searchField.clear` */
export const SEARCH_FIELD_CLEAR = {
	en: 'Clear search',
	es: 'Borrar búsqueda',
	pt: 'Limpar pesquisa',
	fr: 'Effacer la recherche',
	de: 'Suche löschen',
	it: 'Cancella ricerca'
} satisfies LocalizedTable;

/** `numberField.increment` */
export const NUMBER_FIELD_INCREMENT = {
	en: 'Increment',
	es: 'Incrementar',
	pt: 'Incrementar',
	fr: 'Augmenter',
	de: 'Erhöhen',
	it: 'Aumentare'
} satisfies LocalizedTable;

/** `numberField.decrement` */
export const NUMBER_FIELD_DECREMENT = {
	en: 'Decrement',
	es: 'Disminuir',
	pt: 'Diminuir',
	fr: 'Diminuer',
	de: 'Verringern',
	it: 'Diminuire'
} satisfies LocalizedTable;

/** `numberField.enterValidNumber` */
export const NUMBER_FIELD_ENTER_VALID_NUMBER = {
	en: 'Enter a valid number.',
	es: 'Ingrese un número válido.',
	pt: 'Insira um número válido.',
	fr: 'Saisissez un nombre valide.',
	de: 'Geben Sie eine gültige Zahl ein.',
	it: 'Inserisci un numero valido.'
} satisfies LocalizedTable;

/** `numberField.valueBetween` */
export const NUMBER_FIELD_VALUE_BETWEEN = {
	en: 'Value must be between {min} and {max}.',
	es: 'El valor debe estar entre {min} y {max}.',
	pt: 'O valor deve estar entre {min} e {max}.',
	fr: 'La valeur doit être comprise entre {min} et {max}.',
	de: 'Der Wert muss zwischen {min} und {max} liegen.',
	it: 'Il valore deve essere compreso tra {min} e {max}.'
} satisfies LocalizedTable;

/** `numberField.valueGreaterOrEqual` */
export const NUMBER_FIELD_VALUE_GREATER_OR_EQUAL = {
	en: 'Value must be greater than or equal to {min}.',
	es: 'El valor debe ser mayor o igual que {min}.',
	pt: 'O valor deve ser maior ou igual a {min}.',
	fr: 'La valeur doit être supérieure ou égale à {min}.',
	de: 'Der Wert muss größer oder gleich {min} sein.',
	it: 'Il valore deve essere maggiore o uguale a {min}.'
} satisfies LocalizedTable;

/** `numberField.valueLessOrEqual` */
export const NUMBER_FIELD_VALUE_LESS_OR_EQUAL = {
	en: 'Value must be less than or equal to {max}.',
	es: 'El valor debe ser menor o igual que {max}.',
	pt: 'O valor deve ser menor ou igual a {max}.',
	fr: 'La valeur doit être inférieure ou égale à {max}.',
	de: 'Der Wert muss kleiner oder gleich {max} sein.',
	it: 'Il valore deve essere minore o uguale a {max}.'
} satisfies LocalizedTable;

/** `numberField.invalidValue` */
export const NUMBER_FIELD_INVALID_VALUE = {
	en: 'Invalid value.',
	es: 'Valor no válido.',
	pt: 'Valor inválido.',
	fr: 'Valeur non valide.',
	de: 'Ungültiger Wert.',
	it: 'Valore non valido.'
} satisfies LocalizedTable;

/** `form.required` */
export const FORM_REQUIRED = {
	en: 'This field is required.',
	es: 'Este campo es obligatorio.',
	pt: 'Este campo é obrigatório.',
	fr: 'Ce champ est obligatoire.',
	de: 'Dieses Feld ist ein Pflichtfeld.',
	it: 'Questo campo è obbligatorio.'
} satisfies LocalizedTable;

/** `form.email` */
export const FORM_EMAIL = {
	en: 'Enter a valid email address.',
	es: 'Escribe un correo electrónico válido.',
	pt: 'Insira um e-mail válido.',
	fr: 'Saisissez une adresse e-mail valide.',
	de: 'Geben Sie eine gültige E-Mail-Adresse ein.',
	it: 'Inserisci un indirizzo email valido.'
} satisfies LocalizedTable;

/** `form.url` */
export const FORM_URL = {
	en: 'Enter a valid web address.',
	es: 'Escribe una dirección web válida.',
	pt: 'Insira um endereço web válido.',
	fr: 'Saisissez une adresse web valide.',
	de: 'Geben Sie eine gültige Webadresse ein.',
	it: 'Inserisci un indirizzo web valido.'
} satisfies LocalizedTable;

/** `form.tooShort` */
export const FORM_TOO_SHORT = {
	en: 'Enter {min} characters or more.',
	es: 'Escribe {min} caracteres o más.',
	pt: 'Insira {min} caracteres ou mais.',
	fr: 'Saisissez au moins {min} caractères.',
	de: 'Geben Sie mindestens {min} Zeichen ein.',
	it: 'Inserisci almeno {min} caratteri.'
} satisfies LocalizedTable;

/** `form.tooLong` */
export const FORM_TOO_LONG = {
	en: 'Enter {max} characters or fewer.',
	es: 'Escribe {max} caracteres o menos.',
	pt: 'Insira {max} caracteres ou menos.',
	fr: 'Saisissez au maximum {max} caractères.',
	de: 'Geben Sie höchstens {max} Zeichen ein.',
	it: 'Inserisci al massimo {max} caratteri.'
} satisfies LocalizedTable;

/** `clock.wheelPicker` */
export const CLOCK_WHEEL_PICKER = {
	en: 'wheel picker',
	es: 'selector en rueda',
	pt: 'seletor em roda',
	fr: 'sélecteur rotatif',
	de: 'Rad-Auswahl',
	it: 'selettore a rotella'
} satisfies LocalizedTable;

/** `clock.dayPeriod` */
export const CLOCK_DAY_PERIOD = {
	en: 'Day period',
	es: 'Periodo del día',
	pt: 'Período do dia',
	fr: 'Période de la journée',
	de: 'Tageshälfte',
	it: 'Periodo del giorno'
} satisfies LocalizedTable;

/** `combobox.showOptions` */
export const COMBOBOX_SHOW_OPTIONS = {
	en: 'Show options',
	es: 'Mostrar opciones',
	pt: 'Mostrar opções',
	fr: 'Afficher les options',
	de: 'Optionen anzeigen',
	it: 'Mostra opzioni'
} satisfies LocalizedTable;

/** `combobox.hideOptions` */
export const COMBOBOX_HIDE_OPTIONS = {
	en: 'Hide options',
	es: 'Ocultar opciones',
	pt: 'Ocultar opções',
	fr: 'Masquer les options',
	de: 'Optionen ausblenden',
	it: 'Nascondi opzioni'
} satisfies LocalizedTable;

/** `combobox.noResults` */
export const COMBOBOX_NO_RESULTS = {
	en: 'No results available',
	es: 'No hay resultados disponibles',
	pt: 'Nenhum resultado disponível',
	fr: 'Aucun résultat disponible',
	de: 'Keine Ergebnisse verfügbar',
	it: 'Nessun risultato disponibile'
} satisfies LocalizedTable;

/** `combobox.oneResult` */
export const COMBOBOX_ONE_RESULT = {
	en: '1 result available',
	es: '1 resultado disponible',
	pt: '1 resultado disponível',
	fr: '1 résultat disponible',
	de: '1 Ergebnis verfügbar',
	it: '1 risultato disponibile'
} satisfies LocalizedTable;

/** `combobox.multipleResults` */
export const COMBOBOX_MULTIPLE_RESULTS = {
	en: '{count} results available',
	es: '{count} resultados disponibles',
	pt: '{count} resultados disponíveis',
	fr: '{count} résultats disponibles',
	de: '{count} Ergebnisse verfügbar',
	it: '{count} risultati disponibili'
} satisfies LocalizedTable;

/** `transferList.moveSelectedTo` */
export const TRANSFER_LIST_MOVE_SELECTED_TO = {
	en: 'Move selected to {label}',
	es: 'Mover la selección a {label}',
	pt: 'Mover a seleção para {label}',
	fr: 'Déplacer la sélection vers {label}',
	de: 'Auswahl nach {label} verschieben',
	it: 'Sposta la selezione in {label}'
} satisfies LocalizedTable;

/** `transferList.moveAllTo` */
export const TRANSFER_LIST_MOVE_ALL_TO = {
	en: 'Move all to {label}',
	es: 'Mover todo a {label}',
	pt: 'Mover tudo para {label}',
	fr: 'Tout déplacer vers {label}',
	de: 'Alle nach {label} verschieben',
	it: 'Sposta tutto in {label}'
} satisfies LocalizedTable;

/** `transferList.moveUp` */
export const TRANSFER_LIST_MOVE_UP = {
	en: 'Move selected up',
	es: 'Subir la selección',
	pt: 'Mover a seleção para cima',
	fr: 'Déplacer la sélection vers le haut',
	de: 'Auswahl nach oben verschieben',
	it: 'Sposta la selezione in alto'
} satisfies LocalizedTable;

/** `transferList.moveDown` */
export const TRANSFER_LIST_MOVE_DOWN = {
	en: 'Move selected down',
	es: 'Bajar la selección',
	pt: 'Mover a seleção para baixo',
	fr: 'Déplacer la sélection vers le bas',
	de: 'Auswahl nach unten verschieben',
	it: 'Sposta la selezione in basso'
} satisfies LocalizedTable;

/** `transferList.itemMovedUp` */
export const TRANSFER_LIST_ITEM_MOVED_UP = {
	en: '1 item moved up',
	es: '1 elemento subido',
	pt: '1 item movido para cima',
	fr: '1 élément déplacé vers le haut',
	de: '1 Element nach oben verschoben',
	it: '1 elemento spostato in alto'
} satisfies LocalizedTable;

/** `transferList.itemsMovedUp` */
export const TRANSFER_LIST_ITEMS_MOVED_UP = {
	en: '{count} items moved up',
	es: '{count} elementos subidos',
	pt: '{count} itens movidos para cima',
	fr: '{count} éléments déplacés vers le haut',
	de: '{count} Elemente nach oben verschoben',
	it: '{count} elementi spostati in alto'
} satisfies LocalizedTable;

/** `transferList.itemMovedDown` */
export const TRANSFER_LIST_ITEM_MOVED_DOWN = {
	en: '1 item moved down',
	es: '1 elemento bajado',
	pt: '1 item movido para baixo',
	fr: '1 élément déplacé vers le bas',
	de: '1 Element nach unten verschoben',
	it: '1 elemento spostato in basso'
} satisfies LocalizedTable;

/** `transferList.itemsMovedDown` */
export const TRANSFER_LIST_ITEMS_MOVED_DOWN = {
	en: '{count} items moved down',
	es: '{count} elementos bajados',
	pt: '{count} itens movidos para baixo',
	fr: '{count} éléments déplacés vers le bas',
	de: '{count} Elemente nach unten verschoben',
	it: '{count} elementi spostati in basso'
} satisfies LocalizedTable;

/** `transferList.itemMoved` */
export const TRANSFER_LIST_ITEM_MOVED = {
	en: '1 item moved to {label}',
	es: '1 elemento movido a {label}',
	pt: '1 item movido para {label}',
	fr: '1 élément déplacé vers {label}',
	de: '1 Element nach {label} verschoben',
	it: '1 elemento spostato in {label}'
} satisfies LocalizedTable;

/** `transferList.itemsMoved` */
export const TRANSFER_LIST_ITEMS_MOVED = {
	en: '{count} items moved to {label}',
	es: '{count} elementos movidos a {label}',
	pt: '{count} itens movidos para {label}',
	fr: '{count} éléments déplacés vers {label}',
	de: '{count} Elemente nach {label} verschoben',
	it: '{count} elementi spostati in {label}'
} satisfies LocalizedTable;

/** `avatar.more` */
export const AVATAR_MORE = {
	en: '{count} more',
	es: '{count} más',
	pt: '{count} mais',
	fr: '{count} de plus',
	de: '{count} weitere',
	it: '{count} altri'
} satisfies LocalizedTable;

/** `breadcrumbs.label` */
export const BREADCRUMBS_LABEL = {
	en: 'Breadcrumb',
	es: 'Ruta de navegación',
	pt: 'Trilha de navegação',
	fr: "Fil d'Ariane",
	de: 'Brotkrumennavigation',
	it: 'Percorso di navigazione'
} satisfies LocalizedTable;

/** `breadcrumbs.showMore` */
export const BREADCRUMBS_SHOW_MORE = {
	en: 'Show {count} more pages',
	es: 'Mostrar {count} páginas más',
	pt: 'Mostrar mais {count} páginas',
	fr: 'Afficher {count} pages de plus',
	de: '{count} weitere Seiten anzeigen',
	it: 'Mostra altre {count} pagine'
} satisfies LocalizedTable;

/** `segment.empty` */
export const SEGMENT_EMPTY = {
	en: 'Empty',
	es: 'Vacío',
	pt: 'Vazio',
	fr: 'Vide',
	de: 'Leer',
	it: 'Vuoto'
} satisfies LocalizedTable;

/** `toast.notifications` */
export const TOAST_NOTIFICATIONS = {
	en: 'Notifications',
	es: 'Notificaciones',
	pt: 'Notificações',
	fr: 'Notifications',
	de: 'Benachrichtigungen',
	it: 'Notifiche'
} satisfies LocalizedTable;

/** `toast.oneNotification` */
export const TOAST_ONE_NOTIFICATION = {
	en: '1 notification',
	es: '1 notificación',
	pt: '1 notificação',
	fr: '1 notification',
	de: '1 Benachrichtigung',
	it: '1 notifica'
} satisfies LocalizedTable;

/** `toast.multipleNotifications` */
export const TOAST_MULTIPLE_NOTIFICATIONS = {
	en: '{count} notifications',
	es: '{count} notificaciones',
	pt: '{count} notificações',
	fr: '{count} notifications',
	de: '{count} Benachrichtigungen',
	it: '{count} notifiche'
} satisfies LocalizedTable;

/** `rating.valueText` */
export const RATING_VALUE_TEXT = {
	en: '{value} of {count}',
	es: '{value} de {count}',
	pt: '{value} de {count}',
	fr: '{value} sur {count}',
	de: '{value} von {count}',
	it: '{value} su {count}'
} satisfies LocalizedTable;

/** `rating.empty` */
export const RATING_EMPTY = {
	en: 'No rating',
	es: 'Sin calificación',
	pt: 'Sem classificação',
	fr: 'Aucune note',
	de: 'Keine Bewertung',
	it: 'Nessuna valutazione'
} satisfies LocalizedTable;

/** `rating.label` */
export const RATING_LABEL = {
	en: 'Rating',
	es: 'Calificación',
	pt: 'Classificação',
	fr: 'Note',
	de: 'Bewertung',
	it: 'Valutazione'
} satisfies LocalizedTable;

/** `sortable.instructions` */
export const SORTABLE_INSTRUCTIONS = {
	en: 'Press Space or Enter to pick up the item. Use the arrow keys to move it, also to another list. Press Space or Enter to drop it, or Escape to cancel.',
	es: 'Pulse Espacio o Intro para tomar el elemento. Use las flechas para moverlo, también a otra lista. Pulse Espacio o Intro para soltarlo, o Escape para cancelar.',
	pt: 'Pressione Espaço ou Enter para pegar o item. Use as setas para movê-lo, também para outra lista. Pressione Espaço ou Enter para soltá-lo, ou Esc para cancelar.',
	fr: 'Appuyez sur Espace ou Entrée pour saisir l’élément. Utilisez les flèches pour le déplacer, aussi vers une autre liste. Appuyez sur Espace ou Entrée pour le déposer, ou sur Échap pour annuler.',
	de: 'Drücken Sie die Leertaste oder Eingabe, um das Element aufzunehmen. Verschieben Sie es mit den Pfeiltasten, auch in eine andere Liste. Drücken Sie die Leertaste oder Eingabe zum Ablegen oder Escape zum Abbrechen.',
	it: 'Premi Spazio o Invio per prendere l’elemento. Usa le frecce per spostarlo, anche in un’altra lista. Premi Spazio o Invio per rilasciarlo, o Esc per annullare.'
} satisfies LocalizedTable;

/** `sortable.itemRole` */
export const SORTABLE_ITEM_ROLE = {
	en: 'sortable item',
	es: 'elemento ordenable',
	pt: 'item ordenável',
	fr: 'élément triable',
	de: 'sortierbares Element',
	it: 'elemento ordinabile'
} satisfies LocalizedTable;

/** `sortable.handle` */
export const SORTABLE_HANDLE = {
	en: 'Move',
	es: 'Mover',
	pt: 'Mover',
	fr: 'Déplacer',
	de: 'Verschieben',
	it: 'Sposta'
} satisfies LocalizedTable;

/** `sortable.handleLabel` */
export const SORTABLE_HANDLE_LABEL = {
	en: 'Move {label}',
	es: 'Mover {label}',
	pt: 'Mover {label}',
	fr: 'Déplacer {label}',
	de: '{label} verschieben',
	it: 'Sposta {label}'
} satisfies LocalizedTable;

/** `sortable.pickedUp` */
export const SORTABLE_PICKED_UP = {
	en: '{item} picked up.',
	es: 'Elemento {item} tomado.',
	pt: 'Item {item} pego.',
	fr: 'Élément {item} saisi.',
	de: '{item} aufgenommen.',
	it: 'Elemento {item} preso.'
} satisfies LocalizedTable;

/** `sortable.dropped` */
export const SORTABLE_DROPPED = {
	en: '{item} dropped.',
	es: 'Elemento {item} soltado.',
	pt: 'Item {item} solto.',
	fr: 'Élément {item} déposé.',
	de: '{item} abgelegt.',
	it: 'Elemento {item} rilasciato.'
} satisfies LocalizedTable;

/** `sortable.cancelled` */
export const SORTABLE_CANCELLED = {
	en: 'Move of {item} cancelled.',
	es: 'Movimiento de {item} cancelado.',
	pt: 'Movimento de {item} cancelado.',
	fr: 'Déplacement de {item} annulé.',
	de: 'Verschieben von {item} abgebrochen.',
	it: 'Spostamento di {item} annullato.'
} satisfies LocalizedTable;

/** `sortable.position` */
export const SORTABLE_POSITION = {
	en: 'Position {position} of {size}.',
	es: 'Posición {position} de {size}.',
	pt: 'Posição {position} de {size}.',
	fr: 'Position {position} sur {size}.',
	de: 'Position {position} von {size}.',
	it: 'Posizione {position} di {size}.'
} satisfies LocalizedTable;

/** `sortable.positionInList` */
export const SORTABLE_POSITION_IN_LIST = {
	en: 'Position {position} of {size} in {list}.',
	es: 'Posición {position} de {size} en {list}.',
	pt: 'Posição {position} de {size} em {list}.',
	fr: 'Position {position} sur {size} dans {list}.',
	de: 'Position {position} von {size} in {list}.',
	it: 'Posizione {position} di {size} in {list}.'
} satisfies LocalizedTable;

/** `sortable.moved` */
export const SORTABLE_MOVED = {
	en: '{item} moved.',
	es: 'Elemento {item} movido.',
	pt: 'Item {item} movido.',
	fr: 'Élément {item} déplacé.',
	de: '{item} verschoben.',
	it: 'Elemento {item} spostato.'
} satisfies LocalizedTable;

/** `sortable.moveUp` */
export const SORTABLE_MOVE_UP = {
	en: 'Move up',
	es: 'Subir',
	pt: 'Mover para cima',
	fr: 'Monter',
	de: 'Nach oben verschieben',
	it: 'Sposta su'
} satisfies LocalizedTable;

/** `sortable.moveDown` */
export const SORTABLE_MOVE_DOWN = {
	en: 'Move down',
	es: 'Bajar',
	pt: 'Mover para baixo',
	fr: 'Descendre',
	de: 'Nach unten verschieben',
	it: 'Sposta giù'
} satisfies LocalizedTable;

/** `sortable.moveLeft` */
export const SORTABLE_MOVE_LEFT = {
	en: 'Move left',
	es: 'Mover a la izquierda',
	pt: 'Mover para a esquerda',
	fr: 'Déplacer vers la gauche',
	de: 'Nach links verschieben',
	it: 'Sposta a sinistra'
} satisfies LocalizedTable;

/** `sortable.moveRight` */
export const SORTABLE_MOVE_RIGHT = {
	en: 'Move right',
	es: 'Mover a la derecha',
	pt: 'Mover para a direita',
	fr: 'Déplacer vers la droite',
	de: 'Nach rechts verschieben',
	it: 'Sposta a destra'
} satisfies LocalizedTable;

/** `sortable.moveToTop` */
export const SORTABLE_MOVE_TO_TOP = {
	en: 'Move to top',
	es: 'Mover al principio',
	pt: 'Mover para o topo',
	fr: 'Déplacer tout en haut',
	de: 'Ganz nach oben verschieben',
	it: 'Sposta in cima'
} satisfies LocalizedTable;

/** `sortable.moveToBottom` */
export const SORTABLE_MOVE_TO_BOTTOM = {
	en: 'Move to bottom',
	es: 'Mover al final',
	pt: 'Mover para o fim',
	fr: 'Déplacer tout en bas',
	de: 'Ganz nach unten verschieben',
	it: 'Sposta in fondo'
} satisfies LocalizedTable;

/** `sortable.moveToStart` */
export const SORTABLE_MOVE_TO_START = {
	en: 'Move to start',
	es: 'Mover al inicio',
	pt: 'Mover para o início',
	fr: 'Déplacer au début',
	de: 'An den Anfang verschieben',
	it: 'Sposta all’inizio'
} satisfies LocalizedTable;

/** `sortable.moveToEnd` */
export const SORTABLE_MOVE_TO_END = {
	en: 'Move to end',
	es: 'Mover al final',
	pt: 'Mover para o fim',
	fr: 'Déplacer à la fin',
	de: 'Ans Ende verschieben',
	it: 'Sposta alla fine'
} satisfies LocalizedTable;

/** `sortable.moveToList` */
export const SORTABLE_MOVE_TO_LIST = {
	en: 'Move to {list}',
	es: 'Mover a {list}',
	pt: 'Mover para {list}',
	fr: 'Déplacer vers {list}',
	de: 'Nach {list} verschieben',
	it: 'Sposta in {list}'
} satisfies LocalizedTable;

/** `sortable.moveOptions` */
export const SORTABLE_MOVE_OPTIONS = {
	en: 'Move options',
	es: 'Opciones para mover',
	pt: 'Opções para mover',
	fr: 'Options de déplacement',
	de: 'Verschiebeoptionen',
	it: 'Opzioni di spostamento'
} satisfies LocalizedTable;

/** `sortable.moveOptionsFor` */
export const SORTABLE_MOVE_OPTIONS_FOR = {
	en: 'Move options for {item}',
	es: 'Opciones para mover {item}',
	pt: 'Opções para mover {item}',
	fr: 'Options de déplacement de {item}',
	de: 'Verschiebeoptionen für {item}',
	it: 'Opzioni di spostamento per {item}'
} satisfies LocalizedTable;

/** `pinInput.digitLabel` */
export const PIN_INPUT_DIGIT_LABEL = {
	en: 'Digit {index} of {count}',
	es: 'Dígito {index} de {count}',
	pt: 'Dígito {index} de {count}',
	fr: 'Chiffre {index} sur {count}',
	de: 'Ziffer {index} von {count}',
	it: 'Cifra {index} di {count}'
} satisfies LocalizedTable;

/** `pinInput.characterLabel` */
export const PIN_INPUT_CHARACTER_LABEL = {
	en: 'Character {index} of {count}',
	es: 'Carácter {index} de {count}',
	pt: 'Caractere {index} de {count}',
	fr: 'Caractère {index} sur {count}',
	de: 'Zeichen {index} von {count}',
	it: 'Carattere {index} di {count}'
} satisfies LocalizedTable;

/** `pinInput.label` */
export const PIN_INPUT_LABEL = {
	en: 'Verification code',
	es: 'Código de verificación',
	pt: 'Código de verificação',
	fr: 'Code de vérification',
	de: 'Bestätigungscode',
	it: 'Codice di verifica'
} satisfies LocalizedTable;

/** `colorPicker.label` */
export const COLOR_PICKER_LABEL = {
	en: 'Color',
	es: 'Color',
	pt: 'Cor',
	fr: 'Couleur',
	de: 'Farbe',
	it: 'Colore'
} satisfies LocalizedTable;

/** `colorPicker.hue` */
export const COLOR_PICKER_HUE = {
	en: 'Hue',
	es: 'Matiz',
	pt: 'Matiz',
	fr: 'Teinte',
	de: 'Farbton',
	it: 'Tonalità'
} satisfies LocalizedTable;

/** `colorPicker.saturation` */
export const COLOR_PICKER_SATURATION = {
	en: 'Saturation',
	es: 'Saturación',
	pt: 'Saturação',
	fr: 'Saturation',
	de: 'Sättigung',
	it: 'Saturazione'
} satisfies LocalizedTable;

/** `colorPicker.brightness` */
export const COLOR_PICKER_BRIGHTNESS = {
	en: 'Brightness',
	es: 'Brillo',
	pt: 'Brilho',
	fr: 'Luminosité',
	de: 'Helligkeit',
	it: 'Luminosità'
} satisfies LocalizedTable;

/** `colorPicker.lightness` */
export const COLOR_PICKER_LIGHTNESS = {
	en: 'Lightness',
	es: 'Luminosidad',
	pt: 'Luminosidade',
	fr: 'Clarté',
	de: 'Helligkeit',
	it: 'Chiarezza'
} satisfies LocalizedTable;

/** `colorPicker.alpha` */
export const COLOR_PICKER_ALPHA = {
	en: 'Alpha',
	es: 'Alfa',
	pt: 'Alfa',
	fr: 'Alpha',
	de: 'Alpha',
	it: 'Alfa'
} satisfies LocalizedTable;

/** `colorPicker.red` */
export const COLOR_PICKER_RED = {
	en: 'Red',
	es: 'Rojo',
	pt: 'Vermelho',
	fr: 'Rouge',
	de: 'Rot',
	it: 'Rosso'
} satisfies LocalizedTable;

/** `colorPicker.green` */
export const COLOR_PICKER_GREEN = {
	en: 'Green',
	es: 'Verde',
	pt: 'Verde',
	fr: 'Vert',
	de: 'Grün',
	it: 'Verde'
} satisfies LocalizedTable;

/** `colorPicker.blue` */
export const COLOR_PICKER_BLUE = {
	en: 'Blue',
	es: 'Azul',
	pt: 'Azul',
	fr: 'Bleu',
	de: 'Blau',
	it: 'Blu'
} satisfies LocalizedTable;

/** `colorPicker.hex` */
export const COLOR_PICKER_HEX = {
	en: 'Hex',
	es: 'Hex',
	pt: 'Hex',
	fr: 'Hex',
	de: 'Hex',
	it: 'Hex'
} satisfies LocalizedTable;

/** `colorPicker.eyeDropper` */
export const COLOR_PICKER_EYE_DROPPER = {
	en: 'Pick a color from the screen',
	es: 'Tomar un color de la pantalla',
	pt: 'Escolher uma cor da tela',
	fr: 'Prendre une couleur sur l’écran',
	de: 'Eine Farbe vom Bildschirm wählen',
	it: 'Scegliere un colore dallo schermo'
} satisfies LocalizedTable;

/** `colorPicker.swatches` */
export const COLOR_PICKER_SWATCHES = {
	en: 'Color swatches',
	es: 'Muestras de color',
	pt: 'Amostras de cor',
	fr: 'Échantillons de couleur',
	de: 'Farbfelder',
	it: 'Campioni di colore'
} satisfies LocalizedTable;

/** `command.label` */
export const COMMAND_LABEL = {
	en: 'Command menu',
	es: 'Menú de comandos',
	pt: 'Menu de comandos',
	fr: 'Menu de commandes',
	de: 'Befehlsmenü',
	it: 'Menu dei comandi'
} satisfies LocalizedTable;

/** `command.back` */
export const COMMAND_BACK = {
	en: 'Back',
	es: 'Atrás',
	pt: 'Voltar',
	fr: 'Retour',
	de: 'Zurück',
	it: 'Indietro'
} satisfies LocalizedTable;

/** `command.loading` */
export const COMMAND_LOADING = {
	en: 'Loading…',
	es: 'Cargando…',
	pt: 'Carregando…',
	fr: 'Chargement…',
	de: 'Wird geladen…',
	it: 'Caricamento…'
} satisfies LocalizedTable;

/** `command.error` */
export const COMMAND_ERROR = {
	en: 'The results did not load',
	es: 'No se pudieron cargar los resultados',
	pt: 'Não foi possível carregar os resultados',
	fr: 'Impossible de charger les résultats',
	de: 'Die Ergebnisse konnten nicht geladen werden',
	it: 'Impossibile caricare i risultati'
} satisfies LocalizedTable;

/** `stepper.label` */
export const STEPPER_LABEL = {
	en: 'Steps',
	es: 'Pasos',
	pt: 'Etapas',
	fr: 'Étapes',
	de: 'Schritte',
	it: 'Passaggi'
} satisfies LocalizedTable;

/** `stepper.step` */
export const STEPPER_STEP = {
	en: 'Step {index} of {count}',
	es: 'Paso {index} de {count}',
	pt: 'Etapa {index} de {count}',
	fr: 'Étape {index} sur {count}',
	de: 'Schritt {index} von {count}',
	it: 'Passaggio {index} di {count}'
} satisfies LocalizedTable;

/** `stepper.completed` */
export const STEPPER_COMPLETED = {
	en: 'Completed',
	es: 'Completado',
	pt: 'Concluída',
	fr: 'Terminée',
	de: 'Abgeschlossen',
	it: 'Completato'
} satisfies LocalizedTable;

/** `stepper.error` */
export const STEPPER_ERROR = {
	en: 'Has an error',
	es: 'Tiene un error',
	pt: 'Tem um erro',
	fr: 'Contient une erreur',
	de: 'Enthält einen Fehler',
	it: 'Contiene un errore'
} satisfies LocalizedTable;

/** `stepper.optional` */
export const STEPPER_OPTIONAL = {
	en: 'Optional',
	es: 'Opcional',
	pt: 'Opcional',
	fr: 'Facultative',
	de: 'Optional',
	it: 'Facoltativo'
} satisfies LocalizedTable;

/** `stepper.next` */
export const STEPPER_NEXT = {
	en: 'Next',
	es: 'Siguiente',
	pt: 'Avançar',
	fr: 'Suivant',
	de: 'Weiter',
	it: 'Avanti'
} satisfies LocalizedTable;

/** `stepper.finish` */
export const STEPPER_FINISH = {
	en: 'Finish',
	es: 'Finalizar',
	pt: 'Concluir',
	fr: 'Terminer',
	de: 'Fertigstellen',
	it: 'Fine'
} satisfies LocalizedTable;

/** `stepper.previous` */
export const STEPPER_PREVIOUS = {
	en: 'Back',
	es: 'Atrás',
	pt: 'Voltar',
	fr: 'Retour',
	de: 'Zurück',
	it: 'Indietro'
} satisfies LocalizedTable;

/** `stepper.check` */
export const STEPPER_CHECK = {
	en: 'This step is not correct',
	es: 'Este paso no es correcto',
	pt: 'Esta etapa não está correta',
	fr: 'Cette étape n’est pas correcte',
	de: 'Dieser Schritt ist nicht korrekt',
	it: 'Questo passaggio non è corretto'
} satisfies LocalizedTable;

/** `stepper.allCompleted` */
export const STEPPER_ALL_COMPLETED = {
	en: 'All steps completed',
	es: 'Se completaron todos los pasos',
	pt: 'Todas as etapas foram concluídas',
	fr: 'Toutes les étapes sont terminées',
	de: 'Alle Schritte abgeschlossen',
	it: 'Tutti i passaggi completati'
} satisfies LocalizedTable;

/** `fileUpload.label` */
export const FILE_UPLOAD_LABEL = {
	en: 'Files',
	es: 'Archivos',
	pt: 'Arquivos',
	fr: 'Fichiers',
	de: 'Dateien',
	it: 'File'
} satisfies LocalizedTable;

/** `fileUpload.added` */
export const FILE_UPLOAD_ADDED = {
	en: 'Added: {names}',
	es: 'Se agregó: {names}',
	pt: 'Adicionado: {names}',
	fr: 'Ajouté : {names}',
	de: 'Hinzugefügt: {names}',
	it: 'Aggiunto: {names}'
} satisfies LocalizedTable;

/** `fileUpload.more` */
export const FILE_UPLOAD_MORE = {
	en: 'and {count} more',
	es: 'y {count} más',
	pt: 'e mais {count}',
	fr: 'et {count} de plus',
	de: 'und {count} weitere',
	it: 'e altri {count}'
} satisfies LocalizedTable;

/** `fileUpload.removed` */
export const FILE_UPLOAD_REMOVED = {
	en: '{name} removed',
	es: 'Se quitó {name}',
	pt: '{name} removido',
	fr: '{name} retiré',
	de: '{name} entfernt',
	it: '{name} rimosso'
} satisfies LocalizedTable;

/** `fileUpload.allDone` */
export const FILE_UPLOAD_ALL_DONE = {
	en: 'All the files are uploaded',
	es: 'Todos los archivos están subidos',
	pt: 'Todos os arquivos foram enviados',
	fr: 'Tous les fichiers sont envoyés',
	de: 'Alle Dateien sind hochgeladen',
	it: 'Tutti i file sono stati caricati'
} satisfies LocalizedTable;

/** `fileUpload.failed` */
export const FILE_UPLOAD_FAILED = {
	en: '{name} did not upload',
	es: 'No se pudo subir {name}',
	pt: 'Não foi possível enviar {name}',
	fr: 'Échec de l’envoi de {name}',
	de: '{name} konnte nicht hochgeladen werden',
	it: 'Impossibile caricare {name}'
} satisfies LocalizedTable;

/** `fileUpload.type` */
export const FILE_UPLOAD_TYPE = {
	en: '{name} is not a permitted type of file',
	es: '{name} no es un tipo de archivo permitido',
	pt: '{name} não é um tipo de arquivo permitido',
	fr: '{name} n’est pas un type de fichier autorisé',
	de: '{name} ist kein zulässiger Dateityp',
	it: '{name} non è un tipo di file consentito'
} satisfies LocalizedTable;

/** `fileUpload.size` */
export const FILE_UPLOAD_SIZE = {
	en: '{name} is larger than {size}',
	es: '{name} supera los {size}',
	pt: '{name} é maior que {size}',
	fr: '{name} dépasse {size}',
	de: '{name} ist größer als {size}',
	it: '{name} supera {size}'
} satisfies LocalizedTable;

/** `fileUpload.count` */
export const FILE_UPLOAD_COUNT = {
	en: '{name} is over the limit of {count}',
	es: '{name} supera el límite de {count}',
	pt: '{name} ultrapassa o limite de {count}',
	fr: '{name} dépasse la limite de {count}',
	de: '{name} überschreitet das Limit von {count}',
	it: '{name} supera il limite di {count}'
} satisfies LocalizedTable;

/** `fileUpload.remove` */
export const FILE_UPLOAD_REMOVE = {
	en: 'Remove {name}',
	es: 'Quitar {name}',
	pt: 'Remover {name}',
	fr: 'Retirer {name}',
	de: '{name} entfernen',
	it: 'Rimuovi {name}'
} satisfies LocalizedTable;

/** `fileUpload.retry` */
export const FILE_UPLOAD_RETRY = {
	en: 'Retry {name}',
	es: 'Reintentar {name}',
	pt: 'Tentar novamente {name}',
	fr: 'Réessayer {name}',
	de: '{name} erneut versuchen',
	it: 'Riprova {name}'
} satisfies LocalizedTable;

/** `fileUpload.cancel` */
export const FILE_UPLOAD_CANCEL = {
	en: 'Cancel {name}',
	es: 'Cancelar {name}',
	pt: 'Cancelar {name}',
	fr: 'Annuler {name}',
	de: '{name} abbrechen',
	it: 'Annulla {name}'
} satisfies LocalizedTable;

/** `fileUpload.progress` */
export const FILE_UPLOAD_PROGRESS = {
	en: 'Upload of {name}',
	es: 'Subida de {name}',
	pt: 'Envio de {name}',
	fr: 'Envoi de {name}',
	de: 'Hochladen von {name}',
	it: 'Caricamento di {name}'
} satisfies LocalizedTable;

/** `fileUpload.queued` */
export const FILE_UPLOAD_QUEUED = {
	en: 'Waiting',
	es: 'En espera',
	pt: 'Aguardando',
	fr: 'En attente',
	de: 'Wartet',
	it: 'In attesa'
} satisfies LocalizedTable;

/** `fileUpload.uploading` */
export const FILE_UPLOAD_UPLOADING = {
	en: 'Uploading',
	es: 'Subiendo',
	pt: 'Enviando',
	fr: 'Envoi',
	de: 'Wird hochgeladen',
	it: 'Caricamento'
} satisfies LocalizedTable;

/** `fileUpload.done` */
export const FILE_UPLOAD_DONE = {
	en: 'Uploaded',
	es: 'Subido',
	pt: 'Enviado',
	fr: 'Envoyé',
	de: 'Hochgeladen',
	it: 'Caricato'
} satisfies LocalizedTable;

/** `fileUpload.error` */
export const FILE_UPLOAD_ERROR = {
	en: 'Upload failed',
	es: 'No se pudo subir',
	pt: 'Falha no envio',
	fr: 'Échec de l’envoi',
	de: 'Hochladen fehlgeschlagen',
	it: 'Caricamento non riuscito'
} satisfies LocalizedTable;

/** `fileUpload.canceled` */
export const FILE_UPLOAD_CANCELED = {
	en: 'Stopped',
	es: 'Detenido',
	pt: 'Parado',
	fr: 'Arrêté',
	de: 'Abgebrochen',
	it: 'Interrotto'
} satisfies LocalizedTable;

/** `pagination.label` */
export const PAGINATION_LABEL = {
	en: 'Pagination',
	es: 'Paginación',
	pt: 'Paginação',
	fr: 'Pagination',
	de: 'Seitennavigation',
	it: 'Paginazione'
} satisfies LocalizedTable;

/** `pagination.page` */
export const PAGINATION_PAGE = {
	en: 'Page {page}',
	es: 'Página {page}',
	pt: 'Página {page}',
	fr: 'Page {page}',
	de: 'Seite {page}',
	it: 'Pagina {page}'
} satisfies LocalizedTable;

/** `pagination.status` */
export const PAGINATION_STATUS = {
	en: 'Page {page} of {count}',
	es: 'Página {page} de {count}',
	pt: 'Página {page} de {count}',
	fr: 'Page {page} sur {count}',
	de: 'Seite {page} von {count}',
	it: 'Pagina {page} di {count}'
} satisfies LocalizedTable;

/** `pagination.first` */
export const PAGINATION_FIRST = {
	en: 'First page',
	es: 'Primera página',
	pt: 'Primeira página',
	fr: 'Première page',
	de: 'Erste Seite',
	it: 'Prima pagina'
} satisfies LocalizedTable;

/** `pagination.last` */
export const PAGINATION_LAST = {
	en: 'Last page',
	es: 'Última página',
	pt: 'Última página',
	fr: 'Dernière page',
	de: 'Letzte Seite',
	it: 'Ultima pagina'
} satisfies LocalizedTable;

/** `tagsInput.label` */
export const TAGS_INPUT_LABEL = {
	en: 'Tags',
	es: 'Etiquetas',
	pt: 'Etiquetas',
	fr: 'Étiquettes',
	de: 'Tags',
	it: 'Etichette'
} satisfies LocalizedTable;

/** `tagsInput.remove` */
export const TAGS_INPUT_REMOVE = {
	en: 'Remove {tag}',
	es: 'Quitar {tag}',
	pt: 'Remover {tag}',
	fr: 'Retirer {tag}',
	de: '{tag} entfernen',
	it: 'Rimuovi {tag}'
} satisfies LocalizedTable;

/** `tagsInput.clear` */
export const TAGS_INPUT_CLEAR = {
	en: 'Remove all tags',
	es: 'Quitar todas las etiquetas',
	pt: 'Remover todas as etiquetas',
	fr: 'Retirer toutes les étiquettes',
	de: 'Alle Tags entfernen',
	it: 'Rimuovi tutte le etichette'
} satisfies LocalizedTable;

/** `tagsInput.edit` */
export const TAGS_INPUT_EDIT = {
	en: 'Edit {tag}',
	es: 'Editar {tag}',
	pt: 'Editar {tag}',
	fr: 'Modifier {tag}',
	de: '{tag} bearbeiten',
	it: 'Modifica {tag}'
} satisfies LocalizedTable;

/** `tagsInput.added` */
export const TAGS_INPUT_ADDED = {
	en: '{tag} added',
	es: '{tag} agregada',
	pt: '{tag} adicionada',
	fr: '{tag} ajoutée',
	de: '{tag} hinzugefügt',
	it: '{tag} aggiunta'
} satisfies LocalizedTable;

/** `tagsInput.addedMany` */
export const TAGS_INPUT_ADDED_MANY = {
	en: '{count} tags added',
	es: '{count} etiquetas agregadas',
	pt: '{count} etiquetas adicionadas',
	fr: '{count} étiquettes ajoutées',
	de: '{count} Tags hinzugefügt',
	it: '{count} etichette aggiunte'
} satisfies LocalizedTable;

/** `tag.removed`, for `TagsInput` and for the tags of `ComboBox` */
export const TAG_REMOVED = {
	en: '{tag} removed',
	es: '{tag} quitada',
	pt: '{tag} removida',
	fr: '{tag} retirée',
	de: '{tag} entfernt',
	it: '{tag} rimossa'
} satisfies LocalizedTable;

/** `tagsInput.cleared` */
export const TAGS_INPUT_CLEARED = {
	en: 'All tags removed',
	es: 'Se quitaron todas las etiquetas',
	pt: 'Todas as etiquetas foram removidas',
	fr: 'Toutes les étiquettes ont été retirées',
	de: 'Alle Tags entfernt',
	it: 'Tutte le etichette rimosse'
} satisfies LocalizedTable;

/** `tagsInput.changed` */
export const TAGS_INPUT_CHANGED = {
	en: '{from} changed to {tag}',
	es: '{from} cambió a {tag}',
	pt: '{from} mudou para {tag}',
	fr: '{from} remplacée par {tag}',
	de: '{from} geändert in {tag}',
	it: '{from} modificata in {tag}'
} satisfies LocalizedTable;

/** `tagsInput.duplicate` */
export const TAGS_INPUT_DUPLICATE = {
	en: '{tag} is already in the list',
	es: '{tag} ya está en la lista',
	pt: '{tag} já está na lista',
	fr: '{tag} est déjà dans la liste',
	de: '{tag} ist bereits in der Liste',
	it: '{tag} è già nella lista'
} satisfies LocalizedTable;

/** `tagsInput.max` */
export const TAGS_INPUT_MAX = {
	en: 'The limit is {max} tags',
	es: 'El límite es de {max} etiquetas',
	pt: 'O limite é de {max} etiquetas',
	fr: 'La limite est de {max} étiquettes',
	de: 'Das Limit ist {max} Tags',
	it: 'Il limite è di {max} etichette'
} satisfies LocalizedTable;

/** `tagsInput.notAdded` */
export const TAGS_INPUT_NOT_ADDED = {
	en: 'Not added: {tags}',
	es: 'Sin agregar: {tags}',
	pt: 'Não adicionadas: {tags}',
	fr: 'Non ajoutées : {tags}',
	de: 'Nicht hinzugefügt: {tags}',
	it: 'Non aggiunte: {tags}'
} satisfies LocalizedTable;

/** `tagsInput.invalid` */
export const TAGS_INPUT_INVALID = {
	en: '{tag} is not valid',
	es: '{tag} no es válida',
	pt: '{tag} não é válida',
	fr: '{tag} n’est pas valide',
	de: '{tag} ist nicht gültig',
	it: '{tag} non è valida'
} satisfies LocalizedTable;

/** `tagsInput.pending` */
export const TAGS_INPUT_PENDING = {
	en: 'Press Enter to add the tag',
	es: 'Presiona Enter para agregar la etiqueta',
	pt: 'Pressione Enter para adicionar a etiqueta',
	fr: 'Appuyez sur Entrée pour ajouter l’étiquette',
	de: 'Drücken Sie die Eingabetaste, um das Tag hinzuzufügen',
	it: 'Premi Invio per aggiungere l’etichetta'
} satisfies LocalizedTable;

/** `carousel.role` */
export const CAROUSEL_ROLE = {
	en: 'carousel',
	es: 'carrusel',
	pt: 'carrossel',
	fr: 'carrousel',
	de: 'Karussell',
	it: 'carosello'
} satisfies LocalizedTable;

/** `carousel.slideRole` */
export const CAROUSEL_SLIDE_ROLE = {
	en: 'slide',
	es: 'diapositiva',
	pt: 'slide',
	fr: 'diapositive',
	de: 'Folie',
	it: 'diapositiva'
} satisfies LocalizedTable;

/** `carousel.slides` */
export const CAROUSEL_SLIDES = {
	en: 'Slides',
	es: 'Diapositivas',
	pt: 'Slides',
	fr: 'Diapositives',
	de: 'Folien',
	it: 'Diapositive'
} satisfies LocalizedTable;

/** `carousel.slideLabel` */
export const CAROUSEL_SLIDE_LABEL = {
	en: '{position} of {count}',
	es: '{position} de {count}',
	pt: '{position} de {count}',
	fr: '{position} sur {count}',
	de: '{position} von {count}',
	it: '{position} di {count}'
} satisfies LocalizedTable;

/** `carousel.previous` */
export const CAROUSEL_PREVIOUS = {
	en: 'Previous slide',
	es: 'Diapositiva anterior',
	pt: 'Slide anterior',
	fr: 'Diapositive précédente',
	de: 'Vorherige Folie',
	it: 'Diapositiva precedente'
} satisfies LocalizedTable;

/** `carousel.next` */
export const CAROUSEL_NEXT = {
	en: 'Next slide',
	es: 'Diapositiva siguiente',
	pt: 'Próximo slide',
	fr: 'Diapositive suivante',
	de: 'Nächste Folie',
	it: 'Diapositiva successiva'
} satisfies LocalizedTable;

/** `carousel.indicators` */
export const CAROUSEL_SLIDE_TRIGGERS = {
	en: 'Choose a slide',
	es: 'Elegir una diapositiva',
	pt: 'Escolher um slide',
	fr: 'Choisir une diapositive',
	de: 'Folie auswählen',
	it: 'Scegliere una diapositiva'
} satisfies LocalizedTable;

/** `carousel.goTo` */
export const CAROUSEL_GO_TO = {
	en: 'Go to slide {position}',
	es: 'Ir a la diapositiva {position}',
	pt: 'Ir para o slide {position}',
	fr: 'Aller à la diapositive {position}',
	de: 'Zu Folie {position} gehen',
	it: 'Vai alla diapositiva {position}'
} satisfies LocalizedTable;

/** `carousel.play` */
export const CAROUSEL_PLAY = {
	en: 'Start automatic slides',
	es: 'Iniciar el cambio automático',
	pt: 'Iniciar a troca automática',
	fr: 'Démarrer le défilement automatique',
	de: 'Automatischen Wechsel starten',
	it: 'Avviare lo scorrimento automatico'
} satisfies LocalizedTable;

/** `carousel.pause` */
export const CAROUSEL_PAUSE = {
	en: 'Stop automatic slides',
	es: 'Detener el cambio automático',
	pt: 'Parar a troca automática',
	fr: 'Arrêter le défilement automatique',
	de: 'Automatischen Wechsel anhalten',
	it: 'Fermare lo scorrimento automatico'
} satisfies LocalizedTable;

// Do not add a string here: each one makes all of these callers larger.
/** The strings by key, for the callers that still pass a key. It is not tree-shakeable. */
const LOCALIZED_STRINGS = {
	'button.pending': BUTTON_PENDING,
	'calendar.nextPage': CALENDAR_NEXT_PAGE,
	'calendar.previousPage': CALENDAR_PREVIOUS_PAGE,
	'calendar.previousYear': CALENDAR_PREVIOUS_YEAR,
	'calendar.nextYear': CALENDAR_NEXT_YEAR,
	'calendar.selectYear': CALENDAR_SELECT_YEAR,
	'calendar.selectMonth': CALENDAR_SELECT_MONTH,
	'calendar.backToDays': CALENDAR_BACK_TO_DAYS,
	'select.placeholder': SELECT_PLACEHOLDER,
	'slider.minimum': SLIDER_MINIMUM,
	'slider.maximum': SLIDER_MAXIMUM,
	'datePicker.calendar': DATE_PICKER_CALENDAR,
	'datePicker.chooseDate': DATE_PICKER_CHOOSE_DATE,
	'timePicker.chooseTime': TIME_PICKER_CHOOSE_TIME,
	'tree.selectItem': TREE_SELECT_ITEM,
	'table.selectAllRows': TABLE_SELECT_ALL_ROWS,
	'table.selectRow': TABLE_SELECT_ROW,
	'table.selectRowUnknown': TABLE_SELECT_ROW_UNKNOWN,
	'table.sortedAscending': TABLE_SORTED_ASCENDING,
	'table.sortedDescending': TABLE_SORTED_DESCENDING,
	'table.sortingCleared': TABLE_SORTING_CLEARED,
	'table.selectionUnavailable': TABLE_SELECTION_UNAVAILABLE,
	'table.resizeColumn': TABLE_RESIZE_COLUMN,
	'table.columnWidth': TABLE_COLUMN_WIDTH,
	'table.columnFallback': TABLE_COLUMN_FALLBACK,
	'searchField.clear': SEARCH_FIELD_CLEAR,
	'numberField.increment': NUMBER_FIELD_INCREMENT,
	'numberField.decrement': NUMBER_FIELD_DECREMENT,
	'numberField.enterValidNumber': NUMBER_FIELD_ENTER_VALID_NUMBER,
	'numberField.valueBetween': NUMBER_FIELD_VALUE_BETWEEN,
	'numberField.valueGreaterOrEqual': NUMBER_FIELD_VALUE_GREATER_OR_EQUAL,
	'numberField.valueLessOrEqual': NUMBER_FIELD_VALUE_LESS_OR_EQUAL,
	'numberField.invalidValue': NUMBER_FIELD_INVALID_VALUE,
	'form.required': FORM_REQUIRED,
	'form.email': FORM_EMAIL,
	'form.url': FORM_URL,
	'form.tooShort': FORM_TOO_SHORT,
	'form.tooLong': FORM_TOO_LONG,
	'clock.wheelPicker': CLOCK_WHEEL_PICKER,
	'clock.dayPeriod': CLOCK_DAY_PERIOD,
	'combobox.showOptions': COMBOBOX_SHOW_OPTIONS,
	'combobox.hideOptions': COMBOBOX_HIDE_OPTIONS,
	'combobox.noResults': COMBOBOX_NO_RESULTS,
	'combobox.oneResult': COMBOBOX_ONE_RESULT,
	'combobox.multipleResults': COMBOBOX_MULTIPLE_RESULTS,
	'transferList.moveSelectedTo': TRANSFER_LIST_MOVE_SELECTED_TO,
	'transferList.moveAllTo': TRANSFER_LIST_MOVE_ALL_TO,
	'transferList.moveUp': TRANSFER_LIST_MOVE_UP,
	'transferList.moveDown': TRANSFER_LIST_MOVE_DOWN,
	'transferList.itemMovedUp': TRANSFER_LIST_ITEM_MOVED_UP,
	'transferList.itemsMovedUp': TRANSFER_LIST_ITEMS_MOVED_UP,
	'transferList.itemMovedDown': TRANSFER_LIST_ITEM_MOVED_DOWN,
	'transferList.itemsMovedDown': TRANSFER_LIST_ITEMS_MOVED_DOWN,
	'transferList.itemMoved': TRANSFER_LIST_ITEM_MOVED,
	'transferList.itemsMoved': TRANSFER_LIST_ITEMS_MOVED,
	'avatar.more': AVATAR_MORE,
	'breadcrumbs.label': BREADCRUMBS_LABEL,
	'breadcrumbs.showMore': BREADCRUMBS_SHOW_MORE,
	'segment.empty': SEGMENT_EMPTY,
	'toast.notifications': TOAST_NOTIFICATIONS,
	'toast.oneNotification': TOAST_ONE_NOTIFICATION,
	'toast.multipleNotifications': TOAST_MULTIPLE_NOTIFICATIONS,
	'rating.valueText': RATING_VALUE_TEXT,
	'rating.empty': RATING_EMPTY,
	'rating.label': RATING_LABEL,
	'pinInput.digitLabel': PIN_INPUT_DIGIT_LABEL,
	'pinInput.characterLabel': PIN_INPUT_CHARACTER_LABEL,
	'pinInput.label': PIN_INPUT_LABEL,
	'colorPicker.label': COLOR_PICKER_LABEL,
	'colorPicker.hue': COLOR_PICKER_HUE,
	'colorPicker.saturation': COLOR_PICKER_SATURATION,
	'colorPicker.brightness': COLOR_PICKER_BRIGHTNESS,
	'colorPicker.lightness': COLOR_PICKER_LIGHTNESS,
	'colorPicker.alpha': COLOR_PICKER_ALPHA,
	'colorPicker.red': COLOR_PICKER_RED,
	'colorPicker.green': COLOR_PICKER_GREEN,
	'colorPicker.blue': COLOR_PICKER_BLUE,
	'colorPicker.hex': COLOR_PICKER_HEX,
	'colorPicker.eyeDropper': COLOR_PICKER_EYE_DROPPER,
	'colorPicker.swatches': COLOR_PICKER_SWATCHES,
	'sortable.instructions': SORTABLE_INSTRUCTIONS,
	'sortable.itemRole': SORTABLE_ITEM_ROLE,
	'sortable.handle': SORTABLE_HANDLE,
	'sortable.handleLabel': SORTABLE_HANDLE_LABEL,
	'sortable.pickedUp': SORTABLE_PICKED_UP,
	'sortable.dropped': SORTABLE_DROPPED,
	'sortable.cancelled': SORTABLE_CANCELLED,
	'sortable.position': SORTABLE_POSITION,
	'sortable.positionInList': SORTABLE_POSITION_IN_LIST,
	'sortable.moved': SORTABLE_MOVED,
	'sortable.moveUp': SORTABLE_MOVE_UP,
	'sortable.moveDown': SORTABLE_MOVE_DOWN,
	'sortable.moveLeft': SORTABLE_MOVE_LEFT,
	'sortable.moveRight': SORTABLE_MOVE_RIGHT,
	'sortable.moveToTop': SORTABLE_MOVE_TO_TOP,
	'sortable.moveToBottom': SORTABLE_MOVE_TO_BOTTOM,
	'sortable.moveToStart': SORTABLE_MOVE_TO_START,
	'sortable.moveToEnd': SORTABLE_MOVE_TO_END,
	'sortable.moveToList': SORTABLE_MOVE_TO_LIST,
	'sortable.moveOptions': SORTABLE_MOVE_OPTIONS,
	'sortable.moveOptionsFor': SORTABLE_MOVE_OPTIONS_FOR
} as const;

export type LocalizedStringKey = keyof typeof LOCALIZED_STRINGS;

type LocalizedLanguage = keyof LocalizedTable;

function resolveLanguage(locale: string | undefined): LocalizedLanguage {
	const language = locale?.split('-')[0]?.toLowerCase();
	if (
		language === 'es' ||
		language === 'pt' ||
		language === 'fr' ||
		language === 'de' ||
		language === 'it'
	) {
		return language;
	}
	return 'en';
}

/** The string of `table` in the language of `locale`, with `{name}` replaced from `params`. */
export function localize(
	locale: string | undefined,
	table: LocalizedTable,
	params?: Record<string, string | number>
): string {
	const text: string = table[resolveLanguage(locale)] ?? table.en;

	if (!params) return text;
	// One pass with a function: a value can hold `$&`, `$$` or a placeholder, and it stays as it is.
	// A value can end with a period of its own, as the `p. m.` of a time: the sentence adds none.
	return text.replace(/\{(\w+)\}(\.?)/g, (match, name: string, period: string) => {
		const value = params[name] ?? null;
		if (value === null) return match;
		const written = String(value);
		return written.endsWith('.') ? written : written + period;
	});
}

/** The same as `localize`, with the string given by its key. It keeps the whole table. */
export function resolveLocalizedString(
	locale: string | undefined,
	key: LocalizedStringKey,
	params?: Record<string, string | number>
): string {
	return localize(locale, LOCALIZED_STRINGS[key], params);
}
