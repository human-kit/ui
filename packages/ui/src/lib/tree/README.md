<!-- markdownlint-disable MD010 -->

# Tree

## Description

`Tree` is a headless hierarchical collection primitive with keyboard navigation, expansion state, row selection, and section labels.

All public Tree part prop types are exported from the tree barrel, including `TreeRootProps`, `TreeItemProps`, `TreeChildrenProps`, `TreeLabelProps`, `TreeTriggerProps`, `TreeCheckboxProps`, `TreeCheckboxIndicatorProps`, `TreeSectionProps`, `TreeHeaderProps`, `TreeSelectionPropagation`, and `TreeEmptyStateRenderProps`.

## Anatomy

```svelte
<Tree.Root aria-label="Files" selectionMode="multiple">
	<Tree.Section aria-label="Primary files">
		<Tree.Header>Files</Tree.Header>
		<Tree.Item id="documents" title="Documents">
			<Tree.Trigger aria-label="Toggle Documents">▶</Tree.Trigger>
			<Tree.Checkbox aria-label="Select Documents" />
			<Tree.Label>Documents</Tree.Label>
			<Tree.Children>
				<Tree.Item id="reports" title="Reports">
					<Tree.Label>Reports</Tree.Label>
				</Tree.Item>
			</Tree.Children>
		</Tree.Item>
	</Tree.Section>
</Tree.Root>
```

- `Tree.Root`
- `Tree.Section`
- `Tree.Header`
- `Tree.Item`
- `Tree.Children`
- `Tree.Label`
- `Tree.ItemContent`
- `Tree.Trigger`
- `Tree.Checkbox`
- `Tree.CheckboxIndicator`

## Usage guidelines

- Use `Tree.Root` as the stateful container for focus, expansion, selection, and actions.
- Provide `aria-label` or `aria-labelledby` on `Tree.Root`.
- Use `expandedKeys` / `onExpandedKeysChange` for controlled expansion.
- Use `defaultExpandedKeys` for uncontrolled initial expansion.
- Use `selectedKeys` / `onSelectionChange` for controlled selection.
- Use `defaultSelectedKeys` for uncontrolled initial selection.
- In the component, each key is a string. Thus a numeric item id and a string key point at the same node. The key sets of `onExpandedKeysChange` and `onSelectionChange` hold the string form.
- Use `selectionPropagation="none"` for flat RAC-style selection where ancestors stay unchecked unless explicitly selected, or `selectionPropagation="descendants"` to propagate selection through a subtree.
- Use `Tree.Section` and `Tree.Header` to group related top-level items; when a section does not render a header, provide `aria-label` on the section.
- Use `Tree.Item` for every node, regardless of whether it is currently a branch or a leaf.
- Place nested descendants inside `Tree.Children`; the presence of `Tree.Children` is what makes the parent expandible on the first render and during SSR.
- Put the interactive parts (`Tree.Trigger`, `Tree.Checkbox`, `Tree.Label`, and any custom content) directly inside `Tree.Item`.
- `Tree.Item` renders its content on the visible row. A hidden container registers the nodes. It runs the content of an item on the server and while hydrating, to learn which rows are branches. It also runs it on an open branch, to hold its children. The Tree parts render nothing there. Wrap any other markup, such as an icon, in `Tree.ItemContent` to do the same.
- Use `Tree.Trigger` as the control that expands a node. Use `Tree.Checkbox` and `Tree.CheckboxIndicator` as the controls that select a node.
- `Tree.Item` is the true `treeitem` element. It shows the focus, hover, selection, and pressed states on the item.
- A key press ends the hover of the row under the pointer, and `data-hovered` goes away. The next move or press of the pointer starts it again. A pointer at rest gets no hover when a list opens under it, or when the keyboard scrolls the list.
- The children of a closed branch are not mounted until it opens. Their selected and expanded keys are kept while they are out of sight.
- With `selectionPropagation="descendants"`, a branch is selected when all of its selectable descendants are selected. Its key is then in `selectedKeys`, the same as when you check the branch. When one of these descendants is cleared, the branch becomes mixed and its key goes out of `selectedKeys`.
- With `selectionPropagation="descendants"`, a closed branch mounts its subtree, hidden, when a selection reaches it. After the first paint, the rest of the tree registers in small steps while the browser is idle. Then a closed branch with selected nodes deep inside it turns mixed. To render it mixed on the server too, give its key in `partiallySelectedKeys`.

## Long trees

Pass `virtualizer={{ rowHeight }}` to `Tree.Root` to render only the rows near the viewport. The visible nodes are one flat list (an expanded branch puts its children right under it), and the window is cut from that list.

- Every row must be exactly `rowHeight` pixels tall.
- `Tree.Root` must be the scroller: give it a height and `overflow: auto`.
- Arrow keys, `Home`, `End`, typeahead, expansion and `Ctrl+A` work on the whole tree. A row outside the window is scrolled in and then takes the focus.
- Each row keeps `aria-level`, `aria-setsize` and `aria-posinset` from the full tree.
- Sections and their headers are not rendered in this mode, and `itemTransition` is ignored.

```svelte
<Tree.Root
	aria-label="Cycles"
	items={cycles}
	virtualizer={{ rowHeight: 24 }}
	class="h-72 overflow-auto"
>
	{#snippet children(cycle)}
		<Tree.Item id={cycle.id} title={cycle.name}>…</Tree.Item>
	{/snippet}
</Tree.Root>
```

## Accessibility

- `Tree.Root` renders `role="tree"` and each `Tree.Item` renders as a flattened `role="treeitem"` row.
- `Tree.Section` renders `role="group"` when top-level items need a labeled section.
- Keyboard support includes `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `Home`, `End`, `Space`, `Enter`, and typeahead.
- `ArrowLeft` and `ArrowRight` are the primary expansion keys. Right to left, `ArrowLeft` expands and `ArrowRight` collapses. `Enter` only toggles expansion when selection is disabled and no `onAction` handler is present.
- Focus stays on the item row; `Tree.Trigger` is clickable but is not part of arrow-key navigation.
- `disabledBehavior="selection"` keeps items focusable and actionable while blocking selection.
- `disabledBehavior="all"` makes disabled items fully non-interactive.
