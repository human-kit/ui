<script lang="ts">
	import { getChartContext } from '../chart/root/context.js';
	import { Chart } from '../chart/index.js';
	import { Composer } from '../composer/index.js';
	import { getDialogContext } from '../dialog/root/context.js';
	import { Dialog } from '../dialog/index.js';
	import { getDrawerContext } from '../drawer/root/context.js';
	import { Drawer } from '../drawer/index.js';
	import { getMenuContext } from '../menu/root/context.js';
	import { Menu } from '../menu/index.js';
	import { getPopoverContext } from '../popover/root/context.js';
	import { Popover } from '../popover/index.js';
	import { getReasoningContext } from '../reasoning/root/context.js';
	import { Reasoning } from '../reasoning/index.js';
	import { getTooltipContext } from '../tooltip/root/context.js';
	import { Tooltip } from '../tooltip/index.js';
	import Probe from './kept-element-probe.svelte';

	type Props = { version: number; elements: Record<string, () => Element | null | undefined> };

	let { version, elements }: Props = $props();

	// What a component of a consumer spreads: each part reads its props again when it changes.
	const rest = $derived({ 'data-version': version });

	let jumpToLatest: (() => void) | undefined;
	export function jump() {
		jumpToLatest?.();
	}
</script>

<Dialog.Root {...rest}>
	<Dialog.Trigger {...rest} data-testid="dialog">Dialog</Dialog.Trigger>
	<Probe get={getDialogContext} take={(ctx) => (elements.dialog = () => ctx?.triggerRef)} />
</Dialog.Root>
<Drawer.Root {...rest}>
	<Drawer.Trigger {...rest} data-testid="drawer">Drawer</Drawer.Trigger>
	<Probe get={getDrawerContext} take={(ctx) => (elements.drawer = () => ctx?.triggerRef)} />
</Drawer.Root>
<Popover.Root {...rest}>
	<Popover.Trigger {...rest} data-testid="popover">Popover</Popover.Trigger>
	<Probe get={getPopoverContext} take={(ctx) => (elements.popover = () => ctx?.triggerRef)} />
</Popover.Root>
<Tooltip.Root {...rest}>
	<Tooltip.Trigger {...rest} data-testid="tooltip">Tooltip</Tooltip.Trigger>
	<Probe get={getTooltipContext} take={(ctx) => (elements.tooltip = () => ctx?.triggerRef)} />
</Tooltip.Root>
<Menu.Root {...rest} open>
	<Menu.Trigger {...rest} data-testid="menu">Menu</Menu.Trigger>
	<Probe get={getMenuContext} take={(ctx) => (elements.menu = () => ctx?.triggerRef)} />
	<Menu.Content aria-label="Menu">
		<Menu.SubmenuRoot {...rest}>
			<Menu.SubmenuTrigger {...rest} id="more" data-testid="submenu">More</Menu.SubmenuTrigger>
			<Probe get={getMenuContext} take={(ctx) => (elements.submenu = () => ctx?.triggerRef)} />
		</Menu.SubmenuRoot>
	</Menu.Content>
</Menu.Root>
<Chart.Root data={[{ x: 1, y: 1 }]} x="x" y="y" width={200} height={100} aria-label="Chart">
	<Chart.Plot {...rest} data-testid="plot" />
	<Probe get={getChartContext} take={(ctx) => (elements.plot = () => ctx?.plotElement)} />
</Chart.Root>
<Composer.Root>
	<Composer.Content {...rest} aria-label="Message" data-testid="composer" />
</Composer.Root>
<Reasoning.Root open streaming>
	<Reasoning.Content {...rest} data-testid="reasoning" style="height: 40px; overflow: auto">
		<p style="height: 400px">Text</p>
	</Reasoning.Content>
	<Probe get={getReasoningContext} take={(ctx) => (jumpToLatest = ctx?.jumpToLatest)} />
</Reasoning.Root>
