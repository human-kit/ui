// The page can live inside a Claude artifact. That frame blocks downloads, print and reads of the clipboard.
// This file sends the files through Claude, and says in words what the frame does not allow.
import { t } from './ui.svelte';

type Downloads = { save(file: { filename: string; data: Blob }): Promise<unknown> };
declare global {
	interface Window {
		claude?: { use(name: 'downloads'): Promise<Downloads | null> };
	}
}

let box: HTMLElement | undefined;
let timer = 0;
const say = (text: string) => {
	if (!box) {
		box = document.createElement('div');
		box.className = 'k-notice';
		box.setAttribute('role', 'status');
		document.body.append(box);
	}
	box.textContent = text;
	box.hidden = false;
	clearTimeout(timer);
	timer = window.setTimeout(() => box && (box.hidden = true), 6000);
};

export const insideClaude = (claude: NonNullable<Window['claude']>) => {
	const blobs = new Map<string, Blob>();
	const make = URL.createObjectURL.bind(URL);
	URL.createObjectURL = (source: Blob | MediaSource) => {
		const url = make(source);
		if (source instanceof Blob) blobs.set(url, source);
		return url;
	};
	const drop = URL.revokeObjectURL.bind(URL);
	URL.revokeObjectURL = (url) => {
		blobs.delete(url);
		drop(url);
	};

	let downloads: Downloads | null | undefined;
	const ready = claude.use('downloads').then(
		(found) => (downloads = found),
		() => (downloads = null)
	);
	const save = async (filename: string, data: Blob) => {
		try {
			const target = downloads === undefined ? await ready : downloads;
			if (!target)
				return say(
					t(
						'Acá no se pueden bajar archivos. Abrí la página en un navegador.',
						'This view cannot save files. Open the page in a browser.'
					)
				);
			await target.save({ filename, data });
		} catch (error) {
			const code = error && typeof error === 'object' && 'code' in error ? error.code : '';
			if (code === 'declined') return;
			say(
				t(
					'Claude no pudo guardar el archivo. Probá de nuevo, o desde una computadora.',
					'Claude could not save the file. Try again, or use a computer.'
				)
			);
		}
	};
	const click = HTMLAnchorElement.prototype.click;
	HTMLAnchorElement.prototype.click = function () {
		const blob = this.download ? blobs.get(this.href) : undefined;
		if (blob) void save(this.download, blob);
		else click.call(this);
	};

	window.print = () => {
		say(
			t(
				'Claude no deja imprimir desde acá. Bajá el PDF e imprimilo.',
				'Claude does not allow print from here. Download the PDF and print it.'
			)
		);
		window.dispatchEvent(new Event('afterprint'));
	};

	// The Paste item of the menu: the last text that this page copied. Ctrl+V works as always.
	let copied = '';
	document.addEventListener(
		'copy',
		(event) => (copied = event.clipboardData?.getData('text/plain') || copied)
	);
	document.addEventListener(
		'cut',
		(event) => (copied = event.clipboardData?.getData('text/plain') || copied)
	);
	const clipboard = navigator.clipboard;
	if (!clipboard) return;
	const write = clipboard.writeText?.bind(clipboard);
	const read = clipboard.readText?.bind(clipboard);
	try {
		clipboard.writeText = async (text) => {
			copied = text;
			await write?.(text);
		};
		clipboard.readText = async () => {
			try {
				return await read();
			} catch {
				if (!copied)
					say(
						t(
							'Desde el menú solo se pega lo que copiaste en esta página. Para lo demás, usá Ctrl+V.',
							'The menu can only paste what you copied on this page. For the rest, use Ctrl+V.'
						)
					);
				return copied;
			}
		};
	} catch {
		// The browser does not let a page change its clipboard.
	}
};
