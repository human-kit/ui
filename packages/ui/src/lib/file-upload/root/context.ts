import { getContext, setContext } from 'svelte';
import type { FileUploadContext, UploadFile } from '../types.js';
import type { FileUploadState } from './file-upload-state.svelte.js';

const ROOT = Symbol('file-upload');
const ITEM = Symbol('file-upload-item');

export const setFileUpload = (state: FileUploadState) => setContext(ROOT, state);

export function useFileUpload(part: string): FileUploadState {
	const state = getContext<FileUploadState | undefined>(ROOT);
	if (!state) throw new Error(`FileUpload.${part} must be used inside a FileUpload.Root`);
	return state;
}

export const setFileItem = (item: { readonly file: UploadFile }) => setContext(ITEM, item);

export function useFileItem(part: string): { readonly file: UploadFile } {
	const item = getContext<{ readonly file: UploadFile } | undefined>(ITEM);
	if (!item) throw new Error(`FileUpload.${part} must be used inside a FileUpload.Item`);
	return item;
}

/** The state of the upload around a part of your own. */
export const getFileUploadContext = (): FileUploadContext => useFileUpload('Root');
