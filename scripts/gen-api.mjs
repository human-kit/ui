/**
 * Writes the `api.json` of the docs page of each component from the code: the parts of its
 * namespace, and for each part the props with their types, their defaults and their JSDoc.
 *
 * Run it with `pnpm run docs:api` after a change to a prop. The files are committed, and the docs
 * read them through `<ApiReference>`. CI runs it with `--check`.
 *
 * The props come from the types, and two readings must agree:
 *
 * - The TypeScript checker gives the names of the props that a part takes. It resolves each import,
 *   each `Omit` and each `ComponentProps<typeof Other>`.
 * - The source gives the order, the text of each type, the default and the JSDoc.
 *
 * A prop in only one of them is an error, as is a part that has no component or a type that does
 * not resolve. Thus no prop goes out of a table without a message.
 *
 * The texts of the parts and of the data attributes are not in the code: they are only in
 * `api.json`, and the script keeps them. It adds the data attributes of the markup that the file
 * does not have, and it stops at one that the code does not write.
 *
 * `gen-chart-api.mjs` writes the pages of the charts.
 */
import { existsSync, readdirSync } from 'node:fs';
import { parse } from 'svelte/compiler';
import ts from 'typescript';
import { apiFile, content, library, pathOf, read, saveApis, shortPath } from './api-file.mjs';

/**
 * The texts of props that a part takes from a different component, where the JSDoc of that component
 * does not tell enough about the part. A native attribute with a text is in the table too.
 */
const PROP_TEXTS = {
	'command/Content': { children: 'The search field, the list and the states.' },
	'file-upload/Preview': {
		alt: 'The text for the image. It is empty because the name of the file is next to it.'
	},
	'file-upload/Cancel': { children: 'The content. The name comes from the component.' },
	'file-upload/Retry': { children: 'The content. The name comes from the component.' },
	'file-upload/Remove': { children: 'The content. The name comes from the component.' },
	'toolbar/Separator': {
		class: 'The CSS class names of the element. The line has no size of its own.'
	}
};

/** The types that a table writes in full, because their name does not tell the values. */
const TYPES_IN_FULL = new Set(['SortableDropAnimation']);

/** The data attributes that the components write for their own code. The script does not add them. */
const INTERNAL_ATTRIBUTES = new Set([
	// Keeps an element in step with its state (`primitives/element-part.ts`).
	'data-sync',
	// Finds the rows and the headings of a menu in the DOM.
	'data-command-row',
	// The styles of `Table.Root` read them on a column.
	'data-table-column-fill',
	'data-table-column-width',
	// Tells a password manager to ignore the field.
	'data-1p-ignore'
]);

const errors = [];
const notes = [];

/* The components. */

/** The declaration that takes the props: `let { … }: Props = $props()`. */
function findProps(script) {
	for (const statement of script.statements) {
		if (!ts.isVariableStatement(statement)) continue;
		for (const declaration of statement.declarationList.declarations) {
			const call = declaration.initializer;
			if (call && ts.isCallExpression(call) && call.expression.getText() === '$props')
				return declaration;
		}
	}
}

/** The name of a prop, without its quotes: `'aria-label'` is `aria-label`. */
const nameOf = (node) => (ts.isStringLiteral(node) ? node.text : node.getText());

/** The default of each prop, from the destructure of `$props()`. */
function readDefaults(declaration) {
	const defaults = new Map();
	if (!declaration || !ts.isObjectBindingPattern(declaration.name)) return defaults;
	for (const element of declaration.name.elements) {
		let value = element.initializer;
		if (value && ts.isCallExpression(value) && value.expression.getText() === '$bindable')
			value = value.arguments[0];
		if (value) defaults.set(nameOf(element.propertyName ?? element.name), value.getText());
	}
	return defaults;
}

/** The names of the data attributes that the markup writes, also on a component. */
function readDataAttributes(node, names = new Set()) {
	if (Array.isArray(node)) for (const child of node) readDataAttributes(child, names);
	else if (node && typeof node === 'object') {
		if (node.type === 'Attribute' && node.name.startsWith('data-')) names.add(node.name);
		for (const [key, child] of Object.entries(node)) {
			if (key !== 'metadata' && child && typeof child === 'object')
				readDataAttributes(child, names);
		}
	}
	return names;
}

/**
 * Reads a `.svelte` file, and makes the TypeScript module that stands for it: its types, and a
 * default export that has the props of the component. TypeScript finds the module for an import of
 * the `.svelte` file, as `x.svelte.ts` is one of the files that it looks for.
 */
function readComponent(file) {
	const source = read(file);
	const ast = parse(source, { modern: true, filename: file });
	const text = (script) => (script ? source.slice(script.content.start, script.content.end) : '');
	const attribute = ast.instance?.attributes.find(({ name }) => name === 'generics');
	const generics = attribute?.value[0].data ?? '';

	const script = ts.createSourceFile('script.ts', text(ast.instance), ts.ScriptTarget.Latest, true);
	const declaration = findProps(script);
	const types = script.statements.filter(
		(statement) =>
			ts.isImportDeclaration(statement) ||
			ts.isTypeAliasDeclaration(statement) ||
			ts.isInterfaceDeclaration(statement)
	);
	const parameters = ts.createSourceFile('g.ts', `type G<${generics}> = 0`, 99, true).statements[0]
		.typeParameters;
	const names = parameters.map((parameter) => parameter.name.text).join(', ');
	const snippets = ast.fragment.nodes.filter(({ type }) => type === 'SnippetBlock');

	const module = [
		text(ast.module),
		// The markup declares them, and the module script can export them.
		...snippets.map(({ expression }) => `declare const ${expression.name}: unknown;`),
		...types.map((statement) => statement.getFullText()),
		// The types of the script can name a parameter of the component.
		...parameters.map(
			({ name, constraint }) => `type ${name.text} = ${constraint?.getText() ?? 'unknown'};`
		),
		`type $$Props${generics && `<${generics}>`} = ${declaration?.type?.getText() ?? '{}'};`,
		`interface $$Component {`,
		`	${generics && `<${generics}>`}(internals: any, props: $$Props${names && `<${names}>`}): any;`,
		`}`,
		`declare const $$component: $$Component;`,
		`export default $$component;`
	].join('\n');

	return {
		file,
		module,
		typed: !declaration || Boolean(declaration.type),
		defaults: readDefaults(declaration),
		dataAttributes: readDataAttributes(ast.fragment)
	};
}

const components = new Map();
for (const name of readdirSync(library, { recursive: true })) {
	if (!name.endsWith('.svelte') || name.endsWith('-test.svelte')) continue;
	const file = pathOf(library, name);
	components.set(`${file}.ts`, readComponent(file));
}

/* The pages. A page that has the name of a folder of the library is the one of that component. */

const pages = readdirSync(content)
	// The pages of the charts are the work of `gen-chart-api.mjs`.
	.filter((page) => !/^charts?(-|$)/.test(page))
	.flatMap((page) => {
		const entry = ['index.parts.ts', 'index.ts']
			.map((name) => pathOf(library, page, name))
			.find(existsSync);
		if (!entry && existsSync(apiFile(page)))
			errors.push(`${page}: the page has an api.json, and the library has no folder for it`);
		return entry ? [{ page, entry }] : [];
	});

/* The program. */

const options = {
	module: ts.ModuleKind.ESNext,
	moduleResolution: ts.ModuleResolutionKind.Bundler,
	target: ts.ScriptTarget.ESNext,
	strict: true,
	skipLibCheck: true,
	noEmit: true,
	types: []
};
const host = ts.createCompilerHost(options, true);
const { fileExists, readFile, getSourceFile } = host;
host.fileExists = (file) => components.has(file) || fileExists(file);
host.readFile = (file) => components.get(file)?.module ?? readFile(file);
host.getSourceFile = (file, target, ...rest) =>
	components.has(file)
		? ts.createSourceFile(file, components.get(file).module, target, true)
		: getSourceFile(file, target, ...rest);
const program = ts.createProgram(
	[...components.keys(), ...pages.map(({ entry }) => entry)],
	options,
	host
);
const checker = program.getTypeChecker();

const inLibrary = (node) => node.getSourceFile().fileName.startsWith(`${library}/`);

/** What an import or an export stands for. */
const resolveAlias = (symbol) =>
	symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;

/** The declaration of the type that a name of the code stands for. */
function declarationOf(name) {
	const symbol = checker.getSymbolAtLocation(name);
	const declaration = symbol && resolveAlias(symbol).declarations?.[0];
	if (!declaration) throw new Error(`no type ${name.getText()}`);
	return declaration;
}

/** The component that has this type, or `undefined`. */
function componentOf(type) {
	const call = type.getCallSignatures()[0]?.declaration;
	return call && components.get(call.getSourceFile().fileName);
}

/* The props. */

/** The text of a type on one line, with the parameters of a generic type replaced. */
function typeText(node, parameters) {
	const source = node.getSourceFile().text;
	let text = '';
	let at = node.getStart();
	(function visit(child) {
		const name = ts.isTypeReferenceNode(child) ? child.typeName.getText() : undefined;
		let replacement = parameters.get(name);
		if (TYPES_IN_FULL.has(name))
			replacement = typeText(declarationOf(child.typeName).type, new Map());
		if (replacement === undefined) return ts.forEachChild(child, visit);
		text += source.slice(at, child.getStart()) + replacement;
		at = child.end;
	})(node);
	return (text + source.slice(at, node.end))
		.replace(/\s+/g, ' ')
		.replace(/(?<=[(<[]) | (?=[)\]>])/g, '')
		.replace(/^\| /, '');
}

/** The parameters of a generic type, with the text of what the code gives for each one. */
function bind(declared = [], given = [], parameters = new Map()) {
	return new Map(
		declared.map(({ name, default: fallback }, index) => [
			name.text,
			given[index]
				? typeText(given[index], parameters)
				: fallback
					? typeText(fallback, parameters)
					: name.text
		])
	);
}

function readProp(member, parameters) {
	const jsDoc = member.jsDoc?.at(-1);
	const tag = jsDoc?.tags?.find(({ tagName }) => tagName.text === 'default');
	const text = (comment) => ts.getTextOfJSDocComment(comment)?.trim();
	return {
		name: nameOf(member.name),
		type: ts.isMethodSignature(member)
			? `(${member.parameters.map((p) => p.getText()).join(', ')}) => ${typeText(member.type, parameters)}`
			: typeText(member.type, parameters),
		required: !member.questionToken,
		default: text(tag?.comment) ?? null,
		description: text(jsDoc?.comment) ?? ''
	};
}

/** The first prop of each name. */
function unique(props) {
	const names = new Map();
	for (const prop of props) if (!names.has(prop.name)) names.set(prop.name, prop);
	return [...names.values()];
}

/** The names in the second argument of `Omit` and of `Pick`. */
function keysOf(node) {
	const type = checker.getTypeFromTypeNode(node);
	return new Set((type.isUnion() ? type.types : [type]).map((key) => key.value));
}

/** The types of TypeScript and of Svelte that give the props of a different type. */
const UTILITIES = {
	Omit: ([type, keys], parameters) => {
		const out = keysOf(keys);
		return propsOf(type, parameters).filter(({ name }) => !out.has(name));
	},
	Pick: ([type, keys], parameters) => {
		const only = keysOf(keys);
		return propsOf(type, parameters).filter(({ name }) => only.has(name));
	},
	Partial: ([type], parameters) =>
		propsOf(type, parameters).map((prop) => ({ ...prop, required: false })),
	Required: ([type], parameters) =>
		propsOf(type, parameters).map((prop) => ({ ...prop, required: true })),
	ComponentProps: ([type], parameters) => {
		const component =
			ts.isTypeQueryNode(type) && componentOf(checker.getTypeAtLocation(type.exprName));
		if (!component) throw new Error(`no component for ${type.getText()}`);
		return componentProps(component, type.typeArguments, parameters);
	}
};

/** The props that the members of a type literal or of an interface declare. */
const declaredProps = (members, parameters) =>
	members.filter((member) => member.name).map((member) => readProp(member, parameters));

/** The props that the library declares in a type, in the order of a table. */
function propsOf(node, parameters) {
	if (ts.isParenthesizedTypeNode(node)) return propsOf(node.type, parameters);
	if (ts.isTypeLiteralNode(node)) return declaredProps(node.members, parameters);
	if (ts.isUnionTypeNode(node))
		return unique(node.types.flatMap((type) => propsOf(type, parameters)));
	if (ts.isIntersectionTypeNode(node)) {
		// The props that the type writes go before the ones that it takes from a different type.
		const taken = (type) => ts.isTypeReferenceNode(type) && type.typeName.getText() in UTILITIES;
		return unique(
			[...node.types.filter((type) => !taken(type)), ...node.types.filter(taken)].flatMap((type) =>
				propsOf(type, parameters)
			)
		);
	}
	// `extends Other` in an interface is an expression, and not a reference.
	const name = ts.isExpressionWithTypeArguments(node) ? node.expression : node.typeName;
	if (!name) throw new Error(`cannot read the type ${node.getText()}`);

	const declaration = declarationOf(name);
	if (ts.isTypeParameterDeclaration(declaration)) return [];
	if (!inLibrary(declaration)) {
		// The other types are the ones of an element. Their attributes are the note under the table.
		return UTILITIES[name.getText()]?.(node.typeArguments, parameters) ?? [];
	}
	const inner = bind(declaration.typeParameters, node.typeArguments, parameters);
	if (ts.isTypeAliasDeclaration(declaration)) return propsOf(declaration.type, inner);
	if (!ts.isInterfaceDeclaration(declaration)) throw new Error(`cannot read ${name.getText()}`);
	const parents = declaration.heritageClauses?.flatMap(({ types }) => types) ?? [];
	return unique([
		...declaredProps(declaration.members, inner),
		...parents.flatMap((parent) => propsOf(parent, inner))
	]);
}

/** The declaration of the props in the module of a component. */
function propsType(component) {
	const source = program.getSourceFile(`${component.file}.ts`);
	return source.statements.find((s) => ts.isTypeAliasDeclaration(s) && s.name.text === '$$Props');
}

/** The props of a component. Its own default goes before the one of a component that it wraps. */
function componentProps(component, given, parameters) {
	if (!component.typed) throw new Error(`${shortPath(component.file)}: no type on $props()`);
	const declaration = propsType(component);
	// A table keeps the parameter of a generic component, such as `T`.
	const inner = given ? bind(declaration.typeParameters, given, parameters) : new Map();
	return propsOf(declaration.type, inner).map((prop) => ({
		...prop,
		default: component.defaults.get(prop.name) ?? prop.default
	}));
}

/** The props that the checker finds, with the element attributes, by name. */
function checkedProps(component) {
	const type = checker.getTypeFromTypeNode(propsType(component).type);
	if (type.flags & ts.TypeFlags.Any) throw new Error('the type of the props does not resolve');
	const sets = type.isUnion() ? type.types : [type];
	return new Map(
		sets.flatMap((set) => checker.getPropertiesOfType(set)).map((prop) => [prop.name, prop])
	);
}

/** A prop that only the element declares, such as `alt`. */
function nativeProp(component, symbol) {
	const type = checker.getNonNullableType(checker.getTypeOfSymbol(symbol));
	return {
		name: symbol.name,
		type: checker.typeToString(type),
		required: !(symbol.flags & ts.SymbolFlags.Optional),
		default: component.defaults.get(symbol.name) ?? null,
		description: ''
	};
}

/** The props in the table of a part. `texts` has the ones of `PROP_TEXTS`, and `old` the table. */
function partProps(component, texts, old) {
	const props = componentProps(component);
	const names = new Set(props.map(({ name }) => name));
	const checked = checkedProps(component);
	const lost = [...checked.values()].filter(
		({ name, declarations }) => !names.has(name) && declarations?.some(inLibrary)
	);
	const extra = props.filter(({ name }) => !checked.has(name));
	if (lost.length || extra.length) {
		const list = [...lost, ...extra].map(({ name }) => name).join(', ');
		throw new Error(`the types and their source do not agree on ${list}`);
	}
	for (const name of Object.keys(texts)) {
		if (!checked.has(name)) throw new Error(`PROP_TEXTS has ${name}, and the part does not`);
		if (!names.has(name)) props.push(nativeProp(component, checked.get(name)));
	}
	const before = new Map(old.map((prop) => [prop.name, prop.description]));
	return (
		props
			// An event of the element, such as `onclick`, is a native attribute.
			.filter(({ name }) => !/^on[a-z]/.test(name))
			.map((prop) => ({
				...prop,
				description: texts[prop.name] ?? (prop.description || before.get(prop.name) || '')
			}))
	);
}

/* The data attributes. */

/** The attributes in the code of the library. The code of one part can write the ones of another. */
const attributes = new Set(
	readdirSync(library, { recursive: true })
		.filter((name) => /\.(svelte|ts)$/.test(name) && !/[.-]test\.(svelte|ts)$/.test(name))
		.flatMap((name) => read(pathOf(library, name)).match(/data-[a-z][a-z0-9-]*/g) ?? [])
);

/** The attributes of the table, and the ones of the markup that are not in it. */
function partAttributes(component, old) {
	for (const { name } of old)
		if (!attributes.has(name)) throw new Error(`no code writes ${name}, which is in api.json`);
	const added = [...component.dataAttributes].filter(
		(name) => !INTERNAL_ATTRIBUTES.has(name) && !old.some((attribute) => attribute.name === name)
	);
	return [...old, ...added.sort().map((name) => ({ name, description: '' }))];
}

/* The result. */

/** Tells what goes out of a table, and what comes in with no text. */
function compare(where, old, parts) {
	const list = (items, base) =>
		items.flatMap((item) => [
			[`${base}${item.name}`, item],
			...(item.props ? list([...item.props, ...item.dataAttributes], `${base}${item.name}.`) : [])
		]);
	const before = new Map(list(old, `${where}/`));
	const after = new Map(list(parts, `${where}/`));
	for (const name of before.keys()) if (!after.has(name)) notes.push(`${name}: not in the code`);
	for (const [name, { description }] of after)
		if (!before.has(name) && !description) notes.push(`${name}: write its text in api.json`);
}

const apis = pages.map(({ page, entry }) => {
	const old = existsSync(apiFile(page)) ? JSON.parse(read(apiFile(page))).parts : [];
	const exported = checker
		.getExportsOfModule(checker.getSymbolAtLocation(program.getSourceFile(entry)))
		.filter(({ name }) => entry.endsWith('.parts.ts') || name === 'default');
	const parts = [];
	for (const symbol of exported) {
		const name = symbol.name === 'default' ? 'Root' : symbol.name;
		const before = old.find((part) => part.name === name);
		try {
			const component = componentOf(checker.getTypeOfSymbol(resolveAlias(symbol)));
			if (!component) throw new Error('no component');
			parts.push({
				name,
				description: before?.description ?? '',
				props: partProps(component, PROP_TEXTS[`${page}/${name}`] ?? {}, before?.props ?? []),
				dataAttributes: partAttributes(component, before?.dataAttributes ?? [])
			});
		} catch (error) {
			errors.push(`${page}/${name}: ${error.message}`);
		}
	}
	// The file also has the order of the parts on the page. A new part goes after them.
	const place = ({ name }) => old.findIndex((part) => part.name === name) + 1 || Infinity;
	parts.sort((a, b) => (place(a) === place(b) ? 0 : place(a) - place(b)));
	compare(page, old, parts);
	return [page, { component: page, parts }];
});

const names = apis.flatMap(([page, { parts }]) => parts.map(({ name }) => `${page}/${name}`));
for (const part of Object.keys(PROP_TEXTS))
	if (!errors.length && !names.includes(part))
		errors.push(`PROP_TEXTS has ${part}, and the library does not`);

if (errors.length) {
	console.error(errors.join('\n'));
	process.exit(1);
}
if (notes.length) console.log(notes.join('\n') + '\n');
saveApis(apis);
