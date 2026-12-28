/** Everything that a person can try in the page: what to do, and what must happen. */

export type SectionId =
	| 'all'
	| 'edit'
	| 'filter'
	| 'groups'
	| 'pivot'
	| 'formulas'
	| 'tree'
	| 'server'
	| 'live'
	| 'speed'
	| 'files'
	| 'drag'
	| 'cells'
	| 'rows'
	| 'behavior'
	| 'agents'
	| 'state';

export const sections: readonly { id: SectionId; es: string; en: string }[] = [
	{ id: 'all', es: 'Todo junto', en: 'All together' },
	{ id: 'edit', es: 'Edición', en: 'Editing' },
	{ id: 'filter', es: 'Filtros y orden', en: 'Filters and sort' },
	{ id: 'groups', es: 'Grupos y totales', en: 'Groups and totals' },
	{ id: 'pivot', es: 'Pivot y gráfico', en: 'Pivot and chart' },
	{ id: 'formulas', es: 'Fórmulas', en: 'Formulas' },
	{ id: 'tree', es: 'Árbol y detalles', en: 'Tree and details' },
	{ id: 'server', es: 'Filas del servidor', en: 'Server rows' },
	{ id: 'live', es: 'Datos en vivo', en: 'Live data' },
	{ id: 'speed', es: '100.000 × 200', en: '100,000 × 200' },
	{ id: 'files', es: 'Importar y exportar', en: 'Import and export' },
	{ id: 'drag', es: 'Arrastrar y alinear', en: 'Drag and align' },
	{ id: 'cells', es: 'Celdas a medida', en: 'Custom cells' },
	{ id: 'rows', es: 'Filas especiales', en: 'Special rows' },
	{ id: 'behavior', es: 'Comportamiento', en: 'Behavior' },
	{ id: 'agents', es: 'Agentes', en: 'Agents' },
	{ id: 'state', es: 'Estado guardado', en: 'Saved state' }
];

export type Check = {
	id: string;
	section: SectionId;
	es: string;
	en: string;
	/** `true` for what needs a keyboard or a mouse: a phone does not list it. */
	desktop?: boolean;
};

const list = <const S extends SectionId>(
	section: S,
	items: readonly (readonly [id: string, es: string, en: string, only?: 'desktop'])[]
): Check[] =>
	items.map(([id, es, en, only]) => ({
		id: `${section}-${id}`,
		section,
		es,
		en,
		desktop: only === 'desktop'
	}));

export const checks: readonly Check[] = [
	...list('all', [
		[
			'resize',
			'Ensanchá una columna desde su borde derecho: las demás se corren.',
			'Drag the right edge of a header: the column gets wider and the others move.'
		],
		[
			'autosize',
			'Doble clic en ese borde: la columna queda del ancho de su texto.',
			'Double click that edge: the column takes the width of its text.',
			'desktop'
		],
		[
			'move',
			'Arrastrá un encabezado a otro lugar: la columna se muda.',
			'Drag a header to a different place: the column moves.'
		],
		[
			'pin',
			'Menú ⋮ de Ciudad → Fijar columna: queda quieta al desplazar de costado.',
			'Menu ⋮ of City → Pin column: it stays when you scroll sideways.'
		],
		[
			'hide',
			'Menú ⋮ de Ciudad → Ocultar columna. Volvé a mostrarla desde «Columnas».',
			'Menu ⋮ of City → Hide column. Show it again from “Columns”.'
		],
		[
			'rename',
			'Menú ⋮ de Cliente → Cambiar nombre: escribí otro y Enter.',
			'Menu ⋮ of Customer → Rename: type a name and press Enter.'
		],
		[
			'duplicate',
			'Menú ⋮ de Total → Duplicar columna: aparece la copia al lado.',
			'Menu ⋮ of Total → Duplicate column: the copy shows next to it.'
		],
		[
			'calculated',
			'«Agregar columna» con [units] * 2: la columna nueva da el doble.',
			'“Add column” with [units] * 2: the new column shows the double.'
		],
		[
			'column-groups',
			'La flecha de «Venta» esconde y muestra Rubro, Precio y Descuento.',
			'The arrow of “Sale” hides and shows Category, Price and Discount.'
		],
		[
			'select',
			'Tildá filas, y después la casilla de arriba: se eligen todas.',
			'Check some rows, then the box in the header: all of them are selected.'
		],
		[
			'range',
			'Seleccioná un bloque de números: la barra de abajo da suma y promedio.',
			'Select a block of numbers: the bar below gives the sum and the average.'
		],
		[
			'copy',
			'Copiá un bloque (Ctrl+C) y pegalo en una planilla: respeta filas y columnas.',
			'Copy a block (Ctrl+C) and paste it in a spreadsheet: the rows and columns stay.',
			'desktop'
		],
		[
			'fill',
			'Arrastrá el cuadradito de la esquina de una celda: copia el valor hacia abajo.',
			'Drag the small square at the corner of a cell: it copies the value down.'
		],
		[
			'cell-menu',
			'Clic derecho (o mantené apretada) una celda: se abre su menú.',
			'Right click (or hold) a cell: its menu opens.'
		],
		[
			'note',
			'Desde ese menú, agregá una nota: queda la esquina marcada y se lee al pasar.',
			'Add a note from that menu: the corner has a mark, and the note shows on hover.'
		],
		[
			'find',
			'Escribí Rosario en «Buscar»: marca y cuenta las coincidencias, y salta entre ellas.',
			'Type Rosario in “Find”: it marks and counts the matches, and goes from one to the next.'
		],
		[
			'group-drag',
			'Arrastrá País al panel de grupos: se arman los grupos con subtotales.',
			'Drag Country to the group panel: the groups and their totals show.'
		],
		[
			'side-bar',
			'Abrí los paneles del costado (Columnas, Filtros, Grupos, Gráfico).',
			'Open the side panels (Columns, Filters, Groups, Chart).'
		],
		[
			'chart',
			'En el panel «Gráfico» cambiá la serie o el tipo: el dibujo cambia.',
			'In the “Chart” panel, change the series or the type: the drawing changes.'
		],
		[
			'keyboard',
			'Con las flechas recorré celdas y encabezados. El foco se ve siempre.',
			'Go through the cells and the headers with the arrows. The focus always shows.',
			'desktop'
		]
	]),
	...list('edit', [
		[
			'open',
			'Doble clic (o Enter) en Producto: escribí y Enter guarda. Esc cancela.',
			'Double click (or Enter) on Product: type, and Enter saves. Esc cancels.'
		],
		[
			'type',
			'Parado en una celda, escribí directo: reemplaza lo que había.',
			'On a cell, start to type: the text takes the place of the old one.',
			'desktop'
		],
		[
			'validate',
			'Poné 0 en Unidades: marca el error y no te deja seguir.',
			'Type 0 in Units: it shows the error and does not save.'
		],
		[
			'async',
			'Poné «té» en Producto: a los 400 ms avisa que faltan letras.',
			'Type “té” in Product: after 400 ms it says that the text is short.'
		],
		[
			'combobox',
			'Cliente abre un buscador: elegí otro de la lista.',
			'Customer opens a combobox: choose a different one.'
		],
		['search', 'Ciudad: escribí «ros» y elegí Rosario.', 'City: type “ros” and choose Rosario.'],
		['multiple', 'Etiquetas: elegí varias a la vez.', 'Tags: choose more than one.'],
		[
			'slider',
			'Descuento se cambia con una barra, y el Total se recalcula.',
			'Discount changes with a slider, and the Total follows.'
		],
		['date', 'Fecha abre un calendario: elegí un día.', 'Date opens a calendar: choose a day.'],
		['rating', 'Puntaje se cambia con las estrellas.', 'Score changes with the stars.'],
		[
			'switch',
			'Cobrado se cambia con el interruptor, y Urgente con una casilla.',
			'Paid changes with a switch, and Urgent with a checkbox.'
		],
		[
			'multiline',
			'Notas acepta varios renglones (Shift+Enter).',
			'Notes takes more than one line (Shift+Enter).'
		],
		[
			'undo',
			'«Deshacer» y «Rehacer» (Ctrl+Z, Ctrl+Y) van y vuelven.',
			'“Undo” and “Redo” (Ctrl+Z, Ctrl+Y) go back and forth.'
		],
		[
			'paste',
			'Copiá un bloque de Unidades y pegalo más abajo.',
			'Copy a block of Units and paste it below.',
			'desktop'
		],
		[
			'erase',
			'Seleccioná varias Notas y Suprimir: se vacían.',
			'Select some Notes and press Delete: they become empty.',
			'desktop'
		],
		[
			'fail',
			'Con «Falla el guardado», editá: el valor vuelve atrás y avisa.',
			'With “Saving fails”, edit a cell: the value goes back and a message shows.'
		],
		[
			'row',
			'«Por fila»: cambiá varias celdas con Tab; se guardan juntas al salir de la fila.',
			'“Each row”: change more than one cell with Tab; they save together when you leave the row.'
		],
		[
			'batch',
			'«En lote»: los cambios quedan marcados hasta «Guardar cambios».',
			'“Batch”: the changes stay marked until “Save changes”.'
		]
	]),
	...list('filter', [
		[
			'sort',
			'Tocá un encabezado: ordena. Otra vez: al revés.',
			'Press a header: it sorts. Again: the other way.'
		],
		[
			'multi-sort',
			'Shift+clic en otro encabezado: ordena por los dos, con su número.',
			'Shift+click a second header: it sorts by both, each with its number.',
			'desktop'
		],
		[
			'quick',
			'Escribí «mendoza» arriba: quedan sólo esas filas.',
			'Type “mendoza” above: only those rows stay.'
		],
		[
			'row',
			'En la fila de filtros, poné >20 en Unidades.',
			'In the filter row, type >20 in Units.'
		],
		[
			'set',
			'País → Filtrar: destildá Argentina y desaparecen sus filas.',
			'Country → Filter: uncheck Argentina, and its rows go away.'
		],
		[
			'set-tree',
			'Ciudad → Filtrar: la lista viene por país y se busca adentro.',
			'City → Filter: the list has a level for each country, and you can search it.'
		],
		[
			'date',
			'Fecha → Filtrar → Valor: elegí un mes entero.',
			'Date → Filter → Value: choose a full month.'
		],
		[
			'builder',
			'«Armar condición»: combiná dos reglas con «o».',
			'“Build a condition”: join two rules with “or”.'
		],
		[
			'preset',
			'El botón de ventas grandes pone un filtro armado; abajo se lee como datos.',
			'The button of large sales sets a filter; below, you read it as data.'
		],
		[
			'button',
			'Con «Con botón», el filtro espera a que toques Aplicar.',
			'With “With a button”, the filter waits for Apply.'
		],
		[
			'empty',
			'Buscá «zzz»: dice que no hay filas.',
			'Search “zzz”: it says that there are no rows.'
		],
		[
			'pages',
			'Cambiá de página y de cantidad por página.',
			'Change the page and the rows of each page.'
		],
		[
			'clear',
			'«Limpiar todo» deja la lista como al principio.',
			'“Clear all” brings the full list back.'
		]
	]),
	...list('groups', [
		['toggle', 'Abrí y cerrá grupos con su flecha.', 'Open and close groups with the arrow.'],
		[
			'views',
			'Cambiá la vista: una columna, varias o filas.',
			'Change the view: one column, many or rows.'
		],
		[
			'totals',
			'Prendé y apagá subtotales y total general: las sumas cierran.',
			'Turn the subtotals and the grand total on and off: the sums agree.'
		],
		[
			'sticky',
			'Desplazate dentro de un grupo: su nombre queda arriba.',
			'Scroll inside a group: its name stays at the top.'
		],
		[
			'reorder',
			'En el panel, arrastrá Rubro antes que País: cambia el orden de los niveles.',
			'In the panel, drag Category before Country: the levels change their order.'
		],
		['remove', 'Sacá un nivel con su ×.', 'Remove a level with its ×.'],
		[
			'rename',
			'Editá el nombre de un país (F2 o doble toque): cambia en todas sus filas.',
			'Edit the name of a country (F2 or double tap): all its rows change.'
		],
		[
			'spread',
			'Editá el Total de un grupo: se reparte entre sus filas.',
			'Edit the Total of a group: its rows share it.'
		],
		[
			'show-as',
			'Menú de Total → Mostrar valores como → % del total.',
			'Menu of Total → Show values as → % of total.'
		],
		[
			'find',
			'Cerrá todo y buscá «ceibo»: se abre el camino hasta la fila.',
			'Close all and find “ceibo”: the way to the row opens.'
		]
	]),
	...list('pivot', [
		[
			'columns',
			'Mové «Vende» a Columnas: aparece una columna por persona.',
			'Move “Seller” to Columns: each person gets a column.'
		],
		['value', 'Cambiá el valor de suma a promedio.', 'Change the value from sum to average.'],
		['percent', 'Opciones del valor → Mostrar como %.', 'Options of the value → Show as %.'],
		[
			'drill',
			'Doble clic en un número: se abren las filas que lo forman.',
			'Double click a number: the rows behind it open.'
		],
		[
			'sort',
			'Ordená el pivot por una columna de valores.',
			'Sort the pivot by a column of values.'
		],
		[
			'chart',
			'El gráfico de abajo sigue al pivot; cambiale el tipo.',
			'The chart below follows the pivot; change its type.'
		],
		['export', 'Exportá el pivot a Excel.', 'Export the pivot to Excel.']
	]),
	...list('formulas', [
		[
			'write',
			'En un Total escribí =[qty]*[price]*0.9: da el resultado.',
			'In a Total, type =[qty]*[price]*0.9: it gives the result.'
		],
		[
			'follow',
			'Cambiá la cantidad: el total se recalcula solo.',
			'Change the quantity: the total follows.'
		],
		[
			'reference',
			'Mientras escribís la fórmula, tocá otra celda: pone su referencia.',
			'While you write the formula, press a different cell: it adds the reference.'
		],
		[
			'sum',
			'=SUM([total#1]:[total#10]) suma el bloque.',
			'=SUM([total#1]:[total#10]) adds the block.'
		],
		[
			'error',
			'Una fórmula mal escrita avisa y no se guarda.',
			'A formula with an error shows a message and does not save.'
		],
		[
			'cycle',
			'Una celda que depende de sí misma muestra un error, no se cuelga.',
			'A cell that needs itself shows an error, and the page goes on.'
		],
		[
			'bar',
			'La barra de arriba muestra y edita la fórmula de la celda.',
			'The bar above shows and edits the formula of the cell.'
		],
		[
			'excel',
			'Bajá el Excel: las fórmulas viajan.',
			'Download the Excel file: it has the formulas.'
		]
	]),
	...list('tree', [
		[
			'toggle',
			'Abrí un depósito y un rubro: muestran la suma de adentro.',
			'Open a warehouse and a category: they show the sum of what is inside.'
		],
		['all', '«Abrir todo» y «Cerrar todo».', '“Expand all” and “Collapse all”.'],
		[
			'keys',
			'Con ← y → se abre y se cierra; * abre todo el nivel.',
			'← and → close and open; * opens the full level.',
			'desktop'
		],
		[
			'detail',
			'En «Detalles», abrí un cliente: adentro hay otra grilla.',
			'In “Details”, open a customer: there is a second grid inside.'
		],
		[
			'inner',
			'Ordená la grilla de adentro: la de afuera no se mueve.',
			'Sort the inner grid: the outer one does not move.'
		]
	]),
	...list('server', [
		[
			'jump',
			'Saltá al final: se ven filas de espera y después llegan los datos.',
			'Jump to the end: waiting rows show, and then the data comes.'
		],
		['sort', 'Ordená por Total: lo ordena el servidor.', 'Sort by Total: the server does it.'],
		[
			'group',
			'Agrupá por País: cada grupo pide sus filas al abrirse.',
			'Group by Country: each group asks for its rows when it opens.'
		],
		[
			'filter',
			'Filtrá por País: baja la cantidad total.',
			'Filter by Country: the total goes down.'
		],
		[
			'select',
			'Seleccioná todo: son las 100.000, no sólo las cargadas.',
			'Select all: that is the 100,000, not only the loaded ones.'
		],
		[
			'error',
			'Con «Servidor caído», ordená: avisa y ofrece reintentar.',
			'With “Server down”, sort: it says so and offers a new try.'
		],
		[
			'retry',
			'Apagá «Servidor caído» y Reintentar: vuelven los datos.',
			'Turn “Server down” off and press Retry: the data comes back.'
		]
	]),
	...list('live', [
		[
			'run',
			'Los números cambian solos y las celdas destellan.',
			'The numbers change and the cells flash.'
		],
		[
			'scroll',
			'Subí el ritmo y desplazate: no se traba.',
			'Raise the rate and scroll: it stays smooth.'
		],
		[
			'pause',
			'Pausá: queda todo quieto. Seguí: arranca de nuevo.',
			'Pause: all stops. Resume: it starts again.'
		]
	]),
	...list('speed', [
		[
			'ends',
			'Andá a la primera, al medio y a la última celda.',
			'Go to the first, the middle and the last cell.'
		],
		[
			'fast',
			'Pegá tirones con la barra: nunca se ve un hueco en blanco.',
			'Drag the scrollbar hard: no empty space ever shows.'
		],
		['sort', 'Ordená por D1: son 100.000 filas.', 'Sort by D1: that is 100,000 rows.'],
		[
			'sum',
			'Ctrl+A: suma 20 millones de celdas sin trabarse.',
			'Ctrl+A: it adds 20 million cells and the page goes on.',
			'desktop'
		]
	]),
	...list('files', [
		[
			'xlsx',
			'Bajá el Excel y abrilo: fechas y números son de verdad.',
			'Download the Excel file and open it: the dates and numbers are real ones.'
		],
		[
			'full',
			'«Excel completo»: fórmulas, notas, links e imágenes.',
			'“Full Excel”: formulas, notes, links and pictures.'
		],
		['csv', 'Bajá el CSV: los acentos se leen bien.', 'Download the CSV: the accents are correct.'],
		[
			'pdf',
			'Bajá el PDF: repite el encabezado en cada hoja.',
			'Download the PDF: each page has the header.'
		],
		[
			'selected',
			'Elegí 3 filas y «Solo elegidas»: el archivo trae esas 3.',
			'Select 3 rows and “Only selected”: the file has those 3.'
		],
		[
			'import',
			'Importá el CSV que bajaste: asigna columnas y marca los errores.',
			'Import the CSV that you downloaded: it maps the columns and marks the errors.'
		],
		[
			'print',
			'«Imprimir» arma todas las filas, no sólo las que se ven.',
			'“Print” has all the rows, not only the ones in view.',
			'desktop'
		]
	]),
	...list('drag', [
		[
			'order',
			'Arrastrá un pedido por su manija a otro lugar de la lista.',
			'Drag an order by its handle to a different place in the list.'
		],
		[
			'between',
			'Llevalo a la otra lista: cambian los dos contadores.',
			'Take it to the other list: both counters change.'
		],
		['bin', 'Soltalo en la papelera.', 'Drop it on the bin.'],
		[
			'many',
			'Elegí varios (clic y Shift+clic) y arrastralos juntos.',
			'Select some (click and Shift+click) and drag them together.',
			'desktop'
		],
		[
			'keyboard',
			'Con teclado: Enter en la manija, flechas para moverlo, Enter para soltar.',
			'With the keyboard: Enter on the handle, arrows to move, Enter to drop.',
			'desktop'
		],
		[
			'aligned',
			'Abajo, desplazá una grilla o cambiá un ancho: la otra la sigue.',
			'Below, scroll one grid or change a width: the other one follows.'
		]
	]),
	...list('cells', [
		[
			'components',
			'Avatares, barras, estrellas y botones se ven bien al desplazar.',
			'Avatars, bars, stars and buttons look right as you scroll.'
		],
		[
			'button',
			'«Abrir» funciona: mirá el registro de eventos.',
			'“Open” works: read the event log.'
		],
		[
			'spark',
			'Tocá un gráfico chico: muestra el valor.',
			'Point at a small chart: it shows the value.'
		],
		[
			'tooltip',
			'Una nota cortada se lee entera al pasar (o mantener).',
			'A cut note shows whole on hover (or hold).'
		],
		['colspan', 'Un pedido anulado ocupa seis columnas.', 'A cancelled order takes six columns.'],
		['rowspan', 'Abajo, cada país ocupa varias filas.', 'Below, each country takes some rows.'],
		[
			'height',
			'Las filas anuladas son más altas que las demás.',
			'The rows of cancelled orders are taller.'
		]
	]),
	...list('rows', [
		[
			'pinned',
			'La fila de arriba y las dos de abajo quedan fijas al desplazar.',
			'The row at the top and the two at the bottom stay as you scroll.'
		],
		[
			'pinned-column',
			'Desplazá de costado: Cliente queda quieto también en las filas fijas.',
			'Scroll sideways: Customer stays, also in the pinned rows.'
		],
		[
			'sections',
			'Las filas de título ocupan todo el ancho y se cierran al tocarlas.',
			'The title rows take the full width, and they close when you press them.'
		],
		[
			'disabled',
			'Los pedidos anulados no se pueden elegir.',
			'The cancelled orders cannot be selected.'
		],
		[
			'auto',
			'«Alto automático»: cada fila crece con su texto, sin encimarse.',
			'“Automatic height”: each row grows with its text, and none overlaps.'
		],
		[
			'loading',
			'«Cargando»: filas de espera la primera vez, y una barra si ya había datos.',
			'“Loading”: waiting rows the first time, and a bar when there is data.'
		],
		[
			'error',
			'«Error»: muestra el mensaje y «Reintentar».',
			'“Error”: the message and “Retry” show.'
		],
		[
			'empty',
			'«Vacía»: muestra el texto para cuando no hay nada.',
			'“Empty”: the text for no rows shows.'
		]
	]),
	...list('behavior', [
		[
			'nav-row',
			'Navegación «Por fila»: las flechas mueven la fila entera.',
			'Navigation “By row”: the arrows move the full row.',
			'desktop'
		],
		[
			'nav-none',
			'«Sin navegación»: las flechas desplazan la página.',
			'“None”: the arrows scroll the page.',
			'desktop'
		],
		[
			'single',
			'Selección «Una»: elegir otra suelta la anterior.',
			'Selection “One”: a new choice drops the old one.'
		],
		[
			'replace',
			'Con «Reemplaza», un clic elige sólo esa; Ctrl y Shift suman.',
			'With “Replace”, a click selects only that row; Ctrl and Shift add.',
			'desktop'
		],
		[
			'keep-one',
			'«Siempre una»: no te deja quedarte sin ninguna.',
			'“Always one”: you cannot leave it with none.'
		],
		[
			'action',
			'Doble clic (o Enter) en una fila dispara su acción: mirá el registro.',
			'Double click (or Enter) on a row runs its action: read the event log.'
		],
		[
			'fit',
			'«Alto justo»: la grilla mide lo que miden sus filas.',
			'“Fit”: the grid is as tall as its rows.'
		],
		[
			'height',
			'Cambiá el alto de fila en vivo: nada se encima.',
			'Change the row height: nothing overlaps.'
		],
		[
			'add',
			'Agregá y borrá filas: no perdés el lugar ni lo elegido.',
			'Add and remove rows: you keep your place and your selection.'
		],
		['rtl', 'Arriba, cambiá a RTL: todo se espeja.', 'Above, change to RTL: the page mirrors.'],
		[
			'dark',
			'Arriba, cambiá a oscuro: se lee todo.',
			'Above, change to dark: all of it is easy to read.'
		]
	]),
	...list('agents', [
		[
			'read',
			'Llamá a la herramienta que lee filas: devuelve los datos.',
			'Call the tool that reads rows: it gives the data.'
		],
		[
			'view',
			'Con la de la vista, ordená o filtrá: la grilla cambia sola.',
			'With the one of the view, sort or filter: the grid changes.'
		],
		[
			'edit',
			'La de editar te pide permiso antes de tocar nada.',
			'The one that edits asks for your permission first.'
		],
		[
			'hidden',
			'La columna Vende no existe para el agente.',
			'The Seller column does not exist for the agent.'
		]
	]),
	...list('state', [
		[
			'save',
			'Cambiá anchos, orden, filtros y grupos, y «Guardar»: abajo se lee el resultado.',
			'Change widths, order, filters and groups, then “Save”: the result shows below.'
		],
		[
			'restore',
			'Cambiá todo de nuevo y «Restaurar»: vuelve lo guardado.',
			'Change all again and “Restore”: what you saved comes back.'
		],
		['reset', '«Reiniciar» vuelve al principio.', '“Reset” goes back to the start.']
	])
];
