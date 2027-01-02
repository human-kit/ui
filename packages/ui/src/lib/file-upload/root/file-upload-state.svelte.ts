import { tick } from 'svelte';
import {
	FILE_UPLOAD_ADDED,
	FILE_UPLOAD_ALL_DONE,
	FILE_UPLOAD_COUNT,
	FILE_UPLOAD_FAILED,
	FILE_UPLOAD_MORE,
	FILE_UPLOAD_REMOVED,
	FILE_UPLOAD_SIZE,
	FILE_UPLOAD_TYPE,
	type LocalizedTable
} from '../../internal/localized-strings.js';
import {
	fileMatchesAccept,
	filePath,
	formatFileSize,
	parseAccept
} from '../../primitives/files.js';
import { focusWithModality, getInteractionModality } from '../../primitives/input-modality.js';
import { announcePolite } from '../../primitives/live-announcer.js';
import { focusFellToBody } from '../../primitives/trigger-focus-state.js';
import {
	UploadQueue,
	isActive,
	statusOf,
	type Upload,
	type UploadFile
} from '../../primitives/upload-queue.svelte.js';
import type { FileRejection, FileUploadContext, FileUploadRootProps } from '../types.js';

/** The props of the root, as the state reads and writes them. */
export type FileUploadSource = Pick<
	FileUploadRootProps,
	'maxSize' | 'validate' | 'accept' | 'concurrency' | 'onReject' | 'onRemove' | 'onUploadEnd'
> & {
	files: UploadFile[];
	readonly upload: Upload | undefined;
	readonly autoUpload: boolean;
	readonly maxFiles: number;
	readonly disabled: boolean;
	readonly locale: string | undefined;
	readonly root: HTMLElement | null | undefined;
	text: (table: LocalizedTable, params?: Record<string, string | number>) => string;
};

/** A message with the names of a hundred files helps nobody. */
const SPOKEN = 3;

let count = 0;

export class FileUploadState implements FileUploadContext {
	readonly source: FileUploadSource;
	readonly #queue: UploadQueue;
	#rejections = $state.raw<FileRejection[]>([]);
	#messages: string[] = [];

	constructor(source: FileUploadSource) {
		this.source = source;
		this.#queue = new UploadQueue({
			get files() {
				return source.files;
			},
			set files(files) {
				source.files = files;
			},
			get upload() {
				return source.upload;
			},
			get concurrency() {
				return source.concurrency;
			},
			onSettled: (file) => {
				source.onUploadEnd?.(file);
				if (file.status === 'error')
					this.#say(source.text(FILE_UPLOAD_FAILED, { name: file.name }));
				else if (!this.isUploading && !this.hasError) this.#say(source.text(FILE_UPLOAD_ALL_DONE));
			}
		});
	}

	get files() {
		return this.source.files;
	}
	get rejections() {
		return this.#rejections;
	}
	get isUploading() {
		return this.files.some(isActive);
	}
	get hasError() {
		return this.files.some((file) => statusOf(file) === 'error');
	}
	get isFull() {
		return this.files.length >= this.source.maxFiles;
	}

	/** One message for all that happens at the same time: a second one would cut the first. */
	#say(message: string) {
		if (this.#messages.push(message) > 1) return;
		setTimeout(() => {
			announcePolite(this.#messages.splice(0).join('. '), this.source.root?.ownerDocument);
		}, 100);
	}

	#check(file: File, tokens: string[]): Pick<FileRejection, 'reason' | 'message'> | undefined {
		const { maxSize, validate, text, locale } = this.source;
		const { name } = file;
		if (!fileMatchesAccept(file, tokens))
			return { reason: 'type', message: text(FILE_UPLOAD_TYPE, { name }) };
		if (maxSize !== undefined && file.size > maxSize) {
			const size = formatFileSize(maxSize, locale);
			return { reason: 'size', message: text(FILE_UPLOAD_SIZE, { name, size }) };
		}
		const message = validate?.(file);
		if (message) return { reason: 'custom', message };
	}

	add = (files: Iterable<File>) => {
		const { accept, maxFiles, disabled, text } = this.source;
		if (disabled) return;
		const tokens = parseAccept(accept);
		// One file at most: the new one replaces the present one.
		const isSingle = maxFiles === 1;
		let room = isSingle ? 1 : maxFiles - this.files.length;
		const accepted: File[] = [];
		const rejections: FileRejection[] = [];
		for (const file of files) {
			let problem = this.#check(file, tokens);
			if (!problem && room <= 0)
				problem = {
					reason: 'count',
					message: text(FILE_UPLOAD_COUNT, { name: file.name, count: maxFiles })
				};
			if (problem) {
				rejections.push({ id: `rejection-${++count}`, file, ...problem });
				continue;
			}
			room -= 1;
			accepted.push(file);
		}
		if (!accepted.length && !rejections.length) return;

		if (accepted.length) {
			if (isSingle) this.#queue.clear();
			this.#queue.add(
				accepted.map((file) => ({ file, path: filePath(file) })),
				this.source.autoUpload
			);
			this.#say(text(FILE_UPLOAD_ADDED, { names: this.#list(accepted.map(({ name }) => name)) }));
		}
		this.#rejections = rejections;
		if (rejections.length) {
			this.#say(this.#list(rejections.map(({ message }) => message)));
			this.source.onReject?.(rejections);
		}
	};

	#list(texts: string[]) {
		const more = texts.length - SPOKEN;
		return (
			texts.slice(0, SPOKEN).join(', ') +
			(more > 0 ? ` ${this.source.text(FILE_UPLOAD_MORE, { count: more })}` : '')
		);
	}

	start = () => this.#queue.start();

	#rows = () =>
		Array.from(this.source.root?.querySelectorAll<HTMLElement>('[data-file-upload-item]') ?? []);

	#focus(target: HTMLElement | null | undefined) {
		if (target) focusWithModality(target, getInteractionModality(), { preventScroll: true });
	}

	/**
	 * `pressed` tells that a button of the row called it. Safari gives no focus to a button that the
	 * user presses, so the focus alone does not tell it.
	 */
	remove = (id: string, pressed = false) => {
		const rows = this.#rows();
		const index = rows.findIndex((row) => row.dataset.fileUploadItem === id);
		const hadFocus = pressed || !!rows[index]?.contains(document.activeElement);
		const near = rows[index + 1] ?? rows[index - 1];
		const file = this.#queue.remove(id);
		if (!file) return;
		this.#say(this.source.text(FILE_UPLOAD_REMOVED, { name: file.name }));
		this.source.onRemove?.(file);
		if (!hadFocus) return;
		void tick().then(() => {
			if (!focusFellToBody(this.source.root?.ownerDocument)) return;
			const picker = '[data-dropzone-root]:enabled, [data-file-upload-trigger]:enabled';
			this.#focus(
				near?.isConnected
					? (near.querySelector<HTMLElement>('[data-file-upload-remove]') ??
							near.querySelector<HTMLElement>('button, a'))
					: this.source.root?.querySelector<HTMLElement>(picker)
			);
		});
	};

	/** The button that the user pressed goes away with the old status: the row keeps the focus. */
	#keepFocus(id: string, pressed: boolean, action: () => void) {
		const find = () => this.#rows().find((row) => row.dataset.fileUploadItem === id);
		const hadFocus = pressed || !!find()?.contains(document.activeElement);
		action();
		if (!hadFocus) return;
		void tick().then(() => {
			if (focusFellToBody(this.source.root?.ownerDocument))
				this.#focus(find()?.querySelector<HTMLElement>('button'));
		});
	}

	retry = (id: string, pressed = false) =>
		this.#keepFocus(id, pressed, () => this.#queue.retry(id));
	cancel = (id: string, pressed = false) =>
		this.#keepFocus(id, pressed, () => this.#queue.cancel(id));
	clear = () => this.#queue.clear();
	clearRejections = () => {
		this.#rejections = [];
	};
	destroy = () => this.#queue.destroy();
}
