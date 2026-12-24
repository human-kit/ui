import type { Snippet } from 'svelte';
import type { HTMLAttributes, HTMLImgAttributes } from 'svelte/elements';
import type { ButtonRootProps } from '../button/index.js';
import type { DropzoneProps } from '../dropzone/index.js';
import type { Upload, UploadFile, UploadStatus } from '../primitives/upload-queue.svelte.js';

export type {
	Upload,
	UploadFile,
	UploadOptions,
	UploadStatus
} from '../primitives/upload-queue.svelte.js';

export type FileRejectionReason = 'type' | 'size' | 'count' | 'custom';

/** A file that the component did not take. */
export type FileRejection = {
	readonly id: string;
	readonly file: File;
	readonly reason: FileRejectionReason;
	/** The reason as text, in the locale of the page. It has the name of the file. */
	readonly message: string;
};

/** The state that the snippet of `FileUpload.Root` and `getFileUploadContext` give. */
export type FileUploadContext = {
	readonly files: UploadFile[];
	readonly rejections: FileRejection[];
	/** Whether a file uploads or waits. */
	readonly isUploading: boolean;
	readonly hasError: boolean;
	/** Whether the list has `maxFiles` files. */
	readonly isFull: boolean;
	/** Adds files from your own code. The limits apply. */
	add: (files: Iterable<File>) => void;
	/** Uploads the files that are ready, for `autoUpload={false}`. */
	start: () => void;
	remove: (id: string) => void;
	retry: (id: string) => void;
	/** Stops an upload. The file stays in the list. */
	cancel: (id: string) => void;
	clear: () => void;
	clearRejections: () => void;
};

type Part<E extends HTMLElement, C = Snippet> = Omit<HTMLAttributes<E>, 'class' | 'children'> & {
	class?: string;
	children?: C;
	element?: E | null;
};

export type FileUploadRootProps = Part<HTMLDivElement, Snippet<[FileUploadContext]>> & {
	/** The files in the list. Put the files that are already on the server here too. */
	files?: UploadFile[];
	/** The files at the start, for when you give no `files`. */
	defaultFiles?: UploadFile[];
	/** Sends one file. Without it, the component only collects files. */
	upload?: Upload;
	/** Starts the upload when the user adds the file. With `false`, call `start`. */
	autoUpload?: boolean;
	/** How many files upload at the same time. */
	concurrency?: number;
	/** The types of file, as in the `accept` attribute of an input. */
	accept?: string;
	/** The largest size of one file, in bytes. */
	maxSize?: number;
	/** The largest number of files. With 1, a new file replaces the present one. */
	maxFiles?: number;
	/** Your own check. It returns the reason for a file that you do not want. */
	validate?: (file: File) => string | null | undefined;
	disabled?: boolean;
	/** The name of the value in a form. */
	name?: string;
	/** The value in the form of a file that is on the server. The default is its `url`. */
	getValue?: (file: UploadFile) => string | undefined;
	/** Takes the files that the user pastes on all of the page, and not only in the component. */
	pasteAnywhere?: boolean;
	onFilesChange?: (files: UploadFile[]) => void;
	onReject?: (rejections: FileRejection[]) => void;
	/** Called when the user removes a file, for example to delete it on the server. */
	onRemove?: (file: UploadFile) => void;
	/** Called when an upload ends, with or without an error. */
	onUploadEnd?: (file: UploadFile) => void;
};

export type FileUploadDropzoneProps = Omit<
	DropzoneProps,
	'accept' | 'multiple' | 'onFiles' | 'onFilesPicked' | 'onFilesRejected' | 'announcement'
>;

export type FileUploadTriggerProps = Omit<ButtonRootProps, 'type'> & {
	/** Opens the picker of folders, and takes all of the files in the folder. */
	directory?: boolean;
	/** Opens the camera of a phone: `environment` for the back one, `user` for the front one. */
	capture?: 'environment' | 'user';
};

export type FileUploadListProps = Omit<Part<HTMLUListElement>, 'children'> & {
	/** Draws one file. Put a `FileUpload.Item` in it. */
	children: Snippet<[UploadFile]>;
};

export type FileUploadItemProps = Part<HTMLLIElement> & { file: UploadFile };

export type FileUploadPreviewProps = Omit<HTMLImgAttributes, 'class' | 'children' | 'src'> & {
	class?: string;
	/** Shows in place of the image for a file that the browser cannot draw. */
	children?: Snippet<[UploadFile]>;
	element?: HTMLImageElement | null;
};

export type FileUploadProgressProps = Part<HTMLDivElement, Snippet<[number | null]>>;

export type FileUploadItemStatusProps = Part<
	HTMLSpanElement,
	Snippet<[{ status: UploadStatus; progress: number | null; text: string }]>
>;

export type FileUploadActionProps = Omit<ButtonRootProps, 'type'>;

export type FileUploadRejectionsProps = Omit<Part<HTMLUListElement>, 'children'> & {
	/** Draws one rejected file. The default is its message. */
	children?: Snippet<[FileRejection]>;
	/** The CSS class names of each row. */
	itemClass?: string;
};
