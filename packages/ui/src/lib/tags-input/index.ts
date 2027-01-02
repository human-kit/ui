import type { ComponentProps } from 'svelte';
import type TagsInputClearComponent from './clear/tags-input-clear.svelte';
import type TagsInputControlComponent from './control/tags-input-control.svelte';
import type TagsInputInputComponent from './input/tags-input-input.svelte';
import type TagsInputLabelComponent from './label/tags-input-label.svelte';
import type TagsInputRootComponent from './root/tags-input-root.svelte';
import type TagsInputTagRemoveComponent from './tag-remove/tags-input-tag-remove.svelte';
import type TagsInputTagComponent from './tag/tags-input-tag.svelte';
import type TagsInputTagsComponent from './tags/tags-input-tags.svelte';

export * as TagsInput from './index.parts.js';

export { default as TagsInputRoot } from './root/tags-input-root.svelte';
export { default as TagsInputLabel } from './label/tags-input-label.svelte';
export { default as TagsInputControl } from './control/tags-input-control.svelte';
export { default as TagsInputTags } from './tags/tags-input-tags.svelte';
export { default as TagsInputTag } from './tag/tags-input-tag.svelte';
export { default as TagsInputTagRemove } from './tag-remove/tags-input-tag-remove.svelte';
export { default as TagsInputInput } from './input/tags-input-input.svelte';
export { default as TagsInputClear } from './clear/tags-input-clear.svelte';
export type TagsInputRootProps = ComponentProps<typeof TagsInputRootComponent>;
export type TagsInputLabelProps = ComponentProps<typeof TagsInputLabelComponent>;
export type TagsInputControlProps = ComponentProps<typeof TagsInputControlComponent>;
export type TagsInputTagsProps = ComponentProps<typeof TagsInputTagsComponent>;
export type TagsInputTagProps = ComponentProps<typeof TagsInputTagComponent>;
export type TagsInputTagRemoveProps = ComponentProps<typeof TagsInputTagRemoveComponent>;
export type TagsInputInputProps = ComponentProps<typeof TagsInputInputComponent>;
export type TagsInputClearProps = ComponentProps<typeof TagsInputClearComponent>;
export type {
	TagsInputAddable,
	TagsInputChangeDetails,
	TagsInputChangeReason,
	TagsInputHelpers,
	TagsInputFieldProps,
	TagsInputRejection,
	TagsInputRejectReason,
	TagsInputValidate
} from './root/context.svelte.js';

// Default export as namespace object
import * as TagsInputParts from './index.parts.js';
export default TagsInputParts;
