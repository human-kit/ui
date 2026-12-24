export * as Link from './index.parts.js';

export { default as LinkRoot } from './root/link-root.svelte';
export type { LinkCurrent, LinkRenderState, LinkRootProps } from './types.js';

import * as LinkParts from './index.parts.js';
export default LinkParts;
