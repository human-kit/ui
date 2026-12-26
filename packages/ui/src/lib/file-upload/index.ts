// FileUpload: a list of files with their uploads. The consumer gives the function that sends one.
// Usage: <FileUpload.Root {upload}> <FileUpload.Dropzone /> <FileUpload.List>…</FileUpload.List>
import * as FileUploadParts from './index.parts.js';

export const FileUpload = FileUploadParts;
export default FileUploadParts;

export { default as FileUploadRoot } from './root/file-upload-root.svelte';
export { default as FileUploadDropzone } from './dropzone/file-upload-dropzone.svelte';
export { default as FileUploadTrigger } from './trigger/file-upload-trigger.svelte';
export { default as FileUploadList } from './list/file-upload-list.svelte';
export { default as FileUploadItem } from './item/file-upload-item.svelte';
export { default as FileUploadPreview } from './preview/file-upload-preview.svelte';
export { default as FileUploadItemStatus } from './item-status/file-upload-item-status.svelte';
export { default as FileUploadProgress } from './progress/file-upload-progress.svelte';
export { default as FileUploadCancel } from './cancel/file-upload-cancel.svelte';
export { default as FileUploadRetry } from './retry/file-upload-retry.svelte';
export { default as FileUploadRemove } from './remove/file-upload-remove.svelte';
export { default as FileUploadRejections } from './rejections/file-upload-rejections.svelte';

export { formatFileSize } from '../primitives/files.js';
export { getFileUploadContext } from './root/context.js';
export type {
	FileRejection,
	FileRejectionReason,
	FileUploadContext,
	FileUploadRootProps,
	FileUploadDropzoneProps,
	FileUploadTriggerProps,
	FileUploadListProps,
	FileUploadItemProps,
	FileUploadPreviewProps,
	FileUploadProgressProps,
	FileUploadItemStatusProps,
	FileUploadActionProps,
	FileUploadRejectionsProps,
	Upload,
	UploadFile,
	UploadOptions,
	UploadStatus
} from './types.js';
