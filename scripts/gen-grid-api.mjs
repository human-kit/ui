/**
 * Writes the `api.json` of the docs pages of `Grid`.
 *
 * Run it with `pnpm docs:api` after a change to a prop. The files are committed,
 * and the docs read them through `<ApiReference>`.
 *
 * The generic `hk-extract-api` CLI does not fit the grid: it has one component
 * with many modules, its props are intersections of types in `grid/types.ts`,
 * and it has four docs pages. Thus the names of the props of each part are
 * written below, and the types, the JSDoc and the defaults come from the code.
 * A name that the code does not have stops the script.
 */
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Node, Project } from 'ts-morph';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const lib = resolve(root, 'packages/ui/src/lib/grid');
const content = resolve(root, 'docs/src/content');

const project = new Project({ skipAddingFilesFromTsConfig: true });
const file = (name) => project.addSourceFileAtPath(resolve(lib, name));
const types = file('types.ts');
const core = file('core.ts');
const sidebar = file('side-bar/types.ts');
const server = file('server/index.ts');

/** The property signatures of a type, through its intersections and unions. */
function members(node) {
	if (!node) return [];
	if (Node.isTypeLiteral(node)) return node.getMembers();
	if (Node.isIntersectionTypeNode(node) || Node.isUnionTypeNode(node))
		return node.getTypeNodes().flatMap(members);
	return [];
}

const declared = (source, name) => members(source.getTypeAliasOrThrow(name).getTypeNode());

/** The `$props()` type literal of a component. */
function componentProps(name) {
	const source = readFileSync(resolve(lib, name), 'utf8');
	const script = source.match(/<script(?![^>]*module)[^>]*>([\s\S]*?)<\/script>/)?.[1] ?? '';
	const virtual = project.createSourceFile(`${name}.ts`, script, { overwrite: true });
	const declaration = virtual
		.getVariableDeclarations()
		.find((item) => item.getInitializer()?.getText().includes('$props()'));
	const defaults = new Map();
	for (const element of declaration.getNameNode().getElements()) {
		const key = (element.getPropertyNameNode() ?? element.getNameNode())
			.getText()
			.replace(/^['"]|['"]$/g, '');
		let value = element.getInitializer()?.getText();
		const bindable = value?.match(/^\$bindable(?:<[^>]*>)?\((.*)\)$/s);
		if (bindable) value = bindable[1].trim() || undefined;
		if (value !== undefined && value !== "''") defaults.set(key, value);
	}
	return { list: members(declaration.getTypeNode()), defaults };
}

/** A type as the reader needs it: without `NoInfer`, on one line. */
function clean(type) {
	let out = type.replace(/\s+/g, ' ').trim();
	let at = out.indexOf('NoInfer<');
	while (at !== -1) {
		let depth = 1;
		let end = at + 'NoInfer<'.length;
		for (; end < out.length && depth; end++) {
			if (out[end] === '<') depth++;
			else if (out[end] === '>' && out[end - 1] !== '=') depth--;
		}
		out = out.slice(0, at) + out.slice(at + 'NoInfer<'.length, end - 1) + out.slice(end);
		at = out.indexOf('NoInfer<');
	}
	// `A`, `R` and `T` are the names of the types for one row.
	return out.replace(/\b[AR]\b/g, 'T');
}

const nameOf = (member) =>
	Node.isPropertySignature(member) || Node.isMethodSignature(member)
		? member.getName().replace(/^['"]|['"]$/g, '')
		: '';

function fromMember(member, defaults) {
	const description = member.getJsDocs().at(-1)?.getDescription() ?? '';
	const type = Node.isMethodSignature(member)
		? `(${member
				.getParameters()
				.map((p) => p.getText())
				.join(', ')}) => ${member.getReturnTypeNode()?.getText() ?? 'void'}`
		: (member.getTypeNode()?.getText() ?? 'unknown');
	const name = nameOf(member);
	return {
		name,
		type: clean(type),
		required: !member.hasQuestionToken(),
		default: defaults?.get(name) ?? null,
		description: description.replace(/\s+/g, ' ').trim()
	};
}

/**
 * The props of one part. `names` has the props in their order. An entry is a name, or
 * `[name, overrides]` for a text, a type or a default that the code does not say well.
 */
function props(lists, names, defaults) {
	const found = new Map();
	for (const member of lists.flat()) {
		const name = nameOf(member);
		// The first declaration wins: the typed ones of `types.ts` come before the ones of the core.
		if (name && !found.has(name)) found.set(name, member);
	}
	return names.map((entry) => {
		const [name, own = {}] = Array.isArray(entry) ? entry : [entry];
		const member = found.get(name);
		if (!member && !own.type) throw new Error(`grid: no prop ${name}`);
		const base = member
			? fromMember(member, defaults)
			: { name, type: '', required: false, default: null, description: '' };
		const out = { ...base, ...own, name };
		if (!out.description) throw new Error(`grid: ${name} has no description`);
		return out;
	});
}

const doc = (description, extra = {}) => ({ description, ...extra });
const module_ = (name, from, description) => [
	name,
	{ type: `typeof ${name}`, description: `${description} Import it from \`${from}\`.` }
];
/** A method or a value of the handle. The handle has no declared type with JSDoc to read. */
const api = (name, type, description) => [name, { type, description, required: false }];
const attributes = (list) => list.map(([name, description]) => ({ name, description }));

const gridTypes = [
	declared(types, 'Props'),
	declared(types, 'Named'),
	declared(types, 'Hierarchy'),
	declared(types, 'Sorting'),
	declared(types, 'Menus'),
	declared(types, 'Filtering'),
	declared(types, 'Pivoting'),
	declared(types, 'Charting'),
	declared(types, 'Formulas'),
	declared(types, 'UserColumnProps'),
	declared(core, 'GridOptions')
];
const grid = componentProps('grid.svelte').defaults;
const own = (names) => props(gridTypes, names, grid);

const columnTypes = [
	declared(types, 'Content'),
	declared(types, 'KeyColumn'),
	declared(core, 'ColumnDef')
];
const column = (names) => props(columnTypes, names);

const component = (name, names) => {
	const { list, defaults } = componentProps(name);
	return props([list], names, defaults);
};

const PAGES = {
	datagrid: [
		{
			name: 'Grid',
			description:
				'The component. It needs `items` and `columns`, or the handle in `grid`, and an accessible name. It makes an element with `role="grid"`, or `"treegrid"` with groups or a tree.',
			props: own([
				[
					'items',
					doc(
						'The rows. Give an array, or a source such as `serverRows`. The grid never changes it.',
						{
							type: 'readonly T[] | Source<T>',
							required: true
						}
					)
				],
				[
					'columns',
					doc('The columns, in their order. The types come from `items`.', {
						type: 'Column<T>[]',
						required: true
					})
				],
				[
					'grid',
					doc('The handle from `gridFor`, in place of `items` and the module props.', {
						type: 'GridHandle<T>'
					})
				],
				[
					'aria-label',
					doc('The accessible name. Give this or `aria-labelledby`.', { required: false })
				],
				['aria-labelledby', doc('The id of the element with the accessible name.')],
				['getKey', doc('The key of a row. The default is the field `id`, then the index.')],
				['rowHeight', doc("The height of each row, in pixels. `'auto'` follows the content.")],
				['headerHeight', doc('The height of the header row, in pixels.')],
				['fit', doc('The grid is as tall as its rows, up to the `max-height` of the host.')],
				['overscan', doc('The number of rows that stay mounted out of view.')],
				['selectionMode', doc('How many rows the user can select.')],
				['selectionBehavior', doc('What a click on a row does with the selection.')],
				['selectedKeys', doc('The keys of the selected rows. Bindable.')],
				['defaultSelectedKeys', doc('The selected rows at the start.')],
				['onSelectionChange', doc('Runs when the user changes the selection.')],
				['disabledKeys', doc('The keys of the disabled rows.')],
				['isRowDisabled', doc('A test that disables a row.')],
				['disabledBehavior', doc('What a disabled row cannot do: all actions, or only selection.')],
				['onRowAction', doc('Runs on `Enter` or a double click on a row.')],
				['sortDescriptor', doc('The sort: a column and a direction. Bindable.')],
				['defaultSortDescriptor', doc('The sort at the start.')],
				['onSortChange', doc('Runs when the user changes the sort.')],
				['manualSort', doc('With `true`, the application sorts the data.')],
				['hiddenColumns', doc('The ids of the hidden columns. Bindable.')],
				['columnWidths', doc('The widths that the user set. Bindable.')],
				['onColumnResizeEnd', doc('Runs at the end of a change of a column width.')],
				['keyboardNavigation', doc("`'row'` moves row by row. `'none'` turns the keys off.")],
				['isSection', doc('Makes a row a section row, as wide as the grid.')],
				['section', doc('The content of a section row.')],
				['rowClass', doc('The class of a row.')],
				['footer', doc('Rows at the foot: a text or a snippet for each column id.')],
				['empty', doc('The content when there are no rows.')],
				['onRangeChange', doc('Runs when the rows in view change. Use it to load more.')],
				['locale', doc('The language of the texts and the formats.')],
				['messages', doc('Texts that replace the texts of the language.')],
				['agent', doc('Gives the grid tools for an AI agent.')],
				['style', doc('The CSS of the host element. Give the height here.')],
				['class', doc('The class of the element with `role="grid"`, which scrolls.')],
				['element', doc('A bindable reference to the element with `role="grid"`.')]
			]),
			dataAttributes: attributes([
				['data-grid-root', 'On the host element.'],
				['data-grid', 'On the element with `role="grid"`.'],
				['data-grid-header', 'On the header.'],
				['data-grid-body', 'On the body.'],
				['data-grid-footer', 'On the foot.'],
				['data-column', 'On each cell: the id of its column.'],
				['data-column-index', 'On each cell: the place of its column.'],
				['data-pinned', 'On a pinned cell: `left` or `right`.'],
				['data-pin-edge', 'On the cells at the edge of the pinned columns.'],
				['data-key', 'On each row: its key.'],
				['data-selected', 'On a selected row.'],
				['data-row-selected', 'On each cell of a selected row.'],
				['data-disabled', 'On a disabled row or control.'],
				['data-actionable', 'On a row with an action or a selection.'],
				['data-section-row', 'On a section row.'],
				['data-empty', 'On the row with the content of `empty`.'],
				['data-busy', 'On a row that waits for its data.'],
				['data-focused', 'On the cell or row with the focus.'],
				['data-focus-visible', 'When the focus came from the keyboard.'],
				['data-focus-within', 'When the focus is inside.'],
				['data-sortable', 'On the header of a sortable column.'],
				['data-sorted', 'On the sort button of the sorted column.'],
				['data-sort-direction', '`ascending` or `descending`.'],
				['data-grid-sort-trigger', 'On the sort button.'],
				['data-grid-column-resizer', 'On the handle that changes a column width.'],
				['data-resizing', 'On the handle during a change.'],
				['data-grid-checkbox', 'On a selection checkbox.']
			])
		},
		{
			name: 'Column',
			description:
				'One entry of `columns`. Give `accessorKey` for a field, `id` and `accessor` for a calculated value, or only `id` for a column of controls.',
			props: column([
				[
					'accessorKey',
					doc('The field of the rows. It is the id when there is no `id`.', {
						type: 'a field of T',
						required: false
					})
				],
				[
					'id',
					doc('The id of the column. Snippet names use it.', { type: 'string', required: false })
				],
				['accessor', doc('Calculates the value of a row.', { type: '(row: T) => unknown' })],
				['header', doc('The title. The default comes from the id.')],
				[
					'format',
					doc('Makes the text of a cell from the value. The value has the type of the field.')
				],
				['width', doc("A width in pixels, or a part of the free width such as `'2fr'`.")],
				['minWidth', doc('The smallest width, in pixels.')],
				['maxWidth', doc('The largest width, in pixels.')],
				['align', doc('The side of the text.')],
				['pin', doc('Keeps the column at one side.')],
				['rowHeader', doc('The cell gives the name of its row to a screen reader.')],
				['sortable', doc('The header sorts the rows.')],
				['resizable', doc('The user can change the width.')],
				['sortValue', doc('The value that the sort reads.')],
				['textValue', doc('The text of the title, for a column with no text in `header`.')],
				['interactive', doc('The cells have controls. `Enter` or `F2` goes to them.')],
				['cell', doc('A renderer with no component. It costs less than a snippet.')],
				['renderCell', doc('A snippet for the content of the cells.')],
				['cellComponent', doc('A component for the content of the cells.')],
				['colSpan', doc('The number of columns that the cell of a row covers.')],
				['rename', doc('With `renaming`, the user can rename the column.')],
				['duplicate', doc('`false` keeps the column out of `duplicating`.')],
				[
					'showAs',
					doc('With `showingValues`, how the values show. `false` keeps it out of the menu.')
				],
				[
					'groupEdit',
					doc('With `groupEditing`, how a change of the total of a group goes to its rows.')
				],
				['kind', doc("With `'selection'`, the column has the selection checkbox.")],
				['class', doc('The class of the body cells.')],
				['headerClass', doc('The class of the header cell.')]
			]),
			dataAttributes: []
		},
		{
			name: 'Snippets',
			description:
				'The snippets of `<Grid>` that use a column id. The type of the value comes from the column.',
			props: [
				[
					'cell_<id>',
					'Snippet<[CellCtx]>',
					'The content of the cells: `row`, `value`, `text` and `index`.'
				],
				['header_<id>', 'Snippet<[HeaderCtx]>', 'The content of the header cell.'],
				['edit_<id>', 'Snippet<[EditCtx]>', 'Your own editor, for a column with `edit`.'],
				['filter_<id>', 'Snippet<[FilterCtx]>', 'Your own filter, with `filtering`.'],
				['aggregate_<id>', 'Snippet<[AggregateCtx]>', 'The content of the total of a group.']
			].map(([name, type, description]) => ({
				name,
				type,
				required: false,
				default: null,
				description
			})),
			dataAttributes: []
		},
		{
			name: 'gridFor',
			description:
				'`gridFor(items, modules, columns?)` returns the handle. Give it to `<Grid {grid}>`. The members that change the grid throw before the mount. The members of a module exist only when the module is on.',
			props: props(
				[],
				[
					api('mounted', 'boolean', 'Is `true` while `<Grid {grid}>` is on the page. Reactive.'),
					api('count', 'number', 'The number of rows in the view. Reactive.'),
					api('sourceLength', 'number', 'The number of rows of the items. Reactive.'),
					api('selection', 'ReadonlySet<Key>', 'The keys of the selected rows. Reactive.'),
					api('selectedRows', 'T[]', 'The selected rows. Reactive.'),
					api('clearSelection', '() => void', 'Removes the selection.'),
					api(
						'focus',
						'(index: number, column?: string) => void',
						'Moves the focus to a row and a column.'
					),
					api(
						'focusRow',
						'(key: Key, column?: string) => boolean',
						'Moves the focus to the row with a key.'
					),
					api('scrollToRow', '(key: Key) => boolean', 'Scrolls to the row with a key.'),
					api('setSort', '(sort) => void', 'Sorts by a column, or removes the sort.'),
					api('setHiddenColumns', '(ids) => void', 'Hides columns.'),
					api('autoSizeColumn', '(id) => void', 'Fits the width of a column to its content.'),
					api('refresh', '() => void', 'Draws the rows again, after a change inside an object.'),
					api('names', 'GridRenameApi', 'With `renaming`: the names of the columns.'),
					api('copies', 'GridCopyApi', 'With `duplicating`: the copies of columns.'),
					api('calculated', 'GridCalculatedApi', 'With `calculating`: the calculated columns.'),
					api('shownValues', 'GridShowValuesApi', 'With `showingValues`: how the values show.'),
					api(
						'groupEdit',
						'GridGroupEditApi',
						'With `groupEditing`: changes of a total of a group.'
					),
					api('finder', 'GridFindApi', 'With `finding`: the search and its matches. Reactive.')
				]
			),
			dataAttributes: []
		}
	],
	'grid-editing': [
		{
			name: 'Editing',
			description: 'Props of `<Grid>` for cell edits.',
			props: own([
				module_('editing', '@human-kit/ui/grid/edit', 'Cell edits.'),
				['onEdit', doc('Gets each change. With a promise, a rejection takes the values back.')],
				['editMode', doc('When the changes go to `onEdit`.', { default: "'cell'" })],
				['onStage', doc('In the batch mode, gets the changes that wait.')],
				['editMessages', doc('Texts of the edits.')]
			]),
			dataAttributes: attributes([
				['data-grid-editor', 'On an editor.'],
				['data-grid-editing', 'On the cell that has an editor.'],
				['data-grid-editing-row', 'On the row that is in edit, in the row mode.'],
				['data-invalid', 'On an editor with a value that is not valid.'],
				['data-error', 'On a cell with a save that failed.'],
				['data-saving', 'On a cell that waits for its save.'],
				['data-changed', 'On a cell with a change that waits, in the batch mode.']
			])
		},
		{
			name: 'Column.edit',
			description:
				'The `edit` option of a column: `true`, or an object. The type of the editor comes from the value.',
			props: [
				['required', 'boolean', 'The value cannot be empty.'],
				[
					'validate',
					'(value, row) => string | boolean | void | Promise',
					'Checks a value. A text is the message.'
				],
				['when', '(row) => boolean', 'With `false`, the cell of this row is read-only.'],
				['options', 'readonly T[]', 'The choices of a select editor.'],
				['min', 'number', 'The smallest number or date.'],
				['max', 'number', 'The largest number or date.'],
				['type', "'custom'", 'The editor is the snippet `edit_<id>`.'],
				['multiline', 'boolean', 'An editor with many lines, for a text.'],
				['search', 'boolean', 'The choices are in a list with a field of search.'],
				['multiple', 'boolean', 'For a field with a list of values: the user can select many.']
			].map(([name, type, description]) => ({
				name,
				type,
				required: false,
				default: null,
				description
			})),
			dataAttributes: []
		},
		{
			name: 'Cell ranges',
			description: 'Props of `<Grid>` for the selection of cells, the clipboard and the fill.',
			props: own([
				module_('ranges', '@human-kit/ui/grid/range', 'Cell ranges.'),
				['selectedRanges', doc('The selected ranges. The last one is active. Bindable.')],
				['defaultSelectedRanges', doc('The selected ranges at the start.')],
				['onCellSelectionChange', doc('Runs when the ranges change.')],
				['copyOptions', doc('How `Ctrl+C` writes the cells.')],
				['rangeStatus', doc('The numbers of the selected cells, after the grid.')],
				['rangeMessages', doc('Texts of the ranges.')]
			]),
			dataAttributes: attributes([['data-grid-ranges', 'On the grid with `ranges`.']])
		},
		{
			name: 'Formulas and row dragging',
			description: 'Props of `<Grid>` for formulas and for moves of rows.',
			props: own([
				[
					'formulas',
					doc('Formulas in cells. Give the result of `createFormulas`.', {
						type: 'GridFormulas<T>'
					})
				],
				module_('rowDragging', '@human-kit/ui/grid/row-drag', 'The user moves rows.'),
				['onRowMove', doc('Gets each move. With it, the grid changes nothing.')]
			]),
			dataAttributes: []
		},
		{
			name: 'GridImport',
			description:
				'A button and a dialog that read CSV and Excel files. Import it from `@human-kit/ui/grid/import`.',
			props: component('import/grid-import.svelte', [
				['items', doc('The rows of the grid. They give the types of the fields.')],
				['columns', doc('The columns of the grid. Each one with `accessorKey` is a field.')],
				['required', doc('The fields that each row must have.', { type: 'readonly Field<T>[]' })],
				['onImport', doc('Takes the rows. A rejected promise keeps the dialog open.')],
				['open', doc('Shows the dialog. Bindable.')],
				['trigger', doc('With `false`, there is no button.')],
				['importer', doc('The handle of `importerFor()`, to open it from code.')],
				['limits', doc('The largest file and the largest number of rows.')],
				['locale', doc('The language of the texts, numbers and dates.')],
				['timeZone', doc('The time zone of the dates of a file.')],
				['messages', doc('Texts of the dialog.')],
				['children', doc('The content of the button.')]
			]),
			dataAttributes: []
		}
	],
	'grid-data': [
		{
			name: 'Columns that the user changes, and find',
			description:
				'Props of `<Grid>` for names, copies and the search of a text. Each module is its own import.',
			props: own([
				module_('renaming', '@human-kit/ui/grid/rename', 'The user renames columns.'),
				['columnNames', doc('The names that the user gave. Bindable.')],
				['defaultColumnNames', doc('The names at the start.', { type: 'ColumnNames' })],
				['onColumnNamesChange', doc('Runs when the user changes a name.')],
				['columnGroupNames', doc('The names of the groups of columns. Bindable.')],
				module_('duplicating', '@human-kit/ui/grid/duplicate', 'Copies of columns.'),
				['columnCopies', doc('The copies. Bindable.')],
				module_('finding', '@human-kit/ui/grid/find', 'Marks the matches of a text.'),
				['findText', doc('The text to find. Bindable.')],
				['onFindTextChange', doc('Runs when the user changes the text.')]
			]),
			dataAttributes: []
		},
		{
			name: 'GridToolbar',
			description:
				'A bar with the actions of the modules of the handle. Import it from `@human-kit/ui/grid/toolbar`.',
			props: props(
				[],
				[
					['grid', doc('The handle of the grid.', { type: 'GridHandle<T>', required: true })],
					api(
						'items',
						'GridToolbarItem[]',
						'The groups of actions and your own snippets, in their order.'
					),
					api('children', 'Snippet', 'Your own controls, after the groups.'),
					api('locale', 'string', 'The language of the texts.'),
					api('messages', 'Partial<GridToolbarMessages>', 'Texts of the toolbar.')
				]
			),
			dataAttributes: []
		},
		{
			name: 'Filtering',
			description: 'Props of `<Grid>` for filters and quick search.',
			props: own([
				module_('filtering', '@human-kit/ui/grid/filter', 'Filters.'),
				[
					'filter',
					doc('The filter, as data that JSON can hold. Bindable.', { type: 'FilterModel<T>' })
				],
				['defaultFilter', doc('The filter at the start.')],
				[
					'onFilterChange',
					doc('Runs when the filter changes.', {
						type: '(model: FilterModel<T> | undefined) => void'
					})
				],
				['quickFilter', doc('A text that each row must have, in some column. Bindable.')],
				['externalFilter', doc('A test of your own, on top of the model.')],
				['manualFilter', doc('With `true`, the application filters the data.')],
				['filterDisplay', doc('Where the filters of the columns show.', { default: "'menu'" })],
				['filterApply', doc('`\'button\'` filters only after "Apply".', { default: "'auto'" })],
				['filterDebounce', doc('The wait after a typed character, in ms.', { default: '200' })],
				['filterMessages', doc('Texts of the filters.')]
			]),
			dataAttributes: attributes([['data-filtered', 'On the header of a filtered column.']])
		},
		{
			name: 'Sorting and menus',
			description: 'Props of `<Grid>` for a sort by many columns, and for the columns.',
			props: own([
				module_('sorting', '@human-kit/ui/grid/sort', 'A sort by many columns: `multiSort`.'),
				['sortDescriptors', doc('The keys of the sort, the first one first. Bindable.')],
				module_('menus', '@human-kit/ui/grid/menu', 'Menus and a column chooser.'),
				['headerMenu', doc('Changes the items of the menu of a column.')],
				['cellMenu', doc('Changes the items of the menu of a cell.')],
				module_('columnMoving', '@human-kit/ui/grid/column-move', 'The user moves columns.'),
				['columnOrder', doc('The ids of the columns, in their order. Bindable.')],
				['columnPins', doc('The side of each pinned column. Bindable.')],
				module_(
					'headerGroups',
					'@human-kit/ui/grid/header-groups',
					'Titles for groups of columns.'
				),
				['columnGroups', doc('The groups of columns, with their titles.')]
			]),
			dataAttributes: []
		},
		{
			name: 'Rows and states',
			description: 'Props of `<Grid>` for pages, pinned rows, notes, tooltips and loading states.',
			props: own([
				module_('pagination', '@human-kit/ui/grid/pagination', 'Pages of rows.'),
				['page', doc('The page that shows, from 1. Bindable.')],
				['pageSize', doc("The rows of each page. `'auto'` fits the height.", { default: '50' })],
				['totalRows', doc('The rows of all the pages of a server. `items` is one page.')],
				module_(
					'rowPinning',
					'@human-kit/ui/grid/pin-rows',
					'Rows that stay at the top or bottom.'
				),
				['pinnedTopRows', doc('The rows at the top.')],
				['pinnedBottomRows', doc('The rows at the bottom.')],
				module_('overlays', '@human-kit/ui/grid/overlays', 'Skeleton rows and errors.'),
				['loading', doc('The grid waits for data.')],
				['loadError', doc('The load failed. Give `true` or a text.')],
				['onRetry', doc('Runs when the user tries again.')],
				module_('tooltips', '@human-kit/ui/grid/tooltip', 'Tooltips of cells: `cellTooltips`.'),
				module_('notes', '@human-kit/ui/grid/notes', 'Notes of cells: `cellNotes`.'),
				['cellNotes', doc('The notes. Bindable.')]
			]),
			dataAttributes: attributes([
				['data-loading', 'On a grid that loads.'],
				['data-grid-error', 'On the error of a load.']
			])
		},
		{
			name: 'GridPagination',
			description: 'The controls of the pages. Import it from `@human-kit/ui/grid/pagination`.',
			props: component('pagination/grid-pagination.svelte', [
				['grid', doc('The handle of a grid with `pagination`.', { type: 'GridHandle<T>' })],
				['pageSizes', doc('The choices of rows on each page. An empty list removes the choice.')],
				['messages', doc('Texts of the controls.')]
			]),
			dataAttributes: []
		},
		{
			name: 'serverRows',
			description:
				'`serverRows(options)` from `@human-kit/ui/grid/server` makes a source for `items`. The sort, the filters and the groups go to `load`.',
			props: props(
				[declared(server, 'Common')],
				[
					[
						'load',
						doc('Gets one block of rows, or of groups, for a request.', {
							type: '(request, signal) => Promise<ServerRows | ServerGroups>',
							required: true
						})
					],
					[
						'row',
						doc('Makes a row from what `load` gave. It gives the types.', {
							type: '((input: unknown) => R) | StandardSchema'
						})
					],
					'getKey',
					['blockSize', doc('The rows of one request.', { default: '100' })],
					['maxBlocks', doc('The blocks that stay in memory.', { default: '20' })],
					['total', doc('The number of rows before the first response.')],
					['retries', doc('The number of new tries.', { default: '3' })],
					['retryDelay', doc('The milliseconds before each new try.')],
					['onError', doc('Runs after the last try.')],
					['selection', doc('The selection at the start.')],
					['onSelectionChange', doc('Runs when the selection changes.')],
					['pivot', doc('The fields of a pivot. The server calculates it.')]
				]
			),
			dataAttributes: []
		},
		{
			name: 'Export and print',
			description:
				'Props of `<Grid>` for files and print. Then use `grid.exports` and `grid.print`.',
			props: own([
				module_('exporting', '@human-kit/ui/grid/export', 'Export to CSV, Excel and PDF.'),
				['exportOptions', doc('The options of each export, such as the name of the file.')],
				['printing', doc('Printing of all the rows. Give `printing` from `.../grid/print`.')]
			]),
			dataAttributes: []
		},
		{
			name: 'Tree and details',
			description: 'Props of `<Grid>` for tree data and for content below a row.',
			props: own([
				module_('tree', '@human-kit/ui/grid/tree', 'Tree data.'),
				['parentKey', doc('The field with the id of the parent row.')],
				['getChildren', doc('The rows inside a row.')],
				['getPath', doc('The names from the root to a row.')],
				['hasChildren', doc('A row with rows that `loadChildren` gives.')],
				['loadChildren', doc('Loads the rows inside a row.')],
				['treeColumn', doc('The column with the expander.')],
				['expanded', doc('The open rows and groups. Bindable.')],
				['defaultExpanded', doc('`true`, `false` or a number of levels.')],
				module_('detail', '@human-kit/ui/grid/detail', 'Content below a row.'),
				['rowDetail', doc('The content of the detail of a row.')],
				['hasDetail', doc('The rows that have a detail.')],
				['detailKeys', doc('The rows with an open detail. Bindable.')],
				['detailHeight', doc('The height of a detail, in pixels.')]
			]),
			dataAttributes: []
		}
	],
	'grid-analysis': [
		{
			name: 'Calculations of the user',
			description:
				'Props of `<Grid>` for calculated columns, for values in relation to others and for changes of a total.',
			props: own([
				module_('calculating', '@human-kit/ui/grid/calculated', 'Columns from expressions.'),
				['calculatedColumns', doc('The calculated columns. Bindable.')],
				module_('showingValues', '@human-kit/ui/grid/show-as', 'Values as a part or a rank.'),
				['shownValues', doc('How the values of each column show. Bindable.')],
				module_('groupEditing', '@human-kit/ui/grid/group-edit', 'Changes of the total of a group.')
			]),
			dataAttributes: []
		},
		{
			name: 'Grouping and totals',
			description: 'Props of `<Grid>` for row groups and totals.',
			props: own([
				module_('grouping', '@human-kit/ui/grid/group', 'Row groups.'),
				['groupBy', doc('The columns of the groups, the first level first. Bindable.')],
				['defaultGroupBy', doc('The groups at the start.')],
				['groupDisplay', doc('One column for the groups, one for each level, or full rows.')],
				['groupTotals', doc('A row with the totals of each open group.')],
				['grandTotal', doc('A row with the totals of all the rows.')],
				['pinGrandTotal', doc('Keeps the grand total in view.')],
				['stickyGroups', doc('Keeps the rows of the open groups at the top.')],
				['groupSort', doc('The order of the groups.')],
				['group', doc('The content of the name of a group.')]
			]),
			dataAttributes: attributes([
				['data-group', 'On a group row.'],
				['data-total', 'On a total row.']
			])
		},
		{
			name: 'GroupPanel',
			description: 'The levels of the groups. Import it from `@human-kit/ui/grid/group`.',
			props: component('group/group-panel.svelte', [
				[
					'grid',
					doc('The handle of a grid with `grouping` or with server rows.', {
						type: 'GridHandle<T>'
					})
				],
				['orientation', doc("`'vertical'` for a narrow place at a side of the grid.")]
			]),
			dataAttributes: []
		},
		{
			name: 'Pivot',
			description: 'Props of `<Grid>` for a pivot.',
			props: own([
				module_('pivoting', '@human-kit/ui/grid/pivot', 'Pivot tables.'),
				['pivot', doc('The fields of the rows, columns, values and filters. Bindable.')],
				['defaultPivot', doc('The pivot at the start.')],
				['onPivotChange', doc('Runs when the pivot changes.')],
				['pivotColumnLimit', doc('The most columns of values.', { default: '1000' })],
				[
					'pivotDrill',
					doc('`false` turns the list of source rows off. A function takes its place.')
				],
				['pivotMessages', doc('Texts of the pivot.')]
			]),
			dataAttributes: []
		},
		{
			name: 'PivotPanel',
			description: 'The fields and areas of the pivot. Import it from `@human-kit/ui/grid/pivot`.',
			props: component('pivot/pivot-panel.svelte', [
				['grid', doc('The handle of a grid with `pivoting`.', { type: 'GridHandle<T>' })],
				['defer', doc('With `true`, changes wait for "Apply". Use it for large data.')]
			]),
			dataAttributes: []
		},
		{
			name: 'Charts',
			description: 'Props of `<Grid>` for charts from the rows.',
			props: own([
				module_('charting', '@human-kit/ui/grid/chart', 'Charts.'),
				['chart', doc('What the chart shows: see `chartFor`. Bindable.')],
				['defaultChart', doc('The chart at the start.')],
				['onChartChange', doc('Runs when the chart model changes.')],
				['chartMessages', doc('Texts of the charts.')]
			]),
			dataAttributes: []
		},
		{
			name: 'GridChart',
			description:
				'The chart of a grid, with its settings. Import it from `@human-kit/ui/grid/chart`.',
			props: component('chart/grid-chart.svelte', [
				['grid', doc('The handle of a grid with `charting`.', { type: 'GridHandle<T>' })],
				['height', doc('The height of the plot with its axes, in pixels.')],
				['settings', doc('With `false`, the chart shows without the controls.')]
			]),
			dataAttributes: []
		},
		{
			name: 'GridSideBar',
			description:
				'The panels of the grid at one side of it. Import it from `@human-kit/ui/grid/side-bar`.',
			props: props(
				[declared(sidebar, 'GridSideBarProps')],
				[
					['grid', doc('The handle of the grid.', { type: 'GridHandle<T>' })],
					['value', doc('The open panel and its width. Bindable.')],
					['defaultOpen', doc('The panel that is open at the start.')],
					['onChange', doc('Runs when the panel or its width changes.')],
					['tools', doc('The panels of the library that show, in this order.')],
					['panels', doc('Your own panels.')],
					['side', doc('The side of the grid.', { default: "'right'" })],
					['messages', doc('Texts of the side bar.')],
					['children', doc('The grid.')]
				]
			),
			dataAttributes: attributes([['data-grid-panels', 'On the side bar.']])
		},
		{
			name: 'GridStatusBar',
			description:
				'A line of numbers about the grid. Import it from `@human-kit/ui/grid/status-bar`.',
			props: component('status-bar/status-bar.svelte', [
				['grid', doc('The handle of the grid.', { type: 'GridHandle<T>' })],
				['start', doc('Your content before the numbers.')],
				['end', doc('Your content after the numbers.')],
				['messages', doc('Texts of the status bar.')]
			]),
			dataAttributes: []
		}
	]
};

// The generic extractor runs first and writes the API of the component `DataGrid`, made of parts, in
// the folder with its name. That folder is the page of the new grid, so the file goes to its own page.
const old = resolve(content, 'datagrid/api.json');
if (JSON.parse(readFileSync(old, 'utf8')).parts.some((part) => part.name === 'Root'))
	copyFileSync(old, resolve(content, 'datagrid-parts/api.json'));

for (const [slug, parts] of Object.entries(PAGES)) {
	const out = resolve(content, slug, 'api.json');
	if (!existsSync(dirname(out))) {
		console.log(`${slug}: no docs page, no api.json`);
		continue;
	}
	const json = {
		component: slug,
		parts: parts.map((part) => ({ ...part, element: null }))
	};
	writeFileSync(out, JSON.stringify(json, null, '\t') + '\n');
	console.log(
		`${slug}: ${parts.length} part(s), ${parts.reduce((n, p) => n + p.props.length, 0)} props`
	);
}
