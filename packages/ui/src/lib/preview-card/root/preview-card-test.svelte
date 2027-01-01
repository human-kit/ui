<script lang="ts">
	import {
		PreviewCard,
		type PreviewCardContentProps,
		type PreviewCardRootProps
	} from '../index.js';

	type Person = { name: string; role: string };
	type Props = Omit<PreviewCardRootProps, 'children'> &
		Pick<PreviewCardContentProps, 'placement' | 'offset'> & {
			dir?: 'ltr' | 'rtl';
			showGrace?: boolean;
			longLink?: boolean;
			cardLink?: boolean;
			nested?: boolean;
			onLink?: (event: MouseEvent) => void;
			cardClass?: string;
		};

	let {
		open = $bindable(),
		triggerRef = $bindable(null),
		placement,
		offset,
		dir = 'ltr',
		showGrace = true,
		longLink = false,
		cardLink = true,
		nested = false,
		onLink,
		cardClass,
		...rootProps
	}: Props = $props();

	const follow = (event: MouseEvent) => {
		event.preventDefault();
		onLink?.(event);
	};
</script>

<div {dir} style="padding:120px 16px;color:#111;background:#fff;width:300px">
	<button type="button">Before</button>
	<PreviewCard.Root bind:open bind:triggerRef {...rootProps}>
		<p>
			<PreviewCard.Trigger
				href="#ada"
				payload={{ name: 'Ada', role: 'Mathematician' }}
				onclick={follow}
			>
				{longLink ? 'Ada Lovelace, the author of the first program for a machine' : 'Ada'}
			</PreviewCard.Trigger>
			and
			{#if showGrace}
				<PreviewCard.Trigger
					href="#grace"
					payload={{ name: 'Grace', role: 'Admiral' }}
					onclick={follow}
				>
					Grace
				</PreviewCard.Trigger>
			{/if}
		</p>
		<PreviewCard.Content
			{placement}
			{offset}
			class={cardClass}
			style="width:160px;padding:12px;background:#fff;color:#111;border:1px solid #888"
		>
			{#snippet children({ payload }: { payload: Person })}
				<strong>{payload.name}</strong>
				<span data-role>{payload.role}</span>
				{#if cardLink}
					<a href="#more" onclick={follow}>More about {payload.name}</a>
					<button type="button">Follow</button>
				{/if}
				{#if nested}
					<PreviewCard.Root delay={0}>
						<PreviewCard.Trigger href="#navy">Navy</PreviewCard.Trigger>
						<PreviewCard.Content style="background:#fff;color:#111;width:80px">
							<span data-nested>A nested card</span>
						</PreviewCard.Content>
					</PreviewCard.Root>
				{/if}
				<PreviewCard.Arrow style="width:8px;height:8px;background:#111" />
			{/snippet}
		</PreviewCard.Content>
	</PreviewCard.Root>
	<button type="button">After</button>
</div>
