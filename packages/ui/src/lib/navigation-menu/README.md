# NavigationMenu

## Description

`NavigationMenu` is the navigation of a site: a list of links, and buttons that open panels of links. It obeys the disclosure navigation pattern. It is not a menu of commands: it has no `role="menu"`, and each link stays a link for a screen reader.

## Anatomy

```svelte
<NavigationMenu.Root aria-label="Main">
	<NavigationMenu.List>
		<NavigationMenu.Item>
			<NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
			<NavigationMenu.Content>
				<NavigationMenu.Link href="/phones">Phones</NavigationMenu.Link>
				<NavigationMenu.Link href="/laptops">Laptops</NavigationMenu.Link>
			</NavigationMenu.Content>
		</NavigationMenu.Item>
		<NavigationMenu.Item>
			<NavigationMenu.Link href="/pricing" active>Pricing</NavigationMenu.Link>
		</NavigationMenu.Item>
	</NavigationMenu.List>
	<NavigationMenu.Indicator />
	<NavigationMenu.Viewport />
</NavigationMenu.Root>
```

- `NavigationMenu.Root`
- `NavigationMenu.List`
- `NavigationMenu.Item`
- `NavigationMenu.Trigger`
- `NavigationMenu.Content`
- `NavigationMenu.Link`
- `NavigationMenu.Indicator`: optional.
- `NavigationMenu.Viewport`: optional. Without it, each panel goes under its trigger.

## Usage guidelines

- Give the root a name with `aria-label` when the page has more than one `<nav>`.
- Set `active` on the link of the current page.
- Add a `NavigationMenu.Viewport` for one box that changes its size and its position between the panels. The parent of the root must have `position: relative`, or be the page.
- Put a `NavigationMenu.Root` in a `NavigationMenu.Content` for a second level. It is a `<div>` there, because the page needs only one landmark.
- The closed panels stay in the page, thus the HTML of the server has their links. Set `forceMount={false}` on a panel with much content that is not a link.
- Call `details.cancel()` in `onChange` to stop a change.

## Accessibility

- The root is a `<nav>`, the list is a `<ul>`, and the active link has `aria-current="page"`.
- The list has `role="list"`, because Safari can remove the role of a list with no markers.
- The trigger has `aria-expanded`, and `aria-controls` while its panel is open.
- `Tab` goes from a trigger to its open panel, and then to the next entry of the list. The focus order is the same with a viewport and without one.
- `ArrowRight`, `ArrowLeft`, `Home` and `End` move the focus in the list. `ArrowDown` opens a panel, with the focus on its first link.
- `Escape` closes the panel. The focus goes back to the trigger when it was in the panel.
- The panel closes when the focus leaves the menu, and when the user goes back or forward in the browser.
- In a right-to-left page, `ArrowRight` and `ArrowLeft` change places.
- In Safari, a click on a button does not give it the focus. The trigger takes the focus itself, thus the keys go on from it.
- A closed panel is `hidden`: it is not in the tab order. While it goes out, it is also `inert`.
