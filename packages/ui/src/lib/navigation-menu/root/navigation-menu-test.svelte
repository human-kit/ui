<script lang="ts">
	import { NavigationMenu, type NavigationMenuRootProps } from '../index.js';

	type Props = Pick<
		NavigationMenuRootProps,
		'value' | 'defaultValue' | 'onChange' | 'orientation' | 'openOnHover' | 'delay' | 'closeDelay'
	> & {
		dir?: 'ltr' | 'rtl';
		viewport?: boolean;
		anchor?: 'trigger' | 'list';
		indicator?: boolean;
		forceMount?: boolean;
		positioning?: boolean;
		disabled?: boolean;
		closeOnClick?: boolean;
		nested?: boolean;
		showCompany?: boolean;
		active?: string;
		onLink?: (event: MouseEvent) => void;
		/** Lets the links change the address. */
		follow?: boolean;
	};

	let {
		value = $bindable(),
		dir = 'ltr',
		viewport = true,
		anchor,
		indicator = false,
		forceMount,
		positioning,
		disabled = false,
		closeOnClick,
		nested = false,
		showCompany = true,
		active = '',
		onLink,
		follow = false,
		...rootProps
	}: Props = $props();

	const panel = 'background:#fff;color:#111;padding:8px;box-sizing:border-box;';
</script>

{#snippet link(href: string, text: string)}
	<NavigationMenu.Link
		{href}
		{closeOnClick}
		active={active === href}
		onclick={(event) => {
			if (!follow) event.preventDefault();
			onLink?.(event);
		}}
		style="display:block;color:#111"
	>
		{text}
	</NavigationMenu.Link>
{/snippet}

<div {dir} style="position:relative;padding:40px 16px;color:#111;background:#fff">
	<button type="button">Before</button>
	<NavigationMenu.Root aria-label="Main" bind:value {...rootProps}>
		<NavigationMenu.List
			style="display:flex;gap:8px;margin:0;padding:0;list-style:none;{rootProps.orientation ===
			'vertical'
				? 'flex-direction:column;width:90px;'
				: ''}"
		>
			<NavigationMenu.Item value="products">
				<NavigationMenu.Trigger>Products</NavigationMenu.Trigger>
				<NavigationMenu.Content {forceMount} {positioning} style="{panel}width:200px;height:160px">
					{@render link('#phones', 'Phones')}
					{@render link('#laptops', 'Laptops')}
					<input aria-label="Search" style="width:80px" />
				</NavigationMenu.Content>
			</NavigationMenu.Item>
			{#if showCompany}
				<NavigationMenu.Item value="company">
					<NavigationMenu.Trigger {disabled}>Company</NavigationMenu.Trigger>
					<NavigationMenu.Content
						{forceMount}
						{positioning}
						style="{panel}width:260px;height:100px"
					>
						{#if nested}
							<NavigationMenu.Root
								defaultValue="people"
								onChange={(next, details) => next === null && details.cancel()}
							>
								<NavigationMenu.List style="margin:0;padding:0;list-style:none;display:flex">
									<NavigationMenu.Item value="people">
										<NavigationMenu.Trigger>People</NavigationMenu.Trigger>
										<NavigationMenu.Content positioning={false}>
											{@render link('#team', 'Team')}
										</NavigationMenu.Content>
									</NavigationMenu.Item>
									<NavigationMenu.Item value="places">
										<NavigationMenu.Trigger>Places</NavigationMenu.Trigger>
										<NavigationMenu.Content positioning={false}>
											{@render link('#offices', 'Offices')}
										</NavigationMenu.Content>
									</NavigationMenu.Item>
								</NavigationMenu.List>
							</NavigationMenu.Root>
						{:else}
							{@render link('#about', 'About')}
							{@render link('#jobs', 'Jobs')}
						{/if}
					</NavigationMenu.Content>
				</NavigationMenu.Item>
			{/if}
			<NavigationMenu.Item>
				{@render link('#pricing', 'Pricing')}
			</NavigationMenu.Item>
		</NavigationMenu.List>
		{#if indicator}
			<NavigationMenu.Indicator />
		{/if}
		{#if viewport}
			<NavigationMenu.Viewport {anchor} style="background:#fff;border:1px solid #888" />
		{/if}
	</NavigationMenu.Root>
	<button type="button">After</button>
</div>
