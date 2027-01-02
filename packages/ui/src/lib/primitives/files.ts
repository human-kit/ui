/** The tokens of an `accept` attribute. */
export function parseAccept(accept: string | undefined): string[] {
	return (accept ?? '')
		.split(',')
		.map((token) => token.trim().toLowerCase())
		.filter(Boolean);
}

/** Whether a file agrees with the tokens. A file with no MIME type agrees with an extension only. */
export function fileMatchesAccept(file: File, tokens: string[]): boolean {
	if (tokens.length === 0) return true;
	const name = file.name.toLowerCase();
	const type = file.type.toLowerCase();
	return tokens.some((token) => {
		if (token === '*/*' || token === '*') return true;
		if (token.startsWith('.')) return name.endsWith(token);
		if (token.endsWith('/*')) return type.startsWith(token.slice(0, -1));
		return type === token;
	});
}

// A file from a dropped folder has no path of its own, and `webkitRelativePath` is read-only.
const paths = new WeakMap<File, string>();

/** The place of a file in the folder that the user picked or dropped, or an empty string. */
export const filePath = (file: File): string => file.webkitRelativePath || paths.get(file) || '';

const fileOf = (entry: FileSystemFileEntry) =>
	new Promise<File[]>((resolve) =>
		entry.file(
			(file) => {
				paths.set(file, entry.fullPath.replace(/^\//, ''));
				resolve([file]);
			},
			// A file that went away, or with no permission: the others still come.
			() => resolve([])
		)
	);

async function entriesOf(folder: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
	const reader = folder.createReader();
	const all: FileSystemEntry[] = [];
	// One call gives 100 entries at most, and an empty one is the end.
	for (;;) {
		const part = await new Promise<FileSystemEntry[]>((resolve) =>
			reader.readEntries(resolve, () => resolve([]))
		);
		if (part.length === 0) return all;
		all.push(...part);
	}
}

/** All of the files in an entry, and in the folders below it, in the order of their names. */
async function filesInEntry(entry: FileSystemEntry): Promise<File[]> {
	if (entry.isFile) return fileOf(entry as FileSystemFileEntry);
	const entries = await entriesOf(entry as FileSystemDirectoryEntry);
	const files: File[] = [];
	for (const child of entries.sort((a, b) => a.name.localeCompare(b.name))) {
		// The system writes these in each folder, and nobody wants to send them.
		if (child.name === '.DS_Store' || child.name === 'Thumbs.db') continue;
		files.push(...(await filesInEntry(child)));
	}
	return files;
}

/**
 * The files of a drop that has a folder, or `undefined` when it has none. Call it in the event of
 * the drop: the entries are not there after it.
 */
export function filesInFolders(data: DataTransfer | undefined): Promise<File[]> | undefined {
	const entries = Array.from(data?.items ?? [], (item) => item.webkitGetAsEntry?.()).filter(
		(entry) => !!entry
	);
	if (!entries.some((entry) => entry.isDirectory)) return undefined;
	return Promise.all(entries.map(filesInEntry)).then((lists) => lists.flat());
}

const UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'];

/** A size as text in a locale: `1.2 MB`. */
export function formatFileSize(bytes: number, locale?: string): string {
	const power = bytes < 1000 ? 0 : Math.min(3, Math.floor(Math.log10(bytes) / 3));
	const value = bytes / 1000 ** power;
	return new Intl.NumberFormat(locale ?? 'en', {
		style: 'unit',
		unit: UNITS[power],
		unitDisplay: power ? 'short' : 'long',
		maximumFractionDigits: power && value < 10 ? 1 : 0
	}).format(value);
}
