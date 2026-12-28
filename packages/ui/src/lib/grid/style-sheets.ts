/**
 * The styles of the grid and of its modules. Each file gives its rules one time, when it loads. The first grid
 * that needs one of them adds all of the ones that loaded, with one change of the page: the browser styles all the
 * elements of the page again after each change, thus a sheet for each module made a page with many grids slow.
 */
type Tree = Document | ShadowRoot;

const texts: string[] = [];
/** The sheet of each tree, and how many of the texts it has. */
const sheets = new WeakMap<Tree, { sheet: CSSStyleSheet; size: number }>();

function add(tree: Tree, view: Window & typeof globalThis) {
	if (!tree.adoptedStyleSheets) return;
	const own = sheets.get(tree);
	const here = own !== undefined && tree.adoptedStyleSheets.includes(own.sheet);
	if (here && own.size === texts.length) return;
	// The modules that loaded after the first grid go in a new sheet: the text of the first one does not change.
	const sheet = new view.CSSStyleSheet();
	sheet.replaceSync(texts.join('\n'));
	sheets.set(tree, { sheet, size: texts.length });
	tree.adoptedStyleSheets = here
		? tree.adoptedStyleSheets.map((old) => (old === own.sheet ? sheet : old))
		: [...tree.adoptedStyleSheets, sheet];
}

/** Keeps `rules` for the grids, and gives the function that puts them in the page of an element. */
export function gridStyles(...rules: readonly string[]) {
	const place = texts.push(rules.join('\n'));
	return (element: HTMLElement) => {
		const doc = element.ownerDocument,
			view = doc.defaultView;
		if (!view) return;
		const tree = element.getRootNode();
		// The panels go to the body of the document, and the grid can be in a shadow root.
		for (const to of tree === doc ? [doc] : [doc, tree as Tree])
			if (
				(sheets.get(to)?.size ?? 0) < place ||
				!to.adoptedStyleSheets?.includes(sheets.get(to)!.sheet)
			)
				add(to, view);
	};
}
