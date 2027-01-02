// Command: a searchable menu of commands, in the page or in a dialog.
// Usage: <Command.Root {items}> <Command.Input /> <Command.List>…</Command.List> </Command.Root>
import * as CommandParts from './index.parts.js';

export const Command = CommandParts;
export default CommandParts;

export { default as CommandRoot } from './root/command-root.svelte';
export { default as CommandInput } from './input/command-input.svelte';
export { default as CommandList } from './list/command-list.svelte';
export { default as CommandItem } from './item/command-item.svelte';
export { default as CommandShortcut } from './shortcut/command-shortcut.svelte';
export { default as CommandBack } from './back/command-back.svelte';
export { default as CommandEmpty } from './empty/command-empty.svelte';
export { default as CommandLoading } from './loading/command-loading.svelte';
export { default as CommandError } from './error/command-error.svelte';
export { default as CommandDialog } from './dialog/command-dialog.svelte';
export { default as CommandTrigger } from './trigger/command-trigger.svelte';
export { default as CommandContent } from './content/command-content.svelte';

export { commandScore } from './rank.js';
export { getCommandContext } from './root/context.js';
export type {
	CommandItem as CommandItemData,
	CommandLoad,
	CommandFilter,
	CommandContext,
	CommandRootProps,
	CommandInputProps,
	CommandListProps,
	CommandItemProps,
	CommandShortcutProps,
	CommandBackProps,
	CommandEmptyProps,
	CommandLoadingProps,
	CommandErrorProps
} from './types.js';
