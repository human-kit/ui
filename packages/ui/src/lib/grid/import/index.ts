/**
 * Import of rows from a file of Excel, a CSV or a pasted text: `<GridImport>`. The code that reads the
 * files and the steps of the dialog load when the dialog opens.
 */
export { default as GridImport } from './grid-import.svelte';
export { en as importEn, es as importEs, type GridImportMessages } from './messages.js';
export { importerFor, type GridImporter } from './importer.js';
export type { ImportKey, ImportProblem, ImportResult, ImportRow } from './types.js';
export type { ImportLimits } from './read.js';
