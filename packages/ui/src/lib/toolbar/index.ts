export * as Toolbar from './index.parts.js';

export { default as ToolbarRoot } from './root/toolbar-root.svelte';
export { default as ToolbarGroup } from './group/toolbar-group.svelte';
export { default as ToolbarSeparator } from './separator/toolbar-separator.svelte';

export type {
	ToolbarGroupProps,
	ToolbarOrientation,
	ToolbarRootProps,
	ToolbarSeparatorProps
} from './types.js';

import * as ToolbarParts from './index.parts.js';
export default ToolbarParts;
