/** The handle of a `<GridImport>`. */
export type GridImporter = {
	/** Opens the dialog with a file or a text of rows, for example from your own drop area. */
	start(input: File | string): void;
};

type Start = GridImporter['start'];
const starts = new WeakMap<GridImporter, Start>();

/**
 * The handle of a `<GridImport {importer}>`, to start an import from your code. It exists from the start,
 * so it is a `const`.
 */
export function importerFor(): GridImporter {
	const importer: GridImporter = {
		start(input) {
			const start = starts.get(importer);
			if (!start) throw new Error('importer.start() needs a mounted <GridImport {importer}>.');
			start(input);
		}
	};
	return importer;
}

/** Gives the dialog of a component to its handle, until the function that it returns runs. */
export function connectImporter(importer: GridImporter, start: Start): () => void {
	starts.set(importer, start);
	return () => {
		if (starts.get(importer) === start) starts.delete(importer);
	};
}
