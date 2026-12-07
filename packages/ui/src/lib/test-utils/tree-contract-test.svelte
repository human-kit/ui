<script lang="ts">
	import Tree from '../tree/index.js';

	type Key = string | number;
	type Props = {
		selectionMode?: 'none' | 'single' | 'multiple';
		selectionBehavior?: 'toggle' | 'replace';
		disabledBehavior?: 'selection' | 'all';
		selectionPropagation?: 'none' | 'descendants';
		disallowEmptySelection?: boolean;
		defaultExpandedKeys?: Key[];
		defaultSelectedKeys?: Key[];
		disabledKeys?: Key[];
		onSelectionChange?: (keys: Set<Key>) => void;
		onAction?: (id: Key) => void;
	};

	let {
		selectionMode = 'multiple',
		selectionBehavior = 'toggle',
		disabledBehavior = 'all',
		selectionPropagation = 'none',
		disallowEmptySelection = false,
		defaultExpandedKeys = ['a', 'b'],
		defaultSelectedKeys,
		disabledKeys,
		onSelectionChange,
		onAction
	}: Props = $props();
</script>

<Tree.Root
	aria-label="Folders"
	{selectionMode}
	{selectionBehavior}
	{disabledBehavior}
	{selectionPropagation}
	{disallowEmptySelection}
	{defaultExpandedKeys}
	{defaultSelectedKeys}
	{disabledKeys}
	{onSelectionChange}
	{onAction}
>
	<Tree.Item id="a" title="Alpha">
		<Tree.Label>Alpha</Tree.Label>
		<Tree.Children>
			<Tree.Item id="a1" title="Apple"><Tree.Label>Apple</Tree.Label></Tree.Item>
			<Tree.Item id="a2" title="Apricot"><Tree.Label>Apricot</Tree.Label></Tree.Item>
			<Tree.Item id="b" title="Berry">
				<Tree.Label>Berry</Tree.Label>
				<Tree.Children>
					<Tree.Item id="b1" title="Blue"><Tree.Label>Blue</Tree.Label></Tree.Item>
					<Tree.Item id="b2" title="Black"><Tree.Label>Black</Tree.Label></Tree.Item>
				</Tree.Children>
			</Tree.Item>
		</Tree.Children>
	</Tree.Item>
	<Tree.Item id="c" title="Cherry"><Tree.Label>Cherry</Tree.Label></Tree.Item>
	<Tree.Item id="d" title="Date"><Tree.Label>Date</Tree.Label></Tree.Item>
</Tree.Root>
