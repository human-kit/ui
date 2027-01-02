import { untrack } from 'svelte';

/** A file that waits, uploads or is on the server. */
export type UploadFile = {
	readonly id: string;
	readonly name: string;
	/** The size in bytes. */
	readonly size?: number;
	/** The MIME type. */
	readonly type?: string;
	/** The file itself. A file that was on the server from the start has none. */
	readonly file?: File;
	/** The place of the file in the folder that the user gave, for example `photos/2024/a.jpg`. */
	readonly path?: string;
	/**
	 * `ready` is a file with no upload yet, `queued` one that waits for its turn. A file with no
	 * status is `done` when it has no `file`, and `ready` when it has one.
	 */
	readonly status?: UploadStatus;
	/** From 0 to 1, or `null` while the upload does not tell it. */
	readonly progress?: number | null;
	/** The address of the file on the server. */
	readonly url?: string;
	/** What `upload` returned. */
	readonly result?: unknown;
	/** What `upload` threw. */
	readonly error?: unknown;
};

export type UploadStatus = 'ready' | 'queued' | 'uploading' | 'done' | 'error' | 'canceled';

export type UploadOptions = {
	/** Tells the progress, from 0 to 1. Without a call the progress is not known. */
	onProgress: (progress: number) => void;
	/** Stops when the user cancels or removes the file, and when the component goes away. */
	signal: AbortSignal;
};

/**
 * Sends one file. It returns the address of the file, or an object with a `url`, or nothing. The
 * whole answer is in `result`.
 */
export type Upload = (file: File, options: UploadOptions) => Promise<unknown>;

export type UploadQueueOptions = {
	/** The files, which the owner keeps. */
	files: UploadFile[];
	readonly upload: Upload | undefined;
	/** How many files upload at the same time. */
	readonly concurrency?: number;
	/** Called when the upload of a file ends: done or with an error. */
	readonly onSettled?: (file: UploadFile) => void;
};

let count = 0;

const urlOf = (result: unknown): string | undefined => {
	const url = typeof result === 'string' ? result : (result as { url?: unknown } | null)?.url;
	return typeof url === 'string' ? url : undefined;
};

export const statusOf = (file: UploadFile): UploadStatus =>
	file.status ?? (file.file ? 'ready' : 'done');

/**
 * The uploads of a list of files: the order, the progress, the errors and the stop of each one. It
 * knows nothing about the screen, so FileUpload and other components with attachments can share it.
 */
export class UploadQueue {
	readonly #options: UploadQueueOptions;
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- the statuses in the files tell the same
	readonly #controllers = new Map<string, AbortController>();

	constructor(options: UploadQueueOptions) {
		this.#options = options;
	}

	get files() {
		return this.#options.files;
	}

	find(id: string) {
		return this.files.find((file) => file.id === id);
	}

	#update(id: string, patch: Partial<UploadFile>) {
		this.#options.files = this.files.map((file) => (file.id === id ? { ...file, ...patch } : file));
	}

	/** Adds files, and starts them when `start` is true. */
	add(files: { file: File; path?: string }[], start = true): UploadFile[] {
		const added = files.map(({ file, path }): UploadFile => ({
			id: `file-${++count}`,
			name: file.name,
			size: file.size,
			type: file.type,
			file,
			path: path || undefined,
			status: 'ready'
		}));
		this.#options.files = [...this.files, ...added];
		if (start) this.start();
		return added;
	}

	/** Puts the files that are ready in the queue. */
	start() {
		if (!this.#options.upload) return;
		if (!this.files.some((file) => statusOf(file) === 'ready')) return;
		this.#options.files = this.files.map((file) =>
			statusOf(file) === 'ready' ? { ...file, status: 'queued' } : file
		);
		this.#next();
	}

	#next() {
		const { upload, concurrency = 3 } = this.#options;
		if (!upload) return;
		for (const { id, file, status } of this.files) {
			if (this.#controllers.size >= concurrency) return;
			if (status === 'queued' && file) void this.#run(id, file, upload);
		}
	}

	async #run(id: string, file: File, upload: Upload) {
		const controller = new AbortController();
		const { signal } = controller;
		this.#controllers.set(id, controller);
		this.#update(id, { status: 'uploading', progress: null, error: undefined });
		let end: Partial<UploadFile>;
		try {
			const result = await untrack(() =>
				upload(file, {
					signal,
					onProgress: (progress) => {
						if (signal.aborted || this.#controllers.get(id) !== controller) return;
						const value = Math.min(1, Math.max(0, progress));
						if (Number.isFinite(value)) this.#update(id, { progress: value });
					}
				})
			);
			end = { status: 'done', progress: 1, result, url: urlOf(result) };
		} catch (error) {
			end = { status: 'error', error };
		}
		if (this.#controllers.get(id) !== controller) return;
		this.#controllers.delete(id);
		this.#update(id, end);
		const settled = this.find(id);
		if (settled) this.#options.onSettled?.(settled);
		this.#next();
	}

	#stop(id: string) {
		this.#controllers.get(id)?.abort();
		this.#controllers.delete(id);
	}

	/** Stops the upload. The file stays in the list, and `retry` sends it again. */
	cancel(id: string) {
		const file = this.find(id);
		if (!file || !isActive(file)) return;
		this.#stop(id);
		this.#update(id, { status: 'canceled' });
		this.#next();
	}

	retry(id: string) {
		const file = this.find(id);
		if (!file?.file || (file.status !== 'error' && file.status !== 'canceled')) return;
		this.#update(id, { status: 'queued', error: undefined, progress: null });
		this.#next();
	}

	/** Takes the file out of the list, and stops its upload. */
	remove(id: string): UploadFile | undefined {
		const file = this.find(id);
		if (!file) return;
		this.#stop(id);
		this.#options.files = this.files.filter((other) => other.id !== id);
		this.#next();
		return file;
	}

	/** Stops the uploads of the files that the owner took out of the list. Call it when the list changes. */
	sync() {
		const gone = [...this.#controllers.keys()].filter((id) => !this.find(id));
		if (gone.length === 0) return;
		for (const id of gone) this.#stop(id);
		this.#next();
	}

	clear() {
		this.destroy();
		this.#options.files = [];
	}

	/** Stops all of the uploads. Call it when the owner goes away. */
	destroy() {
		for (const controller of this.#controllers.values()) controller.abort();
		this.#controllers.clear();
	}
}

/** Whether the file uploads, or waits for its turn. */
export const isActive = (file: UploadFile) =>
	file.status === 'uploading' || file.status === 'queued';
